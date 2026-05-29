"""WooCommerce REST API クライアント"""

from __future__ import annotations

import logging
import re
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.services.feed_mapper import RawProduct, strip_html
from app.utils.http_debug import log_http_response, parse_error_message

logger = logging.getLogger(__name__)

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
        html = data.get(field) or ""
        match = VIDEO_URL_RE.search(html)
        if match:
            return match.group(0)

    return None


def _wc_product_to_raw(data: dict) -> RawProduct | None:
    if data.get("status") != "publish":
        return None
    if data.get("catalog_visibility") == "hidden":
        return None

    price = _parse_price(data.get("price"))
    if price is None:
        price = _parse_price(data.get("sale_price")) or _parse_price(data.get("regular_price"))
    if price is None or price <= 0:
        return None

    name = (data.get("name") or "").strip()
    if not name:
        return None

    images = data.get("images") or []
    image_url = images[0]["src"] if images else None

    categories = ", ".join(c["name"] for c in data.get("categories") or [] if c.get("name"))
    tags = ", ".join(t["name"] for t in data.get("tags") or [] if t.get("name"))

    stock_status = data.get("stock_status", "instock")
    in_stock = stock_status == "instock"

    return RawProduct(
        id=int(data["id"]),
        name=name,
        price=price,
        description=strip_html(data.get("description")),
        short_description=strip_html(data.get("short_description")),
        image_url=image_url,
        video_url=_extract_video_url(data),
        categories=categories or None,
        tags=tags or None,
        in_stock=in_stock,
        is_published=True,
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

    def _get(self, path: str, params: dict | None = None) -> Any:
        url = f"{self.base_url}/wp-json/wc/v3{path}"
        with httpx.Client(timeout=self.timeout, verify=self.verify_ssl) as client:
            response = client.get(url, params=params or {}, auth=self.auth)
            response.raise_for_status()
            return response.json()

    def _post(self, path: str, payload: dict, *, log_label: str = "WooCommerce API") -> Any:
        url = f"{self.base_url}/wp-json/wc/v3{path}"
        logger.info("WooCommerce POST %s (%s)", url, log_label)
        print(f"[決済] WooCommerce POST 開始 ({log_label}): {url}", flush=True)

        try:
            with httpx.Client(timeout=self.timeout, verify=self.verify_ssl) as client:
                response = client.post(url, json=payload, auth=self.auth)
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
        image_url: str | None = None,
        image_id: int | None = None,
        video_url: str | None = None,
        video_media_id: int | None = None,
        status: str = "publish",
    ) -> dict:
        payload: dict[str, Any] = {
            "name": name,
            "type": "simple",
            "regular_price": str(price),
            "description": description,
            "short_description": description[:200] if len(description) > 200 else description,
            "status": status,
        }

        if image_id or image_url:
            image_entry: dict[str, Any] = {}
            if image_id:
                image_entry["id"] = image_id
            if image_url:
                image_entry["src"] = image_url
            payload["images"] = [image_entry]

        meta: list[dict[str, Any]] = []
        if video_url:
            meta.append({"key": "video_url", "value": video_url})
        if video_media_id:
            meta.append({"key": "_video_media_id", "value": str(video_media_id)})
        if meta:
            payload["meta_data"] = meta

        logger.info(
            "WooCommerce create_product payload: name=%s price=%s images=%s meta_keys=%s",
            name,
            price,
            bool(payload.get("images")),
            [m.get("key") for m in meta],
        )
        print(
            f"[出品デバッグ] 商品登録ペイロード: name={name!r} price={price} "
            f"has_image={bool(payload.get('images'))} video_meta={bool(video_url)}",
            flush=True,
        )

        return self._post("/products", payload, log_label="WooCommerce 商品登録")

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

    def get_product_price_yen(self, product_id: int) -> tuple[dict[str, Any], int, str]:
        """商品 dict, 価格（円・整数）, 商品名 を返す"""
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

        if customer_email:
            payload["billing"] = {"email": customer_email}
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
        return items

    def fetch_all_products(self, per_page: int = 100, max_pages: int = 50) -> list[RawProduct]:
        all_items: list[RawProduct] = []
        for page in range(1, max_pages + 1):
            batch = self.fetch_products_page(page=page, per_page=per_page)
            if not batch:
                break
            all_items.extend(batch)
            if len(batch) < per_page:
                break
        logger.info("WooCommerce: fetched %d products", len(all_items))
        return all_items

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
