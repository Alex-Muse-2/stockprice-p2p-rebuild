import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Root layout lives under app/[lang], so a routing-level 404 is needed for a branded not-found page.
  experimental: { globalNotFound: true },
  // Data snapshots are read from disk at request time (ISR); make sure they ship with the server bundle.
  outputFileTracingIncludes: {
    '/**': ['./data/**/*.json'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
