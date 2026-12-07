// Canonical origin: explicit setting first, then Vercel's production domain (set automatically on Vercel).
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
  || 'http://localhost:3000'
).replace(/\/$/, '');
/**
 * Crawling is blocked unless ALLOW_INDEXING=1: robots.txt then serves `Disallow: /` for every crawler.
 * Set it to 1 only on the final production domain.
 */
export const ALLOW_INDEXING = process.env.ALLOW_INDEXING === '1';
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || 'StockPrice';
export const MEXC_INVITE_CODE = process.env.NEXT_PUBLIC_MEXC_INVITE_CODE || '';

export const MEXC_WEB = 'https://www.mexc.com';
