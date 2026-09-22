"""WordPress / WooCommerce からショップ名を取得（PHPシリアライズ・DB直読み対応）"""

from __future__ import annotations

import logging
from typing import Any
from app.utils.mysql_conn import parse_mysql_url

import httpx
import phpserialize

from app.core.config import settings

logger = logging.getLogger(__name__)

_SHOP_PROFILE_CACHE: dict[int, tuple[str, str | None] | None] = {}
_SHOP_NAME_ONLY_CACHE: dict[int, str | None] = {}
_USER_AVATAR_CACHE: dict[int, str | None] = {}

try:
    import pymysql
    import pymysql.cursors
except ImportError:  # pragma: no cover
    pymysql = None  # type: ignore[assignment]

SHOP_NAME_META_KEYS = frozenset(
    {
        "store_name",
        "wcfmmp_store_name",
        "shop_name",
        "dokan_store_name",
    }
)

PROFILE_META_KEYS = frozenset(
    {
        "wcfmmp_profile_settings",
        "wcfmmp_store_settings",
        "wcfm_vendor_options",
    }
)

# wp_usermeta 直読みの優先順（平文 → シリアライズ）
USERMETA_STORE_KEYS: tuple[str, ...] = (
    "store_name",
    "wcfmmp_store_name",
    "wcfmmp_profile_settings",
    "wcfmmp_store_settings",
)

USERMETA_LOGO_KEYS: tuple[str, ...] = (
    "wcfmmp_store_logo",
    "store_logo",
    "wcfm_store_logo",
)

LOGO_SETTING_KEYS = frozenset(
    {
        "gravatar",
        "store_logo",
        "logo",
        "wcfm_store_logo",
        "store_gravatar",
        "wcfmmp_store_logo",
    }
)

_PHP_SERIAL_PREFIXES = ("a:", "s:", "O:", "i:", "b:", "d:", "N;")


def _looks_like_php_serialized(text: str) -> bool:
    t = text.strip()
    return any(t.startswith(prefix) for prefix in _PHP_SERIAL_PREFIXES)


def decode_php_value(value: Any) -> Any:
    """PHPシリアライズ文字列などを Python の dict / list に変換する。"""
    if value is None:
        return None
    if isinstance(value, (dict, list, int, float, bool)):
        return value
    if isinstance(value, (bytes, bytearray)):
        try:
            return phpserialize.loads(bytes(value), decode_strings=True)
        except Exception:
            try:
                value = value.decode("utf-8")
            except UnicodeDecodeError:
                return value

    if not isinstance(value, str):
        return value

    text = value.strip()
    if not text:
        return value

    if _looks_like_php_serialized(text):
        try:
            return phpserialize.loads(text.encode("utf-8"), decode_strings=True)
        except Exception:
            logger.debug("PHP unserialize failed", exc_info=True)
            return value

    return value


def _logo_value_to_url(value: Any) -> str | None:
    """URL 文字列またはメディア ID から画像 URL を解決する。"""
    if value is None:
        return None
    if isinstance(value, (bytes, bytearray)):
        value = value.decode("utf-8", errors="replace")
    if isinstance(value, int):
        return _fetch_attachment_url_by_id(value)
    if not isinstance(value, str):
        return None
    text = value.strip()
    if not text:
        return None
    if text.startswith("http"):
        return text
    if text.isdigit():
        return _fetch_attachment_url_by_id(int(text))
    return None


def store_logo_from_decoded(obj: Any) -> str | None:
    """デコード済みオブジェクトから店舗ロゴ URL を再帰的に探す。"""
    if isinstance(obj, dict):
        for key in LOGO_SETTING_KEYS:
            if key in obj:
                found = _logo_value_to_url(obj[key])
                if found:
                    return found
        for nested in obj.values():
            found = store_logo_from_decoded(nested)
            if found:
                return found
    elif isinstance(obj, (list, tuple)):
        for item in obj:
            found = store_logo_from_decoded(item)
            if found:
                return found
    return None


