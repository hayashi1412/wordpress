import logging
from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings
from app.core.db_tunnel import start_ssh_tunnel, stop_ssh_tunnel
from app.utils.mysql_conn import ensure_mysql_charset

logger = logging.getLogger(__name__)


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


def check_database_connection() -> bool:
    """起動時ヘルスチェック用"""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return True
