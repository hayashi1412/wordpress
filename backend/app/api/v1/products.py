from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.product import Product
from app.schemas.product import ProductListResponse, ProductResponse

router = APIRouter()


@router.get("", response_model=ProductListResponse)
def list_products(
    db: Session = Depends(get_db),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    category: str | None = None,
) -> ProductListResponse:
    query = db.query(Product).filter(Product.is_published.is_(True))
    if category:
        query = query.filter(Product.categories.contains(category))
    total = query.count()
    items = (
        query.order_by(Product.id.desc()).offset(skip).limit(limit).all()
    )
    return ProductListResponse(
        items=[ProductResponse.model_validate(p) for p in items],
        total=total,
    )


@router.get("/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)) -> Product:
    product = db.get(Product, product_id)
    if not product or not product.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return product
