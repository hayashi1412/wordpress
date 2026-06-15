import logging

from collections.abc import Generator



from sqlalchemy import create_engine, inspect, text

from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker



from app.core.config import settings

from app.utils.mysql_conn import ensure_mysql_charset



logger = logging.getLogger(__name__)



database_url = settings.get_database_url()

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

