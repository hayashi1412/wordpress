import type { NextConfig } from "next";

const FASTAPI_ORIGIN =
  process.env.INTERNAL_API_URL ?? "http://127.0.0.1:3001";

/** Capacitor 向け静的エクスポート（npm run build:cap） */
const isCapacitorBuild = process.env.CAPACITOR === "1";

/** ngrok 等で dev サーバーを外部公開するときの Origin 許可（Next.js 16+） */
const allowedDevOrigins = [
  "*.ngrok-free.dev",
  "*.ngrok-free.app",
  ...(process.env.ALLOWED_DEV_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) ?? []),
];

const nextConfig: NextConfig = {
  allowedDevOrigins,
  ...(isCapacitorBuild
    ? {
        output: "export",
        trailingSlash: true,
      }
    : {}),
  images: {
    unoptimized: isCapacitorBuild,
    remotePatterns: [
      { protocol: "https", hostname: "nevers.me", pathname: "/**" },
    ],
  },
  // 静的エクスポート時は rewrites 不可（API は NEXT_PUBLIC_API_URL で FastAPI 直叩き）
  ...(!isCapacitorBuild
    ? {
        async rewrites() {
          return [
            {
              source: "/api/products/:id/related",
              destination: `${FASTAPI_ORIGIN}/api/products/:id/related`,
            },
            {
              source: "/api/products/upload",
              destination: `${FASTAPI_ORIGIN}/api/products/upload`,
            },
            {
              source: "/api/products/mine/:path*",
              destination: `${FASTAPI_ORIGIN}/api/products/mine/:path*`,
            },
            {
              source: "/api/product-categories",
              destination: `${FASTAPI_ORIGIN}/api/product-categories`,
            },
            {
              source: "/api/product-tags",
              destination: `${FASTAPI_ORIGIN}/api/product-tags`,
            },
            {
              source: "/api/checkout",
              destination: `${FASTAPI_ORIGIN}/api/checkout`,
            },
            {
              source: "/api/stripe/webhook",
              destination: `${FASTAPI_ORIGIN}/api/stripe/webhook`,
            },
            {
              source: "/api/auth/:path*",
              destination: `${FASTAPI_ORIGIN}/api/auth/:path*`,
            },
            {
              source: "/api/shops/:path*",
              destination: `${FASTAPI_ORIGIN}/api/shops/:path*`,
            },
            {
              source: "/api/interactions/:path*",
              destination: `${FASTAPI_ORIGIN}/api/interactions/:path*`,
            },
            {
              source: "/api/gifts/:path*",
              destination: `${FASTAPI_ORIGIN}/api/gifts/:path*`,
            },
            {
              source: "/api/inbox",
              destination: `${FASTAPI_ORIGIN}/api/inbox`,
            },
            {
              source: "/api/user-messages/:path*",
              destination: `${FASTAPI_ORIGIN}/api/user-messages/:path*`,
            },
            {
              source: "/api/notifications/:path*",
              destination: `${FASTAPI_ORIGIN}/api/notifications/:path*`,
            },
            {
              source: "/api/posts",
              destination: `${FASTAPI_ORIGIN}/api/posts`,
            },
            {
              source: "/api/posts/:path*",
              destination: `${FASTAPI_ORIGIN}/api/posts/:path*`,
            },
            {
              source: "/api/users/:path*",
              destination: `${FASTAPI_ORIGIN}/api/users/:path*`,
            },
            {
              source: "/api/v1/:path*",
              destination: `${FASTAPI_ORIGIN}/api/v1/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
