"""WordPress JWT 認証依存（フォロー等）"""

from __future__ import annotations

from fastapi import Header, HTTPException, status

from app.core.config import settings
from app.services.wordpress_jwt_client import WordPressJWTClient
from app.services.wp_auth_cache import get_cached_user_id, set_cached_user_id


def _wp_jwt_client() -> WordPressJWTClient:
    base_url = settings.wordpress_url
    if not base_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WordPress URL が未設定です",
        )
    return WordPressJWTClient(
        base_url=base_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )


def extract_bearer_token(authorization: str | None) -> str | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    return token or None


def _resolve_user_id_from_token(token: str) -> int:
    cached = get_cached_user_id(token)
    if cached is not None:
        return cached

    client = _wp_jwt_client()
    client.validate_token(token)
    user = client.get_current_user(token)
    try:
        user_id = int(user.get("id"))
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ユーザー ID を取得できませんでした",
        ) from exc
    if user_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ユーザー ID を取得できませんでした",
        )
    set_cached_user_id(token, user_id)
    return user_id


def get_wp_user_id_optional(
    authorization: str | None = Header(default=None),
) -> int | None:
    token = extract_bearer_token(authorization)
    if not token:
        return None
    try:
        return _resolve_user_id_from_token(token)
    except HTTPException:
        return None


def get_wp_user_id_required(
    authorization: str | None = Header(default=None),
) -> int:
    token = extract_bearer_token(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ログインが必要です（Authorization: Bearer <JWT>）",
        )
    return _resolve_user_id_from_token(token)
