import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/ui';
import { SITE_NAME } from '@/lib/config';
import { getDict } from '@/lib/i18n';
import { localePath, type Locale } from '@/lib/i18n/config';
import { getP2pStore, p2pExchange, p2pPairFiats, p2pRivals } from '@/lib/p2p/data';
import { P2P_ROOT, p2pExchangePath, p2pPairPath } from '@/lib/p2p/paths';
import { fiatName, getP2pView } from '@/lib/p2p/view';
import { abs, breadcrumbLd, graph, jsonLd, pageMetadata } from '@/lib/seo';

export async function p2pHubMetadata(lang: Locale): Promise<Metadata> {
  const store = await getP2pStore();
  if (!store) notFound();
  const H = getDict(lang).p2p.hub;
  const withData = p2pRivals(store).filter((e) => p2pPairFiats(store, e.slug).length > 0);
  return pageMetadata({
    lang,
    path: P2P_ROOT,
    title: H.title(SITE_NAME),
    description: H.desc(withData.length, store.fiatsOf('mexc').length),
    absoluteTitle: true,
  });
}

export async function P2pHub({ lang }: { lang: Locale }) {
  const store = await getP2pStore();
  if (!store) notFound();
  const d = getDict(lang);
  const T = d.p2p;
  const H = T.hub;
  const X = T.exchange;
  const P = T.pair;
  const rivals = p2pRivals(store);
  const withData = rivals.filter((e) => p2pPairFiats(store, e.slug).length > 0);
  const others = rivals.filter((e) => !withData.includes(e));
  const fiats = store.fiatsOf('mexc');
  const url = abs(localePath(lang, P2P_ROOT));
  const crumbs = [
    { name: d.nav.home, path: '/' },
    { name: T.crumb, path: P2P_ROOT },
  ];
  const ld = graph(
    {
      '@type': 'CollectionPage',
      '@id': url,
      url,
      name: H.h1,
      description: H.desc(withData.length, fiats.length),
      inLanguage: lang,
      isPartOf: { '@id': abs('/') + '#website' },
      breadcrumb: { '@id': `${url}#breadcrumb` },
    },
    { ...breadcrumbLd(crumbs, lang), '@id': `${url}#breadcrumb` },
    {
      '@type': 'ItemList',
      numberOfItems: withData.length,
      itemListElement: withData.map((e, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: X.h1(e.name),
        url: abs(localePath(lang, p2pExchangePath(e.slug))),
      })),
    },
  );
  return (
    <div className="container">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <Breadcrumbs
        items={[
          { name: d.nav.home, href: localePath(lang, '/') },
          { name: T.crumb },
        ]}
      />
      <div className="stack">
        <header style={{ display: 'grid', gap: 8 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{H.h1}</h1>
          <p className="lead">{H.lead(withData.length, fiats.length)}</p>
        </header>
        <section className="card" aria-labelledby="with">
          <div className="card-head">
            <h2 id="with" className="h2">{H.withP2p}</h2>
            <span className="note">{H.withP2pNote}</span>
          </div>
          <div className="p2p-grid">
            {withData.map((e) => (
              <Link key={e.slug} className="p2p-tile" href={localePath(lang, p2pExchangePath(e.slug))}>
                <strong>{X.h1(e.name)}</strong>
                <span className="note">{`${H.rank(e.rank)} · ${H.markets(p2pPairFiats(store, e.slug).length)}`}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="card" aria-labelledby="fiats">
          <div className="card-head">
            <h2 id="fiats" className="h2">{H.fiats}</h2>
            <span className="note">{H.fiatsNote}</span>
          </div>
          <div className="pill-links">
            {fiats.map((f) => (
              <Link key={f} title={fiatName(f, lang)} href={localePath(lang, p2pPairPath('mexc', f))}>
                {P.linkPair('MEXC', f)}
              </Link>
            ))}
          </div>
        </section>
        {others.length > 0 && (
          <section className="card" aria-labelledby="others">
            <div className="card-head">
              <h2 id="others" className="h2">{H.without}</h2>
              <span className="note">{H.withoutNote}</span>
            </div>
            <div className="pill-links">
              {others.map((e) => (
                <Link key={e.slug} href={localePath(lang, p2pExchangePath(e.slug))}>
                  {X.h1(e.name)}
                </Link>
              ))}
            </div>
          </section>
        )}
        <p className="disclaimer">{P.disclaimer}</p>
      </div>
    </div>
  );
}

export async function p2pExchangeMetadata(lang: Locale, slug: string): Promise<Metadata> {
  const store = await getP2pStore();
  const e = store ? p2pExchange(store, slug) : null;
  if (!store || !e) notFound();
  const X = getDict(lang).p2p.exchange;
  const isHome = slug === 'mexc';
  const n = isHome ? store.fiatsOf('mexc').length : p2pPairFiats(store, slug).length;
  return pageMetadata({
    lang,
    path: p2pExchangePath(slug),
    title: isHome ? X.homeTitle(SITE_NAME) : X.title(e.name, SITE_NAME),
    description: isHome ? X.leadHome(n) : X.desc(e.name, n),
    absoluteTitle: true,
  });
}

export async function P2pExchangePage({ lang, slug }: { lang: Locale; slug: string }) {
  const store = await getP2pStore();
  const e = store ? p2pExchange(store, slug) : null;
  if (!store || !e) notFound();
  const d = getDict(lang);
  const T = d.p2p;
  const X = T.exchange;
  const P = T.pair;
  const isHome = slug === 'mexc';
  const homeFiats = store.fiatsOf('mexc');
  const fiats = isHome ? homeFiats : p2pPairFiats(store, slug);
  const rows = isHome
    ? []
    : (
        await Promise.all(fiats.map((f) => getP2pView(store, slug, f, lang)))
      ).filter((v): v is NonNullable<typeof v> => v !== null);
  const peers = p2pRivals(store).filter((p) => p.slug !== slug && p2pPairFiats(store, p.slug).length > 0);
  const lead = isHome
    ? X.leadHome(fiats.length)
    : fiats.length > 0
      ? X.leadHas(e.name, fiats.length)
      : e.p2p === false
        ? X.leadNone(e.name)
        : X.leadUnknown(e.name);
  const path = p2pExchangePath(slug);
  const url = abs(localePath(lang, path));
  const crumbs = [
    { name: d.nav.home, path: '/' },
    { name: T.crumb, path: P2P_ROOT },
    { name: X.h1(e.name), path },
  ];
  const ld = graph(
    {
      '@type': 'CollectionPage',
      '@id': url,
      url,
      name: X.h1(e.name),
      description: lead,
      inLanguage: lang,
      isPartOf: { '@id': abs('/') + '#website' },
      breadcrumb: { '@id': `${url}#breadcrumb` },
    },
    { ...breadcrumbLd(crumbs, lang), '@id': `${url}#breadcrumb` },
    ...(fiats.length > 0
      ? [
          {
            '@type': 'ItemList',
            numberOfItems: fiats.length,
            itemListElement: fiats.map((f, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: P.linkPair(e.name, f),
              url: abs(localePath(lang, p2pPairPath(slug, f))),
            })),
          },
        ]
      : []),
  );
  return (
    <div className="container">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <Breadcrumbs
        items={[
          { name: d.nav.home, href: localePath(lang, '/') },
          { name: T.crumb, href: localePath(lang, P2P_ROOT) },
          { name: X.h1(e.name) },
        ]}
      />
      <div className="stack">
        <header style={{ display: 'grid', gap: 8 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{X.h1(e.name)}</h1>
          <p className="lead">{lead}</p>
        </header>
        {rows.length > 0 && (
          <section className="card card-flush" aria-label={X.h1(e.name)}>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col" className="left">{X.cols.fiat}</th>
                    <th scope="col">{X.cols.buy(e.name)}</th>
                    <th scope="col">{X.cols.buy('MEXC')}</th>
                    <th scope="col">{X.cols.sell(e.name)}</th>
                    <th scope="col">{X.cols.sell('MEXC')}</th>
                    <th scope="col">{X.cols.ads(e.name)}</th>
                    <th scope="col">{X.cols.ads('MEXC')}</th>
                    <th scope="col">{X.cols.verdict}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((v) => (
                    <tr key={v.fiat}>
                      <td className="left">
                        <Link className="p2p-fiat" href={localePath(lang, p2pPairPath(slug, v.fiat))}>
                          <strong>{P.linkPair(e.name, v.fiat)}</strong>
                          <span className="note">{v.copy.fiatName}</span>
                        </Link>
                      </td>
                      <td className="num">{v.copy.rival.buyBest ?? '—'}</td>
                      <td className="num">{v.copy.home.buyBest ?? '—'}</td>
                      <td className="num">{v.copy.rival.sellBest ?? '—'}</td>
                      <td className="num">{v.copy.home.sellBest ?? '—'}</td>
                      <td className="num">{v.copy.rival.ads}</td>
                      <td className="num">{v.copy.home.ads}</td>
                      <td>{v.cmp ? X.verdict[v.cmp.verdict] : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {!isHome && (
          <section className="card" aria-labelledby="about">
            <h2 id="about" className="h2" style={{ marginBottom: 8 }}>{X.aboutTitle(e.name)}</h2>
            <p className="p2p-prose">
              {fiats.length > 0 || e.p2p ? X.aboutHas(e.name, fiats.length, e.rank) : X.aboutNone(e.name, e.rank)}
            </p>
          </section>
        )}
        <section className="card" aria-labelledby="mexc">
          <h2 id="mexc" className="h2" style={{ marginBottom: 12 }}>{X.mexcMarkets}</h2>
          <div className="pill-links">
            {homeFiats.map((f) => (
              <Link key={f} title={fiatName(f, lang)} href={localePath(lang, p2pPairPath('mexc', f))}>
                {P.linkPair('MEXC', f)}
              </Link>
            ))}
          </div>
        </section>
        {peers.length > 0 && (
          <section className="card" aria-labelledby="peers">
            <h2 id="peers" className="h2" style={{ marginBottom: 12 }}>{X.others}</h2>
            <div className="pill-links">
              {peers.map((p) => (
                <Link key={p.slug} href={localePath(lang, p2pExchangePath(p.slug))}>
                  {X.h1(p.name)}
                </Link>
              ))}
            </div>
          </section>
        )}
        <p className="disclaimer">{P.disclaimer}</p>
      </div>
    </div>
  );
}
