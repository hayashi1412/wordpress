from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from sqlalchemy.orm import Session

from app.api.deps_wp import get_wp_user_id_optional
from app.core.config import settings

from app.core.database import get_db

from app.schemas.creator_post import ProductReviewList
from app.schemas.feed import CategoryItem, FeedProduct, FeedProductList, TagItem
from app.services import creator_post_service

from app.services.product_catalog import catalog
from app.services.user_follow_service import list_following_user_ids
from app.utils.unicode_debug import log_unicode_sample



router = APIRouter()

FEED_CACHE_MAX_AGE = max(30, min(settings.PRODUCT_CACHE_TTL_SECONDS, 300))


def _set_public_cache_headers(response: Response) -> None:
    response.headers["Cache-Control"] = (
        f"public, max-age={FEED_CACHE_MAX_AGE}, stale-while-revalidate={FEED_CACHE_MAX_AGE * 2}"
    )





@router.get("/source")

def product_source() -> dict[str, str]:

    """現在の商品データソース（woocommerce / mysql / local）"""

    return {"source": catalog.get_source()}





@router.get("/categories", response_model=list[CategoryItem])
def list_categories(
    response: Response,
    db: Session = Depends(get_db),
) -> list[CategoryItem]:
    _set_public_cache_headers(response)
    return catalog.list_categories(db)


@router.get("/tags", response_model=list[TagItem])
def list_tags(
    response: Response,
    db: Session = Depends(get_db),
    limit: int = Query(24, ge=1, le=48),
) -> list[TagItem]:
    _set_public_cache_headers(response)
    return catalog.list_tags(db, limit=limit)


@router.get("/products", response_model=FeedProductList)
def list_feed_products(
    response: Response,
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(30, ge=1, le=100),
    category: str | None = None,
    q: str | None = None,
    tag: str | None = None,
    shop_id: int | None = Query(None, ge=1, description="ショップ（出品者）IDで絞り込み"),
    shuffle: bool = Query(False, description="商品順をランダム化（ホームフィード用）"),
    sort: str | None = Query(None, description="recommended など"),
    following: bool = Query(False, description="フォロー中ユーザーの出品のみ"),
    viewer_user_id: int | None = Depends(get_wp_user_id_optional),
) -> FeedProductList:
    if following:
        if viewer_user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="フォローフィードにはログインが必要です",
            )
        following_shop_ids = list_following_user_ids(db, viewer_user_id)
        if not following_shop_ids:
            return FeedProductList(items=[], total=0)
    else:
        following_shop_ids = None

    result = catalog.list_products(
        db,
        skip=skip,
        limit=limit,
        category=category,
        q=q,
        tag=tag,
        shop_id=shop_id,
        shuffle=shuffle and not following,
        sort=sort,
        following_shop_ids=following_shop_ids,
    )
    if settings.DEBUG and result.items:
        log_unicode_sample("api_response", result.items[0].name, product_id=result.items[0].id)
    if not following:
        _set_public_cache_headers(response)
    return result


@router.get("/products/{product_id}", response_model=FeedProduct)
def get_feed_product(
    product_id: int,
    response: Response,
    db: Session = Depends(get_db),
) -> FeedProduct:
    product = catalog.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    if settings.DEBUG:
        log_unicode_sample("api_response", product.name, product_id=product.id)
    _set_public_cache_headers(response)
    return product


@router.get("/products/{product_id}/related", response_model=FeedProductList)
def list_related_products(
    product_id: int,
    response: Response,
    db: Session = Depends(get_db),
    limit: int = Query(12, ge=1, le=24),
) -> FeedProductList:
    product = catalog.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    result = catalog.list_related_products(db, product_id, limit=limit)
    _set_public_cache_headers(response)
    return result


@router.get("/products/{product_id}/reviews", response_model=ProductReviewList)
def list_product_reviews(
    product_id: int,
    response: Response,
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=50),
) -> ProductReviewList:
    product = catalog.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    result = creator_post_service.list_reviews_by_product(
        db, product_id, skip=skip, limit=limit
    )
    _set_public_cache_headers(response)
    return result


@router.post("/products/cache/invalidate")

def invalidate_product_cache() -> dict[str, str]:

    """商品キャッシュをクリア（管理用）"""

    if not settings.DEBUG:

        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")

    catalog.invalidate_cache()

    return {"status": "ok"}


