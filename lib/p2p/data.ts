import 'server-only';
import { cache } from 'react';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface P2pExchange {
  rank: number;
  name: string;
  slug: string;
  /** Whether the exchange runs a P2P market: true / false; null means not yet verified. */
  p2p: boolean | null;
  p2pUrl?: string | null;
}

export interface P2pFiat {
  code: string;
  name: string;
}

export interface P2pAd {
  merchant: string;
  /** Price of 1 USDT in the fiat currency. */
  price: number;
  /** Remaining USDT the advertiser can still trade. */
  available: number;
  /** Per-order limits, in the fiat currency. */
  min: number;
  max: number;
  payments: string[];
  orders?: number | null;
  /** 0–1 */
  completionRate?: number | null;
  verified?: boolean | null;
  /** Slug of another exchange listing the same ad. */
  shared?: string | null;
}

export interface P2pBook {
  exchange: string;
  fiat: string;
  asset: string;
  capturedAt: string;
  sourceUrl?: string | null;
  supported?: boolean;
  /** Ads a user can take to buy USDT, cheapest first. */
  buy: P2pAd[];
  /** Ads a user can take to sell USDT, highest price first. */
  sell: P2pAd[];
  buyTotal?: number | null;
  sellTotal?: number | null;
}

export interface P2pStore {
  generatedAt: string;
  exchanges: P2pExchange[];
  fiats: P2pFiat[];
  /** Fiat codes for which the exchange has an order book. */
  fiatsOf: (exchange: string) => string[];
  capturedAt: (exchange: string, fiat: string) => string | null;
  /** Reference price of the fiat; null when unknown. */
  ref: (fiat: string) => number | null;
  /** Ads of one market; null when the market has no snapshot. */
  book: (exchange: string, fiat: string) => Promise<P2pBook | null>;
}

interface Manifest {
  generatedAt: string;
  exchanges: unknown;
  fiats: unknown;
  markets: Record<string, Record<string, string>>;
  refs?: Record<string, unknown>;
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,48}$/;
const FIAT_RE = /^[A-Z]{3,5}$/;
const HOME = 'mexc';

function dataRepo() {
  return process.env.P2P_DATA_REPO || '';
}

function dataUrl() {
  return process.env.P2P_DATA_URL ? process.env.P2P_DATA_URL.replace(/\/$/, '') : '';
}

function dataBranch() {
  return process.env.P2P_DATA_BRANCH || 'p2p-data';
}

function isRemote() {
  return Boolean(dataRepo() || dataUrl());
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// At most 8 requests in flight at once; the wait between retries holds no slot.
let inFlight = 0;
const waiters: Array<() => void> = [];

async function acquireSlot(): Promise<void> {
  if (inFlight < 8) {
    inFlight += 1;
    return;
  }
  await new Promise<void>((resolve) => {
    waiters.push(resolve);
  });
}

function releaseSlot(): void {
  inFlight -= 1;
  const next = waiters.shift();
  if (next) {
    inFlight += 1;
    next();
  }
}

function remoteUrl(file: string, version?: string): string {
  const url = dataUrl();
  if (url) return version ? `${url}/${file}?v=${encodeURIComponent(version)}` : `${url}/${file}`;
  const base = `https://api.github.com/repos/${dataRepo()}/contents/${file}?ref=${encodeURIComponent(dataBranch())}`;
  return version ? `${base}&v=${encodeURIComponent(version)}` : base;
}

function remoteHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: dataUrl() ? 'application/json' : 'application/vnd.github.raw+json',
  };
  const token = process.env.P2P_DATA_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchRemoteJson(file: string, revalidate: number, version?: string): Promise<unknown> {
  const url = remoteUrl(file, version);
  const headers = remoteHeaders();
  let lastError: unknown = new Error(`P2P data ${file}: no response`);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt === 1) await sleep(400);
    if (attempt === 2) await sleep(1500);
    let res: Response;
    try {
      await acquireSlot();
      try {
        res = await fetch(url, {
          headers,
          next: { revalidate, tags: ['p2p'] },
          signal: AbortSignal.timeout(12_000),
        });
      } finally {
        releaseSlot();
      }
    } catch (e) {
      // Timeout or network failure: transient, retry unless this was the last attempt.
      lastError = e instanceof Error ? e : new Error(String(e));
      if (attempt === 2) break;
      continue;
    }
    // 404 means the file does not exist yet, which is "no data", not a failure.
    if (res.status === 404) return null;
    if (res.ok) {
      try {
        return (await res.json()) as unknown;
      } catch (e) {
        lastError = e instanceof Error ? e : new Error(String(e));
        break;
      }
    }
    lastError = new Error(`P2P data ${file}: HTTP ${res.status}`);
    const transient = res.status === 403 || res.status === 408 || res.status === 429 || res.status >= 500;
    if (!transient || attempt === 2) break;
  }
  console.warn(`[p2p] ${lastError instanceof Error ? lastError.message : String(lastError)}`);
  throw lastError;
}

const bundledDir = path.join(process.cwd(), 'data', 'p2p');

