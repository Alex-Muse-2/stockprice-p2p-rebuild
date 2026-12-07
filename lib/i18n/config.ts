export const LOCALES = ['en', 'zh-CN'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** BCP-47 tags used in hreflang / <html lang> / Intl formatting. */
export const HREFLANG: Record<Locale, string> = { en: 'en', 'zh-CN': 'zh-CN' };
export const OG_LOCALE: Record<Locale, string> = { en: 'en_US', 'zh-CN': 'zh_CN' };
export const LOCALE_LABEL: Record<Locale, string> = { en: 'English', 'zh-CN': '简体中文' };

export function isLocale(v: string): v is Locale {
  return (LOCALES as readonly string[]).includes(v);
}

/** Localised path. English (default) lives at the root without a prefix, so /p2p and /zh-CN/p2p are the same page in two languages. */
export function localePath(lang: Locale, path = '/'): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (lang === DEFAULT_LOCALE) return p;
  return p === '/' ? `/${lang}` : `/${lang}${p}`;
}
