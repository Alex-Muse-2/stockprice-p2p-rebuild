import type { P2pAd, P2pBook } from '@/lib/p2p/data';

/** Ads priced more than 8% better than the reference price do not count towards depth figures. */
export const OUTLIER = 0.08;
/** When at least half of the rival's ads are shared with a third exchange, MEXC wins on independent liquidity. */
export const SHARED_MAJORITY = 0.5;

export function isOutlier(ad: P2pAd, dir: 'buy' | 'sell', ref: number | null): boolean {
  if (ref === null || ref <= 0) return false;
  return dir === 'buy' ? ad.price < ref * (1 - OUTLIER) : ad.price > ref * (1 + OUTLIER);
}

/** How much of one ad a single order can actually take: at most its per-order limit. */
function tradable(ad: P2pAd): number {
  return ad.max > 0 ? Math.min(ad.available, ad.max / ad.price) : ad.available;
}

export interface SideMetrics {
  /** Number of ads in the book, outliers included. */
  ads: number;
  outliers: number;
  merchants: number;
  /** Sum of available over counted ads only. */
  available: number;
  best: number | null;
  /** Volume-weighted average price of a 1,000 USDT order; null when the book is not deep enough. */
  vwap1k: number | null;
  /** Available volume priced within 1% of the best price. */
  near: number;
  minLimit: number | null;
  maxLimit: number | null;
  /** Payment methods seen in any ad, outliers included, in first-seen order. */
  payments: string[];
  completion: number | null;
}

function sideMetrics(all: P2pAd[], dir: 'buy' | 'sell', ref: number | null): SideMetrics {
  const ads = all.filter((ad) => !isOutlier(ad, dir, ref));
  const best = ads.length > 0 ? ads[0].price : null;
  let need = 1000;
  let cost = 0;
  for (const ad of ads) {
    if (need <= 1e-9) break;
    const take = Math.min(need, tradable(ad));
    cost += take * ad.price;
    need -= take;
  }
  const vwap1k = need <= 1e-9 ? cost / 1000 : null;
  const near = best === null ? 0 : ads.reduce((sum, ad) => {
    if (dir === 'buy' ? ad.price <= best * 1.01 : ad.price >= best * 0.99) return sum + ad.available;
    return sum;
  }, 0);
  const mins = ads.map((ad) => ad.min).filter((v) => v > 0);
  const maxs = ads.map((ad) => ad.max).filter((v) => v > 0);
  const completions = ads.map((ad) => ad.completionRate).filter((v): v is number => typeof v === 'number' && v > 0 && v <= 1);
  const payments: string[] = [];
  for (const ad of all) {
    for (const p of ad.payments) {
      if (!payments.includes(p)) payments.push(p);
    }
  }
  return {
    ads: all.length,
    outliers: all.length - ads.length,
    merchants: new Set(ads.map((ad) => ad.merchant)).size,
    available: ads.reduce((sum, ad) => sum + ad.available, 0),
    best,
    vwap1k,
    near,
    minLimit: mins.length > 0 ? Math.min(...mins) : null,
    maxLimit: maxs.length > 0 ? Math.max(...maxs) : null,
    payments,
    completion: completions.length > 0 ? completions.reduce((a, b) => a + b, 0) / completions.length : null,
  };
}

export interface BookMetrics {
  buy: SideMetrics;
  sell: SideMetrics;
  /** Union of both sides' payments, sorted. */
  payments: string[];
  /** Cost of buying then immediately selling: buy.best / sell.best - 1, or null when the two best ads cannot both trade. */
  spread: number | null;
  ads: number;
  available: number;
}

export function bookMetrics(book: P2pBook, ref: number | null = null): BookMetrics {
  const buy = sideMetrics(book.buy, 'buy', ref);
  const sell = sideMetrics(book.sell, 'sell', ref);
  const payments = [...new Set([...buy.payments, ...sell.payments])].sort((a, b) => a.localeCompare(b));
  const spread = buy.best !== null && sell.best !== null && sell.best > 0 && buy.best >= sell.best
    ? buy.best / sell.best - 1
    : null;
  return { buy, sell, payments, spread, ads: buy.ads + sell.ads, available: buy.available + sell.available };
}

export type Outcome = 'home' | 'rival' | 'tie';

export interface Comparison {
  buyPrice: Outcome | null;
  sellPrice: Outcome | null;
  liquidity: Outcome | null;
  ads: Outcome | null;
  payments: Outcome | null;
  minLimit: Outcome | null;
  ownAds: Outcome | null;
  wins: number;
  losses: number;
  ties: number;
  verdict: 'better' | 'comparable' | 'neutral' | 'solo';
}

/** Lower is better; null when either side has no value. */
function lower(h: number | null, r: number | null, tol: number): Outcome | null {
  if (h === null || r === null) return null;
  if (h < r * (1 - tol)) return 'home';
  if (h > r * (1 + tol)) return 'rival';
  return 'tie';
}

/** Higher is better; null when either side has no value. */
function higher(h: number | null, r: number | null, tol: number): Outcome | null {
  if (h === null || r === null) return null;
  if (h > r * (1 + tol)) return 'home';
  if (h < r * (1 - tol)) return 'rival';
  return 'tie';
}

function sideMinLimit(m: BookMetrics): number | null {
  const vals = [m.buy.minLimit, m.sell.minLimit].filter((v): v is number => v !== null);
  return vals.length > 0 ? Math.min(...vals) : null;
}

export function compareBooks(home: BookMetrics, rival: BookMetrics, rivalSharedShare = 0): Comparison {
  const buyPrice = home.buy.vwap1k !== null && rival.buy.vwap1k !== null
    ? lower(home.buy.vwap1k, rival.buy.vwap1k, 0.001)
    : lower(home.buy.best, rival.buy.best, 0.001);
  const sellPrice = home.sell.vwap1k !== null && rival.sell.vwap1k !== null
    ? higher(home.sell.vwap1k, rival.sell.vwap1k, 0.001)
    : higher(home.sell.best, rival.sell.best, 0.001);
  const liquidity = home.available === 0 && rival.available === 0 ? null : higher(home.available, rival.available, 0.15);
  const ads = home.ads === 0 && rival.ads === 0 ? null : higher(home.ads, rival.ads, 0.15);
  const payments = home.payments.length === 0 && rival.payments.length === 0
    ? null
    : higher(home.payments.length, rival.payments.length, 0);
  const minLimit = lower(sideMinLimit(home), sideMinLimit(rival), 0.15);
  const ownAds = home.ads > 0 && rival.ads > 0 && rivalSharedShare >= SHARED_MAJORITY ? 'home' : null;
  const fields = [buyPrice, sellPrice, liquidity, ads, payments, minLimit, ownAds];
  const wins = fields.filter((f) => f === 'home').length;
  const losses = fields.filter((f) => f === 'rival').length;
  const ties = fields.filter((f) => f !== null && f !== 'home' && f !== 'rival').length;
  let verdict: Comparison['verdict'];
  if (rival.ads === 0) verdict = home.ads > 0 ? 'solo' : 'neutral';
  else if (home.ads === 0) verdict = 'neutral';
  else if (wins - losses >= 2) verdict = 'better';
  else if (wins - losses >= -1) verdict = 'comparable';
  else verdict = 'neutral';
  return { buyPrice, sellPrice, liquidity, ads, payments, minLimit, ownAds, wins, losses, ties, verdict };
}
