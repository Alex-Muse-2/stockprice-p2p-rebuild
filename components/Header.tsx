import Link from 'next/link';
import { LangSwitch } from '@/components/LangSwitch';
import { Logo } from '@/components/ui';
import { localePath, type Locale } from '@/lib/i18n/config';
import { getDict } from '@/lib/i18n';
import { mexcLinks } from '@/lib/links';
import { getP2pStoreSafe } from '@/lib/p2p/data';
import { P2P_ROOT } from '@/lib/p2p/paths';

export async function Header({ lang }: { lang: Locale }) {
  const d = getDict(lang);
  const t = d.nav;
  const store = await getP2pStoreSafe();
  const links = [
    { href: localePath(lang, '/'), label: t.home },
    // The P2P entry only appears once a snapshot exists.
    ...(store ? [{ href: localePath(lang, P2P_ROOT), label: d.p2p.nav }] : []),
  ];
  return (
    <header className="site-header">
      <a href="#main" className="skip">{t.skip}</a>
      <div className="container bar">
        <Logo href={localePath(lang, '/')} />
        <nav className="nav" aria-label="Main">
          {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
        </nav>
        <div className="header-right">
          <LangSwitch lang={lang} />
          <a className="btn btn-sm btn-primary" href={mexcLinks.register(lang)} rel="noopener sponsored" target="_blank">{t.signUp}</a>
          <details className="menu">
            <summary aria-label={t.menu}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </summary>
            <div className="menu-panel">
              {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
