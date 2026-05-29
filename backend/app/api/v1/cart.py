from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional
from app.core.database import get_db
from app.models.cart import CartItem
from app.models.user import User
from app.schemas.cart import (
    CartItemCreate,
    CartItemResponse,
    CartItemUpdate,
    CartResponse,
)
from app.services.cart_service import (
    add_item,
    cart_totals,
    get_or_create_cart,
    load_cart,
)

router = APIRouter()


def build_cart_response(cart) -> CartResponse:
    total, count = cart_totals(cart)
    return CartResponse(
        id=cart.id,
        items=[
            CartItemResponse(
                id=item.id,
                product_id=item.product_id,
                quantity=item.quantity,
                product=item.product,
            )
            for item in cart.items
        ],
        total_amount=total,
        item_count=count,
    )


@router.get("", response_model=CartResponse)
def get_cart(
    response: Response,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
    x_cart_session: str | None = Header(default=None),
) -> CartResponse:
    cart = get_or_create_cart(db, current_user, x_cart_session)
    if not current_user and cart.session_id:
        response.headers["X-Cart-Session"] = cart.session_id
    cart = load_cart(db, cart.id)
    return build_cart_response(cart)


@router.post("/items", response_model=CartItemResponse, status_code=status.HTTP_201_CREATED)
def add_cart_item(
    payload: CartItemCreate,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
    x_cart_session: str | None = Header(default=None),
) -> CartItemResponse:
    cart = get_or_create_cart(db, current_user, x_cart_session)
    if not current_user and cart.session_id:
        response.headers["X-Cart-Session"] = cart.session_id
    item = add_item(db, cart, payload.product_id, payload.quantity)
    from sqlalchemy.orm import joinedload

    item = (
        db.query(CartItem)
        .options(joinedload(CartItem.product))
        .filter(CartItem.id == item.id)
        .one()
    )
    return CartItemResponse(
        id=item.id,
        product_id=item.product_id,
        quantity=item.quantity,
        product=item.product,
    )


@router.patch("/items/{item_id}", response_model=CartItemResponse)
def update_cart_item(
    item_id: int,
    payload: CartItemUpdate,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
    x_cart_session: str | None = Header(default=None),
) -> CartItemResponse:
    cart = get_or_create_cart(db, current_user, x_cart_session)
    item = db.get(CartItem, item_id)
    if not item or item.cart_id != cart.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    item.quantity = payload.quantity
    db.commit()
    from sqlalchemy.orm import joinedload

    item = (
        db.query(CartItem)
        .options(joinedload(CartItem.product))
        .filter(CartItem.id == item.id)
        .first()
    )
    return CartItemResponse(
        id=item.id,
        product_id=item.product_id,
        quantity=item.quantity,
        product=item.product,
    )


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cart_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
    x_cart_session: str | None = Header(default=None),
) -> None:
    cart = get_or_create_cart(db, current_user, x_cart_session)
    item = db.get(CartItem, item_id)
    if not item or item.cart_id != cart.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    db.delete(item)
    db.commit()
