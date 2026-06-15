from fastapi import APIRouter, Depends, HTTPException, Query, status

from sqlalchemy.orm import Session



from app.core.config import settings

from app.core.database import get_db

from app.schemas.feed import CategoryItem, FeedProduct, FeedProductList, TagItem

from app.services.product_catalog import catalog
from app.utils.unicode_debug import log_unicode_json_stage, log_unicode_sample



router = APIRouter()





@router.get("/source")

def product_source() -> dict[str, str]:

    """現在の商品データソース（woocommerce / mysql / local）"""

    return {"source": catalog.get_source()}





@router.get("/categories", response_model=list[CategoryItem])

def list_categories(db: Session = Depends(get_db)) -> list[CategoryItem]:

    return catalog.list_categories(db)


@router.get("/tags", response_model=list[TagItem])
def list_tags(
    db: Session = Depends(get_db),
    limit: int = Query(24, ge=1, le=48),
) -> list[TagItem]:
    return catalog.list_tags(db, limit=limit)


@router.get("/products", response_model=FeedProductList)

def list_feed_products(

    db: Session = Depends(get_db),

    skip: int = Query(0, ge=0),

    limit: int = Query(30, ge=1, le=100),

    category: str | None = None,

    q: str | None = None,

    tag: str | None = None,

    shop_id: int | None = Query(None, ge=1, description="ショップ（出品者）IDで絞り込み"),

    shuffle: bool = Query(False, description="商品順をランダム化（ホームフィード用）"),

    sort: str | None = Query(None, description="recommended など"),

) -> FeedProductList:

    result = catalog.list_products(
        db,
        skip=skip,
        limit=limit,
        category=category,
        q=q,
        tag=tag,
        shop_id=shop_id,
        shuffle=shuffle,
        sort=sort,
    )
    if result.items:
        first = result.items[0]
        log_unicode_sample("api_response", first.name, product_id=first.id)
        log_unicode_json_stage("api_response", result.model_dump())
    return result



@router.get("/products/{product_id}", response_model=FeedProduct)

def get_feed_product(product_id: int, db: Session = Depends(get_db)) -> FeedProduct:

    product = catalog.get_product(db, product_id)

    if not product:

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

    log_unicode_sample("api_response", product.name, product_id=product.id)
    log_unicode_json_stage("api_response", product.model_dump())
    return product





@router.post("/products/cache/invalidate")

def invalidate_product_cache() -> dict[str, str]:

    """商品キャッシュをクリア（管理用）"""

    if not settings.DEBUG:

        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")

    catalog.invalidate_cache()

    return {"status": "ok"}


