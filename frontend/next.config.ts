import type { NextConfig } from "next";

const FASTAPI_ORIGIN =
  process.env.INTERNAL_API_URL ?? "http://127.0.0.1:3001";

/** Capacitor 向け静的エクスポート（npm run build:cap） */
const isCapacitorBuild = process.env.CAPACITOR === "1";

const nextConfig: NextConfig = {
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
              source: "/api/products/upload",
              destination: `${FASTAPI_ORIGIN}/api/products/upload`,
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
              source: "/api/v1/:path*",
              destination: `${FASTAPI_ORIGIN}/api/v1/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
