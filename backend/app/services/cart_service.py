import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.cart import Cart, CartItem
from app.models.product import Product
from app.models.user import User


def get_or_create_cart(
    db: Session,
    user: User | None,
    session_id: str | None,
) -> Cart:
    if user:
        cart = db.query(Cart).filter(Cart.user_id == user.id).first()
        if cart:
            return cart
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
        return cart

    if not session_id:
        session_id = str(uuid.uuid4())
        cart = Cart(session_id=session_id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
        return cart

    cart = db.query(Cart).filter(Cart.session_id == session_id).first()
    if cart:
        return cart

    cart = Cart(session_id=session_id)
    db.add(cart)
    db.commit()
    db.refresh(cart)
    return cart


def load_cart(db: Session, cart_id: int) -> Cart:
    cart = (
        db.query(Cart)
        .options(joinedload(Cart.items).joinedload(CartItem.product))
        .filter(Cart.id == cart_id)
        .first()
    )
    if not cart:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart not found")
    return cart


def add_item(db: Session, cart: Cart, product_id: int, quantity: int) -> CartItem:
    product = db.get(Product, product_id)
    if not product or not product.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    if not product.in_stock:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Out of stock")

    item = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id, CartItem.product_id == product_id)
        .first()
    )
    if item:
        item.quantity += quantity
    else:
        item = CartItem(cart_id=cart.id, product_id=product_id, quantity=quantity)
        db.add(item)
    db.commit()
    db.refresh(item)
    return item


def cart_totals(cart: Cart) -> tuple[int, int]:
    total = sum(item.product.price * item.quantity for item in cart.items)
    count = sum(item.quantity for item in cart.items)
    return total, count
