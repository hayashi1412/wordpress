"""WordPress MySQL から WooCommerce 商品を直接読み取り"""

from __future__ import annotations

import logging
from html import unescape
from typing import Any

from app.core.config import settings
from app.services.feed_mapper import RawProduct, normalize_product_description
from app.utils.mysql_conn import parse_mysql_url
from app.utils.unicode_debug import log_unicode_sample

logger = logging.getLogger(__name__)

try:
    import pymysql
    import pymysql.cursors
except ImportError:  # pragma: no cover
    pymysql = None  # type: ignore[assignment]

VIDEO_META_KEYS = (
    "video_url",
    "_video_url",
    "product_video",
    "_product_video",
)


def _parse_price(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(float(str(value).replace(",", "")))
    except (ValueError, TypeError):
        return None


class WordPressMySQLClient:
    """WooCommerce の wp_posts / wp_postmeta を読み取り専用で参照"""

    def __init__(
        self,
        database_url: str,
        table_prefix: str = "wp_",
    ):
        if pymysql is None:
            raise RuntimeError("pymysql is not installed. Run: pip install pymysql")
        self.table_prefix = table_prefix
        self._conn_params = self._parse_database_url(database_url)

    @staticmethod
    def _parse_database_url(url: str) -> dict[str, Any]:
        return parse_mysql_url(url)

    def _connect(self):
        return pymysql.connect(**self._conn_params)

    def _table(self, name: str) -> str:
        return f"{self.table_prefix}{name}"

    def fetch_all_products(self) -> list[RawProduct]:
        posts = self._table("posts")
        postmeta = self._table("postmeta")
        term_relationships = self._table("term_relationships")
        term_taxonomy = self._table("term_taxonomy")
        terms = self._table("terms")

        sql = f"""
            SELECT
                p.ID AS id,
                p.post_title AS name,
                p.post_content AS description,
                p.post_excerpt AS short_description,
                p.post_status AS status,
                p.post_author AS post_author,
                MAX(CASE WHEN pm.meta_key = '_price' THEN pm.meta_value END) AS price,
                MAX(CASE WHEN pm.meta_key = '_regular_price' THEN pm.meta_value END) AS regular_price,
                MAX(CASE WHEN pm.meta_key = '_sale_price' THEN pm.meta_value END) AS sale_price,
                MAX(CASE WHEN pm.meta_key = '_stock_status' THEN pm.meta_value END) AS stock_status,
                MAX(CASE WHEN pm.meta_key = '_thumbnail_id' THEN pm.meta_value END) AS thumbnail_id
            FROM {posts} p
            LEFT JOIN {postmeta} pm ON pm.post_id = p.ID
            WHERE p.post_type = 'product'
              AND p.post_status = 'publish'
            GROUP BY p.ID, p.post_title, p.post_content, p.post_excerpt, p.post_status, p.post_author
            ORDER BY p.ID DESC
        """

        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute(sql)
                rows = cur.fetchall()

                cur.execute(
                    f"""
                    SELECT post_id, meta_key, meta_value
                    FROM {postmeta}
                    WHERE meta_key IN ({",".join(["%s"] * len(VIDEO_META_KEYS))})
                    """,
                    VIDEO_META_KEYS,
                )
                video_meta: dict[int, str] = {}
                for row in cur.fetchall():
                    pid = int(row["post_id"])
                    val = str(row["meta_value"] or "").strip()
                    if val.startswith("http"):
                        video_meta[pid] = val

                cur.execute(
                    f"""
                    SELECT tr.object_id AS product_id, t.name AS term_name, tt.taxonomy
                    FROM {term_relationships} tr
                    JOIN {term_taxonomy} tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
                    JOIN {terms} t ON t.term_id = tt.term_id
                    WHERE tt.taxonomy IN ('product_cat', 'product_tag')
                    """
                )
                cats: dict[int, list[str]] = {}
                tags: dict[int, list[str]] = {}
                for row in cur.fetchall():
                    pid = int(row["product_id"])
                    name = row["term_name"]
                    if row["taxonomy"] == "product_cat":
                        cats.setdefault(pid, []).append(name)
                    else:
                        tags.setdefault(pid, []).append(name)

                thumbnail_ids = [int(r["thumbnail_id"]) for r in rows if r.get("thumbnail_id")]
                image_map = self._fetch_attachment_urls(cur, posts, thumbnail_ids)

        items: list[RawProduct] = []
        for row in rows:
            raw = self._row_to_raw(row, image_map, video_meta, cats, tags)
            if raw:
                items.append(raw)

        if items:
            log_unicode_sample(
                "mysql_fetch",
                items[0].name,
                product_id=items[0].id,
            )

        logger.info("WordPress MySQL: fetched %d products", len(items))
        return items

    def fetch_product(self, product_id: int) -> RawProduct | None:
        for item in self.fetch_all_products():
            if item.id == product_id:
                return item
        return None

    def _fetch_attachment_urls(self, cur, posts_table: str, ids: list[int]) -> dict[int, str]:
        if not ids:
            return {}
        placeholders = ",".join(["%s"] * len(ids))
        cur.execute(
            f"SELECT ID, guid FROM {posts_table} WHERE ID IN ({placeholders})",
            ids,
        )
        return {int(r["ID"]): r["guid"] for r in cur.fetchall() if r.get("guid")}

    def _row_to_raw(
        self,
        row: dict,
        image_map: dict[int, str],
        video_meta: dict[int, str],
        cats: dict[int, list[str]],
        tags: dict[int, list[str]],
    ) -> RawProduct | None:
        if row.get("status") != "publish":
            return None

        price = _parse_price(row.get("price"))
        if price is None:
            price = _parse_price(row.get("sale_price")) or _parse_price(row.get("regular_price"))
        if price is None or price <= 0:
            return None

        name = unescape((row.get("name") or "").strip())
        if not name:
            return None

        pid = int(row["id"])
        thumb_id = row.get("thumbnail_id")
        image_url = image_map.get(int(thumb_id)) if thumb_id else None
        post_author = int(row["post_author"]) if row.get("post_author") else None
        shop_id = post_author if post_author and post_author > 0 else settings.DEFAULT_SHOP_ID
        shop_name = None
        stock_status = (row.get("stock_status") or "instock").lower()

        return RawProduct(
            id=pid,
            name=name,
            price=price,
            shop_id=shop_id,
            shop_name=shop_name,
            description=normalize_product_description(row.get("description")),
            short_description=normalize_product_description(row.get("short_description")),
            image_url=image_url,
            video_url=video_meta.get(pid),
            categories=", ".join(cats.get(pid, [])) or None,
            tags=", ".join(tags.get(pid, [])) or None,
            in_stock=stock_status in ("instock", "onbackorder"),
            is_published=True,
        )
