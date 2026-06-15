"""MySQL 接続 URL / pymysql パラメータ（utf8mb4 明示）"""

from __future__ import annotations

from typing import Any
from urllib.parse import quote_plus, urlparse

try:
    import pymysql.cursors
except ImportError:  # pragma: no cover
    pymysql = None  # type: ignore[assignment]


def build_mysql_sqlalchemy_url(
    *,
    host: str,
    port: int,
    user: str,
    password: str,
    database: str,
) -> str:
    """Xserver 等向け mysql+pymysql:// URL を組み立てる（パスワードは URL エンコード）"""
    return (
        f"mysql+pymysql://{quote_plus(user)}:{quote_plus(password)}"
        f"@{host}:{port}/{database}?charset=utf8mb4"
    )


def ensure_mysql_charset(database_url: str) -> str:
    """SQLAlchemy 用 URL に charset=utf8mb4 が無ければ付与する"""
    if "mysql" not in database_url or "charset=" in database_url:
        return database_url
    sep = "&" if "?" in database_url else "?"
    return f"{database_url}{sep}charset=utf8mb4"


def parse_mysql_url(database_url: str) -> dict[str, Any]:
    """
    mysql+pymysql:// 形式の URL を pymysql.connect 用 dict に変換。
    WordPress は utf8mb4 のため charset / init_command を必ず付与する。
    """
    if pymysql is None:
        raise RuntimeError("pymysql is not installed. Run: pip install pymysql")

    normalized = database_url.replace("mysql+pymysql://", "mysql://").replace(
        "mysql://", "http://"
    )
    parsed = urlparse(normalized)
    return {
        "host": parsed.hostname or "localhost",
        "port": parsed.port or 3306,
        "user": parsed.username or "",
        "password": parsed.password or "",
        "database": (parsed.path or "").lstrip("/"),
        "charset": "utf8mb4",
        "use_unicode": True,
        "init_command": "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
        "cursorclass": pymysql.cursors.DictCursor,
        "connect_timeout": 10,
        "read_timeout": 30,
    }
