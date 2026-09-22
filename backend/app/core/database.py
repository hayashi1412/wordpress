import logging
from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings
from app.core.db_tunnel import start_ssh_tunnel, stop_ssh_tunnel
from app.utils.mysql_conn import ensure_mysql_charset

logger = logging.getLogger(__name__)

_database_available = True


def is_database_available() -> bool:
    return _database_available


def set_database_available(available: bool) -> None:
    global _database_available
    _database_available = available


def _resolve_database_url() -> str:
    explicit = settings.DATABASE_URL.strip()

    if explicit.startswith("sqlite"):
        return explicit

    if settings.ssh_tunnel_enabled:
        if not settings.SSH_PASSWORD:
            raise RuntimeError("USE_SSH_TUNNEL=true のときは SSH_PASSWORD が必要です")

        local_port = start_ssh_tunnel(
            ssh_host=settings.SSH_HOST.strip(),
            ssh_port=settings.SSH_PORT,
            ssh_user=settings.SSH_USER.strip(),
            ssh_password=settings.SSH_PASSWORD,
            remote_host=settings.MYSQL_REMOTE_HOST.strip() or "127.0.0.1",
            remote_port=settings.MYSQL_PORT,
        )
        return settings.build_mysql_url_for_host("127.0.0.1", local_port)

    return settings.get_database_url()


database_url = _resolve_database_url()

connect_args: dict = {}
engine_kwargs: dict = {"pool_pre_ping": True}

if database_url.startswith("sqlite"):
    connect_args["check_same_thread"] = False
elif "mysql" in database_url:
    database_url = ensure_mysql_charset(database_url)
    connect_args.update(
        {
            "charset": "utf8mb4",
            "connect_timeout": 10,
        }
    )
    engine_kwargs.update(
        {
            "pool_recycle": 3600,
            "pool_size": 5,
            "max_overflow": 10,
        }
    )

engine = create_engine(
    database_url,
    connect_args=connect_args,
    **engine_kwargs,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def shutdown_database() -> None:
    """アプリ終了時に SSH トンネルを閉じる。"""
    engine.dispose()
    stop_ssh_tunnel()


def get_db() -> Generator[Session, None, None]:
    if not _database_available:
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="データベースに接続できません。SSH トンネルと MySQL の起動を確認してください。",
        )
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """全 SQLAlchemy モデルに対応するテーブルを DB 上に作成（存在する場合はスキップ）"""
    import app.models  # noqa: F401

    table_names = sorted(Base.metadata.tables.keys())
    Base.metadata.create_all(bind=engine)
    _ensure_legacy_columns()

    try:
        with engine.connect() as conn:
            existing = set(inspect(conn).get_table_names())
        created_hint = ", ".join(name for name in table_names if name in existing) or "(none)"
        logger.info(
            "Database initialized (%s): tables [%s]",
            settings.database_backend_label,
            created_hint,
        )
    except Exception:
        logger.info(
            "Database initialized (%s): ensured %d table(s)",
            settings.database_backend_label,
            len(table_names),
        )


def _column_type_for_backend(logical_type: str) -> str:
    """SQLite / MySQL 向けの簡易型マッピング"""
    if "mysql" in database_url:
        if logical_type == "INTEGER":
            return "INT NULL"
        return f"{logical_type} NULL"
    if logical_type == "INTEGER":
        return "INTEGER"
    return logical_type


def _ensure_legacy_columns() -> None:
    """既存 DB 向けに create_all で追加されない列を補う"""
    column_migrations: dict[str, list[tuple[str, str]]] = {
        "user_messages": [
            ("image_url", "VARCHAR(512)"),
            ("image_media_id", "INTEGER"),
            ("file_url", "VARCHAR(512)"),
            ("file_name", "VARCHAR(255)"),
            ("file_media_id", "INTEGER"),
        ],
        "shop_messages": [
            ("image_url", "VARCHAR(512)"),
            ("image_media_id", "INTEGER"),
            ("file_url", "VARCHAR(512)"),
            ("file_name", "VARCHAR(255)"),
            ("file_media_id", "INTEGER"),
        ],
        "social_gifts": [
            ("product_image_url", "VARCHAR(512)"),
            ("postal_code", "VARCHAR(16)"),
        ],
        "creator_posts": [
            ("tags", "TEXT"),
            ("theme", "VARCHAR(80)"),
            ("product_id", "INTEGER"),
            ("rating", "INTEGER"),
        ],
    }

    try:
        with engine.begin() as conn:
            existing_tables = set(inspect(conn).get_table_names())
            for table_name, columns in column_migrations.items():
                if table_name not in existing_tables:
                    continue
                existing_cols = {c["name"] for c in inspect(conn).get_columns(table_name)}
                for col_name, col_type in columns:
                    if col_name in existing_cols:
                        continue
                    sql_type = _column_type_for_backend(col_type)
                    conn.execute(
                        text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {sql_type}")
                    )
                    logger.info("Added column %s.%s (%s)", table_name, col_name, sql_type)
    except Exception:
        logger.exception("Failed to apply legacy column migrations")


def check_database_connection() -> bool:
    """起動時ヘルスチェック用"""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return True
