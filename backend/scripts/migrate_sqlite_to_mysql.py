#!/usr/bin/env python3

"""

SQLite (tiktok_ec.db) のデータを .env で設定した MySQL へコピーする。



使い方（backend ディレクトリで）:

  python scripts/migrate_sqlite_to_mysql.py

  python scripts/migrate_sqlite_to_mysql.py --sqlite ./tiktok_ec.db

  python scripts/migrate_sqlite_to_mysql.py --dry-run



前提:

  - MySQL 側は init_db() 済み（テーブルが存在すること）

  - 外部キー順に TRUNCATE 後 INSERT（既存 MySQL データは上書き）

"""



from __future__ import annotations



import argparse

import sys

from pathlib import Path



BACKEND_ROOT = Path(__file__).resolve().parent.parent

if str(BACKEND_ROOT) not in sys.path:

    sys.path.insert(0, str(BACKEND_ROOT))



# .env 読み込み後に settings を import

from app.core.env import load_env



load_env()



from sqlalchemy import create_engine, inspect, text

from sqlalchemy.orm import Session, sessionmaker



from app.core.config import settings

from app.core.database import init_db



# 外部キー依存順（親 → 子）

TABLE_ORDER = [

    "users",

    "products",

    "carts",

    "cart_items",

    "orders",

    "order_items",

    "payments",

    "shop_follows",

    "shop_conversations",

    "shop_messages",

]





def copy_table(src: Session, dst: Session, table: str, *, dry_run: bool) -> int:

    if table not in inspect(src.bind).get_table_names():

        return 0

    if table not in inspect(dst.bind).get_table_names():

        print(f"  skip {table}: not in destination")

        return 0



    rows = src.execute(text(f"SELECT * FROM {table}")).mappings().all()

    if not rows:

        print(f"  {table}: 0 rows")

        return 0



    if dry_run:

        print(f"  {table}: would copy {len(rows)} row(s)")

        return len(rows)



    dst.execute(text("SET FOREIGN_KEY_CHECKS = 0"))

    dst.execute(text(f"TRUNCATE TABLE {table}"))

    dst.execute(text("SET FOREIGN_KEY_CHECKS = 1"))



    columns = list(rows[0].keys())

    col_list = ", ".join(columns)

    placeholders = ", ".join(f":{c}" for c in columns)

    insert_sql = text(f"INSERT INTO {table} ({col_list}) VALUES ({placeholders})")

    for row in rows:

        dst.execute(insert_sql, dict(row))



    print(f"  {table}: copied {len(rows)} row(s)")

    return len(rows)





def main() -> int:

    parser = argparse.ArgumentParser(description="Migrate SQLite app DB to MySQL")

    parser.add_argument(

        "--sqlite",

        default=str(BACKEND_ROOT / "tiktok_ec.db"),

        help="Source SQLite file path",

    )

    parser.add_argument(

        "--dry-run",

        action="store_true",

        help="Count rows only; do not write to MySQL",

    )

    args = parser.parse_args()



    sqlite_path = Path(args.sqlite)

    if not sqlite_path.is_file():

        print(f"SQLite file not found: {sqlite_path}", file=sys.stderr)

        return 1



    mysql_url = settings.get_database_url()

    if not mysql_url.startswith("mysql"):

        print(

            "Destination must be MySQL. Set MYSQL_* or DATABASE_URL in .env",

            file=sys.stderr,

        )

        return 1



    sqlite_url = f"sqlite:///{sqlite_path.resolve().as_posix()}"

    src_engine = create_engine(sqlite_url)

    dst_engine = create_engine(mysql_url, pool_pre_ping=True)



    print(f"Source:  {sqlite_path}")

    print(f"Target:  {settings.MYSQL_HOST or '(DATABASE_URL)'} / {settings.MYSQL_DATABASE}")

    if args.dry_run:

        print("Mode:    dry-run")



    if not args.dry_run:

        print("Ensuring MySQL tables…")

        init_db()



    Src = sessionmaker(bind=src_engine)

    Dst = sessionmaker(bind=dst_engine)



    total = 0

    with Src() as src, Dst() as dst:

        if not args.dry_run:

            dst.execute(text("SET FOREIGN_KEY_CHECKS = 0"))

        for table in TABLE_ORDER:

            total += copy_table(src, dst, table, dry_run=args.dry_run)

        if not args.dry_run:

            dst.execute(text("SET FOREIGN_KEY_CHECKS = 1"))

            dst.commit()



    print(f"Done. Total rows copied: {total}")

    return 0





if __name__ == "__main__":

    raise SystemExit(main())

