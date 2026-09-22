from pathlib import Path

from pydantic import computed_field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.env import BACKEND_ROOT, load_env
from app.utils.mysql_conn import build_mysql_sqlalchemy_url, ensure_mysql_charset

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

    # アプリ DB（カート・注文・フォロー・DM 等）— MySQL 推奨（Xserver 共有可）
    # フル URL を直接指定する場合:
    # DATABASE_URL=mysql+pymysql://user:pass@mysqlXXX.xserver.jp:3306/dbname?charset=utf8mb4
    DATABASE_URL: str = ""

    # または個別指定（パスワードに @ 等が含まれる場合はこちらが安全）
    MYSQL_HOST: str = ""
    MYSQL_PORT: int = 3306
    MYSQL_USER: str = ""
    MYSQL_PASSWORD: str = ""
    MYSQL_DATABASE: str = ""
    MYSQL_DB: str = ""

    # Render 等から Xserver MySQL へ SSH トンネル経由で接続
    USE_SSH_TUNNEL: bool = False
    SSH_HOST: str = ""
    SSH_PORT: int = 22
    SSH_USER: str = ""
    SSH_PASSWORD: str = ""
    # トンネル先の MySQL（Xserver 上では通常 127.0.0.1）
    MYSQL_REMOTE_HOST: str = "127.0.0.1"

    SECRET_KEY: str = "change-me-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    SHOP_BASE_URL: str = "https://nevers.me"
    FRONTEND_URL: str = "http://localhost:3000"
    DEFAULT_SAMPLE_VIDEO_URL: str = ""
    DEFAULT_SHOP_ID: int = 1
    DEFAULT_SHOP_NAME: str = "NEVERS"

    # Eve 公式アカウント（user_nicename）。ID が分かる場合は EVE_SHOP_USER_ID で上書き可
    EVE_USER_NICENAME: str = "eve"
    EVE_LOGIN_EMAIL: str = "info@nevers.me"
    EVE_SHOP_USER_ID: int = 0

    # 商品データソース: auto | woocommerce | mysql | local
    PRODUCT_SOURCE: str = "auto"
    PRODUCT_CACHE_TTL_SECONDS: int = 300

    # WooCommerce REST API
    WOOCOMMERCE_URL: str = ""
    WOOCOMMERCE_CONSUMER_KEY: str = ""
    WOOCOMMERCE_CONSUMER_SECRET: str = ""
    WOOCOMMERCE_VERIFY_SSL: bool = True
    WOOCOMMERCE_TIMEOUT_SECONDS: float = 90.0
    WOOCOMMERCE_MAX_PRODUCT_PAGES: int = 10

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

    @field_validator("EVE_SHOP_USER_ID", mode="before")
    @classmethod
    def coerce_eve_shop_user_id(cls, value: object) -> int:
        if value is None:
            return 0
        if isinstance(value, str):
            text = value.split("#", 1)[0].strip()
            if not text:
                return 0
            value = text
        try:
            parsed = int(value)  # type: ignore[arg-type]
            return parsed if parsed > 0 else 0
        except (TypeError, ValueError):
            return 0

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

    @property
    def mysql_database_name(self) -> str:
        return (self.MYSQL_DB or self.MYSQL_DATABASE).strip()

    @computed_field  # type: ignore[prop-decorator]
    @property
    def ssh_tunnel_enabled(self) -> bool:
        if not self.USE_SSH_TUNNEL:
            return False
        return bool(self.SSH_HOST.strip() and self.SSH_USER.strip())

    def build_mysql_url_for_host(self, host: str, port: int) -> str:
        if not self.MYSQL_USER or not self.mysql_database_name:
            raise RuntimeError(
                "SSH トンネル利用時は MYSQL_USER と MYSQL_DB（または MYSQL_DATABASE）が必要です"
            )
        return build_mysql_sqlalchemy_url(
            host=host,
            port=port,
            user=self.MYSQL_USER.strip(),
            password=self.MYSQL_PASSWORD,
            database=self.mysql_database_name,
        )

    def get_database_url(self) -> str:
        """
        SQLAlchemy 接続 URL を解決する。
        優先順: DATABASE_URL（mysql）> MYSQL_* 個別指定 > DATABASE_URL（sqlite、移行用）

        SSH トンネル有効時は database.py 側でトンネル確立後に URL を組み立てるため、
        ここでは直接接続用 URL のみ返す。
        """
        if self.ssh_tunnel_enabled:
            if self.MYSQL_HOST and self.MYSQL_USER and self.mysql_database_name:
                return self.build_mysql_url_for_host(
                    self.MYSQL_HOST.strip(),
                    self.MYSQL_PORT,
                )
            raise RuntimeError(
                "USE_SSH_TUNNEL=true のときは MYSQL_HOST / MYSQL_USER / "
                "MYSQL_DB（または MYSQL_DATABASE）を設定してください"
            )

        explicit = self.DATABASE_URL.strip()
        if explicit.startswith("mysql"):
            return ensure_mysql_charset(explicit)

        if self.MYSQL_HOST and self.MYSQL_USER and self.mysql_database_name:
            return build_mysql_sqlalchemy_url(
                host=self.MYSQL_HOST.strip(),
                port=self.MYSQL_PORT,
                user=self.MYSQL_USER.strip(),
                password=self.MYSQL_PASSWORD,
                database=self.mysql_database_name,
            )

        if explicit.startswith("sqlite"):
            return explicit

        raise RuntimeError(
            "DB 接続が未設定です。.env に MYSQL_HOST / MYSQL_USER / MYSQL_DATABASE "
            "または DATABASE_URL=mysql+pymysql://... を設定してください。"
        )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def database_backend_label(self) -> str:
        url = self.get_database_url()
        if url.startswith("sqlite"):
            return "sqlite"
        if "mysql" in url:
            return "mysql"
        return "other"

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
