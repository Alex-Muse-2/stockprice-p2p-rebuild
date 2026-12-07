import 'server-only';
import { fmtNum, fmtPct } from '@/lib/format';
import type { Locale } from '@/lib/i18n/config';
import { hasP2pPair, p2pExchange, p2pFiat, p2pPairFiats, p2pRivals, type P2pBook, type P2pExchange, type P2pStore } from '@/lib/p2p/data';
import { bookMetrics, compareBooks, type BookMetrics, type Comparison } from '@/lib/p2p/metrics';
import type { P2pCopy, P2pSideText } from '@/lib/p2p/copy';

export function fiatName(code: string, lang: Locale): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'currency' }).of(code) || code;
  } catch {
    return code;
  }
}

/** Prices never use 3 decimals: >= 1000 no decimals, >= 10 two, >= 1 four, otherwise five. */
export function fmtFiat(v: number | null | undefined, fiat: string, lang: Locale, digits?: number): string | null {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const d = digits ?? (v >= 1000 ? 0 : v >= 10 ? 2 : v >= 1 ? 4 : 5);
  return `${fmtNum(v, lang, d)} ${fiat}`;
}

export function fmtQty(v: number, lang: Locale): string {
  return fmtNum(v, lang, v >= 100 ? 0 : 2);
}

export function fmtTime(iso: string): string {
  return new Date(iso).toISOString().slice(0, 16).replace('T', ' ');
}

/** Order limits use their own digits: >= 100 no decimals, otherwise two. */
function fmtLimit(v: number, fiat: string, lang: Locale): string {
  return fmtFiat(v, fiat, lang, v >= 100 ? 0 : 2) ?? '—';
}

const EMPTY_BOOK: P2pBook = { exchange: '', fiat: '', asset: 'USDT', capturedAt: '', buy: [], sell: [] };

function payRank(book: P2pBook): string[] {
  const counts = new Map<string, number>();
  for (const ad of [...book.buy, ...book.sell]) {
    for (const p of ad.payments) counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([p]) => p);
}

