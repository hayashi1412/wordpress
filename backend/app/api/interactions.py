"""商品いいね・シェア API"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_optional, get_wp_user_id_required
from app.core.database import get_db
from app.schemas.feed import FeedProductList
from app.schemas.interactions import (
    ProductInteractionStats,
    ProductStatsBatchRequest,
    ProductStatsBatchResponse,
    RecordViewResponse,
    ShareProductResponse,
    ToggleLikeResponse,
)
from app.services import product_interaction_service
from app.services.product_catalog import catalog

router = APIRouter(prefix="/interactions", tags=["interactions"])


@router.post("/stats", response_model=ProductStatsBatchResponse)
def batch_product_stats(
    payload: ProductStatsBatchRequest,
    db: Session = Depends(get_db),
    viewer_user_id: int | None = Depends(get_wp_user_id_optional),
) -> ProductStatsBatchResponse:
    items = product_interaction_service.get_stats_for_products(
        db, payload.product_ids, viewer_user_id
    )
    return ProductStatsBatchResponse(items=items)


@router.get("/products/{product_id}", response_model=ProductInteractionStats)
def get_product_stats(
    product_id: int,
    db: Session = Depends(get_db),
    viewer_user_id: int | None = Depends(get_wp_user_id_optional),
) -> ProductInteractionStats:
    items = product_interaction_service.get_stats_for_products(
        db, [product_id], viewer_user_id
    )
    if not items:
        return ProductInteractionStats(product_id=product_id)
    return items[0]


@router.post("/products/{product_id}/like", response_model=ToggleLikeResponse)
def toggle_product_like(
    product_id: int,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> ToggleLikeResponse:
    return product_interaction_service.toggle_like(db, product_id=product_id, user_id=user_id)


@router.post("/products/{product_id}/share", response_model=ShareProductResponse)
def record_product_share(
    product_id: int,
    db: Session = Depends(get_db),
    user_id: int | None = Depends(get_wp_user_id_optional),
) -> ShareProductResponse:
    return product_interaction_service.record_share(
        db, product_id=product_id, user_id=user_id
    )


@router.post("/products/{product_id}/view", response_model=RecordViewResponse)
def record_product_view(
    product_id: int,
    db: Session = Depends(get_db),
    viewer_user_id: int | None = Depends(get_wp_user_id_optional),
) -> RecordViewResponse:
    return product_interaction_service.record_view(
        db, product_id=product_id, viewer_user_id=viewer_user_id
    )


@router.get("/liked", response_model=FeedProductList)
def list_liked_products(
    db: Session = Depends(get_db),
    user_id: int = Depends(get_wp_user_id_required),
) -> FeedProductList:
    ids = product_interaction_service.list_liked_product_ids(db, user_id)
    items = catalog.get_products_by_ids(db, ids)
    return FeedProductList(items=items, total=len(items))
