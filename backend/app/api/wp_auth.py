"""WordPress JWT 認証 API（/api/auth/*）"""

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.core.config import settings
from app.schemas.wp_auth import LoginRequest, WordPressLoginResponse, WordPressValidateResponse
from app.services.wordpress_jwt_client import WordPressJWTClient
from app.services.wp_auth_cache import set_cached_user_id

router = APIRouter()


def get_wp_jwt_client() -> WordPressJWTClient:
    base_url = settings.wordpress_url
    if not base_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WORDPRESS_URL / WOOCOMMERCE_URL が未設定です",
        )
    return WordPressJWTClient(
        base_url=base_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )


@router.post("/login", response_model=WordPressLoginResponse)
def login(
    payload: LoginRequest,
    client: WordPressJWTClient = Depends(get_wp_jwt_client),
) -> WordPressLoginResponse:
    """
    メールアドレスとパスワードで WordPress にログインし、JWT を返します。
    WordPress 側: POST /wp-json/jwt-auth/v1/token
    """
    data = client.authenticate(username=payload.email, password=payload.password)
    user_id_raw = data.get("user_id") or data.get("id")
    try:
        user_id = int(user_id_raw) if user_id_raw is not None else None
    except (TypeError, ValueError):
        user_id = None
    token = data["token"]
    if user_id and user_id > 0:
        set_cached_user_id(token, user_id)

    return WordPressLoginResponse(
        access_token=token,
        user_id=user_id if user_id and user_id > 0 else None,
        user_email=data.get("user_email"),
        user_display_name=data.get("user_display_name"),
        user_nicename=data.get("user_nicename"),
    )


@router.post("/validate", response_model=WordPressValidateResponse)
def validate_token(
    authorization: str | None = Header(default=None),
    client: WordPressJWTClient = Depends(get_wp_jwt_client),
) -> WordPressValidateResponse:
    """Bearer トークンを WordPress で検証します。"""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization: Bearer <token> が必要です",
        )
    token = authorization.split(" ", 1)[1].strip()
    result = client.validate_token(token)
    return WordPressValidateResponse(
        valid=True,
        code=result.get("code") if isinstance(result, dict) else None,
    )
