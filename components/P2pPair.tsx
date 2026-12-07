import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Breadcrumbs, Faq } from '@/components/ui';
import { SITE_NAME } from '@/lib/config';
import { fmtNum, fmtPct } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import { localePath, type Locale } from '@/lib/i18n/config';
import { mexcLinks } from '@/lib/links';
import { getP2pStore, hasP2pPair, p2pPairFiats, p2pRivals, type P2pAd } from '@/lib/p2p/data';
import { P2P_ROOT, p2pExchangePath, p2pPairPath } from '@/lib/p2p/paths';
import { allP2pPairs, fmtFiat, fmtQty, getP2pView, seededPick } from '@/lib/p2p/view';
import { isOutlier, type Outcome } from '@/lib/p2p/metrics';
import { abs, breadcrumbLd, faqLd, graph, jsonLd, pageMetadata } from '@/lib/seo';

const SHOWN = 15;

export async function p2pPairMetadata(lang: Locale, exchange: string, fiat: string): Promise<Metadata> {
  const store = await getP2pStore();
  const v = store ? await getP2pView(store, exchange, fiat, lang) : null;
  if (!v) notFound();
  const P = getDict(lang).p2p.pair;
  return pageMetadata({
    lang,
    path: p2pPairPath(exchange, v.fiat),
    title: v.solo ? P.homeTitle(v.fiat, SITE_NAME) : P.title(v.exchange.name, v.fiat, SITE_NAME),
    description: v.solo ? P.homeDesc(v.copy) : P.desc(v.copy),
    absoluteTitle: true,
  });
}

