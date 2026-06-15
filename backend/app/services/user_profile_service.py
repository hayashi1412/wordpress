"""ユーザープロフィール（表示名・自己紹介・アバター）と統計"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.shop_follow import ShopFollow
from app.models.user_profile import UserProfile
from app.schemas.user_profile import (
    UpdateUserProfileRequest,
    UserProfileResponse,
    UserProfileStats,
)
from app.services.product_catalog import catalog


def _listing_count(db: Session | None, user_id: int) -> int:
    return catalog.count_listings_by_shop(db, user_id)


def _follower_count(db: Session, user_id: int) -> int:
    return (
        db.query(ShopFollow)
        .filter(ShopFollow.shop_id == user_id)
        .count()
    )


def _following_count(db: Session, user_id: int) -> int:
    return (
        db.query(ShopFollow)
        .filter(ShopFollow.follower_user_id == user_id)
        .count()
    )


def get_stats(db: Session, user_id: int) -> UserProfileStats:
    return UserProfileStats(
        listing_count=_listing_count(db, user_id),
        follower_count=_follower_count(db, user_id),
        following_count=_following_count(db, user_id),
    )


def _get_or_create_profile(db: Session, user_id: int) -> UserProfile:
    row = db.query(UserProfile).filter(UserProfile.user_id == user_id).first()
    if row:
        return row
    row = UserProfile(user_id=user_id)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_profile(db: Session, user_id: int) -> UserProfileResponse:
    row = _get_or_create_profile(db, user_id)
    return UserProfileResponse(
        user_id=user_id,
        display_name=row.display_name,
        bio=row.bio,
        avatar_url=row.avatar_url,
        stats=get_stats(db, user_id),
    )


def update_profile(
    db: Session,
    user_id: int,
    payload: UpdateUserProfileRequest,
) -> UserProfileResponse:
    row = _get_or_create_profile(db, user_id)
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="更新する項目がありません",
        )
    for key, value in data.items():
        if value is not None and isinstance(value, str):
            value = value.strip() or None
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return get_profile(db, user_id)
