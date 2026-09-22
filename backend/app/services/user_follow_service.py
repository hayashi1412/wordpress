"""ユーザー間フォロー"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.shop_follow import ShopFollow
from app.models.user_follow import UserFollow
from app.schemas.user_follow import UserFollowStatus


def _follower_count(db: Session, user_id: int) -> int:
    user_followers = {
        row.follower_user_id
        for row in db.query(UserFollow.follower_user_id)
        .filter(UserFollow.following_user_id == user_id)
        .all()
    }
    shop_followers = {
        row.follower_user_id
        for row in db.query(ShopFollow.follower_user_id)
        .filter(ShopFollow.shop_id == user_id)
        .all()
    }
    return len(user_followers | shop_followers)


def _following_count(db: Session, user_id: int) -> int:
    return len(list_following_user_ids(db, user_id))


def list_following_user_ids(db: Session, user_id: int) -> list[int]:
    """フォロー中ユーザー ID（ユーザー間 + ショップフォロー）"""
    if user_id <= 0:
        return []
    user_ids = {
        row.following_user_id
        for row in db.query(UserFollow.following_user_id)
        .filter(UserFollow.follower_user_id == user_id)
        .all()
    }
    shop_ids = {
        row.shop_id
        for row in db.query(ShopFollow.shop_id)
        .filter(ShopFollow.follower_user_id == user_id)
        .all()
    }
    return sorted(user_ids | shop_ids)


def _is_following(db: Session, follower_user_id: int, target_user_id: int) -> bool:
    if (
        db.query(UserFollow)
        .filter(
            UserFollow.follower_user_id == follower_user_id,
            UserFollow.following_user_id == target_user_id,
        )
        .first()
    ):
        return True
    return (
        db.query(ShopFollow)
        .filter(
            ShopFollow.follower_user_id == follower_user_id,
            ShopFollow.shop_id == target_user_id,
        )
        .first()
        is not None
    )


def get_follow_status(
    db: Session,
    target_user_id: int,
    viewer_user_id: int | None = None,
) -> UserFollowStatus:
    following = (
        _is_following(db, viewer_user_id, target_user_id)
        if viewer_user_id is not None
        else False
    )
    return UserFollowStatus(
        user_id=target_user_id,
        following=following,
        follower_count=_follower_count(db, target_user_id),
    )


def follow_user(db: Session, follower_user_id: int, target_user_id: int) -> UserFollowStatus:
    if target_user_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="無効なユーザー ID です",
        )
    if follower_user_id == target_user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="自分自身をフォローすることはできません",
        )

    existing = (
        db.query(UserFollow)
        .filter(
            UserFollow.follower_user_id == follower_user_id,
            UserFollow.following_user_id == target_user_id,
        )
        .first()
    )
    if not existing:
        db.add(
            UserFollow(
                follower_user_id=follower_user_id,
                following_user_id=target_user_id,
            )
        )
        db.commit()

    return get_follow_status(db, target_user_id, follower_user_id)


def unfollow_user(db: Session, follower_user_id: int, target_user_id: int) -> UserFollowStatus:
    row = (
        db.query(UserFollow)
        .filter(
            UserFollow.follower_user_id == follower_user_id,
            UserFollow.following_user_id == target_user_id,
        )
        .first()
    )
    if row:
        db.delete(row)
        db.commit()

    return get_follow_status(db, target_user_id, follower_user_id)
