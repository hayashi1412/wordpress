from pydantic import BaseModel, Field


class FeedProduct(BaseModel):
    id: int
    name: str
    price: int
    shipping_fee: int = 0
    shop_id: int = 1
    shop_name: str | None = None
    shop_logo_url: str | None = None
    image_url: str | None = None
    image_urls: list[str] = Field(default_factory=list)
    video_url: str | None = None
    description: str | None = None
    category: str | None = None
    tags: list[str] = Field(default_factory=list)
    in_stock: bool = True
    colors: list[str] = Field(default_factory=list)
    sizes: list[str] = Field(default_factory=list)
    status: str | None = None


class ShopItem(BaseModel):
    id: int
    name: str
    product_count: int
    image_url: str | None = None


class FeedProductList(BaseModel):
    items: list[FeedProduct]
    total: int


class CategoryItem(BaseModel):
    slug: str
    name: str
    count: int
    image_url: str | None = None


class TagItem(BaseModel):
    slug: str
    name: str
    image_url: str | None = None
