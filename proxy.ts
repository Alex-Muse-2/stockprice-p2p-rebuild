import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_LOCALE, LOCALES } from '@/lib/i18n/config';

/**
 * Locale routing without a prefix for the default language:
 *   /p2p        -> rendered by app/[lang] with lang=en (rewrite, URL unchanged)
 *   /zh-CN/p2p  -> rendered with lang=zh-CN
 *   /en/p2p     -> 308 to /p2p (single canonical URL per page)
 * No Accept-Language redirects: crawlers must always get the same URL -> same content.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // P2P slugs are lowercase: /p2p/OKX/CAD -> /p2p/okx/cad (the language prefix keeps its case).
  const p2p = pathname.match(/^((?:\/[A-Za-z-]+)?\/p2p\/)(.+)$/);
  if (p2p) {
    const rest = p2p[2];
    const lower = rest.toLowerCase();
    if (lower !== rest) {
      const url = request.nextUrl.clone();
      url.pathname = p2p[1] + lower;
      return NextResponse.redirect(url, 308);
    }
  }

  if (pathname === `/${DEFAULT_LOCALE}` || pathname.startsWith(`/${DEFAULT_LOCALE}/`)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(DEFAULT_LOCALE.length + 1) || '/';
    return NextResponse.redirect(url, 308);
  }

  const hasLocale = LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (hasLocale) return NextResponse.next();

  // Locale prefixes are case-sensitive (/zh-CN): send /zh-cn/... to the canonical spelling.
  const first = pathname.split('/')[1] ?? '';
  const canonical = LOCALES.find((l) => l.toLowerCase() === first.toLowerCase());
  if (canonical && canonical !== DEFAULT_LOCALE) {
    const url = request.nextUrl.clone();
    url.pathname = `/${canonical}${pathname.slice(first.length + 1)}`;
    return NextResponse.redirect(url, 308);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${DEFAULT_LOCALE}${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Skip Next internals, API routes, metadata files and anything with a file extension.
  matcher: ['/((?!_next|api|og/|sitemap|robots.txt|favicon.ico|icon|apple-icon|manifest|.*\\.[\\w]+$).*)'],
};