def store_name_from_decoded(obj: Any) -> str | None:
    """デコード済みオブジェクトから store_name を再帰的に探す。"""
    if isinstance(obj, dict):
        direct = obj.get("store_name")
        if direct is not None:
            name = str(direct).strip()
            if name:
                return name
        for nested in obj.values():
            found = store_name_from_decoded(nested)
            if found:
                return found
    elif isinstance(obj, (list, tuple)):
        for item in obj:
            found = store_name_from_decoded(item)
            if found:
                return found
    return None


def store_name_from_wcfm_profile_settings(serialized: Any) -> str | None:
    """
    wp_usermeta.wcfmmp_profile_settings の PHP シリアライズデータから store_name を抽出する。

    Args:
        serialized: DB の meta_value（bytes / str）または既にデコード済みの dict

    Returns:
        店舗名。取得できない場合は None
    """
    decoded = decode_php_value(serialized)
    return store_name_from_decoded(decoded)


def _extract_store_name_from_meta_list(meta_data: list[dict]) -> str | None:
    """WooCommerce customer meta_data 配列から店舗名を抽出（REST API 用）。"""
    profile_candidates: list[Any] = []

    for item in meta_data or []:
        key = str(item.get("key") or "").lower()
        raw_value = item.get("value")
        decoded = decode_php_value(raw_value)

        if key in SHOP_NAME_META_KEYS:
            if isinstance(decoded, str) and decoded.strip():
                return decoded.strip()
            found = store_name_from_decoded(decoded)
            if found:
                return found

        if key in PROFILE_META_KEYS:
            profile_candidates.append(decoded)

    for profile in profile_candidates:
        found = store_name_from_decoded(profile)
        if found:
            return found

    for item in meta_data or []:
        found = store_name_from_decoded(decode_php_value(item.get("value")))
        if found:
            return found

    return None


def _mysql_connection_params() -> dict[str, Any] | None:
    if not settings.wp_mysql_configured or pymysql is None:
        return None
    try:
        params = parse_mysql_url(settings.WP_DATABASE_URL)
    except RuntimeError:
        return None
    if not params.get("database"):
        return None
    return params


def fetch_store_name_from_wordpress_db(shop_id: int) -> str | None:
    """
    wp_usermeta から店舗名を直接取得する（API で取れない場合のフォールバック）。

    shop_id = WCFM 出品者の WordPress ユーザー ID（_wcfm_product_author）
    """
    if shop_id < 1:
        return None

    params = _mysql_connection_params()
    if not params:
        return None

    prefix = settings.WP_TABLE_PREFIX
    usermeta = f"{prefix}usermeta"
    placeholders = ", ".join(["%s"] * len(USERMETA_STORE_KEYS))

    sql = f"""
        SELECT meta_key, meta_value
        FROM {usermeta}
        WHERE user_id = %s
          AND meta_key IN ({placeholders})
    """

    try:
        with pymysql.connect(**params) as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (shop_id, *USERMETA_STORE_KEYS))
                rows = cur.fetchall()
    except Exception:
        logger.debug(
            "wp_usermeta fetch failed: shop_id=%s",
            shop_id,
            exc_info=True,
        )
        return None

    by_key: dict[str, Any] = {}
    for row in rows or []:
        key = str(row.get("meta_key") or "")
        if key:
            by_key[key] = row.get("meta_value")

    for key in USERMETA_STORE_KEYS:
        raw = by_key.get(key)
        if raw is None:
            continue

        if key in ("store_name", "wcfmmp_store_name", "shop_name", "dokan_store_name"):
            if isinstance(raw, (bytes, bytearray)):
                text = raw.decode("utf-8", errors="replace").strip()
            else:
                text = str(raw).strip()
            if text and not _looks_like_php_serialized(text):
                return text

        if key == "wcfmmp_profile_settings":
            found = store_name_from_wcfm_profile_settings(raw)
            if found:
                return found

        if key in ("wcfmmp_store_settings", "wcfm_vendor_options"):
            found = store_name_from_decoded(decode_php_value(raw))
            if found:
                return found

    return None


