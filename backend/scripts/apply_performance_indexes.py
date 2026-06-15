#!/usr/bin/env python3
"""migrations/001_performance_indexes.sql をアプリ DB に適用する"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from app.core.env import load_env  # noqa: E402

load_env()

from sqlalchemy import text  # noqa: E402

from app.core.database import engine  # noqa: E402

SQL_FILE = BACKEND_ROOT / "migrations" / "001_performance_indexes.sql"


def main() -> None:
    if not SQL_FILE.is_file():
        raise SystemExit(f"SQL file not found: {SQL_FILE}")

    raw = SQL_FILE.read_text(encoding="utf-8")
    statements = [
        s.strip()
        for s in raw.split(";")
        if s.strip() and not s.strip().startswith("--")
    ]

    applied = 0
    with engine.connect() as conn:
        for stmt in statements:
            if not stmt.upper().startswith("CREATE INDEX"):
                continue
            try:
                conn.execute(text(stmt))
                applied += 1
                print(f"OK: {stmt.split('ON')[0].strip()}")
            except Exception as exc:
                print(f"SKIP ({exc}): {stmt[:80]}...")
        conn.commit()

    print(f"Done. Applied {applied} index statement(s).")


if __name__ == "__main__":
    main()
