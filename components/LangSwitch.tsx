'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LOCALES, LOCALE_LABEL, localePath, type Locale } from '@/lib/i18n/config';

const SHORT: Record<Locale, string> = { en: 'EN', 'zh-CN': '中文' };

/** Links to the same page in the other language (hreflang tags in <head> cover crawlers). */
export function LangSwitch({ lang }: { lang: Locale }) {
  const pathname = usePathname() || '/';
  const base = pathname.replace(new RegExp(`^/(${LOCALES.join('|')})(?=/|$)`), '') || '/';
  const other = LOCALES.filter((l) => l !== lang);
  return (
    <>
      {other.map((l) => (
        <Link key={l} href={localePath(l, base)} hrefLang={l} className="lang" prefetch={false}>
          <span className="long">{LOCALE_LABEL[l]}</span>
          <span className="short">{SHORT[l]}</span>
        </Link>
      ))}
    </>
  );
}
