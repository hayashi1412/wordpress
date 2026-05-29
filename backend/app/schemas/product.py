from pydantic import BaseModel, ConfigDict


class ProductBase(BaseModel):
    title: str
    short_description: str | None = None
    description: str | None = None
    price: int
    sku: str | None = None
    categories: str | None = None
    tags: str | None = None
    in_stock: bool = True
    video_url: str | None = None
    thumbnail_url: str | None = None


class ProductResponse(ProductBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    wp_id: int | None = None
    sale_price: int | None = None
    regular_price: int | None = None
    stock_quantity: int | None = None


class ProductListResponse(BaseModel):
    items: list[ProductResponse]
    total: int
