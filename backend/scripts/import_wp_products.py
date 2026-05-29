"""WordPress / WooCommerce 商品CSVをDBへインポートするスクリプト."""

import argparse
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))


def main() -> None:
    parser = argparse.ArgumentParser(description="Import WooCommerce product CSV")
    parser.add_argument(
        "--csv",
        type=Path,
        default=Path(r"c:\Users\hayas\Downloads\wp_products.csv"),
        help="Path to WooCommerce export CSV",
    )
    parser.add_argument(
        "--sqlite",
        action="store_true",
        help="Use SQLite (tiktok_ec.db) instead of DATABASE_URL from .env",
    )
    args = parser.parse_args()

    if args.sqlite:
        os.environ["DATABASE_URL"] = "sqlite:///./tiktok_ec.db"

    if not args.csv.exists():
        print(f"CSV not found: {args.csv}")
        sys.exit(1)

    from app.core.database import SessionLocal, init_db
    from app.services.wp_csv_import import import_wp_products_csv

    init_db()
    db = SessionLocal()
    try:
        stats = import_wp_products_csv(db, args.csv)
        print(
            f"Done. rows={stats.total_rows} "
            f"imported={stats.imported} updated={stats.updated} skipped={stats.skipped}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