function slugName(slug: string): string {
  return slug
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

function sideText(name: string, m: BookMetrics, fiat: string, lang: Locale, rank: string[]): P2pSideText {
  const minVals = [m.buy.minLimit, m.sell.minLimit].filter((v): v is number => v !== null);
  const maxVals = [m.buy.maxLimit, m.sell.maxLimit].filter((v): v is number => v !== null);
  const completions = [m.buy.completion, m.sell.completion].filter((v): v is number => v !== null);
  return {
    name,
    ads: m.ads,
    buyAds: m.buy.ads,
    sellAds: m.sell.ads,
    merchants: Math.max(m.buy.merchants, m.sell.merchants),
    outliers: m.buy.outliers + m.sell.outliers,
    buyBest: fmtFiat(m.buy.best, fiat, lang),
    sellBest: fmtFiat(m.sell.best, fiat, lang),
    buyVwap: fmtFiat(m.buy.vwap1k, fiat, lang),
    sellVwap: fmtFiat(m.sell.vwap1k, fiat, lang),
    buyAvail: fmtQty(m.buy.available, lang),
    sellAvail: fmtQty(m.sell.available, lang),
    totalAvail: fmtQty(m.available, lang),
    buyNear: fmtQty(m.buy.near, lang),
    sellNear: fmtQty(m.sell.near, lang),
    spread: m.spread === null ? null : fmtPct(m.spread, lang, false),
    minLimit: minVals.length > 0 ? fmtLimit(Math.min(...minVals), fiat, lang) : null,
    maxLimit: maxVals.length > 0 ? fmtLimit(Math.max(...maxVals), fiat, lang) : null,
    payCount: m.payments.length,
    payTop: rank.slice(0, 4),
    completion: completions.length > 0 ? fmtPct(completions.reduce((a, b) => a + b, 0) / completions.length, lang, false) : null,
  };
}

export interface P2pView {
  exchange: P2pExchange;
  fiat: string;
  solo: boolean;
  ref: number | null;
  home: P2pBook;
  rival: P2pBook | null;
  hm: BookMetrics;
  rm: BookMetrics | null;
  cmp: Comparison | null;
  copy: P2pCopy;
  pay: { both: string[]; home: string[]; rival: string[] };
  sharedWith: P2pExchange | null;
  sharedNames: Record<string, string>;
}

export async function getP2pView(store: P2pStore, exchangeSlug: string, fiatCode: string, lang: Locale): Promise<P2pView | null> {
  const fiat = fiatCode.toUpperCase();
  const exchange = p2pExchange(store, exchangeSlug);
  if (!exchange || !p2pFiat(store, fiat)) return null;
  const solo = exchangeSlug === 'mexc';
  if (!solo && !hasP2pPair(store, exchangeSlug, fiat)) return null;

  const [home, rival] = await Promise.all([
    store.book('mexc', fiat),
    solo ? Promise.resolve(null) : store.book(exchangeSlug, fiat),
  ]);
  if (!home || (!solo && !rival)) return null;

  const ref = store.ref(fiat);
  const hm = bookMetrics(home, ref);
  const rm = rival ? bookMetrics(rival, ref) : null;

  // Shared ads: ads the rival lists that also appear on a third exchange.
  const rivalAds = rival ? [...rival.buy, ...rival.sell] : [];
  const sharedCounts = new Map<string, number>();
  const sharedOrder: string[] = [];
  for (const ad of rivalAds) {
    if (ad.shared && ad.shared !== exchangeSlug) {
      if (!sharedCounts.has(ad.shared)) sharedOrder.push(ad.shared);
      sharedCounts.set(ad.shared, (sharedCounts.get(ad.shared) ?? 0) + 1);
    }
  }
  let top: string | null = null;
  for (const slug of sharedOrder) {
    if (top === null || (sharedCounts.get(slug) ?? 0) > (sharedCounts.get(top) ?? 0)) top = slug;
  }
  const rivalSharedShare = top && rivalAds.length > 0 ? (sharedCounts.get(top) ?? 0) / rivalAds.length : 0;
  const cmp = rm ? compareBooks(hm, rm, rivalSharedShare) : null;

  const hp = payRank(home);
  const rp = rival ? payRank(rival) : [];
  const homeText = sideText('MEXC', hm, fiat, lang, hp);
  const rivalText = sideText(exchange.name, rm ?? bookMetrics(EMPTY_BOOK), fiat, lang, rp);
  const effectiveCmp = cmp ?? compareBooks(hm, bookMetrics(EMPTY_BOOK));

  const gap = (a: number | null, b: number | null): string | null => {
    if (a === null || b === null || a === 0 || b === 0) return null;
    return fmtPct(Math.abs(a / b - 1), lang, false);
  };
  const hasRival = rival !== null;
  const liqRatio = (() => {
    if (!hasRival || !rm) return null;
    const [big, small] = hm.available >= rm.available ? [hm.available, rm.available] : [rm.available, hm.available];
    return small > 0 ? `${fmtNum(big / small, lang, 1)}×` : null;
  })();

  const sharedNames: Record<string, string> = {};
  for (const slug of sharedOrder) {
    const known = p2pExchange(store, slug);
    sharedNames[slug] = known ? known.name : slugName(slug);
  }

  const copy: P2pCopy = {
    ex: exchange.name,
    fiat,
    fiatName: fiatName(fiat, lang),
    asset: home.asset,
    time: fmtTime(rival && rival.capturedAt < home.capturedAt ? rival.capturedAt : home.capturedAt),
    refPrice: fmtFiat(ref, fiat, lang),
    home: homeText,
    rival: rivalText,
    cmp: effectiveCmp,
    buyGap: hasRival ? gap(hm.buy.best, rm?.buy.best ?? null) : null,
    sellGap: hasRival ? gap(hm.sell.best, rm?.sell.best ?? null) : null,
    liqRatio,
    buyBasis: hasRival && hm.buy.vwap1k !== null && rm?.buy.vwap1k != null ? 'vwap' : 'best',
    sellBasis: hasRival && hm.sell.vwap1k !== null && rm?.sell.vwap1k != null ? 'vwap' : 'best',
    buyVwapGap: hasRival ? gap(hm.buy.vwap1k, rm?.buy.vwap1k ?? null) : null,
    sellVwapGap: hasRival ? gap(hm.sell.vwap1k, rm?.sell.vwap1k ?? null) : null,
    sharedPay: hp.filter((p) => rp.includes(p)).length,
    shared: top
      ? {
          name: sharedNames[top],
          count: sharedCounts.get(top) ?? 0,
          total: rivalAds.length,
          counted: effectiveCmp.ownAds === 'home',
        }
      : null,
  };

  return {
    exchange,
    fiat,
    solo,
    ref,
    home,
    rival,
    hm,
    rm,
    cmp,
    copy,
    pay: {
      both: hp.filter((p) => rp.includes(p)),
      home: hp.filter((p) => !rp.includes(p)),
      rival: rp.filter((p) => !hp.includes(p)),
    },
    sharedWith: top ? p2pExchange(store, top) : null,
    sharedNames,
  };
}

export function allP2pPairs(store: P2pStore): { exchange: P2pExchange; fiat: string }[] {
  const pairs: { exchange: P2pExchange; fiat: string }[] = [];
  for (const exchange of p2pRivals(store)) {
    for (const fiat of p2pPairFiats(store, exchange.slug)) pairs.push({ exchange, fiat });
  }
  return pairs;
}

/** Deterministically pick n items: the same seed always gives the same order. */
export function seededPick<T>(items: T[], n: number, seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const a = [...items];
  for (let i = a.length - 1; i >= 1; i -= 1) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
