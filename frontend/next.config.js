/** @type {import('next').NextConfig} */
// Serve /api/v1/* natively via Next.js serverless routes (bundled 300-tree Random
// Forest model + Vercel Blob state) by default. Set EXTERNAL_BACKEND=1 alongside
// BACKEND_URL only if intentionally proxying to a separate PHP + FastAPI host.
const BACKEND_URL =
  process.env.EXTERNAL_BACKEND === '1'
    ? (process.env.BACKEND_URL || '')
        .replace(/^ï»¿/, '')
        .trim()
        .replace(/\/+$/, '')
    : '';

const nextConfig = {
  experimental: {
    outputFileTracingIncludes: {
      '/api/v1/**': ['./src/data/rf_model.json.gz'],
    },
  },
  async rewrites() {
    if (!BACKEND_URL) return [];
    return [
      { source: '/api/v1/:path*', destination: `${BACKEND_URL}/api/v1/:path*` },
    ];
  },
};

module.exports = nextConfig;
