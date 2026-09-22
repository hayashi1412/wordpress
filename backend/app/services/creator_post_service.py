"""ソーシャル投稿の作成・一覧・削除"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.creator_post import CreatorPost
from app.models.user_profile import UserProfile
from app.schemas.creator_post import CreatorPostItem, CreatorPostList, ProductReviewItem, ProductReviewList
from app.services.feed_mapper import normalize_tag_key


def _post_has_tag(row: CreatorPost, tag: str) -> bool:
    needle = normalize_tag_key(tag)
    if not needle:
        return False
    return any(normalize_tag_key(name) == needle for name in row.tags_list())


def _to_item(row: CreatorPost) -> CreatorPostItem:
    return CreatorPostItem(
        id=row.id,
        user_id=row.user_id,
        caption=row.caption,
        theme=row.theme,
        product_id=row.product_id,
        rating=row.rating,
        image_urls=row.image_urls_list(),
        video_url=row.video_url,
        thumbnail_url=row.thumbnail_url,
        tags=row.tags_list(),
        is_published=row.is_published,
        created_at=row.created_at,
    )


def is_listable_post(row: CreatorPost) -> bool:
    return bool(row.is_published)


def count_posts_by_user(db: Session, user_id: int) -> int:
    return (
        db.query(CreatorPost)
        .filter(CreatorPost.user_id == user_id, CreatorPost.is_published.is_(True))
        .count()
    )


def list_posts_by_user(
    db: Session,
    user_id: int,
    *,
    skip: int = 0,
    limit: int = 60,
) -> CreatorPostList:
    query = (
        db.query(CreatorPost)
        .filter(CreatorPost.user_id == user_id, CreatorPost.is_published.is_(True))
        .order_by(CreatorPost.created_at.desc())
    )
    total = query.count()
    rows = query.offset(skip).limit(limit).all()
    return CreatorPostList(items=[_to_item(row) for row in rows], total=total)


def list_posts_by_tag(
    db: Session,
    tag: str,
    *,
    skip: int = 0,
    limit: int = 60,
) -> CreatorPostList:
    needle = normalize_tag_key(tag)
    if not needle:
        return CreatorPostList(items=[], total=0)

    query = (
        db.query(CreatorPost)
        .filter(
            CreatorPost.is_published.is_(True),
            CreatorPost.tags.isnot(None),
            CreatorPost.tags != "",
            CreatorPost.tags.ilike(f'%"{needle}"%'),
        )
        .order_by(CreatorPost.created_at.desc())
    )
    rows = query.all()
    matched = [row for row in rows if _post_has_tag(row, tag)]
    page = matched[skip : skip + limit]
    return CreatorPostList(items=[_to_item(row) for row in page], total=len(matched))


def _author_names(db: Session, user_ids: list[int]) -> dict[int, str | None]:
    if not user_ids:
        return {}
    rows = (
        db.query(UserProfile.user_id, UserProfile.display_name)
        .filter(UserProfile.user_id.in_(user_ids))
        .all()
    )
    return {int(uid): (name.strip() if name else None) for uid, name in rows}


def list_reviews_by_product(
    db: Session,
    product_id: int,
    *,
    skip: int = 0,
    limit: int = 20,
) -> ProductReviewList:
    base_filter = (
        db.query(CreatorPost)
        .filter(
            CreatorPost.product_id == product_id,
            CreatorPost.is_published.is_(True),
            CreatorPost.rating.isnot(None),
        )
    )
    total = base_filter.count()
    rows = (
        base_filter.order_by(CreatorPost.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    rating_rows = (
        db.query(CreatorPost.rating)
        .filter(
            CreatorPost.product_id == product_id,
            CreatorPost.is_published.is_(True),
            CreatorPost.rating.isnot(None),
        )
        .all()
    )
    ratings = [int(rating) for (rating,) in rating_rows if rating is not None]
    review_count = len(ratings)
    average_rating = round(sum(ratings) / review_count, 1) if review_count else 0.0

    author_map = _author_names(db, list({row.user_id for row in rows}))
    items = [
        ProductReviewItem(
            **_to_item(row).model_dump(),
            author_name=author_map.get(row.user_id),
        )
        for row in rows
    ]
    return ProductReviewList(
        items=items,
        total=total,
        average_rating=average_rating,
        review_count=review_count,
    )


def user_has_product_review(db: Session, *, user_id: int, product_id: int) -> bool:
    return (
        db.query(CreatorPost.id)
        .filter(
            CreatorPost.user_id == user_id,
            CreatorPost.product_id == product_id,
            CreatorPost.is_published.is_(True),
        )
        .first()
        is not None
    )


def create_post(
    db: Session,
    *,
    user_id: int,
    caption: str | None,
    image_urls: list[str],
    video_url: str | None,
    thumbnail_url: str | None,
    tags: list[str] | None = None,
    theme: str | None = None,
    product_id: int | None = None,
    rating: int | None = None,
) -> CreatorPostItem:
    row = CreatorPost(
        user_id=user_id,
        caption=caption or None,
        theme=theme or None,
        product_id=product_id,
        rating=rating,
        video_url=video_url,
        thumbnail_url=thumbnail_url,
        is_published=True,
    )
    row.set_image_urls(image_urls)
    row.set_tags(tags or [])
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_item(row)


def delete_post(db: Session, *, user_id: int, post_id: int) -> int:
    row = (
        db.query(CreatorPost)
        .filter(CreatorPost.id == post_id, CreatorPost.user_id == user_id)
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="投稿が見つかりません",
        )
    db.delete(row)
    db.commit()
    return post_id