async function readBundledJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await fs.readFile(path.join(bundledDir, file), 'utf8')) as unknown;
  } catch {
    return null;
  }
}

let bundledManifestCache: Manifest | null | undefined;

async function getBundledManifest(): Promise<Manifest | null> {
  if (bundledManifestCache !== undefined) return bundledManifestCache;
  const direct = (await readBundledJson('manifest.json')) as Manifest | null;
  if (direct && direct.markets && typeof direct.markets === 'object') {
    bundledManifestCache = direct;
    return direct;
  }
  // Fall back to the crawl output: exchanges.json + fiats.json + the book files.
  const exchangesRaw = (await readBundledJson('exchanges.json')) as { updatedAt?: unknown; exchanges?: unknown } | null;
  const fiatsRaw = (await readBundledJson('fiats.json')) as { fiats?: unknown } | null;
  const exchanges = exchangesRaw && Array.isArray(exchangesRaw.exchanges) ? exchangesRaw.exchanges : null;
  const fiats = fiatsRaw && Array.isArray(fiatsRaw.fiats) ? fiatsRaw.fiats : null;
  if (!exchanges || exchanges.length === 0 || !fiats || fiats.length === 0) {
    bundledManifestCache = null;
    return null;
  }
  const markets: Record<string, Record<string, string>> = {};
  const prices: Record<string, number[]> = {};
  for (const ex of exchanges as { slug?: unknown }[]) {
    const slug = typeof ex.slug === 'string' ? ex.slug : '';
    if (!slug) continue;
    let names: string[];
    try {
      names = await fs.readdir(path.join(bundledDir, 'books', slug));
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.json')) continue;
      const code = name.slice(0, -'.json'.length);
      const book = (await readBundledJson(`books/${slug}/${name}`)) as {
        capturedAt?: unknown;
        supported?: unknown;
        buy?: unknown;
        sell?: unknown;
      } | null;
      if (!book || !book.capturedAt || book.supported === false) continue;
      if (!markets[slug]) markets[slug] = {};
      markets[slug][code] = String(book.capturedAt);
      const list = (prices[code] ??= []);
      for (const side of [book.buy, book.sell]) {
        if (!Array.isArray(side)) continue;
        for (const ad of side as { price?: unknown }[]) {
          const p = ad.price;
          if (p !== undefined && p !== null && (p as number) > 0) list.push(p as number);
        }
      }
    }
  }
  const refs: Record<string, number> = {};
  for (const [code, list] of Object.entries(prices)) {
    if (list.length === 0) continue;
    list.sort((a, b) => a - b);
    refs[code] = list[Math.floor(list.length / 2)];
  }
  const generatedAt = typeof exchangesRaw?.updatedAt === 'string' ? exchangesRaw.updatedAt : new Date(0).toISOString();
  bundledManifestCache = { generatedAt, exchanges, fiats, markets, refs };
  return bundledManifestCache;
}

function toNum(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : Number(v);
}

function toNumOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  return toNum(v);
}

function cleanAd(raw: Record<string, unknown>): P2pAd {
  const paymentsRaw = raw.payments;
  const payments: string[] = Array.isArray(paymentsRaw)
    ? paymentsRaw.map((p) => String(p).slice(0, 60)).filter((p) => p !== '')
    : [];
  return {
    merchant: raw.merchant == null ? '' : String(raw.merchant).slice(0, 60),
    price: toNum(raw.price),
    available: toNum(raw.available),
    min: toNum(raw.min),
    max: toNum(raw.max),
    payments,
    orders: toNumOrNull(raw.orders),
    completionRate: toNumOrNull(raw.completionRate),
    verified: typeof raw.verified === 'boolean' ? raw.verified : null,
    shared: typeof raw.shared === 'string' && SLUG_RE.test(raw.shared) ? raw.shared : null,
  };
}

function cleanSide(raw: unknown): P2pAd[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => cleanAd(item as Record<string, unknown>))
    .filter((ad) => ad.price > 0 && ad.available >= 0 && Number.isFinite(ad.available));
}

function cleanBook(raw: Record<string, unknown>, exchange: string, fiat: string): P2pBook {
  const buy = cleanSide(raw.buy).sort((a, b) => a.price - b.price);
  const sell = cleanSide(raw.sell).sort((a, b) => b.price - a.price);
  return {
    ...raw,
    exchange,
    fiat,
    asset: raw.asset ? String(raw.asset) : 'USDT',
    supported: raw.supported !== false,
    buy,
    sell,
  } as P2pBook;
}

