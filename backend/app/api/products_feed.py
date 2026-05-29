from fastapi import APIRouter, Depends, HTTPException, Query, status

from sqlalchemy.orm import Session



from app.core.config import settings

from app.core.database import get_db

from app.schemas.feed import CategoryItem, FeedProduct, FeedProductList

from app.services.product_catalog import catalog



router = APIRouter()





@router.get("/source")

def product_source() -> dict[str, str]:

    """現在の商品データソース（woocommerce / mysql / local）"""

    return {"source": catalog.get_source()}





@router.get("/categories", response_model=list[CategoryItem])

def list_categories(db: Session = Depends(get_db)) -> list[CategoryItem]:

    return catalog.list_categories(db)





@router.get("/products", response_model=FeedProductList)

def list_feed_products(

    db: Session = Depends(get_db),

    skip: int = Query(0, ge=0),

    limit: int = Query(30, ge=1, le=100),

    category: str | None = None,

    q: str | None = None,

) -> FeedProductList:

    return catalog.list_products(db, skip=skip, limit=limit, category=category, q=q)





@router.get("/products/{product_id}", response_model=FeedProduct)

def get_feed_product(product_id: int, db: Session = Depends(get_db)) -> FeedProduct:

    product = catalog.get_product(db, product_id)

    if not product:

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

    return product





@router.post("/products/cache/invalidate")

def invalidate_product_cache() -> dict[str, str]:

    """商品キャッシュをクリア（管理用）"""

    if not settings.DEBUG:

        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Forbidden")

    catalog.invalidate_cache()

    return {"status": "ok"}