def _fetch_attachment_url_by_id(attachment_id: int) -> str | None:
    if attachment_id < 1:
        return None
    params = _mysql_connection_params()
    if not params:
        return None
    prefix = settings.WP_TABLE_PREFIX
    posts = f"{prefix}posts"
    sql = f"SELECT guid FROM {posts} WHERE ID = %s AND post_type = 'attachment' LIMIT 1"
    try:
        with pymysql.connect(**params) as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (attachment_id,))
                row = cur.fetchone()
    except Exception:
        logger.debug(
            "attachment guid fetch failed: id=%s",
            attachment_id,
            exc_info=True,
        )
        return None
    if not row:
        return None
    guid = row.get("guid") if isinstance(row, dict) else row[0]
    text = str(guid or "").strip()
    return text or None


def fetch_store_logo_from_wordpress_db(shop_id: int) -> str | None:
    """wp_usermeta から WCFM 店舗ロゴを取得する。"""
    if shop_id < 1:
        return None

    params = _mysql_connection_params()
    if not params:
        return None

    prefix = settings.WP_TABLE_PREFIX
    usermeta = f"{prefix}usermeta"
    keys = tuple(dict.fromkeys((*USERMETA_LOGO_KEYS, *USERMETA_STORE_KEYS)))
    placeholders = ", ".join(["%s"] * len(keys))
    sql = f"""
        SELECT meta_key, meta_value
        FROM {usermeta}
        WHERE user_id = %s
          AND meta_key IN ({placeholders})
    """

    try:
        with pymysql.connect(**params) as conn:
            with conn.cursor() as cur:
                cur.execute(sql, (shop_id, *keys))
                rows = cur.fetchall()
    except Exception:
        logger.debug(
            "wp_usermeta logo fetch failed: shop_id=%s",
            shop_id,
            exc_info=True,
        )
        return None

    by_key: dict[str, Any] = {}
    for row in rows or []:
        key = str(row.get("meta_key") or "")
        if key:
            by_key[key] = row.get("meta_value")

    for key in USERMETA_LOGO_KEYS:
        found = _logo_value_to_url(by_key.get(key))
        if found:
            return found

    for key in ("wcfmmp_profile_settings", "wcfmmp_store_settings", "wcfm_vendor_options"):
        raw = by_key.get(key)
        if raw is None:
            continue
        found = store_logo_from_decoded(decode_php_value(raw))
        if found:
            return found

    return None


def resolve_shop_store_name(shop_id: int) -> str | None:
    """店舗名を解決する（REST API → DB 直読みの順）。結果はメモリキャッシュ。"""
    if shop_id in _SHOP_NAME_ONLY_CACHE:
        return _SHOP_NAME_ONLY_CACHE[shop_id]

    profile = fetch_wordpress_shop_profile(shop_id)
    if profile and profile[0]:
        _SHOP_NAME_ONLY_CACHE[shop_id] = profile[0]
        return profile[0]

    name = fetch_store_name_from_wordpress_db(shop_id)
    _SHOP_NAME_ONLY_CACHE[shop_id] = name
    return name


