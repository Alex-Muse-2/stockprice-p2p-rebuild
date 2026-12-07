import Link from 'next/link';
import { Logo } from '@/components/ui';
import { SITE_NAME } from '@/lib/config';
import { getDict } from '@/lib/i18n';
import { localePath, type Locale } from '@/lib/i18n/config';

export function Footer({ lang }: { lang: Locale }) {
  const d = getDict(lang);
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo href={localePath(lang, '/')} className="logo footer-logo" />
            <p style={{ marginTop: 12 }}>{d.footer.about(SITE_NAME)}</p>
          </div>
          <div>
            <h2>{d.footer.explore}</h2>
            <ul>
              <li><Link href={localePath(lang, '/')}>{d.nav.home}</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>{d.footer.risk}</p>
          <p>{d.footer.rights(new Date().getFullYear(), SITE_NAME)}</p>
        </div>
      </div>
    </footer>
  );
}
