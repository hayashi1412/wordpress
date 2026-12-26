"""WooCommerce REST API クライアント"""

from __future__ import annotations

import logging
import re
from html import unescape
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.services.feed_mapper import RawProduct, normalize_product_description, pick_leaf_category_display
from app.services.shop_mapper import extract_shop_id_from_meta, extract_shop_name_from_meta
from app.utils.http_debug import log_http_response, parse_error_message
from app.utils.unicode_debug import log_unicode_sample

logger = logging.getLogger(__name__)

_WC_CLIENTS: dict[tuple[str, str, str, bool, float], httpx.Client] = {}


def create_woocommerce_client(
    *,
    timeout: float | None = None,
) -> WooCommerceClient:
    """settings から WooCommerceClient を生成する。"""
    from app.core.config import settings

    return WooCommerceClient(
        settings.WOOCOMMERCE_URL,
        settings.WOOCOMMERCE_CONSUMER_KEY,
        settings.WOOCOMMERCE_CONSUMER_SECRET,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
        timeout=timeout if timeout is not None else settings.WOOCOMMERCE_TIMEOUT_SECONDS,
    )


def _shared_wc_client(
    base_url: str,
    consumer_key: str,
    consumer_secret: str,
    *,
    verify_ssl: bool,
    timeout: float,
) -> httpx.Client:
    key = (base_url.rstrip("/"), consumer_key, consumer_secret, verify_ssl, timeout)
    client = _WC_CLIENTS.get(key)
    if client is None or client.is_closed:
        client = httpx.Client(
            timeout=timeout,
            verify=verify_ssl,
            limits=httpx.Limits(max_keepalive_connections=8, max_connections=16),
        )
        _WC_CLIENTS[key] = client
    return client

VIDEO_META_KEYS = (
    "video_url",
    "_video_url",
    "product_video",
    "_product_video",
    "woo_product_video",
    "_woo_product_video",
)
VIDEO_URL_RE = re.compile(r"https?://[^\s\"'<>]+\.(?:mp4|webm|mov|m3u8)", re.I)


