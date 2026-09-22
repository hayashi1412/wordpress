"""WordPress JWT 認証 API（/api/auth/*）"""

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.core.config import settings
from app.schemas.wp_auth import LoginRequest, WordPressLoginResponse, WordPressValidateResponse
from app.services.wordpress_jwt_client import WordPressJWTClient
from app.services.wp_auth_cache import set_cached_user_id

router = APIRouter()


def _login_identifiers(login_id: str) -> list[str]:
    """メールと user_nicename の両方を試す（Eve 公式アカウント向け）。"""
    normalized = login_id.strip()
    if not normalized:
        return []

    identifiers = [normalized]
    seen = {normalized.lower()}
    eve_email = settings.EVE_LOGIN_EMAIL.strip().lower()
    eve_user = settings.EVE_USER_NICENAME.strip().lower()

    if eve_email and normalized.lower() == eve_email and eve_user not in seen:
        identifiers.append(settings.EVE_USER_NICENAME.strip())
        seen.add(eve_user)
    if eve_user and normalized.lower() == eve_user and eve_email not in seen:
        identifiers.append(settings.EVE_LOGIN_EMAIL.strip())
        seen.add(eve_email)

    return identifiers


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
    data: dict | None = None
    last_error: HTTPException | None = None
    for login_id in _login_identifiers(payload.email):
        try:
            data = client.authenticate(username=login_id, password=payload.password)
            break
        except HTTPException as exc:
            last_error = exc
            if exc.status_code != status.HTTP_401_UNAUTHORIZED:
                raise
    if data is None:
        if last_error is not None:
            detail = last_error.detail
            if (
                isinstance(detail, str)
                and payload.email.strip().lower() == settings.EVE_LOGIN_EMAIL.strip().lower()
            ):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=(
                        f"{detail} "
                        f"（Eveアカウントはユーザー名「{settings.EVE_USER_NICENAME}」でもお試しください）"
                    ),
                ) from last_error
            raise last_error
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="認証に失敗しました",
        )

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
