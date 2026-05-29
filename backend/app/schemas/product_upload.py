from pydantic import BaseModel, Field


class ProductUploadResponse(BaseModel):
    ok: bool = True
    product_id: int
    title: str
    media_id: int | None = None
    media_url: str | None = None
    message: str = "商品を WordPress / WooCommerce に登録しました"