def _parse_price(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(float(str(value).replace(",", "")))
    except (ValueError, TypeError):
        return None


def _meta_value(meta_data: list[dict], *keys: str) -> str | None:
    key_set = {k.lower() for k in keys}
    for item in meta_data or []:
        key = str(item.get("key", "")).lower()
        if key in key_set:
            val = item.get("value")
            if val is not None and str(val).strip():
                return str(val).strip()
    return None


def _extract_video_url(data: dict) -> str | None:
    meta = data.get("meta_data") or []
    for key in VIDEO_META_KEYS:
        val = _meta_value(meta, key)
        if val and val.startswith("http"):
            return val

    for field in ("description", "short_description"):
        html = _wc_html_field(data.get(field)) or ""
        match = VIDEO_URL_RE.search(html)
        if match:
            return match.group(0)

    return None


def _wc_html_field(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, dict):
        text = value.get("rendered") or value.get("raw")
        return str(text) if text else None
    text = str(value).strip()
    return text or None


SHIPPING_FEE_META_KEY = "_nevers_shipping_fee"


def _parse_shipping_fee(meta_data: list[dict]) -> int:
    raw = _meta_value(meta_data, SHIPPING_FEE_META_KEY)
    if raw is None:
        return 0
    try:
        return max(int(float(str(raw).replace(",", ""))), 0)
    except (ValueError, TypeError):
        return 0


def _wc_product_to_raw(data: dict) -> RawProduct | None:
    if data.get("status") != "publish":
        return None
    if data.get("catalog_visibility") == "hidden":
        return None

    return _wc_product_to_raw_core(data, is_published=True)


def _wc_product_to_raw_listing(data: dict) -> RawProduct | None:
    """マイページ出品一覧用（下書きを含む）"""
    status = (data.get("status") or "").strip().lower()
    if status in ("trash", "auto-draft"):
        return None
    return _wc_product_to_raw_core(data, is_published=(status == "publish"))


def _wc_product_to_raw_core(data: dict, *, is_published: bool) -> RawProduct | None:
    if not is_published and data.get("catalog_visibility") == "hidden":
        return None

    price = _parse_price(data.get("price"))
    if price is None:
        price = _parse_price(data.get("sale_price")) or _parse_price(data.get("regular_price"))
    if price is None:
        price = 0
    if is_published and price <= 0:
        return None

    name = unescape((data.get("name") or "").strip())
    if not name:
        if not is_published:
            name = "無題の下書き"
        else:
            return None

    images = data.get("images") or []
    image_urls = [
        str(img["src"]).strip()
        for img in images
        if isinstance(img, dict) and img.get("src")
    ]
    image_url = image_urls[0] if image_urls else None

    wc_categories = [c for c in data.get("categories") or [] if c.get("name")]
    categories = ", ".join(c["name"] for c in wc_categories)
    primary_category = pick_leaf_category_display(wc_categories)
    tags = ", ".join(t["name"] for t in data.get("tags") or [] if t.get("name"))

    stock_status = (data.get("stock_status") or "instock").lower()
    in_stock = stock_status in ("instock", "onbackorder")
    meta = data.get("meta_data") or []
    author_raw = data.get("post_author") or data.get("author")
    author_id: int | None = None
    if isinstance(author_raw, dict):
        try:
            author_id = int(author_raw.get("id"))
        except (TypeError, ValueError):
            author_id = None
    else:
        try:
            author_id = int(author_raw) if author_raw else None
        except (TypeError, ValueError):
            author_id = None
    shop_id = extract_shop_id_from_meta(meta, post_author=author_id)
    shop_name = extract_shop_name_from_meta(meta, fallback_id=shop_id)
    wc_status = (data.get("status") or "").strip().lower() or None
    shipping_fee = _parse_shipping_fee(meta)

    return RawProduct(
        id=int(data["id"]),
        name=name,
        price=price,
        shipping_fee=shipping_fee,
        shop_id=shop_id,
        shop_name=shop_name,
        description=normalize_product_description(_wc_html_field(data.get("description"))),
        short_description=normalize_product_description(
            _wc_html_field(data.get("short_description"))
        ),
        image_url=image_url,
        image_urls=image_urls or None,
        video_url=_extract_video_url(data),
        categories=categories or None,
        primary_category=primary_category,
        tags=tags or None,
        in_stock=in_stock,
        is_published=is_published,
        wc_status=wc_status,
    )


class WooCommerceClient:
    def __init__(
        self,
        base_url: str,
        consumer_key: str,
        consumer_secret: str,
        timeout: float = 30.0,
        verify_ssl: bool = True,
    ):
        self.base_url = base_url.rstrip("/")
        self.auth = (consumer_key, consumer_secret)
        self.timeout = timeout
        self.verify_ssl = verify_ssl

    def _http(self) -> httpx.Client:
        return _shared_wc_client(
            self.base_url,
            self.auth[0],
            self.auth[1],
            verify_ssl=self.verify_ssl,
            timeout=self.timeout,
        )

    def _get(self, path: str, params: dict | None = None) -> Any:
        url = f"{self.base_url}/wp-json/wc/v3{path}"
        response = self._http().get(url, params=params or {}, auth=self.auth)
        response.raise_for_status()
        response.encoding = "utf-8"
        return response.json()

    def _get_products_page(
        self, params: dict | None = None
    ) -> tuple[list[dict[str, Any]], int | None]:
        url = f"{self.base_url}/wp-json/wc/v3/products"
        response = self._http().get(url, params=params or {}, auth=self.auth)
        response.raise_for_status()
        response.encoding = "utf-8"
        data = response.json()
        rows = data if isinstance(data, list) else []
        total_raw = response.headers.get("X-WP-Total")
        try:
            total = int(total_raw) if total_raw is not None else None
        except (TypeError, ValueError):
            total = None
        return rows, total

    def count_vendor_products(self, vendor_id: int) -> int:
        return len(self.fetch_products_by_vendor(vendor_id))

    def fetch_products_by_vendor(
        self,
        vendor_id: int,
        *,
        per_page: int = 100,
        max_pages: int = 5,
    ) -> list[RawProduct]:
        """
        出品者の商品を取得する。
        ホストによって WC の meta_key 絞り込みが効かないため、
        新着順の数ページを走査して shop_id でフィルタする。
        """
        if vendor_id <= 0:
            return []

        seen: set[int] = set()
        items: list[RawProduct] = []
        empty_streak = 0

        for page in range(1, max_pages + 1):
            rows, _ = self._get_products_page(
                {
                    "page": page,
                    "per_page": per_page,
                    "status": "publish",
                    "orderby": "date",
                    "order": "desc",
                }
            )
            if not rows:
                break

            page_added = 0
            for row in rows:
                if not isinstance(row, dict):
                    continue
                raw = _wc_product_to_raw(row)
                if not raw or raw.id in seen:
                    continue
                if raw.shop_id != vendor_id:
                    continue
                seen.add(raw.id)
                items.append(raw)
                page_added += 1

            if page_added == 0:
                empty_streak += 1
                if empty_streak >= 2 and items:
                    break
            else:
                empty_streak = 0

            if len(rows) < per_page:
                break

        items.sort(key=lambda p: p.id, reverse=True)
        logger.info("WooCommerce: fetched %d products for vendor %s", len(items), vendor_id)
        return items

    def fetch_my_listings_by_vendor(
        self,
        vendor_id: int,
        *,
        per_page: int = 100,
        max_pages: int = 5,
    ) -> list[RawProduct]:
        """マイページ出品一覧用（下書きを含む）"""
        if vendor_id <= 0:
            return []

        seen: set[int] = set()
        items: list[RawProduct] = []
        empty_streak = 0

        for page in range(1, max_pages + 1):
            rows, _ = self._get_products_page(
                {
                    "page": page,
                    "per_page": per_page,
                    "status": "any",
                    "orderby": "date",
                    "order": "desc",
                }
            )
            if not rows:
                break

            page_added = 0
            for row in rows:
                if not isinstance(row, dict):
                    continue
                raw = _wc_product_to_raw_listing(row)
                if not raw or raw.id in seen:
                    continue
                if raw.shop_id != vendor_id:
                    continue
                seen.add(raw.id)
                items.append(raw)
                page_added += 1

            if page_added == 0:
                empty_streak += 1
                if empty_streak >= 2 and items:
                    break
            else:
                empty_streak = 0

            if len(rows) < per_page:
                break

        items.sort(key=lambda p: p.id, reverse=True)
        logger.info(
            "WooCommerce: fetched %d my-listing products for vendor %s",
            len(items),
            vendor_id,
        )
        return items

    def _post(self, path: str, payload: dict, *, log_label: str = "WooCommerce API") -> Any:
        url = f"{self.base_url}/wp-json/wc/v3{path}"
        logger.info("WooCommerce POST %s (%s)", url, log_label)
        print(f"[決済] WooCommerce POST 開始 ({log_label}): {url}", flush=True)

        try:
            response = self._http().post(url, json=payload, auth=self.auth)
        except httpx.TimeoutException as exc:
            logger.exception("WooCommerce POST timeout: %s", url)
            print(f"[出品デバッグ] WooCommerce タイムアウト: {exc}", flush=True)
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=f"WooCommerce への接続がタイムアウトしました: {exc}",
            ) from exc
        except httpx.RequestError as exc:
            logger.exception("WooCommerce POST network error: %s", url)
            print(f"[出品デバッグ] WooCommerce ネットワークエラー: {exc}", flush=True)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WooCommerce に接続できませんでした: {exc}",
            ) from exc

        log_http_response(
            log_label,
            response,
            request_url=url,
            extra={"payload_keys": list(payload.keys())[:8]},
        )

        if response.status_code >= 400:
            parsed = parse_error_message(response)
            detail = (
                f"WooCommerce への商品登録に失敗しました (HTTP {response.status_code}): {parsed}"
            )
            logger.error("WooCommerce POST failed: %s", detail)
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=detail)

        try:
            return response.json()
        except ValueError as exc:
            logger.error("WooCommerce invalid JSON: %s", response.text[:500])
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="WooCommerce から不正な JSON が返されました",
            ) from exc

    def create_product(
        self,
        name: str,
        price: int,
        description: str,
        *,
        images: list[dict[str, Any]] | None = None,
        image_url: str | None = None,
        image_id: int | None = None,
        video_url: str | None = None,
        video_media_id: int | None = None,
        vendor_user_id: int | None = None,
        category_id: int | None = None,
        tag_names: list[str] | None = None,
        status: str = "publish",
        shipping_fee: int = 0,
    ) -> dict:
        payload: dict[str, Any] = {
            "name": name,
            "type": "simple",
            "description": description,
            "short_description": description[:200] if len(description) > 200 else description,
            "status": status,
        }
        if price > 0:
            payload["regular_price"] = str(price)
        elif status == "draft":
            payload["regular_price"] = ""
        else:
            payload["regular_price"] = str(price)

        if images:
            payload["images"] = images
        elif image_id or image_url:
            image_entry: dict[str, Any] = {}
            if image_id:
                image_entry["id"] = image_id
            if image_url:
                image_entry["src"] = image_url
            payload["images"] = [image_entry]

        meta: list[dict[str, Any]] = []
        if vendor_user_id and vendor_user_id > 0:
            vendor_id = str(vendor_user_id)
            meta.extend(
                [
                    {"key": "_wcfm_product_author", "value": vendor_id},
                    {"key": "wcfm_product_author", "value": vendor_id},
                    {"key": "_shop_id", "value": vendor_id},
                    {"key": "shop_id", "value": vendor_id},
                ]
            )
        if video_url:
            meta.append({"key": "video_url", "value": video_url})
        if video_media_id:
            meta.append({"key": "_video_media_id", "value": str(video_media_id)})
        if shipping_fee > 0:
            meta.append({"key": SHIPPING_FEE_META_KEY, "value": str(shipping_fee)})
        if meta:
            payload["meta_data"] = meta

        if category_id and category_id > 0:
            payload["categories"] = [{"id": category_id}]

        if tag_names:
            cleaned = [t.strip() for t in tag_names if t and t.strip()]
            if cleaned:
                payload["tags"] = [{"name": name} for name in cleaned]

        logger.info(
            "WooCommerce create_product payload: name=%s price=%s image_count=%s meta_keys=%s",
            name,
            price,
            len(payload.get("images") or []),
            [m.get("key") for m in meta],
        )
        print(
            f"[出品デバッグ] 商品登録ペイロード: name={name!r} price={price} "
            f"image_count={len(payload.get('images') or [])} video_meta={bool(video_url)}",
            flush=True,
        )

        return self._post("/products", payload, log_label="WooCommerce 商品登録")

    def update_product(
        self,
        product_id: int,
        *,
        name: str | None = None,
        price: int | None = None,
        description: str | None = None,
        images: list[dict[str, Any]] | None = None,
        image_url: str | None = None,
        image_id: int | None = None,
        video_url: str | None = None,
        video_media_id: int | None = None,
        category_id: int | None = None,
        tag_names: list[str] | None = None,
        status: str | None = None,
        replace_images: bool = False,
        shipping_fee: int | None = None,
    ) -> dict:
        payload: dict[str, Any] = {}
        if name is not None:
            payload["name"] = name
        if description is not None:
            payload["description"] = description
            payload["short_description"] = (
                description[:200] if len(description) > 200 else description
            )
        if price is not None:
            payload["regular_price"] = str(price) if price > 0 else ""
        if status is not None:
            payload["status"] = status
        if replace_images:
            if images:
                payload["images"] = images
            elif image_id or image_url:
                image_entry: dict[str, Any] = {}
                if image_id:
                    image_entry["id"] = image_id
                if image_url:
                    image_entry["src"] = image_url
                payload["images"] = [image_entry]
        if category_id is not None:
            payload["categories"] = [{"id": category_id}] if category_id > 0 else []
        if tag_names is not None:
            cleaned = [t.strip() for t in tag_names if t and t.strip()]
            payload["tags"] = [{"name": name} for name in cleaned]

        meta: list[dict[str, Any]] = []
        if video_url is not None:
            meta.append({"key": "video_url", "value": video_url})
        if video_media_id is not None:
            meta.append({"key": "_video_media_id", "value": str(video_media_id)})
        if shipping_fee is not None:
            if shipping_fee > 0:
                meta.append({"key": SHIPPING_FEE_META_KEY, "value": str(shipping_fee)})
            else:
                meta.append({"key": SHIPPING_FEE_META_KEY, "value": ""})
        if meta:
            payload["meta_data"] = meta

        if not payload:
            return self.get_product_raw(product_id)

        return self._put(f"/products/{product_id}", payload, log_label="WooCommerce 商品更新")

    def _put(self, path: str, payload: dict, *, log_label: str = "WooCommerce API") -> Any:
        url = f"{self.base_url}/wp-json/wc/v3{path}"
        logger.info("WooCommerce PUT %s (%s)", url, log_label)
        try:
            response = self._http().put(url, json=payload, auth=self.auth)
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=f"WooCommerce への接続がタイムアウトしました: {exc}",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WooCommerce に接続できませんでした: {exc}",
            ) from exc

        if response.status_code >= 400:
            parsed = parse_error_message(response)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WooCommerce 商品更新に失敗しました (HTTP {response.status_code}): {parsed}",
            )
        try:
            return response.json()
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="WooCommerce から不正な JSON が返されました",
            ) from exc

    def delete_product(self, product_id: int, *, force: bool = True) -> None:
        """WooCommerce 商品を削除（デフォルトは完全削除）"""
        query = "?force=true" if force else ""
        url = f"{self.base_url}/wp-json/wc/v3/products/{product_id}{query}"
        logger.info("WooCommerce DELETE %s", url)
        try:
            response = self._http().delete(url, auth=self.auth)
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=f"WooCommerce への接続がタイムアウトしました: {exc}",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WooCommerce に接続できませんでした: {exc}",
            ) from exc

        if response.status_code >= 400:
            parsed = parse_error_message(response)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"WooCommerce 商品削除に失敗しました (HTTP {response.status_code}): {parsed}",
            )

    def get_product_vendor_id(self, product_id: int) -> int:
        data = self.get_product_raw(product_id)
        meta = data.get("meta_data") or []
        author_raw = data.get("post_author") or data.get("author")
        author_id: int | None = None
        if isinstance(author_raw, dict):
            try:
                author_id = int(author_raw.get("id"))
            except (TypeError, ValueError):
                author_id = None
        else:
            try:
                author_id = int(author_raw) if author_raw else None
            except (TypeError, ValueError):
                author_id = None
        return extract_shop_id_from_meta(meta, post_author=author_id)

    def get_product_raw(self, product_id: int) -> dict[str, Any]:
        """WooCommerce 商品の生 JSON（決済・注文用）"""
        try:
            data = self._get(f"/products/{product_id}")
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 404:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"商品 ID {product_id} が見つかりません",
                ) from exc
            raise
        if not isinstance(data, dict):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="商品データの形式が不正です",
            )
        return data

    def get_product_for_checkout(self, product_id: int) -> tuple[dict[str, Any], int, int, str]:
        """商品 dict, 価格（円）, 送料（円）, 商品名 を返す"""
        data = self.get_product_raw(product_id)
        price = _parse_price(data.get("price"))
        if price is None:
            price = _parse_price(data.get("sale_price")) or _parse_price(data.get("regular_price"))
        if price is None or price <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="この商品は購入できません（価格未設定）",
            )
        name = (data.get("name") or "").strip() or f"商品 #{product_id}"
        if data.get("status") != "publish":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="この商品は現在販売されていません",
            )
        meta = data.get("meta_data") or []
        shipping_fee = _parse_shipping_fee(meta)
        return data, price, shipping_fee, name

    def get_product_price_yen(self, product_id: int) -> tuple[dict[str, Any], int, str]:
        """商品 dict, 価格（円・整数）, 商品名 を返す"""
        data, price, _shipping, name = self.get_product_for_checkout(product_id)
        return data, price, name

    def find_order_by_stripe_session(self, session_id: str) -> dict[str, Any] | None:
        """同一 Stripe セッションで作成済みの注文を検索（Webhook 二重実行対策）"""
        try:
            orders = self._get(
                "/orders",
                {
                    "meta_key": "_stripe_checkout_session_id",
                    "meta_value": session_id,
                    "per_page": 1,
                },
            )
        except httpx.HTTPStatusError:
            return None
        if isinstance(orders, list) and orders:
            first = orders[0]
            if isinstance(first, dict):
                return first
        return None

    def create_paid_order(
        self,
        *,
        product_id: int,
        quantity: int,
        stripe_session_id: str,
        customer_email: str | None = None,
        customer_phone: str | None = None,
        shipping_address: dict[str, str] | None = None,
        stripe_payment_intent: str | None = None,
        order_status: str | None = None,
    ) -> dict[str, Any]:
        """
        支払い済み WooCommerce 注文を新規作成する。
        order_status: processing（既定）または completed
        """
        status_value = order_status or "processing"
        if status_value not in ("processing", "completed"):
            status_value = "processing"

        payload: dict[str, Any] = {
            "payment_method": "stripe",
            "payment_method_title": "Stripe",
            "set_paid": True,
            "status": status_value,
            "line_items": [{"product_id": product_id, "quantity": quantity}],
            "meta_data": [
                {"key": "_stripe_checkout_session_id", "value": stripe_session_id},
            ],
        }

        billing: dict[str, str] = {}
        if shipping_address:
            payload["shipping"] = {
                k: v for k, v in shipping_address.items() if k != "phone"
            }
            billing.update(shipping_address)
        if customer_email:
            billing["email"] = customer_email
        if customer_phone and "phone" not in billing:
            billing["phone"] = customer_phone
        if billing:
            payload["billing"] = billing
        if stripe_payment_intent:
            payload["meta_data"].append(
                {"key": "_stripe_payment_intent_id", "value": stripe_payment_intent}
            )

        logger.info(
            "Creating WC order: product_id=%s qty=%s status=%s session=%s",
            product_id,
            quantity,
            status_value,
            stripe_session_id,
        )
        return self._post("/orders", payload, log_label="WooCommerce 注文作成")

    def fetch_products_page(self, page: int = 1, per_page: int = 100) -> list[RawProduct]:
        data = self._get(
            "/products",
            {
                "page": page,
                "per_page": per_page,
                "status": "publish",
                "orderby": "date",
                "order": "desc",
            },
        )
        if not isinstance(data, list):
            return []
        items: list[RawProduct] = []
        for row in data:
            raw = _wc_product_to_raw(row)
            if raw:
                items.append(raw)
        if items and any(ord(c) > 127 for c in items[0].name):
            log_unicode_sample(
                "woocommerce_fetch",
                items[0].name,
                product_id=items[0].id,
            )
        return items

    def fetch_all_products(
        self,
        per_page: int = 100,
        max_pages: int | None = None,
    ) -> list[RawProduct]:
        from app.core.config import settings

        page_limit = max_pages if max_pages is not None else settings.WOOCOMMERCE_MAX_PRODUCT_PAGES
        all_items: list[RawProduct] = []
        for page in range(1, page_limit + 1):
            try:
                batch = self.fetch_products_page(page=page, per_page=per_page)
            except httpx.TimeoutException:
                logger.warning(
                    "WooCommerce page %d timed out; returning %d product(s) fetched so far",
                    page,
                    len(all_items),
                )
                break
            except httpx.HTTPError as exc:
                logger.warning(
                    "WooCommerce page %d failed (%s); returning %d product(s) fetched so far",
                    page,
                    exc,
                    len(all_items),
                )
                break
            if not batch:
                break
            all_items.extend(batch)
            if len(batch) < per_page:
                break
        if not all_items:
            raise RuntimeError("WooCommerce から商品を1件も取得できませんでした")
        logger.info("WooCommerce: fetched %d products", len(all_items))
        return all_items

    def fetch_all_product_categories(
        self, per_page: int = 100, max_pages: int = 20
    ) -> list[dict[str, Any]]:
        """WooCommerce /products/categories を全ページ取得"""
        all_rows: list[dict[str, Any]] = []
        for page in range(1, max_pages + 1):
            data = self._get(
                "/products/categories",
                {"page": page, "per_page": per_page, "orderby": "name", "order": "asc"},
            )
            if not isinstance(data, list) or not data:
                break
            all_rows.extend(data)
            if len(data) < per_page:
                break
        logger.info("WooCommerce: fetched %d product categories", len(all_rows))
        return all_rows

    def fetch_all_product_tags(
        self, per_page: int = 100, max_pages: int = 20
    ) -> list[dict[str, Any]]:
        """WooCommerce /products/tags を全ページ取得"""
        all_rows: list[dict[str, Any]] = []
        for page in range(1, max_pages + 1):
            data = self._get(
                "/products/tags",
                {"page": page, "per_page": per_page, "orderby": "name", "order": "asc"},
            )
            if not isinstance(data, list) or not data:
                break
            all_rows.extend(data)
            if len(data) < per_page:
                break
        logger.info("WooCommerce: fetched %d product tags", len(all_rows))
        return all_rows

    def fetch_product(self, product_id: int) -> RawProduct | None:
        try:
            data = self._get(f"/products/{product_id}")
            if isinstance(data, dict):
                return _wc_product_to_raw(data)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 404:
                return None
            raise
        return None