def fetch_wordpress_shop_profile(shop_id: int) -> tuple[str, str | None] | None:
    """
    shop_id（= WCFM vendor user id）から店舗名とロゴ URL を取得する。
    1. WooCommerce REST API（customer meta）
    2. wp_usermeta 直読み（wcfmmp_profile_settings の gravatar 等）
    3. REST の avatar_url をフォールバック
    """
    if shop_id < 1:
        return None

    if shop_id in _SHOP_PROFILE_CACHE:
        return _SHOP_PROFILE_CACHE[shop_id]

    avatar: str | None = None
    store_logo: str | None = None
    store_name: str | None = None

    base = settings.WOOCOMMERCE_URL or settings.wordpress_url
    if base and settings.woocommerce_configured:
        try:
            with httpx.Client(timeout=12.0, verify=settings.WOOCOMMERCE_VERIFY_SSL) as client:
                customer_url = f"{base.rstrip('/')}/wp-json/wc/v3/customers/{shop_id}"
                customer = client.get(
                    customer_url,
                    auth=(
                        settings.WOOCOMMERCE_CONSUMER_KEY,
                        settings.WOOCOMMERCE_CONSUMER_SECRET,
                    ),
                    headers={"Accept": "application/json"},
                )
                if customer.status_code != 404:
                    customer.raise_for_status()
                    data = customer.json()
                    if isinstance(data, dict):
                        store_name = _extract_store_name_from_meta_list(
                            data.get("meta_data") or []
                        )
                        avatar = (data.get("avatar_url") or "").strip() or None
                        for item in data.get("meta_data") or []:
                            decoded = decode_php_value(item.get("value"))
                            found = store_logo_from_decoded(decoded)
                            if found:
                                store_logo = found
                                break
        except httpx.HTTPError:
            logger.debug("Woo customer fetch failed: shop_id=%s", shop_id, exc_info=True)

    if not store_name:
        store_name = fetch_store_name_from_wordpress_db(shop_id)

    if not store_logo:
        store_logo = fetch_store_logo_from_wordpress_db(shop_id)

    image_url = store_logo or avatar

    if store_name:
        result: tuple[str, str | None] = (store_name, image_url)
        _SHOP_PROFILE_CACHE[shop_id] = result
        _SHOP_NAME_ONLY_CACHE[shop_id] = store_name
        return result

    _SHOP_PROFILE_CACHE[shop_id] = None
    return None


def fetch_wordpress_user_avatar(user_id: int) -> str | None:
    """WordPress ユーザーのプロフィール画像 URL（店舗ロゴ → REST avatar → usermeta）"""
    if user_id < 1:
        return None
    if user_id in _USER_AVATAR_CACHE:
        return _USER_AVATAR_CACHE[user_id]

    profile = fetch_wordpress_shop_profile(user_id)
    if profile and profile[1]:
        _USER_AVATAR_CACHE[user_id] = profile[1]
        return profile[1]

    logo = fetch_store_logo_from_wordpress_db(user_id)
    if logo:
        _USER_AVATAR_CACHE[user_id] = logo
        return logo

    base = (settings.WORDPRESS_URL or settings.WOOCOMMERCE_URL or settings.SHOP_BASE_URL).rstrip("/")
    if base:
        url = f"{base}/wp-json/wp/v2/users/{user_id}"
        try:
            with httpx.Client(timeout=10.0, verify=settings.WOOCOMMERCE_VERIFY_SSL) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    urls = data.get("avatar_urls") if isinstance(data, dict) else None
                    if isinstance(urls, dict):
                        for size in ("96", "48", "24"):
                            found = str(urls.get(size) or "").strip()
                            if found and not found.endswith("/d=mm"):
                                _USER_AVATAR_CACHE[user_id] = found
                                return found
        except httpx.HTTPError:
            logger.debug("WP REST avatar fetch failed: user_id=%s", user_id, exc_info=True)

    _USER_AVATAR_CACHE[user_id] = None
    return None


def fetch_wordpress_user_by_id(user_id: int) -> dict[str, str | int] | None:
    """wp_users からユーザー基本情報を取得（出品商品がなくてもショップ表示に使う）"""
    if user_id < 1:
        return None

    params = _mysql_connection_params()
    if params:
        prefix = settings.WP_TABLE_PREFIX
        users = f"{prefix}users"
        sql = f"""
            SELECT ID, user_nicename, display_name
            FROM {users}
            WHERE ID = %s
            LIMIT 1
        """
        try:
            with pymysql.connect(**params) as conn:
                with conn.cursor() as cur:
                    cur.execute(sql, (user_id,))
                    row = cur.fetchone()
            if row:
                uid = int(row.get("ID") if isinstance(row, dict) else row[0])
                nicename_val = str(
                    row.get("user_nicename") if isinstance(row, dict) else row[1]
                ).strip()
                display = row.get("display_name") if isinstance(row, dict) else row[2]
                display_text = str(display or "").strip() or None
                return {
                    "id": uid,
                    "user_nicename": nicename_val or str(uid),
                    "display_name": display_text,
                }
        except Exception:
            logger.debug("wp_users id lookup failed: %s", user_id, exc_info=True)

    base = (settings.WORDPRESS_URL or settings.WOOCOMMERCE_URL or settings.SHOP_BASE_URL).rstrip("/")
    if base:
        url = f"{base}/wp-json/wp/v2/users/{user_id}"
        try:
            with httpx.Client(timeout=10.0, verify=settings.WOOCOMMERCE_VERIFY_SSL) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    item = resp.json()
                    uid = int(item.get("id") or 0)
                    if uid > 0:
                        return {
                            "id": uid,
                            "user_nicename": str(item.get("slug") or uid),
                            "display_name": str(item.get("name") or "").strip() or None,
                        }
        except httpx.HTTPError:
            logger.debug("WP REST user id lookup failed: %s", user_id, exc_info=True)

    return None


