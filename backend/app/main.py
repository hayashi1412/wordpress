"""
FastAPI エントリポイント

起動前に backend/.env を python-dotenv で読み込み、
WooCommerce REST API から商品を取得できることを起動時に検証します。
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.core.env import ENV_FILE, load_env
from app.core.config import settings
from app.core.database import (
    check_database_connection,
    init_db,
    is_database_available,
    set_database_available,
    shutdown_database,
)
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
    creator_posts,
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
from app.services.woocommerce_client import WooCommerceClient, create_woocommerce_client  # noqa: E402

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

    client = create_woocommerce_client()
    sample = client.fetch_products_page(page=1, per_page=5)
    return {
        "ok": True,
        "url": settings.WOOCOMMERCE_URL,
        "key_preview": _mask_secret(settings.WOOCOMMERCE_CONSUMER_KEY),
        "sample_count": len(sample),
    }


_warmup_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="catalog-warmup")


def _warm_product_cache() -> None:
    if not is_database_available():
        logger.info("Skipping product cache warmup (database unavailable)")
        return
    try:
        from app.core.database import SessionLocal
        from app.services.product_catalog import catalog

        db = SessionLocal()
        try:
            catalog._load_all(db)
            logger.info("Product catalog cache warmed")
        finally:
            db.close()
    except Exception:
        logger.exception("Product catalog warmup failed")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Database backend: %s", settings.database_backend_label)
    try:
        init_db()
        check_database_connection()
        set_database_available(True)
        logger.info("Database connection OK")
    except Exception:
        set_database_available(False)
        logger.exception(
            "Database unavailable — starting in degraded mode "
            "(WordPress login and product APIs still work)"
        )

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

    loop = asyncio.get_running_loop()
    loop.run_in_executor(_warmup_executor, _warm_product_cache)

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
app.include_router(creator_posts.router, prefix="/api")


@app.get("/health")
def health_check() -> dict[str, str]:
    from app.services.product_catalog import catalog

    status = "ok" if is_database_available() else "degraded"
    return {
        "status": status,
        "product_source": catalog.get_source(),
        "database": "ok" if is_database_available() else "unavailable",
    }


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
