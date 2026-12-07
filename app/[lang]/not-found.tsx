import Link from 'next/link';
import { getDict } from '@/lib/i18n';
import { DEFAULT_LOCALE, localePath } from '@/lib/i18n/config';

export default function NotFound() {
  const lang = DEFAULT_LOCALE;
  const d = getDict(lang);
  return (
    <div className="container stack" style={{ padding: '48px 16px' }}>
      <section className="card" style={{ textAlign: 'center', display: 'grid', gap: 12, justifyItems: 'center' }}>
        <h1 style={{ fontSize: 26 }}>{d.notFound.title}</h1>
        <p className="lead">{d.notFound.text}</p>
        <Link className="btn btn-primary" href={localePath(lang, '/')}>{d.notFound.back}</Link>
      </section>
    </div>
  );
}
