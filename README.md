# TikTok風 ECサイト（WordPress移行プロジェクト）

Python（FastAPI）バックエンドと Next.js フロントエンドのモノレポ構成です。

## フォルダ構成

```
.
├── backend/                 # Python API (FastAPI)
│   ├── app/
│   │   ├── api/v1/          # REST API エンドポイント
│   │   ├── core/            # 設定・DB接続
│   │   ├── models/          # SQLAlchemy モデル
│   │   ├── schemas/         # Pydantic スキーマ
│   │   └── services/        # ビジネスロジック
│   └── tests/
├── frontend/                # Next.js (App Router)
│   └── src/
│       ├── app/             # ページ（フィード・カート・アカウント）
│       ├── components/      # UIコンポーネント
│       ├── lib/               # APIクライアント
│       └── types/             # TypeScript型定義
└── docker-compose.yml
```

## ローカル開発

### バックエンド

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
# SSL 証明書エラーが出る場合（社内プロキシ等）:
# pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

- API: http://localhost:8000
- ドキュメント: http://localhost:8000/docs

### フロントエンド

```bash
cd frontend
npm install
# SSL 証明書エラー (UNABLE_TO_VERIFY_LEAF_SIGNATURE) が出る場合:
#   $env:NODE_OPTIONS="--use-system-ca"   # PowerShell（セッション毎）
# frontend/.npmrc に node-options=--use-system-ca を設定済み
cp .env.local.example .env.local
npm run dev
```

- アプリ: http://localhost:3000

### Docker（PostgreSQL + API + フロント）

```bash
docker compose up --build
```

## WordPress 商品CSVのインポート

WooCommerce の商品エクスポート CSV を DB に取り込みます。

```bash
cd backend
.\.venv\Scripts\activate
python scripts/import_wp_products.py --csv "C:\Users\hayas\Downloads\wp_products.csv"
```

- `simple` かつ公開済み・価格ありの商品をインポート（variable / grouped の親商品はスキップ）
- 再実行時は `wp_id` で upsert

## API 概要

| エンドポイント | 説明 |
|----------------|------|
| `POST /api/v1/auth/register` | ユーザー登録 |
| `POST /api/v1/auth/login` | JWT 取得 |
| `GET /api/v1/products` | 商品一覧（フィード用） |
| `GET/POST /api/v1/cart` | カート（ゲストは `X-Cart-Session` ヘッダ） |
| `POST /api/v1/orders/checkout` | 注文作成（要ログイン） |
| `POST /api/v1/orders/payments/intent` | 決済インテント（モック） |
| `POST /api/v1/orders/payments/confirm` | 決済確定 |

## 次のステップ

1. 動画アセットを S3 等に移行し `video_url` を設定
2. Stripe 本番連携（現在はモック決済）
3. WordPress ユーザー・注文履歴の移行
