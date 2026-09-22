"""商品いいね・シェア"""

from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.product_interaction import ProductLike, ProductShareEvent
from app.models.product_view import ProductView
from app.schemas.interactions import (
    ProductInteractionStats,
    RecordViewResponse,
    ShareProductResponse,
    ToggleLikeResponse,
)


def get_stats_for_products(
    db: Session,
    product_ids: list[int],
    viewer_user_id: int | None = None,
) -> list[ProductInteractionStats]:
    if not product_ids:
        return []

    unique_ids = list(dict.fromkeys(product_ids))

    like_counts = dict(
        db.query(ProductLike.product_id, func.count(ProductLike.id))
        .filter(ProductLike.product_id.in_(unique_ids))
        .group_by(ProductLike.product_id)
        .all()
    )

    share_counts = dict(
        db.query(ProductShareEvent.product_id, func.count(ProductShareEvent.id))
        .filter(ProductShareEvent.product_id.in_(unique_ids))
        .group_by(ProductShareEvent.product_id)
        .all()
    )

    view_counts = dict(
        db.query(ProductView.product_id, func.count(ProductView.id))
        .filter(ProductView.product_id.in_(unique_ids))
        .group_by(ProductView.product_id)
        .all()
    )

    liked_ids: set[int] = set()
    if viewer_user_id:
        liked_ids = {
            row.product_id
            for row in db.query(ProductLike.product_id)
            .filter(
                ProductLike.user_id == viewer_user_id,
                ProductLike.product_id.in_(unique_ids),
            )
            .all()
        }

    return [
        ProductInteractionStats(
            product_id=pid,
            like_count=int(like_counts.get(pid, 0)),
            share_count=int(share_counts.get(pid, 0)),
            view_count=int(view_counts.get(pid, 0)),
            liked_by_me=pid in liked_ids,
        )
        for pid in unique_ids
    ]


def toggle_like(
    db: Session,
    *,
    product_id: int,
    user_id: int,
) -> ToggleLikeResponse:
    existing = (
        db.query(ProductLike)
        .filter(ProductLike.product_id == product_id, ProductLike.user_id == user_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        liked = False
    else:
        db.add(ProductLike(product_id=product_id, user_id=user_id))
        db.commit()
        liked = True

    like_count = (
        db.query(func.count(ProductLike.id))
        .filter(ProductLike.product_id == product_id)
        .scalar()
        or 0
    )
    return ToggleLikeResponse(product_id=product_id, liked=liked, like_count=int(like_count))


def record_share(
    db: Session,
    *,
    product_id: int,
    user_id: int | None,
) -> ShareProductResponse:
    db.add(ProductShareEvent(product_id=product_id, user_id=user_id))
    db.commit()

    share_count = (
        db.query(func.count(ProductShareEvent.id))
        .filter(ProductShareEvent.product_id == product_id)
        .scalar()
        or 0
    )
    return ShareProductResponse(product_id=product_id, share_count=int(share_count))


def record_view(
    db: Session,
    *,
    product_id: int,
    viewer_user_id: int | None = None,
) -> RecordViewResponse:
    db.add(ProductView(product_id=product_id, viewer_user_id=viewer_user_id))
    db.commit()

    view_count = (
        db.query(func.count(ProductView.id))
        .filter(ProductView.product_id == product_id)
        .scalar()
        or 0
    )
    return RecordViewResponse(product_id=product_id, view_count=int(view_count))


def list_liked_product_ids(db: Session, user_id: int, limit: int = 100) -> list[int]:
    rows = (
        db.query(ProductLike.product_id)
        .filter(ProductLike.user_id == user_id)
        .order_by(ProductLike.created_at.desc())
        .limit(limit)
        .all()
    )
    return [row.product_id for row in rows]
