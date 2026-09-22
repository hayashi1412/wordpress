"""商品カタログ統合サービス（WooCommerce REST / MySQL / ローカル DB）"""

from __future__ import annotations

import logging
import random
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Literal

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.product import Product
from app.schemas.feed import CategoryItem, FeedProduct, FeedProductList, ShopItem, TagItem
from app.services.feed_mapper import (
    RawProduct,
    build_categories,
    build_shops,
    build_tags,
    filter_products,
    is_listable_product,
    is_own_listing,
    raw_to_feed,
    sort_recommended,
)
from app.services.woocommerce_client import WooCommerceClient, create_woocommerce_client
from app.services.wordpress_shop_client import (
    fetch_wordpress_shop_profile,
    fetch_wordpress_user_avatar,
    fetch_wordpress_user_by_id,
    resolve_shop_store_name,
)
from app.services.wp_mysql_client import WordPressMySQLClient

logger = logging.getLogger(__name__)

ProductSource = Literal["woocommerce", "mysql", "local"]


class ProductCatalogService:
    def __init__(self) -> None:
        self._cache: dict[str, tuple[float, list[RawProduct]]] = {}
        self._product_cache: dict[int, tuple[float, FeedProduct]] = {}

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
        self._product_cache.clear()

    def _product_cache_get(self, product_id: int) -> FeedProduct | None:
        entry = self._product_cache.get(product_id)
        if not entry:
            return None
        expires_at, data = entry
        if time.time() > expires_at:
            del self._product_cache[product_id]
            return None
        return data

    def _product_cache_set(self, product_id: int, data: FeedProduct) -> None:
        self._product_cache[product_id] = (
            time.time() + settings.PRODUCT_CACHE_TTL_SECONDS,
            data,
        )

    def _load_all(self, db: Session | None) -> list[RawProduct]:
        source = self.get_source()
        cache_key = f"all:{source}"
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached

        items: list[RawProduct] = []
        try:
            if source == "woocommerce":
                client = create_woocommerce_client()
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
            if db is not None and not items:
                items = self._load_from_local_db(db)

        if not items:
            return []

        self._enrich_shop_meta(items)
        self._cache_set(cache_key, items)
        return items

    @staticmethod
    def _enrich_shop_meta(items: list[RawProduct]) -> None:
        """shop_name / shop_logo_url を WordPress から補完する。"""
        shop_ids = {p.shop_id for p in items if p.is_published}
        if not shop_ids:
            return

        names: dict[int, str] = {}
        logos: dict[int, str] = {}

        def _fetch_shop(shop_id: int) -> tuple[int, str | None, str | None]:
            profile = fetch_wordpress_shop_profile(shop_id)
            name: str | None = None
            logo: str | None = None
            if profile:
                name = profile[0] or None
                logo = profile[1] or None
            if not name:
                name = resolve_shop_store_name(shop_id)
            return shop_id, name, logo

        workers = min(16, max(1, len(shop_ids)))
        with ThreadPoolExecutor(max_workers=workers) as executor:
            futures = [executor.submit(_fetch_shop, shop_id) for shop_id in sorted(shop_ids)]
            for future in as_completed(futures):
                try:
                    shop_id, name, logo = future.result()
                except Exception:
                    logger.exception("Failed to enrich shop meta")
                    continue
                if name:
                    names[shop_id] = name
                if logo:
                    logos[shop_id] = logo

        for product in items:
            if not (product.shop_name or "").strip() and product.shop_id in names:
                product.shop_name = names[product.shop_id]
            if not (product.shop_logo_url or "").strip() and product.shop_id in logos:
                product.shop_logo_url = logos[product.shop_id]

    @staticmethod
    def _parse_image_urls(value: str | None) -> list[str] | None:
        if not value:
            return None
        urls: list[str] = []
        for part in value.replace("\n", ",").split(","):
            url = part.strip()
            if url and url not in urls:
                urls.append(url)
        return urls or None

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
                    shop_id=settings.DEFAULT_SHOP_ID,
                    shop_name=None,
                    description=p.description,
                    short_description=p.short_description,
                    image_url=p.thumbnail_url,
                    image_urls=ProductCatalogService._parse_image_urls(p.image_urls),
                    video_url=p.video_url,
                    categories=p.categories,
                    tags=p.tags,
                    in_stock=p.in_stock,
                    is_published=p.is_published,
                )
            )
        return items

    def _ordered_products(
        self,
        filtered: list[RawProduct],
        *,
        shuffle: bool,
        sort: str | None,
        category: str | None,
        q: str | None,
        tag: str | None,
        shop_id: int | None,
        following_shop_ids: list[int] | None = None,
    ) -> list[RawProduct]:
        """フィルタ後リストの並び順を固定（shuffle 時のページング重複を防ぐ）。"""
        following_key = (
            ",".join(str(i) for i in sorted(following_shop_ids))
            if following_shop_ids
            else ""
        )
        if shuffle:
            order_key = (
                f"order:shuffle:{q or ''}:{category or ''}:{tag or ''}:"
                f"{shop_id or ''}:{following_key}"
            )
            cached = self._cache_get(order_key)
            if cached is not None:
                return cached
            ordered = list(filtered)
            random.shuffle(ordered)
            self._cache_set(order_key, ordered)
            return ordered
        if sort == "recommended":
            order_key = (
                f"order:recommended:{q or ''}:{category or ''}:{tag or ''}:"
                f"{shop_id or ''}:{following_key}"
            )
            cached = self._cache_get(order_key)
            if cached is not None:
                return cached
            ordered = sort_recommended(filtered)
            self._cache_set(order_key, ordered)
            return ordered
        return filtered

    def list_products(
        self,
        db: Session | None,
        skip: int = 0,
        limit: int = 30,
        category: str | None = None,
        q: str | None = None,
        tag: str | None = None,
        shop_id: int | None = None,
        shuffle: bool = False,
        sort: str | None = None,
        following_shop_ids: list[int] | None = None,
    ) -> FeedProductList:
        if (
            shop_id
            and shop_id > 0
            and not q
            and not category
            and not tag
            and not following_shop_ids
        ):
            return self.list_products_by_shop(
                db,
                shop_id,
                skip=skip,
                limit=limit,
                shuffle=shuffle,
                sort=sort,
            )

        all_items = self._load_all(db)
        filtered = filter_products(
            all_items,
            q=q,
            category=category,
            tag=tag,
            shop_id=shop_id,
            shop_ids=following_shop_ids,
        )
        ordered = self._ordered_products(
            filtered,
            shuffle=shuffle,
            sort=sort,
            category=category,
            q=q,
            tag=tag,
            shop_id=shop_id,
            following_shop_ids=following_shop_ids,
        )
        page = ordered[skip : skip + limit]
        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""
        return FeedProductList(
            items=[raw_to_feed(p, default_video) for p in page],
            total=len(ordered),
        )

    def list_products_by_shop(
        self,
        db: Session | None,
        shop_id: int,
        *,
        skip: int = 0,
        limit: int = 60,
        shuffle: bool = False,
        sort: str | None = None,
    ) -> FeedProductList:
        """出品者 ID で商品を絞り込む（全件ロードを避ける）"""
        if shop_id <= 0:
            return FeedProductList(items=[], total=0)

        source = self.get_source()
        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""

        if source == "woocommerce" and settings.woocommerce_configured:
            cache_key = f"vendor:{shop_id}"
            cached = self._cache_get(cache_key)
            if cached is None:
                client = create_woocommerce_client()
                cached = client.fetch_products_by_vendor(
                    shop_id,
                    per_page=100,
                    max_pages=2,
                )
                self._enrich_shop_meta(cached)
                self._cache_set(cache_key, cached)
            published = [p for p in cached if is_listable_product(p)]
            ordered = self._ordered_products(
                published,
                shuffle=shuffle,
                sort=sort,
                category=None,
                q=None,
                tag=None,
                shop_id=shop_id,
                following_shop_ids=None,
            )
            page = ordered[skip : skip + limit]
            return FeedProductList(
                items=[raw_to_feed(p, default_video) for p in page],
                total=len(ordered),
            )

        all_items = self._load_all(db)
        filtered = filter_products(all_items, shop_id=shop_id)
        ordered = self._ordered_products(
            filtered,
            shuffle=shuffle,
            sort=sort,
            category=None,
            q=None,
            tag=None,
            shop_id=shop_id,
            following_shop_ids=None,
        )
        page = ordered[skip : skip + limit]
        return FeedProductList(
            items=[raw_to_feed(p, default_video) for p in page],
            total=len(ordered),
        )

    def list_my_listings(
        self,
        db: Session | None,
        shop_id: int,
        *,
        skip: int = 0,
        limit: int = 60,
    ) -> FeedProductList:
        """マイページ出品タブ用（下書きを含む）"""
        if shop_id <= 0:
            return FeedProductList(items=[], total=0)

        source = self.get_source()
        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""

        if source == "woocommerce" and settings.woocommerce_configured:
            cache_key = f"vendor_listings:{shop_id}"
            cached = self._cache_get(cache_key)
            if cached is None:
                client = create_woocommerce_client()
                cached = client.fetch_my_listings_by_vendor(
                    shop_id,
                    per_page=100,
                    max_pages=5,
                )
                self._enrich_shop_meta(cached)
                self._cache_set(cache_key, cached)
            owned = [p for p in cached if is_own_listing(p)]
            page = owned[skip : skip + limit]
            return FeedProductList(
                items=[raw_to_feed(p, default_video) for p in page],
                total=len(owned),
            )

        all_items = self._load_all(db)
        owned = [p for p in all_items if p.shop_id == shop_id and is_own_listing(p)]
        owned.sort(key=lambda p: p.id, reverse=True)
        page = owned[skip : skip + limit]
        return FeedProductList(
            items=[raw_to_feed(p, default_video) for p in page],
            total=len(owned),
        )

    def count_listings_by_shop(self, db: Session | None, shop_id: int) -> int:
        if shop_id <= 0:
            return 0
        if self.get_source() == "woocommerce" and settings.woocommerce_configured:
            cache_key = f"vendor_listings:{shop_id}"
            cached = self._cache_get(cache_key)
            if cached is not None:
                return len([p for p in cached if is_own_listing(p)])
            client = create_woocommerce_client()
            cached = client.fetch_my_listings_by_vendor(shop_id)
            return len([p for p in cached if is_own_listing(p)])
        all_items = self._load_all(db)
        return sum(1 for p in all_items if p.shop_id == shop_id and is_own_listing(p))

    def get_product(self, db: Session | None, product_id: int) -> FeedProduct | None:
        cached_product = self._product_cache_get(product_id)
        if cached_product is not None:
            return cached_product

        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""
        source = self.get_source()
        cache_key = f"all:{source}"
        all_cached = self._cache_get(cache_key)
        if all_cached is not None:
            for raw in all_cached:
                if raw.id == product_id and is_listable_product(raw):
                    product = raw_to_feed(
                        raw,
                        default_video,
                        truncate_description=False,
                    )
                    self._product_cache_set(product_id, product)
                    return product

        if source == "woocommerce" and settings.woocommerce_configured:
            client = create_woocommerce_client()
            raw = client.fetch_product(product_id)
            if raw:
                self._enrich_shop_meta([raw])
                product = raw_to_feed(
                    raw,
                    default_video,
                    truncate_description=False,
                )
                self._product_cache_set(product_id, product)
                return product
        elif source == "mysql" and settings.wp_mysql_configured:
            client = WordPressMySQLClient(
                settings.WP_DATABASE_URL,
                settings.WP_TABLE_PREFIX,
            )
            raw = client.fetch_product(product_id)
            if raw:
                self._enrich_shop_meta([raw])
                product = raw_to_feed(
                    raw,
                    default_video,
                    truncate_description=False,
                )
                self._product_cache_set(product_id, product)
                return product

        all_items = self._load_all(db)
        for raw in all_items:
            if raw.id == product_id:
                product = raw_to_feed(
                    raw,
                    default_video,
                    truncate_description=False,
                )
                self._product_cache_set(product_id, product)
                return product

        return None

    @staticmethod
    def _related_score(source: RawProduct, candidate: RawProduct) -> int:
        score = 0
        src_primary = (source.primary_category or "").strip()
        cand_primary = (candidate.primary_category or "").strip()
        if src_primary and cand_primary and src_primary == cand_primary:
            score += 10

        src_cats = {c.strip() for c in (source.categories or "").split(",") if c.strip()}
        cand_cats = {c.strip() for c in (candidate.categories or "").split(",") if c.strip()}
        if src_cats & cand_cats:
            score += 6

        if source.shop_id > 0 and source.shop_id == candidate.shop_id:
            score += 4

        src_tags = {t.strip().lower() for t in (source.tags or "").split(",") if t.strip()}
        cand_tags = {t.strip().lower() for t in (candidate.tags or "").split(",") if t.strip()}
        score += len(src_tags & cand_tags) * 2

        return score

    def _find_raw_product(self, db: Session | None, product_id: int) -> RawProduct | None:
        source = self.get_source()
        if source == "woocommerce" and settings.woocommerce_configured:
            client = create_woocommerce_client()
            raw = client.fetch_product(product_id)
            if raw:
                self._enrich_shop_meta([raw])
                return raw
        elif source == "mysql" and settings.wp_mysql_configured:
            client = WordPressMySQLClient(
                settings.WP_DATABASE_URL,
                settings.WP_TABLE_PREFIX,
            )
            raw = client.fetch_product(product_id)
            if raw:
                self._enrich_shop_meta([raw])
                return raw

        for raw in self._load_all(db):
            if raw.id == product_id:
                return raw
        return None

    def list_related_products(
        self,
        db: Session | None,
        product_id: int,
        *,
        limit: int = 12,
    ) -> FeedProductList:
        """類似・おすすめ商品（同一カテゴリ・同一ショップ・タグ一致を優先）"""
        if product_id < 1:
            return FeedProductList(items=[], total=0)

        limit = max(1, min(limit, 24))
        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""
        source_raw = self._find_raw_product(db, product_id)
        all_items = self._load_all(db)
        candidates = [
            p
            for p in all_items
            if p.id != product_id and is_listable_product(p)
        ]

        if not candidates:
            return FeedProductList(items=[], total=0)

        if source_raw is None:
            ordered = sort_recommended(candidates)[:limit]
            return FeedProductList(
                items=[raw_to_feed(p, default_video) for p in ordered],
                total=len(candidates),
            )

        grouped: dict[int, list[RawProduct]] = {}
        for candidate in candidates:
            score = self._related_score(source_raw, candidate)
            grouped.setdefault(score, []).append(candidate)

        ordered: list[RawProduct] = []
        for score in sorted(grouped.keys(), reverse=True):
            ordered.extend(sort_recommended(grouped[score]))

        page = ordered[:limit]
        return FeedProductList(
            items=[raw_to_feed(p, default_video) for p in page],
            total=len(ordered),
        )

    def get_products_by_ids(
        self, db: Session | None, product_ids: list[int]
    ) -> list[FeedProduct]:
        """ID 一覧から商品を一括取得（いいね一覧等の N+1 回避）"""
        if not product_ids:
            return []
        id_set = set(product_ids)
        default_video = settings.DEFAULT_SAMPLE_VIDEO_URL or ""
        by_id = {
            raw.id: raw_to_feed(raw, default_video)
            for raw in self._load_all(db)
            if raw.id in id_set and is_listable_product(raw)
        }
        return [by_id[pid] for pid in product_ids if pid in by_id]

    def list_categories(self, db: Session | None) -> list[CategoryItem]:
        all_items = self._load_all(db)
        return build_categories(all_items)

    def list_tags(self, db: Session | None, limit: int = 24) -> list[TagItem]:
        all_items = self._load_all(db)
        return build_tags(all_items, limit=limit)

    def list_shops(self, db: Session | None) -> list[ShopItem]:
        all_items = self._load_all(db)
        return build_shops(all_items)

    @staticmethod
    def _shop_image_url(shop_id: int) -> str | None:
        """WordPress の店舗ロゴ / プロフィール画像"""
        profile = fetch_wordpress_shop_profile(shop_id)
        if profile and profile[1]:
            return profile[1]
        return fetch_wordpress_user_avatar(shop_id)

    def get_shop(self, db: Session | None, shop_id: int) -> ShopItem | None:
        """
        ショップ情報を取得する。
        1. WooCommerce / MySQL / ローカル DB から読み込んだ商品を集計
        2. 見つからなければ WooCommerce customer meta の店舗名を参照
        3. 既定ショップ ID の場合は DEFAULT_SHOP_NAME でフォールバック
        """
        all_items = self._load_all(db)

        for shop in build_shops(all_items):
            if shop.id == shop_id:
                name = shop.name
                if shop.name == f"Shop {shop_id}" or not (shop.name or "").strip():
                    resolved = resolve_shop_store_name(shop_id)
                    if resolved:
                        name = resolved
                return ShopItem(
                    id=shop_id,
                    name=name,
                    product_count=shop.product_count,
                    image_url=self._shop_image_url(shop_id),
                )

        published = [p for p in all_items if p.is_published and p.shop_id == shop_id]
        if published:
            name = (published[0].shop_name or "").strip() or resolve_shop_store_name(
                shop_id
            ) or f"Shop {shop_id}"
            logo_from_products = next(
                (p.shop_logo_url for p in published if p.shop_logo_url),
                None,
            )
            return ShopItem(
                id=shop_id,
                name=name,
                product_count=len(published),
                image_url=self._shop_image_url(shop_id) or logo_from_products,
            )

        name = resolve_shop_store_name(shop_id)
        if name:
            count = len([p for p in all_items if p.is_published and p.shop_id == shop_id])
            return ShopItem(
                id=shop_id,
                name=name,
                product_count=count,
                image_url=self._shop_image_url(shop_id),
            )

        wp_user = fetch_wordpress_user_by_id(shop_id)
        if wp_user:
            display = str(wp_user.get("display_name") or "").strip()
            nicename = str(wp_user.get("user_nicename") or "").strip()
            shop_name = display or nicename or f"Shop {shop_id}"
            count = len([p for p in all_items if p.is_published and p.shop_id == shop_id])
            return ShopItem(
                id=shop_id,
                name=shop_name,
                product_count=count,
                image_url=self._shop_image_url(shop_id),
            )

        return None


catalog = ProductCatalogService()
