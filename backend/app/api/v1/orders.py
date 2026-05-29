import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.cart import Cart
from app.models.order import Order, OrderItem, OrderStatus, Payment, PaymentStatus
from app.models.user import User
from app.schemas.order import (
    CheckoutRequest,
    OrderResponse,
    PaymentConfirmRequest,
    PaymentIntentRequest,
    PaymentIntentResponse,
)
from app.services.cart_service import cart_totals, load_cart

router = APIRouter()


@router.post("/checkout", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def checkout(
    payload: CheckoutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Order:
    cart = (
        db.query(Cart)
        .filter(Cart.user_id == current_user.id)
        .first()
    )
    if not cart:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty")
    cart = load_cart(db, cart.id)
    if not cart.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cart is empty")

    total, _ = cart_totals(cart)
    order = Order(
        user_id=current_user.id,
        total_amount=total,
        shipping_address=payload.shipping_address,
        status=OrderStatus.PENDING.value,
    )
    db.add(order)
    db.flush()

    for item in cart.items:
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=item.product_id,
                product_title=item.product.title,
                unit_price=item.product.price,
                quantity=item.quantity,
            )
        )

    for item in list(cart.items):
        db.delete(item)

    db.commit()
    db.refresh(order)
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order.id)
        .first()
    )
    return order


@router.get("/{order_id}", response_model=OrderResponse)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Order:
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order_id, Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


@router.post("/payments/intent", response_model=PaymentIntentResponse)
def create_payment_intent(
    payload: PaymentIntentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PaymentIntentResponse:
    order = (
        db.query(Order)
        .filter(Order.id == payload.order_id, Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status != OrderStatus.PENDING.value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Order not payable")

    intent_id = f"pi_mock_{uuid.uuid4().hex[:24]}"
    payment = Payment(
        order_id=order.id,
        payment_intent_id=intent_id,
        amount=order.total_amount,
        status=PaymentStatus.PENDING.value,
    )
    db.add(payment)
    db.commit()

    return PaymentIntentResponse(
        payment_intent_id=intent_id,
        client_secret=f"{intent_id}_secret",
        amount=order.total_amount,
    )


@router.post("/payments/confirm", response_model=OrderResponse)
def confirm_payment(
    payload: PaymentConfirmRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Order:
    payment = (
        db.query(Payment)
        .filter(Payment.payment_intent_id == payload.payment_intent_id)
        .first()
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")

    order = db.get(Order, payment.order_id)
    if not order or order.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    payment.status = PaymentStatus.SUCCEEDED.value
    order.status = OrderStatus.PAID.value
    db.commit()

    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order.id)
        .first()
    )
    return order