export async function P2pPair({ lang, exchange, fiat }: { lang: Locale; exchange: string; fiat: string }) {
  const store = await getP2pStore();
  const v = store ? await getP2pView(store, exchange, fiat, lang) : null;
  if (!store || !v) notFound();
  const d = getDict(lang);
  const T = d.p2p;
  const P = T.pair;
  const X = T.exchange;
  const { copy } = v;
  const F = v.fiat;
  const ex = v.exchange.name;
  const solo = v.solo;
  const asset = copy.asset;

  const money = (x: number | null) => fmtFiat(x, F, lang) ?? '—';
  const lim = (x: number | null) => fmtFiat(x, F, lang, x !== null && x >= 100 ? 0 : 2) ?? '—';

  /** Counted ads first, outliers last; each group keeps its original order. */
  const ordered = (ads: P2pAd[], dir: 'buy' | 'sell', ref: number | null) => [
    ...ads.filter((a) => !isOutlier(a, dir, ref)),
    ...ads.filter((a) => isOutlier(a, dir, ref)),
  ];

  function Book({ title, ads, total, isMexc, dir, refPrice, sharedNames }: { title: string; ads: P2pAd[]; total: number | null | undefined; isMexc: boolean; dir: 'buy' | 'sell'; refPrice: number | null; sharedNames: Record<string, string> }) {
    const list = ordered(ads, dir, refPrice);
    const count = total ?? ads.length;
    return (
      <div className={`p2p-book${isMexc ? ' p2p-home' : ''}`}>
        <div className="p2p-book-head">
          <h3>{title}</h3>
          <span className="muted">{list.length > 0 ? `${money(list[0].price)} · ${fmtNum(count, lang, 0)}` : '—'}</span>
        </div>
        {list.length > 0 ? (
          <div className="table-scroll">
            <table className="table table-compact p2p-table">
              <thead>
                <tr>
                  <th scope="col" className="left">{P.cols.merchant}</th>
                  <th scope="col">{P.cols.price}</th>
                  <th scope="col">{`${P.cols.available} / ${P.cols.limits}`}</th>
                  <th scope="col" className="left">{P.cols.payments}</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, SHOWN).map((ad, i) => {
                  const out = isOutlier(ad, dir, refPrice);
                  const sharedName = !isMexc && ad.shared ? sharedNames[ad.shared] : undefined;
                  const sub = [
                    ad.orders != null ? P.orders(fmtNum(ad.orders, lang, 0)) : null,
                    ad.completionRate != null ? P.completion(fmtPct(ad.completionRate, lang, false)) : null,
                  ].filter((s): s is string => s !== null);
                  return (
                    <tr key={`${ad.merchant}-${i}`} className={out ? 'p2p-out' : undefined}>
                      <td className="left">
                        <span className="p2p-merchant">{ad.merchant || '—'}</span>
                        {out && (
                          <abbr className="p2p-tag" title={P.notCountedTitle}>{P.notCounted}</abbr>
                        )}
                        {sharedName && (
                          <abbr className="p2p-tag p2p-shared" title={P.shared.tagTitle(sharedName)}>{P.shared.tag(sharedName)}</abbr>
                        )}
                        {sub.length > 0 && <span className="note">{sub.join(' · ')}</span>}
                      </td>
                      <td className="num strong">{money(ad.price)}</td>
                      <td className="num">
                        {`${fmtQty(ad.available, lang)} ${asset}`}
                        <span className="note">{`${lim(ad.min)} – ${lim(ad.max)}`}</span>
                      </td>
                      <td className="left p2p-pay">
                        {ad.payments.length > 0
                          ? `${ad.payments.slice(0, 3).join(', ')}${ad.payments.length > 3 ? ` +${ad.payments.length - 3}` : ''}`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted p2p-empty">{P.empty(title)}</p>
        )}
        {list.length > SHOWN && <p className="note p2p-more">{P.more(list.length - SHOWN)}</p>}
      </div>
    );
  }

  const { home: h, rival: r, cmp } = copy;
  const win = (o: Outcome | null): 'home' | 'rival' | null => (o === 'tie' || o === null ? null : o);
  const depthRows: { label: string; rival: string; home: string; winner: 'home' | 'rival' | null }[] = [
    { label: P.depth.totalAds, rival: String(r.ads), home: String(h.ads), winner: win(cmp.ads) },
    { label: P.depth.buyAds, rival: String(r.buyAds), home: String(h.buyAds), winner: null },
    { label: P.depth.sellAds, rival: String(r.sellAds), home: String(h.sellAds), winner: null },
    ...(copy.refPrice ? [{ label: P.depth.ref, rival: copy.refPrice, home: copy.refPrice, winner: null }] : []),
    { label: P.depth.outliers, rival: String(r.outliers), home: String(h.outliers), winner: null },
    ...(copy.shared
      ? [{ label: P.shared.depth(copy.shared.name), rival: `${copy.shared.count} / ${copy.shared.total}`, home: P.shared.own, winner: win(cmp.ownAds) }]
      : []),
    { label: P.depth.merchants, rival: String(r.merchants), home: String(h.merchants), winner: null },
    { label: P.depth.buyBest, rival: r.buyBest ?? '—', home: h.buyBest ?? '—', winner: copy.buyBasis === 'best' ? win(cmp.buyPrice) : null },
    { label: P.depth.sellBest, rival: r.sellBest ?? '—', home: h.sellBest ?? '—', winner: copy.sellBasis === 'best' ? win(cmp.sellPrice) : null },
    { label: P.depth.buyVwap, rival: r.buyVwap ?? '—', home: h.buyVwap ?? '—', winner: copy.buyBasis === 'vwap' ? win(cmp.buyPrice) : null },
    { label: P.depth.sellVwap, rival: r.sellVwap ?? '—', home: h.sellVwap ?? '—', winner: copy.sellBasis === 'vwap' ? win(cmp.sellPrice) : null },
    { label: P.depth.totalAvail, rival: r.totalAvail, home: h.totalAvail, winner: win(cmp.liquidity) },
    { label: P.depth.buyAvail, rival: r.buyAvail, home: h.buyAvail, winner: null },
    { label: P.depth.sellAvail, rival: r.sellAvail, home: h.sellAvail, winner: null },
    { label: P.depth.buyNear, rival: r.buyNear, home: h.buyNear, winner: null },
    { label: P.depth.sellNear, rival: r.sellNear, home: h.sellNear, winner: null },
    { label: P.depth.spread, rival: r.spread ?? '—', home: h.spread ?? '—', winner: null },
    {
      label: P.depth.limits,
      rival: r.minLimit ? `${r.minLimit} – ${r.maxLimit ?? '—'}` : '—',
      home: h.minLimit ? `${h.minLimit} – ${h.maxLimit ?? '—'}` : '—',
      winner: win(cmp.minLimit),
    },
    { label: P.depth.pay, rival: String(r.payCount), home: String(h.payCount), winner: win(cmp.payments) },
    { label: P.depth.completion, rival: r.completion ?? '—', home: h.completion ?? '—', winner: null },
  ];

  const paragraphs = solo ? P.homeAnalysis(copy) : [...P.analysis(copy)];
  if (!solo && copy.shared) paragraphs.splice(1, 0, P.shared.analysis(copy, copy.shared));

  const faqs = P.faq(copy, solo);
  if (copy.shared) faqs.splice(Math.min(3, faqs.length), 0, P.shared.faq(copy, copy.shared));

  const h1 = solo ? P.homeH1(F) : P.h1(ex, F);
  const lead = solo ? P.homeLead(copy) : P.lead(copy);
  const description = solo ? P.homeDesc(copy) : P.desc(copy);
  const path = p2pPairPath(exchange, F);
  const url = abs(localePath(lang, path));
  const crumbs = [
    { name: d.nav.home, path: '/' },
    { name: T.crumb, path: P2P_ROOT },
    { name: X.h1(ex), path: p2pExchangePath(exchange) },
    { name: F, path },
  ];
  const adList = (id: string, name: string, ads: P2pAd[], dir: 'buy' | 'sell') => ({
    '@type': 'ItemList',
    '@id': `${url}#${id}`,
    name: `${name} ${asset}/${F} P2P`,
    numberOfItems: ads.length,
    itemListElement: ordered(ads, dir, v.ref)
      .slice(0, 10)
      .map((ad, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'Offer',
          name: `${asset} @ ${ad.price} ${F}`,
          price: ad.price,
          priceCurrency: F,
          seller: { '@type': 'Organization', name: ad.merchant || name },
          offeredBy: { '@type': 'Organization', name },
        },
      })),
  });
  const ld = graph(
    {
      '@type': 'WebPage',
      '@id': url,
      url,
      name: h1,
      description,
      inLanguage: lang,
      isPartOf: { '@id': abs('/') + '#website' },
      breadcrumb: { '@id': `${url}#breadcrumb` },
      dateModified: v.home.capturedAt,
    },
    { ...breadcrumbLd(crumbs, lang), '@id': `${url}#breadcrumb` },
    ...(!solo && v.rival && v.rival.buy.length > 0 ? [adList('rival-buy', ex, v.rival.buy, 'buy')] : []),
    ...(v.home.buy.length > 0 ? [adList('mexc-buy', 'MEXC', v.home.buy, 'buy')] : []),
    faqLd(faqs),
  );

  const sameExchangeFiats = (solo ? store.fiatsOf('mexc') : p2pPairFiats(store, exchange)).filter((f) => f !== F).slice(0, 40);
  const sameFiatLinks: { text: string; href: string }[] = [];
  if (!solo) sameFiatLinks.push({ text: P.linkPair('MEXC', F), href: localePath(lang, p2pPairPath('mexc', F)) });
  for (const peer of p2pRivals(store)) {
    if (peer.slug !== exchange && hasP2pPair(store, peer.slug, F)) {
      sameFiatLinks.push({ text: P.linkPair(peer.name, F), href: localePath(lang, p2pPairPath(peer.slug, F)) });
    }
  }
  const randomLinks = seededPick(
    allP2pPairs(store).filter((p) => p.fiat !== F && p.exchange.slug !== exchange),
    10,
    `${exchange}/${F}`,
  ).map((p) => ({ text: P.linkPair(p.exchange.name, p.fiat), href: localePath(lang, p2pPairPath(p.exchange.slug, p.fiat)) }));

  const payGroups: { title: string; items: string[] }[] = solo
    ? [{ title: 'MEXC', items: [...v.pay.both, ...v.pay.home] }]
    : [
        { title: P.payBoth, items: v.pay.both },
        { title: P.payOnly('MEXC'), items: v.pay.home },
        { title: P.payOnly(ex), items: v.pay.rival },
      ];

  return (
    <div className="container">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <Breadcrumbs
        items={[
          { name: d.nav.home, href: localePath(lang, '/') },
          { name: T.crumb, href: localePath(lang, P2P_ROOT) },
          { name: X.h1(ex), href: localePath(lang, p2pExchangePath(exchange)) },
          { name: F },
        ]}
      />
      <div className="stack">
        <header style={{ display: 'grid', gap: 8 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>{h1}</h1>
          <p className="lead">{lead}</p>
        </header>
        {copy.shared && (
          <p className="p2p-notice">
            {P.shared.note(copy, copy.shared)}
            {v.sharedWith && hasP2pPair(store, v.sharedWith.slug, F) && (
              <>
                {' '}
                <Link href={localePath(lang, p2pPairPath(v.sharedWith.slug, F))}>{P.linkPair(v.sharedWith.name, F)}</Link>
              </>
            )}
          </p>
        )}
        <section className="card" aria-labelledby="buy">
          <div className="card-head">
            <h2 id="buy" className="h2">{P.buyTitle(asset, F)}</h2>
            <span className="note">{P.buyNote}</span>
          </div>
          <div className={`p2p-cols${solo ? ' p2p-solo' : ''}`}>
            {!solo && v.rival && <Book title={ex} ads={v.rival.buy} total={v.rival.buyTotal} isMexc={false} dir="buy" refPrice={v.ref} sharedNames={v.sharedNames} />}
            <Book title="MEXC" ads={v.home.buy} total={v.home.buyTotal} isMexc dir="buy" refPrice={v.ref} sharedNames={v.sharedNames} />
          </div>
        </section>
        <section className="card" aria-labelledby="sell">
          <div className="card-head">
            <h2 id="sell" className="h2">{P.sellTitle(asset, F)}</h2>
            <span className="note">{P.sellNote}</span>
          </div>
          <div className={`p2p-cols${solo ? ' p2p-solo' : ''}`}>
            {!solo && v.rival && <Book title={ex} ads={v.rival.sell} total={v.rival.sellTotal} isMexc={false} dir="sell" refPrice={v.ref} sharedNames={v.sharedNames} />}
            <Book title="MEXC" ads={v.home.sell} total={v.home.sellTotal} isMexc dir="sell" refPrice={v.ref} sharedNames={v.sharedNames} />
          </div>
        </section>
        <section className="card card-flush" aria-labelledby="depth">
          <h2 id="depth" className="h2" style={{ padding: '20px 20px 8px' }}>{P.depthTitle}</h2>
          <div className="table-scroll">
            <table className="table table-compact">
              <thead>
                <tr>
                  <th scope="col" className="left">{P.depthMetric}</th>
                  {!solo && <th scope="col">{ex}</th>}
                  <th scope="col">MEXC</th>
                </tr>
              </thead>
              <tbody>
                {depthRows.map((row) => (
                  <tr key={row.label}>
                    <td className="left">{row.label}</td>
                    {!solo && (
                      <td className={`num${row.winner === 'rival' ? ' strong up' : ''}`}>{row.rival}</td>
                    )}
                    <td className={`num${!solo && row.winner === 'home' ? ' strong up' : ''}`}>{row.home}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card" aria-labelledby="analysis">
          <h2 id="analysis" className="h2" style={{ marginBottom: 10 }}>{solo ? P.homeAnalysisTitle(F) : P.analysisTitle(ex, F)}</h2>
          <div className="p2p-prose">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </section>
        {(v.pay.both.length > 0 || v.pay.home.length > 0 || v.pay.rival.length > 0) && (
          <section className="card" aria-labelledby="pay">
            <h2 id="pay" className="h2" style={{ marginBottom: 4 }}>{P.payTitle(F)}</h2>
            <div className="p2p-groups">
              {payGroups
                .filter((g) => g.items.length > 0)
                .map((g) => (
                  <div key={g.title}>
                    <h3 className="p2p-sub">{g.title}</h3>
                    <div className="pill-links p2p-chips">
                      {g.items.map((p) => (
                        <span key={p}>{p}</span>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}
        <section className="card" aria-labelledby="how">
          <h2 id="how" className="h2" style={{ marginBottom: 14 }}>{P.howTitle(F)}</h2>
          <ol className="steps">
            {P.how(F).map((step) => (
              <li key={step.h}>
                <h3>{step.h}</h3>
                <p>{step.p}</p>
              </li>
            ))}
          </ol>
          <p style={{ marginTop: 16 }}>
            <a className="btn btn-primary" href={mexcLinks.p2p(lang)} rel="noopener sponsored" target="_blank">
              {P.cta}
            </a>
          </p>
        </section>
        <section className="card" aria-labelledby="faq">
          <h2 id="faq" className="h2" style={{ marginBottom: 4 }}>{solo ? P.faqTitle('MEXC', F) : P.faqTitle(ex, F)}</h2>
          <Faq items={faqs} />
        </section>
        <section className="card" aria-label={P.linksRandom}>
          <div className="p2p-groups">
            {sameExchangeFiats.length > 0 && (
              <div>
                <h3 className="p2p-sub">{P.linksExchange(ex)}</h3>
                <div className="pill-links">
                  {sameExchangeFiats.map((f) => (
                    <Link key={f} href={localePath(lang, p2pPairPath(exchange, f))}>{P.linkPair(ex, f)}</Link>
                  ))}
                </div>
              </div>
            )}
            {sameFiatLinks.length > 0 && (
              <div>
                <h3 className="p2p-sub">{P.linksFiat(F)}</h3>
                <div className="pill-links">
                  {sameFiatLinks.map((l) => (
                    <Link key={l.href} href={l.href}>{l.text}</Link>
                  ))}
                </div>
              </div>
            )}
            {randomLinks.length > 0 && (
              <div>
                <h3 className="p2p-sub">{P.linksRandom}</h3>
                <div className="pill-links">
                  {randomLinks.map((l) => (
                    <Link key={l.href} href={l.href}>{l.text}</Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
        <section className="card" aria-labelledby="method">
          <h2 id="method" className="h2" style={{ marginBottom: 10 }}>{P.methodTitle}</h2>
          <ul className="arb-method">
            {P.method(ex, copy.time).map((m) => (
              <li key={m}>{m}</li>
            ))}
            {copy.shared && <li key="shared">{P.shared.method(copy, copy.shared)}</li>}
          </ul>
        </section>
        <p className="disclaimer">{P.disclaimer}</p>
      </div>
    </div>
  );
}
