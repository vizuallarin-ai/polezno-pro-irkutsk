import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";
import { DEFAULT_SITE_HOST } from "./lib/site-url";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "form-action 'self'",
      "script-src 'self' 'unsafe-inline' https://mc.yandex.ru https://api-maps.yandex.ru https://*.api-maps.yandex.ru https://yastatic.net",
      "style-src 'self' 'unsafe-inline' https://api-maps.yandex.ru https://*.api-maps.yandex.ru https://yastatic.net",
      "img-src 'self' data: blob: https://mc.yandex.ru https://yastatic.net https://maps.yandex.ru https://*.maps.yandex.net",
      "font-src 'self' data: https://yastatic.net",
      "connect-src 'self' https://mc.yandex.ru https://api-maps.yandex.ru https://*.api-maps.yandex.ru https://yastatic.net https://maps.yandex.ru https://*.maps.yandex.net",
      "media-src 'self' data: blob:",
      "worker-src 'self' blob:",
      "frame-src 'self' https://mc.yandex.ru",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    GIT_COMMIT_SHA:
      process.env.GIT_COMMIT_SHA ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      "",
    BUILD_TIMESTAMP:
      process.env.BUILD_TIMESTAMP ||
      process.env.VERCEL_BUILD_COMPLETED_AT ||
      "",
  },
  async redirects() {
    return [
      {
        source: "/shop",
        destination: "/souvenirs",
        permanent: true,
      },
      {
        source: "/shop/success",
        destination: "/souvenirs/success",
        permanent: true,
      },
      {
        source: "/shop/:slug",
        destination: "/souvenirs/:slug",
        permanent: true,
      },
      {
        source: "/program",
        destination: "/business",
        permanent: true,
      },
      {
        source: "/for-companies",
        destination: "/business",
        permanent: true,
      },
      {
        source: "/excursions",
        destination: "/map",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/owner-control/:path*", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/updates", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/places/:path*", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/routes/:path*", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/articles/:slug", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/events/:slug", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/photos/:path*", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/press", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/my/sw.js", headers: [
        { key: "Service-Worker-Allowed", value: "/my" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      ] },
      { source: "/my/manifest.webmanifest", headers: [
        { key: "Cache-Control", value: "no-cache" },
        { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
      ] },
      { source: "/my/offline.html", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  experimental: {
    globalNotFound: true,
    serverActions: {
      allowedOrigins: [
        DEFAULT_SITE_HOST,
        `www.${DEFAULT_SITE_HOST}`,
        "localhost:3000",
        "127.0.0.1:3000",
      ],
    },
    ...(process.env.PHASE15_DB_POOL_MAX ? { cpus: 1 } : {}),
  },
  images: {
    // Mutable native media must revalidate; upstream immutable assets retain their own TTL.
    minimumCacheTTL: 0,
    remotePatterns: [
      { protocol: "https", hostname: DEFAULT_SITE_HOST },
      { protocol: "https", hostname: `www.${DEFAULT_SITE_HOST}` },
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      { protocol: "https", hostname: "api.qrserver.com" },
      { protocol: "https", hostname: "yandex.ru" },
      { protocol: "https", hostname: "**.yandex.ru" },
      { protocol: "https", hostname: "**.yandex.net" },
    ],
    formats: ["image/avif", "image/webp"],
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
