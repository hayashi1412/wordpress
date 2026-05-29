from pydantic import BaseModel, ConfigDict, Field


class CheckoutRequest(BaseModel):
    shipping_address: str = Field(min_length=5)


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_title: str
    unit_price: int
    quantity: int


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    total_amount: int
    shipping_address: str | None
    items: list[OrderItemResponse]


class PaymentIntentRequest(BaseModel):
    order_id: int


class PaymentIntentResponse(BaseModel):
    payment_intent_id: str
    client_secret: str
    amount: int
    currency: str = "jpy"


class PaymentConfirmRequest(BaseModel):
    payment_intent_id: str
