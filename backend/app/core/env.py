"""backend/.env をプロジェクトルート基準で読み込む（import より前に実行すること）"""

from pathlib import Path

from dotenv import load_dotenv

# backend/app/core/env.py → backend/
BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent
ENV_FILE = BACKEND_ROOT / ".env"


def load_env() -> Path:
    """python-dotenv で .env を読み込む。存在しなくても OS の環境変数はそのまま使う。"""
    if ENV_FILE.is_file():
        load_dotenv(ENV_FILE, override=False)
    return ENV_FILE