def resolve_user_handle(user_id: int) -> str:
    """表示名: @user_nicename を優先（なければ display_name → 店舗名 → #id）"""
    wp_user = fetch_wordpress_user_by_id(user_id)
    if wp_user:
        nicename = str(wp_user.get("user_nicename") or "").strip()
        if nicename:
            return f"@{nicename}"
        display = str(wp_user.get("display_name") or "").strip()
        if display:
            return display

    store_name = resolve_shop_store_name(user_id)
    if store_name:
        return store_name

    return f"#{user_id}"


def resolve_user_nicename(user_id: int) -> str | None:
    """URL 用 user_nicename（例: eve）"""
    wp_user = fetch_wordpress_user_by_id(user_id)
    if not wp_user:
        return None
    nicename = str(wp_user.get("user_nicename") or "").strip()
    return nicename or None


def fetch_user_by_nicename(nicename: str) -> dict[str, str | int] | None:
    """
    WordPress ユーザーを user_nicename / user_login で検索する。
    MySQL 直読み → REST API → 設定上書き（EVE_SHOP_USER_ID）の順。
    """
    slug = nicename.strip().lstrip("@").lower()
    if not slug:
        return None

    if slug == settings.EVE_USER_NICENAME.lower() and settings.EVE_SHOP_USER_ID > 0:
        return {
            "id": settings.EVE_SHOP_USER_ID,
            "user_nicename": settings.EVE_USER_NICENAME,
            "display_name": "Eve",
        }

    params = _mysql_connection_params()
    if params:
        prefix = settings.WP_TABLE_PREFIX
        users = f"{prefix}users"
        sql = f"""
            SELECT ID, user_nicename, display_name
            FROM {users}
            WHERE user_nicename = %s OR user_login = %s
            LIMIT 1
        """
        try:
            with pymysql.connect(**params) as conn:
                with conn.cursor() as cur:
                    cur.execute(sql, (slug, slug))
                    row = cur.fetchone()
            if row:
                user_id = int(row.get("ID") if isinstance(row, dict) else row[0])
                nicename_val = str(
                    row.get("user_nicename") if isinstance(row, dict) else row[1]
                ).strip()
                display = row.get("display_name") if isinstance(row, dict) else row[2]
                display_text = str(display or "").strip() or None
                return {
                    "id": user_id,
                    "user_nicename": nicename_val or slug,
                    "display_name": display_text,
                }
        except Exception:
            logger.debug("wp_users nicename lookup failed: %s", slug, exc_info=True)

    base = (settings.WORDPRESS_URL or settings.WOOCOMMERCE_URL or settings.SHOP_BASE_URL).rstrip("/")
    if base:
        url = f"{base}/wp-json/wp/v2/users?slug={slug}"
        try:
            with httpx.Client(timeout=10.0, verify=settings.WOOCOMMERCE_VERIFY_SSL) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, list) and data:
                        item = data[0]
                        user_id = int(item.get("id") or 0)
                        if user_id > 0:
                            return {
                                "id": user_id,
                                "user_nicename": str(item.get("slug") or slug),
                                "display_name": str(item.get("name") or "").strip() or None,
                            }
        except httpx.HTTPError:
            logger.debug("WP REST user lookup failed: %s", slug, exc_info=True)

    return None
