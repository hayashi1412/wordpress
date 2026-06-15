from pydantic import BaseModel, Field


class ProductUploadResponse(BaseModel):
    ok: bool = True
    product_id: int
    title: str
    media_id: int | None = None
    media_url: str | None = None
    message: str = "商品を WordPress / WooCommerce に登録しました"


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
