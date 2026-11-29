import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * Content Security Policy.
 * Pages are statically generated, so per-request nonces are not available;
 * 'unsafe-inline' is kept for Next's inline bootstrap scripts only. Everything
 * else is locked to 'self' plus Cloudflare Turnstile.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self' blob:",
  `connect-src 'self' ${TURNSTILE}${isDev ? " ws:" : ""}`,
  `frame-src ${TURNSTILE}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
  .join("; ")
  .replace(/\s+/g, " ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

/**
 * GitHub Pages preview build (GITHUB_PAGES=true): a fully static export served from
 * https://<user>.github.io/<repo>/. Pages has no server, so there is no image optimiser,
 * no custom headers and no API route (the workflow removes app/api before building).
 */
const pages = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = pages
  ? {
      output: "export",
      basePath,
      trailingSlash: true,
      reactStrictMode: true,
      // phones and small slots get the 640px copy of each photo, larger screens the original
      images: { loader: "custom", loaderFile: "./lib/pagesImageLoader.ts" },
    }
  : {
      poweredByHeader: false,
      reactStrictMode: true,
      images: { formats: ["image/avif", "image/webp"] },
      async headers() {
        return [{ source: "/:path*", headers: securityHeaders }];
      },
    };

export default nextConfig;
