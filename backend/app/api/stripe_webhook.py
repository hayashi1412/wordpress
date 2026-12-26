"""Stripe Webhook → WooCommerce 注文作成"""

from __future__ import annotations

import logging

import stripe
from fastapi import APIRouter, HTTPException, Request, status

from app.core.config import settings
from app.schemas.checkout import StripeWebhookResponse
from app.services.stripe_service import construct_webhook_event
from app.services.woocommerce_client import WooCommerceClient

logger = logging.getLogger(__name__)

router = APIRouter()


def _get_wc_client() -> WooCommerceClient:
    if not settings.woocommerce_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WooCommerce API キー（.env）が未設定です",
        )
    return WooCommerceClient(
        base_url=settings.WOOCOMMERCE_URL,
        consumer_key=settings.WOOCOMMERCE_CONSUMER_KEY,
        consumer_secret=settings.WOOCOMMERCE_CONSUMER_SECRET,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
        timeout=60.0,
    )


def _handle_checkout_completed(session: stripe.checkout.Session) -> StripeWebhookResponse:
    session_id = session.id
    metadata = session.metadata or {}

    try:
        product_id = int(metadata.get("woocommerce_product_id", 0))
        quantity = int(metadata.get("quantity", 1))
    except (TypeError, ValueError) as exc:
        logger.error("Invalid session metadata: %s", metadata)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Checkout セッションの metadata が不正です",
        ) from exc

    if product_id <= 0 or quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="商品 ID または数量が metadata に含まれていません",
        )

    wc = _get_wc_client()

    existing = wc.find_order_by_stripe_session(session_id)
    if existing:
        order_id = int(existing.get("id", 0))
        logger.info("Order already exists for session %s: order_id=%s", session_id, order_id)
        return StripeWebhookResponse(
            received=True,
            event_type="checkout.session.completed",
            order_id=order_id,
            message="注文は既に作成済みです（冪等）",
        )

    customer_email: str | None = None
    customer_phone: str | None = None
    if session.customer_details:
        customer_email = session.customer_details.email or None
        customer_phone = getattr(session.customer_details, "phone", None) or None
    if not customer_email and session.customer_email:
        customer_email = session.customer_email

    shipping_info: dict[str, str] | None = None
    raw_shipping = getattr(session, "shipping_details", None)
    if not raw_shipping:
        collected = getattr(session, "collected_information", None)
        if collected:
            raw_shipping = getattr(collected, "shipping_details", None)
    if raw_shipping:
        addr = getattr(raw_shipping, "address", None)
        name = (getattr(raw_shipping, "name", None) or "").strip()
        if addr:
            parts = name.split(None, 1)
            first_name = parts[0] if parts else name
            last_name = parts[1] if len(parts) > 1 else ""
            shipping_info = {
                "first_name": first_name,
                "last_name": last_name,
                "address_1": str(getattr(addr, "line1", None) or ""),
                "address_2": str(getattr(addr, "line2", None) or ""),
                "city": str(getattr(addr, "city", None) or ""),
                "state": str(getattr(addr, "state", None) or ""),
                "postcode": str(getattr(addr, "postal_code", None) or ""),
                "country": str(getattr(addr, "country", None) or "JP"),
            }
            if customer_phone:
                shipping_info["phone"] = customer_phone

    payment_intent = (
        session.payment_intent
        if isinstance(session.payment_intent, str)
        else (session.payment_intent.id if session.payment_intent else None)
    )

    order_status = settings.STRIPE_ORDER_STATUS
    if order_status not in ("processing", "completed"):
        order_status = "processing"

    try:
        order = wc.create_paid_order(
            product_id=product_id,
            quantity=quantity,
            stripe_session_id=session_id,
            customer_email=customer_email,
            customer_phone=customer_phone,
            shipping_address=shipping_info,
            stripe_payment_intent=payment_intent,
            order_status=order_status,
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("WooCommerce order creation failed for session %s", session_id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"WooCommerce 注文の作成に失敗しました: {exc}",
        ) from exc

    order_id = int(order.get("id", 0))
    logger.info(
        "WooCommerce order created: id=%s product_id=%s qty=%s session=%s",
        order_id,
        product_id,
        quantity,
        session_id,
    )

    return StripeWebhookResponse(
        received=True,
        event_type="checkout.session.completed",
        order_id=order_id,
        message="支払い済み注文を作成しました",
    )


@router.post("/webhook", response_model=StripeWebhookResponse)
async def stripe_webhook(request: Request) -> StripeWebhookResponse:
    """
    Stripe Webhook を受信します。
    checkout.session.completed で WooCommerce に支払い済み注文を作成します。
    """
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    event = construct_webhook_event(payload, sig_header)
    logger.info("Stripe webhook received: type=%s id=%s", event.type, event.id)

    if event.type == "checkout.session.completed":
        session = event.data.object
        if not isinstance(session, stripe.checkout.Session):
            session = stripe.checkout.Session.construct_from(
                event.data.object, stripe.api_key
            )
        return _handle_checkout_completed(session)

    logger.debug("Stripe webhook ignored: %s", event.type)
    return StripeWebhookResponse(
        received=True,
        event_type=event.type,
        message="処理対象外のイベントです",
    )
