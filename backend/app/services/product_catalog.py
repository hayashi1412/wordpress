"""商品カタログ統合サービス（WooCommerce REST / MySQL / ローカル DB）"""

from __future__ import annotations

import logging
import time
from typing import Literal

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.product import Product
from app.schemas.feed import CategoryItem, FeedProduct, FeedProductList
from app.services.feed_mapper import (
    RawProduct,
    build_categories,
    filter_products,
    raw_to_feed,
)
from app.services.woocommerce_client import WooCommerceClient
from app.services.wp_mysql_client import WordPressMySQLClient

logger = logging.getLogger(__name__)

ProductSource = Literal["woocommerce", "mysql", "local"]


class ProductCatalogService:
    def __init__(self) -> None:
        self._cache: dict[str, tuple[float, list[RawProduct]]] = {}

    def get_source(self) -> ProductSource:
        mode = settings.PRODUCT_SOURCE.lower()
        if mode == "woocommerce" and settings.woocommerce_configured:
            return "woocommerce"
        if mode == "mysql" and settings.wp_mysql_configured:
            return "mysql"
        if mode == "local":
            return "local"
        if mode == "auto":
            if settings.woocommerce_configured:
                return "woocommerce"
            if settings.wp_mysql_configured:
                return "mysql"
            return "local"
        if settings.woocommerce_configured:
            return "woocommerce"
        if settings.wp_mysql_configured:
            return "mysql"
        return "local"

    def _cache_get(self, key: str) -> list[RawProduct] | None:
        entry = self._cache.get(key)
        if not entry:
            return None
        expires_at, data = entry
        if time.time() > expires_at:
            del self._cache[key]
            return None
        return data

    def _cache_set(self, key: str, data: list[RawProduct]) -> None:
        self._cache[key] = (time.time() + settings.PRODUCT_CACHE_TTL_SECONDS, data)

    def invalidate_cache(self) -> None:
        self._cache.clear()

    def _load_all(self, db: Session | None) -> list[RawProduct]:
        source = self.get_source()
        cache_key = f"all:{source}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached

        items: list[RawProduct] = []
        try:
            if source == "woocommerce":
                client = WooCommerceClient(
                    settings.WOOCOMMERCE_URL,
                    settings.WOOCOMMERCE_CONSUMER_KEY,
                    settings.WOOCOMMERCE_CONSUMER_SECRET,
                    verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
                )
                items = client.fetch_all_products()
            elif source == "mysql":
                client = WordPressMySQLClient(
                    settings.WP_DATABASE_URL,
                    settings.WP_TABLE_PREFIX,
                )
                items = client.fetch_all_products()
            elif db is not None:
                items = self._load_from_local_db(db)
        except Exception:
            logger.exception("Failed to load products from %s, falling back to local DB", source)
            if db is not None:
                items = self._load_from_local_db(db)

        self._cache_set(cache_key, items)
        return items

    @staticmethod
    def _load_from_local_db(db: Session) -> list[RawProduct]:
        rows = (
            db.query(Product)
            .filter(Product.is_published.is_(True))
            .order_by(Product.id.desc())
            .all()
        )
        items: list[RawProduct] = []
        for p in rows:
            items.append(
                RawProduct(
                    id=p.wp_id or p.id,
                    name=p.title,
                    price=p.price,
                    description=p.description,
                    short_description=p.short_description,
                    image_url=p.thumbnail_url,
                    video_url=p.video_url,
                    categories=p.categories,
                    tags=p.tags,
                    in_stock=p.in_stock,
                    is_published=p.is_published,
                )
            )
        return items

    def list_products(
        self,
        db: Session | None,
        skip: int = 0,
        limit: int = 30,
        category: str | None = None,
        q: str | None = None,
    ) -> FeedProductList:
        all_items = self._load_all(db)
        filtered = filter_products(all_items, q=q, category=category)
        page = filtered[skip : skip + limit]
        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""
        return FeedProductList(
            items=[raw_to_feed(p, default_video) for p in page],
            total=len(filtered),
        )

    def get_product(self, db: Session | None, product_id: int) -> FeedProduct | None:
        all_items = self._load_all(db)
        for raw in all_items:
            if raw.id == product_id:
                return raw_to_feed(raw, settings.DEFAULT_SAMPLE_VIDEO_URL or "")
        return None

    def list_categories(self, db: Session | None) -> list[CategoryItem]:
        all_items = self._load_all(db)
        return build_categories(all_items)


catalog = ProductCatalogService()
