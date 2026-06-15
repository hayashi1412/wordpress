"""ユーザープロフィール API"""

from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps_wp import extract_bearer_token, get_wp_user_id_required
from app.core.config import settings
from app.core.database import get_db
from app.schemas.feed import FeedProductList
from app.schemas.user_profile import UpdateUserProfileRequest, UserProfileResponse
from app.services import user_profile_service
from app.services.product_catalog import catalog
from app.services.wordpress_media_client import IMAGE_TYPES, WordPressMediaClient

router = APIRouter(prefix="/users", tags=["users"])

MAX_AVATAR_BYTES = 10 * 1024 * 1024


@router.get("/me/profile", response_model=UserProfileResponse)
def get_my_profile(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> UserProfileResponse:
    return user_profile_service.get_profile(db, user_id)


@router.get("/me/listings", response_model=FeedProductList)
def list_my_listings(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
    skip: int = Query(0, ge=0),
    limit: int = Query(60, ge=1, le=100),
) -> FeedProductList:
    """ログインユーザーが出品した商品一覧（マイページ出品タブ用）"""
    return catalog.list_products_by_shop(db, user_id, skip=skip, limit=limit)


@router.patch("/me/profile", response_model=UserProfileResponse)
def update_my_profile(
    payload: UpdateUserProfileRequest,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> UserProfileResponse:
    return user_profile_service.update_profile(db, user_id, payload)


@router.post("/me/profile/avatar", response_model=UserProfileResponse)
async def upload_profile_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
    authorization: str | None = Header(default=None),
) -> UserProfileResponse:
    """プロフィール画像を WordPress メディアにアップロードして avatar_url を更新する。"""
    token = extract_bearer_token(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ログインが必要です（Authorization: Bearer <JWT>）",
        )

    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="画像ファイルを選択してください",
        )

    content_type = (file.content_type or "").strip().lower()
    if content_type not in IMAGE_TYPES and not content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="JPEG / PNG / WebP / GIF の画像を選択してください",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="画像ファイルを読み込めませんでした",
        )
    if len(file_bytes) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="10MB以下の画像を選択してください",
        )

    wp_url = settings.wordpress_url
    if not wp_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WordPress URL が未設定です",
        )

    media_client = WordPressMediaClient(
        base_url=wp_url,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )
    media = media_client.upload(token, file_bytes, file.filename, content_type)
    if not media.is_image:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="画像ファイルを選択してください",
        )

    return user_profile_service.update_profile(
        db,
        user_id,
        UpdateUserProfileRequest(avatar_url=media.url),
    )