export const getP2pStore = cache(async (): Promise<P2pStore | null> => {
  const manifest = isRemote() ? ((await fetchRemoteJson('manifest.json', 300)) as Manifest | null) : await getBundledManifest();
  if (!manifest || !manifest.markets || !Array.isArray(manifest.exchanges) || !Array.isArray(manifest.fiats)) return null;

  const fiats = (manifest.fiats as { code?: unknown; name?: unknown }[])
    .filter((f) => typeof f.code === 'string' && FIAT_RE.test(f.code))
    .map((f) => ({ code: f.code as string, name: typeof f.name === 'string' ? f.name : (f.code as string) }))
    .sort((a, b) => a.code.localeCompare(b.code));
  const fiatCodes = new Set(fiats.map((f) => f.code));

  const exchanges = (manifest.exchanges as { rank?: unknown; name?: unknown; slug?: unknown; p2p?: unknown; p2pUrl?: unknown }[])
    .filter((e) => typeof e.slug === 'string' && SLUG_RE.test(e.slug) && typeof e.name === 'string' && e.name !== '')
    .map((e) => ({
      rank: typeof e.rank === 'number' ? e.rank : 0,
      name: e.name as string,
      slug: e.slug as string,
      p2p: typeof e.p2p === 'boolean' ? e.p2p : null,
      p2pUrl: typeof e.p2pUrl === 'string' ? e.p2pUrl : null,
    }))
    .sort((a, b) => a.rank - b.rank);

  const marketsOf = new Map<string, string[]>();
  for (const e of exchanges) {
    const raw = manifest.markets[e.slug];
    const list = raw ? Object.keys(raw).filter((code) => fiatCodes.has(code)).sort() : [];
    marketsOf.set(e.slug, list);
  }
  if ((marketsOf.get(HOME) ?? []).length === 0) return null;

  const refs = manifest.refs ?? {};
  const bookCache = new Map<string, Promise<P2pBook | null>>();

  const store: P2pStore = {
    generatedAt: manifest.generatedAt,
    exchanges,
    fiats,
    fiatsOf: (exchange) => marketsOf.get(exchange) ?? [],
    capturedAt: (exchange, fiat) => manifest.markets[exchange]?.[fiat] ?? null,
    ref: (fiat) => {
      const v = refs[fiat.toUpperCase()];
      return typeof v === 'number' && v > 0 ? v : null;
    },
    book: (exchange, fiat) => {
      const code = fiat.toUpperCase();
      const key = `${exchange}/${code}`;
      const cached = bookCache.get(key);
      if (cached) return cached;
      const p = (async (): Promise<P2pBook | null> => {
        if (!(marketsOf.get(exchange) ?? []).includes(code)) return null;
        const file = `books/${exchange}/${code}.json`;
        const raw = isRemote()
          ? ((await fetchRemoteJson(file, 86_400, manifest.generatedAt)) as Record<string, unknown> | null)
          : ((await readBundledJson(file)) as Record<string, unknown> | null);
        if (!raw || !raw.capturedAt) return null;
        return cleanBook(raw, exchange, code);
      })();
      bookCache.set(key, p);
      return p;
    },
  };
  return store;
});

export async function getP2pStoreSafe(): Promise<P2pStore | null> {
  try {
    return await getP2pStore();
  } catch (e) {
    console.warn(`[p2p] ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
}

export function p2pExchange(store: P2pStore, slug: string): P2pExchange | null {
  return store.exchanges.find((e) => e.slug === slug) ?? null;
}

export function p2pFiat(store: P2pStore, code: string): P2pFiat | null {
  const upper = code.toUpperCase();
  return store.fiats.find((f) => f.code === upper) ?? null;
}

export function p2pRivals(store: P2pStore): P2pExchange[] {
  return store.exchanges.filter((e) => e.slug !== HOME);
}

export function p2pPairFiats(store: P2pStore, exchange: string): string[] {
  const home = new Set(store.fiatsOf(HOME));
  return store.fiatsOf(exchange).filter((f) => home.has(f));
}

export function hasP2pPair(store: P2pStore, exchange: string, fiat: string): boolean {
  return exchange !== HOME && p2pPairFiats(store, exchange).includes(fiat.toUpperCase());
}

export interface P2pSourceStatus {
  source: 'github' | 'url' | 'bundled';
  repoConfigured: boolean;
  tokenConfigured: boolean;
  branch: string;
  manifest?: 'found' | 'missing' | 'unreadable';
  httpStatus?: number;
  generatedAt?: string | null;
  error?: string;
}

export async function p2pSourceStatus(): Promise<P2pSourceStatus> {
  const base: P2pSourceStatus = {
    source: dataRepo() ? 'github' : dataUrl() ? 'url' : 'bundled',
    repoConfigured: Boolean(dataRepo()),
    tokenConfigured: Boolean(process.env.P2P_DATA_TOKEN),
    branch: dataBranch(),
  };
  if (!isRemote()) {
    const manifest = await getBundledManifest();
    return { ...base, manifest: manifest ? 'found' : 'missing' };
  }
  try {
    const res = await fetch(remoteUrl('manifest.json'), {
      headers: remoteHeaders(),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return { ...base, manifest: 'unreadable', httpStatus: res.status, generatedAt: null };
    let generatedAt: string | null = null;
    try {
      const json = (await res.json()) as { generatedAt?: unknown };
      generatedAt = typeof json.generatedAt === 'string' ? json.generatedAt : null;
    } catch {
      generatedAt = null;
    }
    return { ...base, manifest: 'found', httpStatus: res.status, generatedAt };
  } catch (e) {
    return { ...base, manifest: 'unreadable', error: e instanceof Error ? e.name : 'Error' };
  }
}
