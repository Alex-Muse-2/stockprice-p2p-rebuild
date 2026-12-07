import type { Metadata } from 'next';
import { SITE_NAME } from '@/lib/config';
import { getDict } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/config';
import { pageMetadata } from '@/lib/seo';

type Props = PageProps<'/[lang]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const d = getDict(lang);
  return pageMetadata({ lang, path: '/', title: d.meta.homeTitle(SITE_NAME), absoluteTitle: true, description: d.meta.homeDesc });
}

export default async function HomePage({ params }: Props) {
  const lang = (await params).lang as Locale;
  const d = getDict(lang);
  return (
    <div className="container stack" style={{ padding: '32px 16px' }}>
      <section className="card">
        <h1 style={{ fontSize: 26 }}>{d.home.h1}</h1>
        <p className="lead">{d.home.lead}</p>
      </section>
    </div>
  );
}
