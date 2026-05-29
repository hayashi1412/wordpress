# Capacitor（iOS / Android）セットアップ

## 前提

- Node.js / npm
- **Android**: Android Studio + SDK
- **iOS**: macOS + Xcode（Windows では iOS シミュレータは不可。実機ビルドは Mac が必要）

## インストール済みパッケージ

- `@capacitor/core` `@capacitor/cli`
- `@capacitor/android` `@capacitor/ios`
- `@capacitor/splash-screen` `@capacitor/status-bar`

## 初期設定（済み）

```powershell
cd c:\wordpress\frontend
npm install
npx cap add android   # 初回のみ
# npx cap add ios     # Mac のみ
```

設定ファイル: `capacitor.config.ts`（`webDir: "out"`）

---

## 開発中の一番簡単な確認方法（推奨）

**実機・エミュレータの WebView が、PC 上の Next.js 開発サーバーを表示する**方式です。  
`out` への静的ビルドは不要で、HMR もそのまま使えます。

### 1. PC の LAN IP を調べる

```powershell
ipconfig
# 例: 192.168.1.10
```

### 2. `.env.local` に追記

```env
CAP_DEV_SERVER_URL=http://192.168.1.10:3000
INTERNAL_API_URL=http://127.0.0.1:3001
```

※ 実機は `localhost` ではなく **PC の IP** が必要です。  
Next の rewrites 経由で FastAPI（:3001）へ中継されます（Next は PC 上で動くため）。

### 3. バックエンド + フロントを起動

```powershell
# ターミナル1
cd c:\wordpress\backend
.\.venv\Scripts\uvicorn app.main:app --reload --port 3001 --host 0.0.0.0

# ターミナル2
cd c:\wordpress\frontend
npm run dev:mobile
```

`dev:mobile` は `--hostname 0.0.0.0` 付きで、同一 Wi‑Fi のスマホからアクセスできます。

### 4. Capacitor に同期して Android Studio を開く

```powershell
cd c:\wordpress\frontend
npm run cap:sync:dev
npm run cap:open:android
```

Android Studio でエミュレータまたは USB 実機を選び **Run**。

### 5. 動作確認

- アプリ起動 → `CAP_DEV_SERVER_URL` の画面（Next dev）が表示される
- フィード・購入フローを実機で操作

### トラブルシュート

| 症状 | 対処 |
|------|------|
| 真っ白 / 接続できない | PC とスマホが同じ Wi‑Fi か、ファイアウォールで 3000 を許可 |
| API エラー | バックエンドが :3001 で起動しているか |
| `cleartext` エラー (Android) | `capacitor.config.ts` の `cleartext: true` を確認（http 利用時） |

---

## 本番向け：静的エクスポート + `out` 同梱

ストア申請用に Web アセットをアプリ内に埋め込む場合:

```powershell
# .env.local 例（CAP_DEV_SERVER_URL は未設定または削除）
NEXT_PUBLIC_API_URL=https://api.example.com

npm run build:cap
npm run cap:sync
npm run cap:open:android
```

### `build:cap` の注意

- `CAPACITOR=1` で `output: "export"` → `out/` に静的 HTML が出力されます
- **`src/app/api/*` の Route Handler は静的エクスポートと両立しません**  
  本番アプリでは `NEXT_PUBLIC_API_URL` で FastAPI に直接接続する設計に移行してください（`api-config.ts` 対応済み）
- ホームなど SSR ページはビルド時にデータ取得されます。動的更新が必要ならクライアント fetch へ移行を検討

---

## よく使うコマンド

| コマンド | 説明 |
|----------|------|
| `npm run dev:mobile` | 実機から見える Next dev |
| `npm run cap:sync` / `cap:sync:dev` | Web → ネイティブへコピー |
| `npm run cap:open:android` | Android Studio を開く |
| `npm run cap:open:ios` | Xcode を開く（Mac） |
| `npm run cap:run:android` | CLI からビルド＆実行 |
| `npm run build:cap` | 静的 `out` ビルド |

---

## ディレクトリ

```
frontend/
  capacitor.config.ts
  out/              # Web アセット（静的ビルド or プレースホルダ）
  android/          # Android ネイティブプロジェクト
  ios/              # iOS（Mac で cap add ios 後）
```

`android/` / `ios/` は Git に含めてチームで共有する運用が一般的です。
