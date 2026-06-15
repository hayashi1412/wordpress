import { config as loadEnv } from "dotenv";
import { resolve } from "path";
import type { CapacitorConfig } from "@capacitor/cli";

loadEnv({ path: resolve(__dirname, ".env.local") });
loadEnv({ path: resolve(__dirname, ".env") });

/**
 * Capacitor 設定
 *
 * 【開発】実機・シミュレータで Next.js dev をそのまま表示する場合:
 *   1. .env.local に CAP_DEV_SERVER_URL=http://あなたのPCのLAN-IP:3000 を設定
 *   2. npm run dev:mobile で Next を 0.0.0.0 で起動
 *   3. npm run cap:sync:dev && npm run cap:open:android（または ios）
 *
 * 【本番ビルド】静的エクスポートを out に出力して同梱する場合:
 *   1. CAP_DEV_SERVER_URL を未設定（または削除）
 *   2. npm run build:cap && npm run cap:sync
 */
const devServerUrl = process.env.CAP_DEV_SERVER_URL;

const config: CapacitorConfig = {
  appId: "me.nevers.shop",
  appName: "NEVERS",
  webDir: "out",
  //bundledWebRuntime: false,
  server: devServerUrl
    ? {
        url: devServerUrl,
        cleartext: devServerUrl.startsWith("http://"),
        androidScheme: "http",
      }
    : undefined,
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 2000,
      backgroundColor: "#09090b",
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#09090b",
    },
  },
};

export default config;
