from pydantic import BaseModel, Field


class ProductUploadResponse(BaseModel):
    ok: bool = True
    product_id: int
    title: str
    status: str = "publish"
    media_id: int | None = None
    media_url: str | None = None
    message: str = "商品を WordPress / WooCommerce に登録しました"


class ProductDeleteResponse(BaseModel):
    ok: bool = True
    product_id: int
    message: str = "商品を削除しました"


class MyListingDraft(BaseModel):
    """出品フォーム再編集用（下書き・公開済み）"""

    product_id: int
    title: str
    price: int
    shipping_fee: int = 0
    description: str
    category_id: int | None = None
    tags: list[str] = Field(default_factory=list)
    status: str
    image_urls: list[str] = Field(default_factory=list)


class WCCategoryItem(BaseModel):
    """WooCommerce 商品カテゴリー（親子連動 UI 用）"""

    id: int
    name: str
    slug: str
    parent: int = 0
    count: int = 0


class WCTagItem(BaseModel):
    """WooCommerce 商品タグ（出品フォーム用）"""

    id: int
    name: str
    slug: str
    count: int = 0
