"""
FastAPI エントリポイント

起動前に backend/.env を python-dotenv で読み込み、
WooCommerce REST API から商品を取得できることを起動時に検証します。
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.core.env import ENV_FILE, load_env
from app.core.config import settings
from app.core.database import check_database_connection, init_db, shutdown_database
from app.core.json_response import UTF8JSONResponse

# uvicorn が app.main を読み込む最初に .env を適用
load_env()

# 出品デバッグ: app.* のログをコンソールに出力
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

from app.api import (  # noqa: E402
    checkout,
    checkout_status,
    gifts,
    inbox,
    interactions,
    notifications,
    product_upload,
    products_feed,
    shops,
    stripe_webhook,
    user_messages,
    users,
    wp_auth,
)
from app.api.v1.router import api_router  # noqa: E402
from app.services.woocommerce_client import WooCommerceClient  # noqa: E402

logger = logging.getLogger(__name__)


def _mask_secret(value: str, visible: int = 4) -> str:
    if len(value) <= visible:
        return "****"
    return f"{value[:visible]}…{value[-visible:]}"


def verify_woocommerce_connection() -> dict[str, str | int | bool]:
    """WooCommerce REST API への接続テスト（秘密鍵はログに出さない）"""
    if not settings.woocommerce_configured:
        return {
            "ok": False,
            "message": "WOOCOMMERCE_URL / CONSUMER_KEY / CONSUMER_SECRET が未設定です",
        }

    client = WooCommerceClient(
        base_url=settings.WOOCOMMERCE_URL,
        consumer_key=settings.WOOCOMMERCE_CONSUMER_KEY,
        consumer_secret=settings.WOOCOMMERCE_CONSUMER_SECRET,
        verify_ssl=settings.WOOCOMMERCE_VERIFY_SSL,
    )
    sample = client.fetch_products_page(page=1, per_page=5)
    return {
        "ok": True,
        "url": settings.WOOCOMMERCE_URL,
        "key_preview": _mask_secret(settings.WOOCOMMERCE_CONSUMER_KEY),
        "sample_count": len(sample),
    }


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Database backend: %s", settings.database_backend_label)
    try:
        init_db()
        check_database_connection()
        logger.info("Database connection OK")
    except Exception:
        logger.exception("Database initialization failed")
        raise

    logger.info("Loaded env file: %s", ENV_FILE if ENV_FILE.is_file() else "(not found)")
    logger.info("Product source mode: %s", settings.PRODUCT_SOURCE)

    if settings.woocommerce_configured:
        try:
            result = verify_woocommerce_connection()
            if result["ok"]:
                logger.info(
                    "WooCommerce connected: %s (sample %s products)",
                    result["url"],
                    result["sample_count"],
                )
            else:
                logger.warning("WooCommerce: %s", result["message"])
        except Exception:
            logger.exception("WooCommerce connection failed on startup")
    else:
        logger.info("WooCommerce credentials not set — using fallback source")

    yield

    shutdown_database()


app = FastAPI(
    title=settings.APP_NAME,
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
    lifespan=lifespan,
    default_response_class=UTF8JSONResponse,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_PREFIX)
app.include_router(products_feed.router, prefix="/api", tags=["feed"])
app.include_router(shops.router, prefix="/api/shops", tags=["shops"])
app.include_router(product_upload.router, prefix="/api", tags=["products"])
app.include_router(checkout.router, prefix="/api", tags=["checkout"])
app.include_router(checkout_status.router, prefix="/api", tags=["checkout"])
app.include_router(stripe_webhook.router, prefix="/api/stripe", tags=["stripe"])
app.include_router(wp_auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(interactions.router, prefix="/api")
app.include_router(inbox.router, prefix="/api")
app.include_router(user_messages.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(gifts.router, prefix="/api")
app.include_router(users.router, prefix="/api")


@app.get("/health")
def health_check() -> dict[str, str]:
    from app.services.product_catalog import catalog

    return {"status": "ok", "product_source": catalog.get_source()}


@app.get("/api/woocommerce/status")
def woocommerce_status() -> dict:
    """
    WooCommerce 接続状態の確認（デバッグ用）。
    秘密鍵の全文は返しません。
    """
    if not settings.DEBUG:
        raise HTTPException(status_code=403, detail="DEBUG=true のときのみ利用できます")
    try:
        return verify_woocommerce_connection()
    except Exception as exc:
        return {"ok": False, "message": str(exc)}
