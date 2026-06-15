"""ショップ（出品者）ID・名称の抽出"""

from __future__ import annotations

from app.core.config import settings

SHOP_ID_META_KEYS = (
    "shop_id",
    "_shop_id",
    "vendor_id",
    "_vendor_id",
    "wcfm_product_author",
    "_wcfm_product_author",
    "dokan_vendor_id",
    "_dokan_vendor_id",
)

SHOP_NAME_META_KEYS = (
    "shop_name",
    "_shop_name",
    "vendor_name",
    "_vendor_name",
    "store_name",
    "_store_name",
    "wcfmmp_store_name",
    "_wcfmmp_store_name",
)


def _normalize_meta_key(key: str) -> str:
    """先頭のアンダースコア差を吸収（_wcfm_product_author ≡ wcfm_product_author）"""
    return key.lower().lstrip("_")


def _meta_value(meta_data: list[dict], *keys: str) -> str | None:
    key_set = {_normalize_meta_key(k) for k in keys}
    for item in meta_data or []:
        key = _normalize_meta_key(str(item.get("key", "")))
        if key in key_set:
            val = item.get("value")
            if val is not None and str(val).strip():
                return str(val).strip()
    return None


def extract_shop_id_from_meta(meta_data: list[dict], post_author: int | None = None) -> int:
    for key in SHOP_ID_META_KEYS:
        raw = _meta_value(meta_data, key)
        if raw:
            try:
                return int(float(raw))
            except (ValueError, TypeError):
                continue
    if post_author and post_author > 0:
        return post_author
    return settings.DEFAULT_SHOP_ID


def extract_shop_name_from_meta(
    meta_data: list[dict],
    *,
    fallback_id: int,
) -> str | None:
    for key in SHOP_NAME_META_KEYS:
        raw = _meta_value(meta_data, key)
        if raw:
            return raw
    return None
