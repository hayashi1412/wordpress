from pathlib import Path

from pydantic import computed_field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.env import BACKEND_ROOT, load_env

# 他モジュールが Settings を import する前に .env を読み込む
load_env()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    APP_NAME: str = "TikTok EC API"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "sqlite:///./tiktok_ec.db"

    SECRET_KEY: str = "change-me-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    SHOP_BASE_URL: str = "https://nevers.me"
    DEFAULT_SAMPLE_VIDEO_URL: str = ""

    # 商品データソース: auto | woocommerce | mysql | local
    PRODUCT_SOURCE: str = "auto"
    PRODUCT_CACHE_TTL_SECONDS: int = 300

    # WooCommerce REST API
    WOOCOMMERCE_URL: str = ""
    WOOCOMMERCE_CONSUMER_KEY: str = ""
    WOOCOMMERCE_CONSUMER_SECRET: str = ""
    WOOCOMMERCE_VERIFY_SSL: bool = True

    # WordPress サイト URL（未設定時は WOOCOMMERCE_URL / SHOP_BASE_URL を使用）
    WORDPRESS_URL: str = ""

    # WordPress MySQL 直読み（読み取り専用ユーザー推奨）
    WP_DATABASE_URL: str = ""
    WP_TABLE_PREFIX: str = "wp_"

    # Stripe 決済
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""
    STRIPE_PUBLISHABLE_KEY: str = ""
    STRIPE_CURRENCY: str = "jpy"
    STRIPE_SUCCESS_URL: str = (
        "http://localhost:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}"
    )
    STRIPE_CANCEL_URL: str = "http://localhost:3000/checkout/cancel"
    # WooCommerce 注文ステータス（processing または completed）
    STRIPE_ORDER_STATUS: str = "processing"

    @field_validator(
        "WOOCOMMERCE_URL",
        "WOOCOMMERCE_CONSUMER_KEY",
        "WOOCOMMERCE_CONSUMER_SECRET",
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
        mode="before",
    )
    @classmethod
    def strip_env_quotes(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().strip('"').strip("'")
        return value

    @computed_field  # type: ignore[prop-decorator]
    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @computed_field  # type: ignore[prop-decorator]
    @property
    def woocommerce_configured(self) -> bool:
        return bool(
            self.WOOCOMMERCE_URL
            and self.WOOCOMMERCE_CONSUMER_KEY
            and self.WOOCOMMERCE_CONSUMER_SECRET
        )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def wp_mysql_configured(self) -> bool:
        return bool(self.WP_DATABASE_URL)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def wordpress_url(self) -> str:
        """WordPress サイト URL（JWT / WooCommerce 共通）"""
        return (self.WORDPRESS_URL or self.WOOCOMMERCE_URL or self.SHOP_BASE_URL).rstrip("/")

    @computed_field  # type: ignore[prop-decorator]
    @property
    def stripe_configured(self) -> bool:
        return bool(self.STRIPE_SECRET_KEY)


settings = Settings()
