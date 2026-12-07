import Link from 'next/link';
import { Logo } from '@/components/ui';
import { SITE_NAME } from '@/lib/config';
import { getDict } from '@/lib/i18n';
import { localePath, type Locale } from '@/lib/i18n/config';
import { getP2pStoreSafe, p2pPairFiats, p2pRivals } from '@/lib/p2p/data';
import { P2P_ROOT, p2pExchangePath } from '@/lib/p2p/paths';

export async function Footer({ lang }: { lang: Locale }) {
  const d = getDict(lang);
  const store = await getP2pStoreSafe();
  const topRivals = store ? p2pRivals(store).filter((e) => p2pPairFiats(store, e.slug).length > 0).slice(0, 5) : [];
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
            {store && (
              <>
                <h2 style={{ marginTop: 20 }}>{d.p2p.crumb}</h2>
                <ul>
                  <li><Link href={localePath(lang, P2P_ROOT)}>{d.p2p.crumb}</Link></li>
                  {topRivals.map((e) => (
                    <li key={e.slug}><Link href={localePath(lang, p2pExchangePath(e.slug))}>{d.p2p.exchange.h1(e.name)}</Link></li>
                  ))}
                </ul>
              </>
            )}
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
