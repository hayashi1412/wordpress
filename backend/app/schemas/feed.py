from pydantic import BaseModel, Field


class FeedProduct(BaseModel):
    id: int
    name: str
    price: int
    image_url: str | None = None
    video_url: str | None = None
    description: str | None = None
    category: str | None = None
    in_stock: bool = True
    colors: list[str] = Field(default_factory=list)
    sizes: list[str] = Field(default_factory=list)


class FeedProductList(BaseModel):
    items: list[FeedProduct]
    total: int


class CategoryItem(BaseModel):
    slug: str
    name: str
    count: int
