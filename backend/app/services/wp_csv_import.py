import csv
import re
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import Session

from app.models.product import Product

HTML_TAG_RE = re.compile(r"<[^>]+>")


@dataclass
class ImportStats:
    total_rows: int = 0
    imported: int = 0
    updated: int = 0
    skipped: int = 0


def strip_html(text: str | None) -> str | None:
    if not text:
        return None
    cleaned = HTML_TAG_RE.sub("", text).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned or None


def parse_price(value: str | None) -> int | None:
    if not value or not str(value).strip():
        return None
    try:
        return int(float(str(value).replace(",", "").strip()))
    except ValueError:
        return None


def first_image(urls: str | None) -> str | None:
    if not urls or not urls.strip():
        return None
    return urls.split(",")[0].strip() or None


def should_import_row(row: dict[str, str]) -> bool:
    if row.get("公開済み", "").strip() != "1":
        return False
    if row.get("カタログでの表示", "").strip() == "hidden":
        return False

    product_type = row.get("タイプ", "").strip().lower()
    if "virtual" in product_type and "simple" not in product_type:
        return False

    price = parse_price(row.get("セール価格")) or parse_price(row.get("標準価格"))
    if price is None or price <= 0:
        return False

    name = row.get("名前", "").strip()
    if not name:
        return False

    return True


def row_to_product(row: dict[str, str], existing: Product | None = None) -> Product:
    sale = parse_price(row.get("セール価格"))
    regular = parse_price(row.get("標準価格"))
    price = sale if sale else regular
    assert price is not None

    stock_raw = row.get("在庫", "").strip()
    stock_qty = parse_price(row.get("在庫量")) or parse_price(stock_raw)
    in_stock = stock_raw == "1" or (stock_qty is not None and stock_qty > 0)

    images = row.get("画像", "").strip() or None
    short_desc = strip_html(row.get("簡単な説明"))
    desc = strip_html(row.get("説明")) or short_desc

    data = {
        "wp_id": int(row["ID"]),
        "sku": row.get("SKU", "").strip() or None,
        "product_type": row.get("タイプ", "").strip() or None,
        "title": row["名前"].strip(),
        "short_description": short_desc,
        "description": desc,
        "price": price,
        "sale_price": sale,
        "regular_price": regular,
        "categories": row.get("カテゴリー", "").strip() or None,
        "tags": row.get("タグ", "").strip() or None,
        "stock_quantity": int(stock_qty) if stock_qty is not None else None,
        "in_stock": in_stock,
        "is_published": True,
        "thumbnail_url": first_image(images),
        "image_urls": images,
    }

    if existing:
        for key, value in data.items():
            setattr(existing, key, value)
        return existing

    return Product(**data)


def import_wp_products_csv(db: Session, csv_path: Path) -> ImportStats:
    stats = ImportStats()

    with csv_path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            stats.total_rows += 1
            if not should_import_row(row):
                stats.skipped += 1
                continue

            wp_id = int(row["ID"])
            existing = db.query(Product).filter(Product.wp_id == wp_id).first()
            if existing:
                row_to_product(row, existing)
                stats.updated += 1
            else:
                db.add(row_to_product(row))
                stats.imported += 1

    db.commit()
    return stats
