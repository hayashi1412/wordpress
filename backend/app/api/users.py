"""ユーザープロフィール API"""

from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps_wp import extract_bearer_token, get_wp_user_id_optional, get_wp_user_id_required
from app.core.config import settings
from app.core.database import get_db
from app.schemas.feed import FeedProductList
from app.schemas.user_follow import UserFollowStatus
from app.schemas.user_profile import PublicUserLookup, UpdateUserProfileRequest, UserProfileResponse
from app.services import user_follow_service, user_profile_service
from app.services.product_catalog import catalog
from app.services.wordpress_media_client import IMAGE_TYPES, WordPressMediaClient
from app.services.wordpress_shop_client import (
    fetch_user_by_nicename,
    fetch_wordpress_user_avatar,
    fetch_wordpress_user_by_id,
)

router = APIRouter(prefix="/users", tags=["users"])

MAX_AVATAR_BYTES = 10 * 1024 * 1024


@router.get("/by-nicename/{nicename}", response_model=PublicUserLookup)
def get_user_by_nicename(nicename: str) -> PublicUserLookup:
    """WordPress user_nicename からユーザー ID を解決（ショップ URL 用）"""
    user = fetch_user_by_nicename(nicename)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User not found: {nicename}",
        )
    user_id = int(user["id"])
    return PublicUserLookup(
        id=user_id,
        user_nicename=str(user["user_nicename"]),
        display_name=user.get("display_name"),
        avatar_url=fetch_wordpress_user_avatar(user_id),
    )


@router.get("/by-id/{user_id}", response_model=PublicUserLookup)
def get_user_by_id(user_id: int) -> PublicUserLookup:
    """ユーザー ID から公開プロフィール情報を取得（ショップページ用）"""
    user = fetch_wordpress_user_by_id(user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User not found: {user_id}",
        )
    return PublicUserLookup(
        id=int(user["id"]),
        user_nicename=str(user["user_nicename"]),
        display_name=user.get("display_name"),
        avatar_url=fetch_wordpress_user_avatar(user_id),
    )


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
    return catalog.list_my_listings(db, user_id, skip=skip, limit=limit)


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


@router.get("/{user_id}/follow", response_model=UserFollowStatus)
def get_user_follow_status(
    user_id: int,
    db: Session = Depends(get_db),
    viewer_user_id: int | None = Depends(get_wp_user_id_optional),
) -> UserFollowStatus:
    return user_follow_service.get_follow_status(db, user_id, viewer_user_id)


@router.post("/{user_id}/follow", response_model=UserFollowStatus)
def follow_user(
    user_id: int,
    db: Session = Depends(get_db),
    follower_user_id: int = Depends(get_wp_user_id_required),
) -> UserFollowStatus:
    return user_follow_service.follow_user(db, follower_user_id, user_id)


@router.delete("/{user_id}/follow", response_model=UserFollowStatus)
def unfollow_user(
    user_id: int,
    db: Session = Depends(get_db),
    follower_user_id: int = Depends(get_wp_user_id_required),
) -> UserFollowStatus:
    return user_follow_service.unfollow_user(db, follower_user_id, user_id)