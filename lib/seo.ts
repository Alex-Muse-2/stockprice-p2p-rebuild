import type { Metadata } from 'next';
import { SITE_NAME, SITE_URL } from '@/lib/config';
import { HREFLANG, LOCALES, OG_LOCALE, localePath, type Locale } from '@/lib/i18n/config';
import type { FaqItem } from '@/lib/i18n/types';

export const abs = (p: string) => `${SITE_URL}${p === '/' ? '' : p}` || SITE_URL;

/** canonical + hreflang alternates (incl. x-default) for a locale-independent path like "/p2p/okx/cad". */
export function alternates(lang: Locale, path: string): Metadata['alternates'] {
  const languages: Record<string, string> = {};
  for (const l of LOCALES) languages[HREFLANG[l]] = abs(localePath(l, path));
  languages['x-default'] = abs(localePath('en', path));
  return { canonical: abs(localePath(lang, path)), languages };
}

export function pageMetadata(o: { lang: Locale; path: string; title: string; description: string; image?: string; absoluteTitle?: boolean }): Metadata {
  const url = abs(localePath(o.lang, o.path));
  o = { ...o, image: abs(o.image || '/og/default') };
  return {
    title: o.absoluteTitle ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: alternates(o.lang, o.path),
    openGraph: {
      type: 'website', siteName: SITE_NAME, url, title: o.title, description: o.description,
      locale: OG_LOCALE[o.lang], alternateLocale: LOCALES.filter((l) => l !== o.lang).map((l) => OG_LOCALE[l]),
      ...(o.image ? { images: [{ url: o.image, width: 1200, height: 630 }] } : {}),
    },
    twitter: { card: 'summary_large_image', title: o.title, description: o.description, ...(o.image ? { images: [o.image] } : {}) },
  };
}

// ---------------------------------------------------------------------------
// JSON-LD builders (schema.org)
// ---------------------------------------------------------------------------
export function breadcrumbLd(items: { name: string; path: string }[], lang: Locale) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(localePath(lang, it.path)) })),
  };
}

export function faqLd(items: FaqItem[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

export function websiteLd(lang: Locale) {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: abs(localePath(lang, '/')),
    inLanguage: HREFLANG[lang],
  };
}

export function organizationLd() {
  return { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg` };
}

export function graph(...nodes: object[]) {
  return { '@context': 'https://schema.org', '@graph': nodes };
}

/** Serialize JSON-LD safely for inline <script> (escape "<" to avoid breaking out of the tag). */
export function jsonLd(data: object) {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') };
}
