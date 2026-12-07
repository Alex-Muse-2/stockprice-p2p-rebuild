import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import '../globals.css';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { SITE_NAME, SITE_URL } from '@/lib/config';
import { HREFLANG, LOCALES, isLocale } from '@/lib/i18n/config';
import { graph, jsonLd, organizationLd, websiteLd } from '@/lib/seo';

// Note: no `dynamicParams = false` here — it would cascade to every route below and block on-demand ISR.
// Unknown locales are rejected below (and the proxy only forwards known ones).
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  applicationName: SITE_NAME,
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#000000' }, { media: '(prefers-color-scheme: dark)', color: '#000000' }],
};

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={HREFLANG[lang]}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(graph(websiteLd(lang), organizationLd()))} />
        <Header lang={lang} />
        <main id="main">{children}</main>
        <Footer lang={lang} />
      </body>
    </html>
  );
}
