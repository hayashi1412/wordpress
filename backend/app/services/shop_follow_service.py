"""ショップフォロー（SQLite）"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.shop_follow import ShopFollow
from app.schemas.shop_follow import ShopFollowStatus


def _follower_count(db: Session, shop_id: int) -> int:
    return (
        db.query(ShopFollow)
        .filter(ShopFollow.shop_id == shop_id)
        .count()
    )


def _is_following(db: Session, shop_id: int, follower_user_id: int) -> bool:
    return (
        db.query(ShopFollow)
        .filter(
            ShopFollow.shop_id == shop_id,
            ShopFollow.follower_user_id == follower_user_id,
        )
        .first()
        is not None
    )


def get_follow_status(
    db: Session,
    shop_id: int,
    follower_user_id: int | None = None,
) -> ShopFollowStatus:
    following = (
        _is_following(db, shop_id, follower_user_id)
        if follower_user_id is not None
        else False
    )
    return ShopFollowStatus(
        shop_id=shop_id,
        following=following,
        follower_count=_follower_count(db, shop_id),
    )


def follow_shop(db: Session, shop_id: int, follower_user_id: int) -> ShopFollowStatus:
    if shop_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="無効なショップ ID です",
        )
    if follower_user_id == shop_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="自分自身をフォローすることはできません",
        )

    existing = (
        db.query(ShopFollow)
        .filter(
            ShopFollow.shop_id == shop_id,
            ShopFollow.follower_user_id == follower_user_id,
        )
        .first()
    )
    if not existing:
        db.add(ShopFollow(follower_user_id=follower_user_id, shop_id=shop_id))
        db.commit()

    return get_follow_status(db, shop_id, follower_user_id)


def unfollow_shop(db: Session, shop_id: int, follower_user_id: int) -> ShopFollowStatus:
    row = (
        db.query(ShopFollow)
        .filter(
            ShopFollow.shop_id == shop_id,
            ShopFollow.follower_user_id == follower_user_id,
        )
        .first()
    )
    if row:
        db.delete(row)
        db.commit()

    return get_follow_status(db, shop_id, follower_user_id)
