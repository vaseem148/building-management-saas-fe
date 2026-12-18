import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

/**
 * Where the FastAPI backend runs. The browser only ever calls same-origin /api/* paths and
 * Next.js proxies them, so the refresh-token cookie stays first-party.
 */
const API_URL = (process.env.API_URL ?? 'http://127.0.0.1:4003').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  // The Docker image runs the minimal standalone server; local 'pnpm start' uses next start.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
    qualities: [75],
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
