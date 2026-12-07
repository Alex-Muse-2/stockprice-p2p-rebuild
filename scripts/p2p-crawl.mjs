#!/usr/bin/env node
// Collects P2P snapshots in the format the site reads (docs/p2p-data-brief.md):
//   exchanges.json  from the CoinMarketCap exchange ranking
//   fiats.json      fiat currencies MEXC P2P supports
//   books/{exchange}/{FIAT}.json   USDT merchant ads per exchange and fiat
//
//   node scripts/p2p-crawl.mjs [outDir] [--fiats=CAD,EUR] [--exchanges=okx,bybit] [--max-ads=50] [--previous=dir]
//
// --previous is the last published snapshot (a checkout of the data branch). A page must never disappear because one
// run could not read its market: every market of the previous snapshot is kept. If it cannot be read this time (the
// request failed, the source refused, the run ran out of time, the market was not part of this run) the previous book
// is carried over unchanged, with its original capture time. If it was read and no longer has ads, it stays as an empty book.
//
// Read-only: public, unauthenticated endpoints, a few requests per second per site. A source that
// refuses or fails is skipped (and listed in report.json); nothing is retried aggressively or worked around.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const OUT = path.resolve(args.find((a) => !a.startsWith('--')) || 'data/p2p');
const ONLY_FIATS = flag('fiats')?.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const ONLY_EX = flag('exchanges')?.split(',').map((s) => s.trim()).filter(Boolean);
const MAX_ADS = Number(flag('max-ads')) || 50;
const TIME_BUDGET_MS = (Number(flag('minutes')) || 25) * 60_000;
const PREV = flag('previous') ? path.resolve(flag('previous')) : null;
const ASSET = 'USDT';
const started = Date.now();
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// ---- polite HTTP: one request at a time per host, spaced out ---------------------------------------------------------
const GAP_MS = 450;
const hostQueue = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;
async function http(url, { body, headers, text = false, gap = GAP_MS } = {}) {
  const host = new URL(url).host;
  const prev = hostQueue.get(host) ?? Promise.resolve();
  let release;
  hostQueue.set(host, new Promise((r) => { release = r; }));
  await prev;
  try {
    for (let attempt = 0; ; attempt++) {
      requests++;
      try {
        const res = await fetch(url, {
          method: body ? 'POST' : 'GET',
          headers: { 'User-Agent': UA, Accept: 'application/json, text/plain, */*', 'Accept-Language': 'en-US,en;q=0.9', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(20_000),
        });
        if (res.status === 429) { const e = new Error('HTTP 429'); e.wait = 20_000; e.retries = 2; throw e; }
        if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
        if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.final = true; throw e; }
        return text ? await res.text() : await res.json();
      } catch (e) {
        if (e.final || attempt >= (e.retries ?? 1)) throw e;
        await sleep(e.wait ?? 1500);
      } finally {
        await sleep(gap);
      }
    }
  } finally {
    release();
  }
}

const n = (v) => { const x = typeof v === 'string' ? Number(v.replace(/[%,]/g, '')) : Number(v); return Number.isFinite(x) ? x : null; };
const rate = (v, scale = 1) => { const x = n(v); return x == null ? undefined : Math.min(1, Math.max(0, x / scale)); };
/** Normalised ad, or null when the essentials are missing. */
function ad({ merchant, price, available, min, max, payments, orders, completionRate, verified, shared }) {
  const p = n(price);
  const a = n(available);
  if (!(p > 0) || a == null || a < 0) return null;
  const lo = n(min) ?? 0;
  const hi = Math.max(n(max) ?? 0, lo);
  const out = { merchant: String(merchant ?? '').trim().slice(0, 60), price: p, available: a, min: lo, max: hi, payments: [...new Set((payments ?? []).map((x) => String(x ?? '').trim()).filter(Boolean))] };
  if (n(orders) != null) out.orders = n(orders);
  if (completionRate != null) out.completionRate = completionRate;
  if (typeof verified === 'boolean') out.verified = verified;
  if (typeof shared === 'string' && /^[a-z0-9][a-z0-9-]{0,48}$/.test(shared)) out.shared = shared; // the same ad is listed on that exchange's market
  return out;
}
/** Pages through a list until `MAX_ADS`, a short page, or the reported total. */
async function paged(fetchPage, pageSize, maxPages, maxAds = MAX_ADS) {
  const items = [];
  let total = null;
  for (let page = 1; page <= maxPages && items.length < maxAds; page++) {
    const r = await fetchPage(page);
    if (r.total != null) total = r.total;
    items.push(...r.items);
    if (r.items.length < pageSize || (total != null && items.length >= total) || r.last) break;
  }
  return { items: items.slice(0, maxAds), total };
}
const clean = (list) => list.filter(Boolean);

// ---- sources ---------------------------------------------------------------------------------------------------------
// Each adapter: init() once, then book(fiat) -> { supported, buy, sell, buyTotal, sellTotal, sourceUrl }.
// "buy" = ads a user can take to BUY USDT (cheapest first on the site), "sell" = ads to SELL USDT.
const MEXC_API = 'https://otc.mexc.com/api';
/** Last month's figures when the advertiser traded then, otherwise all-time; nothing for an advertiser with no orders. */
function mexcStats(s) {
  if (s?.doneLastMonthCount > 0) return { orders: s.doneLastMonthCount, completionRate: rate(s.lastMonthCompleteRate) };
  const total = (n(s?.totalBuyCount) ?? 0) + (n(s?.totalSellCount) ?? 0);
  return total > 0 ? { orders: total, completionRate: rate(s.completeRate) } : {};
}
const adapters = {
  mexc: {
    url: 'https://www.mexc.com/buy-crypto/p2p',
    async init() {
      const cur = await http(`${MEXC_API}/common/currency`);
      this.fiats = (cur.data ?? []).filter((c) => c.state == null || c.state === 1).map((c) => ({ code: c.currency, name: c.nameEn || c.currency }));
      const pm = await http(`${MEXC_API}/payment/method`);
      this.pay = new Map((pm.data ?? []).map((m) => [String(m.id), m.nameEn || m.nameCn]));
    },
    async book(fiat) {
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          const j = await http(`${MEXC_API}/market?allPaymentMethod=true&amount=&coinName=${ASSET}&countryCode=&currency=${fiat}&page=${page}&payMethod=&tradeType=${tradeType}`);
          if (j.code !== 0) throw new Error(`code ${j.code}`);
          return { items: j.data ?? [], total: j.page?.total ?? null };
        }, 10, 10, MAX_ADS * 2); // MEXC is one side of every comparison: read it twice as deep
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.merchant?.nickName, price: x.price, available: x.availableQuantity, min: x.minTradeLimit, max: x.maxTradeLimit,
          payments: String(x.payMethod ?? '').split(',').map((id) => this.pay.get(id.trim())),
          ...mexcStats(x.merchantStatistics),
        }))) };
      };
      const [b, s] = [await side('SELL'), await side('BUY')]; // SELL ads are what a user buys from
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  binance: {
    url: 'https://p2p.binance.com/',
    async init() {
      const j = await http('https://p2p.binance.com/bapi/c2c/v1/friendly/c2c/trade-rule/fiat-list', { body: {} });
      this.fiats = new Set((j.data ?? []).map((f) => f.currencyCode));
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          const j = await http('https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search', { body: { fiat, page, rows: 20, tradeType, asset: ASSET, countries: [], proMerchantAds: false, shieldMerchantAds: false, publisherType: null, payTypes: [] } });
          if (j.code !== '000000') throw new Error(`code ${j.code}`);
          return { items: j.data ?? [], total: j.total ?? null };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map(({ adv, advertiser }) => ad({
          merchant: advertiser?.nickName, price: adv.price, available: adv.tradableQuantity ?? adv.surplusAmount, min: adv.minSingleTransAmount, max: adv.dynamicMaxSingleTransAmount ?? adv.maxSingleTransAmount,
          payments: (adv.tradeMethods ?? []).map((m) => m.tradeMethodName || m.identifier),
          orders: advertiser?.monthOrderCount, completionRate: rate(advertiser?.monthFinishRate), verified: advertiser?.userType === 'merchant',
        }))) };
      };
      const [b, s] = [await side('BUY'), await side('SELL')];
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  okx: {
    url: 'https://www.okx.com/p2p-markets',
    async init() {},
    async book(fiat) {
      const side = async (s) => {
        const j = await http(`https://www.okx.com/v3/c2c/tradingOrders/books?quoteCurrency=${fiat.toLowerCase()}&baseCurrency=${ASSET.toLowerCase()}&side=${s}&paymentMethod=all&userType=all&showTrade=false&showFollow=false&showAlreadyTraded=false&isAbleFilter=false`);
        if (j.code !== 0) return null; // the fiat is not listed
        const list = j.data?.[s] ?? [];
        return { total: list.length, ads: clean(list.slice(0, MAX_ADS).map((x) => ad({
          merchant: x.nickName, price: x.price, available: x.availableAmount, min: x.quoteMinAmountPerOrder, max: x.quoteMaxAmountPerOrder,
          payments: x.paymentMethods, orders: x.completedOrderQuantity, completionRate: rate(x.completedRate), verified: x.creatorType ? x.creatorType !== 'common' : undefined,
        }))) };
      };
      const b = await side('sell'); // merchants selling = users buying
      if (!b) return { supported: false };
      const s = await side('buy');
      return { supported: true, buy: b.ads, sell: s?.ads ?? [], buyTotal: b.total, sellTotal: s?.total ?? null };
    },
  },
  bybit: {
    url: 'https://www.bybit.com/fiat/trade/otc',
    async init() {
      const j = await http('https://api2.bybit.com/fiat/otc/configuration/queryAllPaymentList', { body: {} });
      this.fiats = new Set(Object.keys(JSON.parse(j.result?.currencyPaymentIdMap ?? '{}')));
      this.pay = new Map((j.result?.paymentConfigVo ?? []).map((p) => [String(p.paymentType), p.paymentName]));
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const side = async (s) => {
        const r = await paged(async (page) => {
          const j = await http('https://api2.bybit.com/fiat/otc/item/online', { body: { userId: '', tokenId: ASSET, currencyId: fiat, payment: [], side: s, size: '20', page: String(page), amount: '', authMaker: false, canTrade: false } });
          if (j.ret_code !== 0) throw new Error(`ret_code ${j.ret_code}`);
          return { items: j.result?.items ?? [], total: j.result?.count ?? null };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.nickName, price: x.price, available: x.lastQuantity, min: x.minAmount, max: x.maxAmount,
          payments: (x.payments ?? []).map((id) => this.pay.get(String(id))), orders: x.recentOrderNum, completionRate: rate(x.recentExecuteRate, 100),
          verified: Array.isArray(x.authTag) ? x.authTag.some((t) => /^VA/.test(t)) : undefined,
        }))) };
      };
      const [b, s] = [await side('1'), await side('0')];
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  bitget: {
    url: 'https://www.bitget.com/p2p-trade',
    async init() {
      const j = await http('https://www.bitget.com/v1/p2p/pub/currency/queryAllCoinAndFiat', { body: { languageType: 0 } });
      this.fiats = new Set((j.data?.fiatInfoRespList ?? []).map((f) => f.fiatCode));
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const side = async (s) => {
        const r = await paged(async (page) => {
          const j = await http('https://www.bitget.com/v1/p2p/pub/adv/queryAdvList', { body: { side: s, pageNo: page, pageSize: 20, coinCode: ASSET, fiatCode: fiat, languageType: 0 } });
          if (j.code !== '00000') throw new Error(`code ${j.code}`);
          return { items: j.data?.dataList ?? [], total: j.data?.totalCount ?? null, last: !j.data?.hasNextPage };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.nickName, price: x.price, available: x.lastAmount, min: x.minAmount, max: x.maxAmount,
          payments: (x.paymethodInfo ?? []).map((m) => m.paymethodName), orders: x.thirtyTunoverNum, completionRate: rate(x.turnoverRateNum ?? x.turnoverRate), verified: x.certifiedMerchant === 1,
        }))) };
      };
      const [b, s] = [await side(1), await side(2)];
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  kucoin: {
    url: 'https://www.kucoin.com/otc',
    async init() {},
    async book(fiat) {
      const side = async (s) => {
        const r = await paged(async (page) => {
          const j = await http(`https://www.kucoin.com/_api/otc/ad/list?currency=${ASSET}&side=${s}&legal=${fiat}&page=${page}&pageSize=20&status=PUTUP&lang=en_US`);
          if (!j.success) throw new Error(`code ${j.code}`);
          return { items: j.items ?? [], total: j.totalNum ?? null };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.nickName, price: x.floatPrice, available: x.currencyBalanceQuantity, min: x.limitMinQuote, max: x.limitMaxQuote,
          payments: (x.adPayTypes ?? []).map((m) => m.payTypeNameEn || m.payTypeCode), orders: x.dealOrderNum, completionRate: rate(x.dealOrderRate, 100),
        }))) };
      };
      const [b, s] = [await side('SELL'), await side('BUY')];
      // No public list of supported fiats: an empty market on both sides is treated as "not listed".
      if (!b.ads.length && !s.ads.length) return { supported: false };
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  htx: {
    url: 'https://www.htx.com/fiat-crypto/trade/',
    async init() {
      const j = await http('https://www.htx.com/-/x/otc/v1/data/config-list?type=currency');
      this.ids = new Map((j.data?.currency ?? []).filter((c) => c.showPtoP).map((c) => [c.nameShort, c.currencyId]));
    },
    async book(fiat) {
      const id = this.ids.get(fiat);
      if (id == null) return { supported: false };
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          const j = await http(`https://www.htx.com/-/x/otc/v1/data/trade-market?coinId=2&currency=${id}&tradeType=${tradeType}&currPage=${page}&payMethod=0&acceptOrder=0&country=&blockType=general&online=1&range=0&amount=&onlyTradable=false&isFollowed=false`);
          if (j.code !== 200) throw new Error(`code ${j.code}`);
          return { items: j.data ?? [], total: j.totalCount ?? null };
        }, 10, 5);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.userName, price: x.price, available: x.tradeCount, min: x.minTradeLimit, max: x.maxTradeLimit,
          payments: (x.payMethods ?? []).map((m) => m.name), orders: x.tradeMonthTimes, completionRate: rate(x.orderCompleteRate, 100), verified: x.merchantLevel != null ? x.merchantLevel > 0 : undefined,
        }))) };
      };
      const [b, s] = [await side('sell'), await side('buy')];
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  // ---- sources documented in docs/p2p-sources/ (public list endpoints found by the verification round) ----
  toobit: { // shows the ads of Bitget's P2P market: matching ads are marked (see `mirrors` in the run loop)
    url: 'https://www.toobit.com/en-US/p2p',
    mirrors: 'bitget',
    slow: true, // answers HTTP 429 unless asked slowly: read on its own track
    async init() {
      const j = await http('https://bapi.toobit.com/bapi/v1/fiat/basic/fiat-currency');
      this.fiats = new Set((j.data ?? []).map((f) => f.fiatCode));
      if (!this.fiats.size) throw new Error('empty fiat list');
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          // Toobit answers 429 at the default pace: ask much more slowly
          const j = await http(`https://bapi.toobit.com/bapi/v2/fiat/p2p/ad-list?tradeType=${tradeType}&fiatCurrency=${fiat}&cryptoCurrency=${ASSET}&pageNum=${page}&pageSize=20`, { gap: 3000 });
          if (j.code !== 200) throw new Error(`code ${j.code}`);
          return { items: j.data?.adList ?? [], total: j.data?.total ?? null, last: !j.data?.hasNextPage };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.merchantNickname, price: x.price, available: x.availableQuantity, min: x.minLimit, max: x.maxLimit,
          payments: (x.paymethodInfoList ?? []).map((m) => m.paymethodName),
          ...(n(x.tradeVolume) > 0 ? { orders: x.tradeVolume, completionRate: rate(x.completionRate, 100) } : {}),
        }))) };
      };
      const [b, s] = [await side('buy'), await side('sell')];
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  poloniex: { // HTX's P2P market under Poloniex's own host and fiat ids: matching ads are marked
    url: 'https://www.poloniex.com/p2p',
    mirrors: 'htx',
    async init() {
      const j = await http('https://www.poloniex.com/proxy/sapi/spot/otc/public/fiat/list');
      const list = Array.isArray(j.data) ? j.data : j.data?.list ?? [];
      this.ids = new Map(list.map((c) => [c.shortName, c.currencyId]));
      if (!this.ids.size) throw new Error('empty fiat list');
    },
    async book(fiat) {
      const id = this.ids.get(fiat);
      if (id == null) return { supported: false };
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          const j = await http(`https://www.poloniex.com/proxy/sapi/spot/otc/advertisement/public/list?coinId=2&quoteAssetId=${id}&tradeType=${tradeType}&page=${page}&pageSize=10`);
          if (j.code !== 200) throw new Error(`code ${j.code}`);
          return { items: j.data?.list ?? [], total: j.data?.count ?? null };
        }, 10, 5);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.userName, price: x.price, available: x.tradeCount, min: x.minTradeLimit, max: x.maxTradeLimit,
          payments: (x.payMethods ?? []).map((m) => m.name), orders: x.tradeMonthTimes, completionRate: rate(x.orderCompleteRate, 100), verified: x.merchantLevel != null ? x.merchantLevel > 0 : undefined,
        }))) };
      };
      const [b, s] = [await side(2), await side(1)]; // 2 = the user buys, 1 = the user sells
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  weex: { // same market engine as MEXC; part of the list can be MEXC's own ads shown on WEEX, which are left out
    url: 'https://www.weex.com/p2p',
    api: 'https://otc-gateway.weex.com/api',
    async init() {
      const cur = await http(`${this.api}/common/currency`);
      this.fiats = new Set((cur.data ?? []).filter((c) => c.state == null || c.state === 1).map((c) => c.currency));
      if (!this.fiats.size) throw new Error('empty fiat list');
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const pm = await http(`${this.api}/payment/method?currency=${fiat}`);
      const pay = new Map((pm.data ?? []).map((m) => [String(m.id), m.nameEn || m.name || m.nameCn]));
      const side = async (tradeType) => {
        let own = null;
        const r = await paged(async (page) => {
          const j = await http(`${this.api}/market?currency=${fiat}&coinId=2&tradeType=${tradeType}&page=${page}`);
          if (j.code !== 0) throw new Error(`code ${j.code}`);
          if (j._extend?.weexAdCount != null) own = j._extend.weexAdCount;
          return { items: j.data ?? [], total: j.page?.total ?? null };
        }, 10, 5);
        const mine = r.items.filter((x) => x.source == null || x.source === 'WEEX');
        return { total: own ?? (mine.length === r.items.length ? r.total : mine.length), ads: clean(mine.map((x) => ad({
          merchant: x.merchant?.nickName, price: x.price, available: x.availableQuantity, min: x.minTradeLimit, max: x.maxTradeLimit,
          payments: String(x.payMethod ?? '').split(',').map((id) => pay.get(id.trim())),
          ...mexcStats(x.merchantStatistics),
        }))) };
      };
      const [b, s] = [await side('SELL'), await side('BUY')]; // as on MEXC: SELL ads are what a user buys from
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  lbank: { // the API host LBank's own P2P page calls; most of the list is ads LBank shows from Bitget's market
    url: 'https://www.lbank.com/en-US/crypto/buy',
    async init() {},
    async book(fiat) {
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          const j = await http(`https://ccapi.rerrkvifj.com/otc-trade-center/fiat/p2p/adv/advertisementList?assetCode=${ASSET}&currencyCode=${fiat}&tradeType=${tradeType}&pageNo=${page}&pageSize=20`, { headers: { Referer: 'https://www.lbank.com/en-US/crypto/buy' } });
          if (j.code !== 200) throw new Error(`code ${j.code}`);
          return { items: j.data?.resultList ?? [], total: j.data?.totalCount ?? null, last: !j.data?.hasNext };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.nickName, price: x.price, available: x.realQuantity, min: x.minAmount, max: x.maxAmount,
          payments: (x.payMethods ?? []).map((m) => m.name),
          shared: x.source && x.source !== 'LBANK' ? String(x.source).toLowerCase() : undefined, // LBank names the market an ad comes from
          ...(n(x.dealOrderTotal) > 0 ? { orders: x.dealOrderTotal, completionRate: rate(x.turnoverRateTotal, 100) } : {}),
        }))) };
      };
      const [b, s] = [await side('buy'), await side('sell')];
      // The published fiat list is not reliable: an empty market on both sides is treated as "not listed".
      if (!b.ads.length && !s.ads.length) return { supported: false };
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  biconomy: {
    url: 'https://www.biconomy.com/en/p2p',
    async init() {
      const j = await http('https://openapi.biconomy.com/otc/api/v1/asset');
      this.fiats = new Set((j.result?.currency ?? []).map((c) => c.currency_code));
      if (!this.fiats.size) throw new Error('empty fiat list');
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const side = async (tradeType) => {
        const r = await paged(async (page) => {
          const j = await http(`https://openapi.biconomy.com/otc/api/v1/ads?tradeType=${tradeType}&asset=${ASSET}&currency=${fiat}&limit=20&offset=${(page - 1) * 20}`);
          if (j.code !== 0) throw new Error(`code ${j.code}`);
          return { items: j.result?.logs ?? [], total: j.result?.total ?? null };
        }, 20, 3);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.name, price: x.price, available: x.remaining_amount, min: x.limit_money_low, max: x.limit_money_high,
          payments: String(x.pay_method ?? '').split(',').map((id) => (id.trim() === '0' ? 'Bank Transfer' : null)),
          ...(x.finished_count > 0 ? { orders: x.finished_count } : {}),
        }))) };
      };
      const [b, s] = [await side(2), await side(1)]; // 2 = the user buys, 1 = the user sells
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
  bigone: {
    url: 'https://www.bigone.com/otc',
    pay: { 1: 'Bank Transfer', 2: 'Alipay', 3: 'WeChat Pay', 4: 'Pix' },
    async init() {
      const j = await http('https://www.bigone.com/api/otc/v1/markets');
      this.fiats = new Set((j.data ?? []).filter((m) => m.asset_symbol === ASSET && m.is_active).map((m) => m.currency_symbol));
      if (!this.fiats.size) throw new Error('empty market list');
    },
    async book(fiat) {
      if (!this.fiats.has(fiat)) return { supported: false };
      const side = async (type) => {
        const r = await paged(async (page) => {
          const j = await http(`https://www.bigone.com/api/otc/v2/trade/list/all?type=${type}&token_type=${ASSET}&currency=${fiat}&page=${page}&size=10`);
          if (j.status !== 200) throw new Error(`status ${j.status}`);
          return { items: j.data?.list ?? [], total: j.data?.total ?? null };
        }, 10, 5);
        return { total: r.total, ads: clean(r.items.map((x) => ad({
          merchant: x.user_name, price: x.price, available: x.remain_amount, min: x.min_pay, max: (n(x.remain_amount) ?? 0) * (n(x.price) ?? 0), // ads carry no upper limit: the whole remaining amount
          payments: String(x.payment ?? '').split('%').map((p) => this.pay[p.split('-')[0]]),
          orders: x.total_times, completionRate: rate(x.month_rate),
        }))) };
      };
      const [b, s] = [await side('buy'), await side('sell')];
      return { supported: true, buy: b.ads, sell: s.ads, buyTotal: b.total, sellTotal: s.total };
    },
  },
};

// Exchanges known to run a P2P market that this script cannot read, and large exchanges known not to have one.
// Everything else in the ranking is left as "not established" (null).
const P2P_NOT_CRAWLED = ['gate', 'bingx'];
const NO_P2P = ['coinbase-exchange', 'kraken', 'upbit', 'bithumb', 'bitstamp', 'gemini', 'bitflyer', 'coincheck', 'binance-us', 'deribit'];
// Verified answers for the rest of the ranking live in scripts/p2p-exchange-flags.json (see docs/p2p-verification-brief.md):
//   { "<slug>": { "p2p": true | false, "p2pUrl": "https://…" | null, "note": "…", "checkedAt": "YYYY-MM-DD" } }
// An entry there overrides the two lists above; exchanges with no entry stay "not established".
let FLAGS = {};
try { FLAGS = JSON.parse(fs.readFileSync(new URL('./p2p-exchange-flags.json', import.meta.url), 'utf8')); } catch { /* no verified list yet */ }
const p2pFlag = (slug) => {
  if (adapters[slug]) return true; // we read its market, so it has one
  if (typeof FLAGS[slug]?.p2p === 'boolean') return FLAGS[slug].p2p;
  return P2P_NOT_CRAWLED.includes(slug) ? true : NO_P2P.includes(slug) ? false : null;
};

// ---- run -------------------------------------------------------------------------------------------------------------
const report = { startedAt: new Date(started).toISOString(), sources: {}, errors: [] };
const fail = (where, e) => { const msg = `${where}: ${e.message}`; report.errors.push(msg); console.warn(`! ${msg}`); };
const write = (file, obj) => { const f = path.join(OUT, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(obj)); };

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// The previous snapshot: what was published last time (see --previous above).
const prevJson = (f) => { try { return JSON.parse(fs.readFileSync(path.join(PREV, f), 'utf8')); } catch { return null; } };
const prev = PREV ? prevJson('manifest.json') : null;
const prevMarkets = prev?.markets ?? {};
const prevBook = (exchange, fiat) => (prevMarkets[exchange]?.[fiat] ? prevJson(`books/${exchange}/${fiat}.json`) : null);
if (PREV) console.log(prev ? `Previous snapshot: ${prev.generatedAt}, ${Object.values(prevMarkets).reduce((n, m) => n + Object.keys(m).length, 0)} markets` : 'No previous snapshot found: nothing to carry over.');
report.carried = [];
/** Keeps a market of the previous snapshot that this run did not read. */
function carry(exchange, fiat) {
  const b = prevBook(exchange, fiat);
  if (!b) return null;
  write(`books/${exchange}/${fiat}.json`, b);
  report.carried.push(`${exchange}/${fiat} (${b.capturedAt})`);
  if (report.sources[exchange]) report.sources[exchange].carried = (report.sources[exchange].carried ?? 0) + 1;
  return b;
}

// 1. MEXC first: without it there is nothing to compare against.
await adapters.mexc.init();
const listed = adapters.mexc.fiats.filter((f) => /^[A-Z]{3,5}$/.test(f.code));
if (!listed.length) { console.error('MEXC returned no P2P fiat currencies: aborting.'); process.exit(1); }
const fiats = ONLY_FIATS ? listed.filter((f) => ONLY_FIATS.includes(f.code)) : listed; // the fiats read in this run
if (!fiats.length) { console.error('None of the requested fiat currencies is on MEXC P2P: aborting.'); process.exit(1); }
// Published list: this run's fiats, plus every fiat of the previous snapshot (its markets are carried over).
const keptFiats = (prev?.fiats ?? []).filter((f) => !fiats.some((x) => x.code === f.code)).map((f) => listed.find((x) => x.code === f.code) ?? f);
write('fiats.json', { updatedAt: new Date().toISOString(), source: adapters.mexc.url, fiats: [...fiats, ...keptFiats] });
console.log(`MEXC P2P fiats: ${listed.length} listed, ${fiats.length} in this run, ${keptFiats.length} kept from the previous snapshot`);

// 2. Exchange ranking
let ranked = null;
try {
  const html = await http('https://coinmarketcap.com/rankings/exchanges/', { text: true, headers: { Accept: 'text/html' } });
  const next = html.match(/<script id="__NEXT_DATA__" type="application\/json"[^>]*>(.*?)<\/script>/s);
  ranked = next ? JSON.parse(next[1])?.props?.pageProps?.initialData?.exchanges : null;
} catch (e) { fail('exchange ranking', e); }
if (!Array.isArray(ranked) || ranked.length < 50) {
  if (!prev?.exchanges?.length) { console.error('Could not read the CoinMarketCap exchange ranking: aborting.'); process.exit(1); }
  report.errors.push('exchange ranking unreadable: the previous list is used');
  ranked = prev.exchanges;
}
const active = Object.keys(adapters).filter((k) => k === 'mexc' || !ONLY_EX || ONLY_EX.includes(k));
const exchanges = ranked.filter((e) => /^[a-z0-9][a-z0-9-]{0,48}$/.test(e.slug));
// An exchange that had pages stays listed even when it drops out of the ranking.
for (const e of prev?.exchanges ?? []) if (!exchanges.some((x) => x.slug === e.slug)) exchanges.push(e);
write('exchanges.json', {
  updatedAt: new Date().toISOString(), source: 'https://coinmarketcap.com/rankings/exchanges/',
  exchanges: exchanges.map((e) => ({
    rank: e.rank, name: e.name, slug: e.slug,
    p2p: p2pFlag(e.slug) ?? (prevMarkets[e.slug] ? true : null),
    p2pUrl: adapters[e.slug]?.url ?? (typeof FLAGS[e.slug]?.p2pUrl === 'string' && /^https:\/\//.test(FLAGS[e.slug].p2pUrl) ? FLAGS[e.slug].p2pUrl : e.p2pUrl ?? null),
  })),
});
console.log(`Exchanges: ${exchanges.length}`);

// 3. Other sources
for (const k of active) report.sources[k] = { markets: 0, ads: 0, empty: 0, unsupported: 0, failed: 0 };
for (const k of active.filter((x) => x !== 'mexc')) {
  try { await adapters[k].init(); } catch (e) { fail(`${k} init`, e); adapters[k].dead = true; }
}
/** Every exchange with a market to publish: the sources read in this run and the ones in the previous snapshot. */
const everyExchange = [...new Set([...active, ...Object.keys(prevMarkets)])];

// 4. Books. The sources are read one fiat at a time, all in parallel, so the captures of one fiat are close in time.
// A source that has to be read slowly (`slow`) runs on its own track instead of holding every other source back.
const state = new Map(); // "exchange/FIAT" -> the book read in this run, or 'unlisted' when the source answered and has no such market
async function read(k, code) {
  const a = adapters[k];
  const stat = report.sources[k];
  if (a.dead) return;
  try {
    const b = await a.book(code);
    a.streak = 0;
    if (!b.supported) { stat.unsupported++; state.set(`${k}/${code}`, 'unlisted'); return; }
    state.set(`${k}/${code}`, { exchange: k, fiat: code, asset: ASSET, capturedAt: new Date().toISOString(), sourceUrl: a.url, supported: true, buyTotal: b.buyTotal ?? null, sellTotal: b.sellTotal ?? null, buy: b.buy, sell: b.sell });
    stat.markets++;
    stat.ads += b.buy.length + b.sell.length;
    // Buy lists run cheapest first and sell lists highest first. Both running the other way means the two sides are swapped.
    const trend = (l) => (l.length < 3 ? 0 : Math.sign(l.at(-1).price - l[0].price));
    if (trend(b.buy) < 0 && trend(b.sell) > 0) { stat.reversed = (stat.reversed ?? 0) + 1; }
    if (!b.buy.length && !b.sell.length) stat.empty++;
  } catch (e) {
    stat.failed++;
    fail(`${k} ${code}`, e);
    // A source that keeps failing is probably refusing us: stop asking for the rest of this run.
    if ((a.streak = (a.streak ?? 0) + 1) >= 5) { a.dead = true; fail(k, new Error('5 failures in a row: skipped for the rest of this run')); }
  }
}
let stopped = false;
const outOfTime = (who, code) => {
  if (Date.now() - started <= TIME_BUDGET_MS) return false;
  stopped = true;
  report.errors.push(`time budget reached${who ? ` for ${who}` : ''} before ${code}`);
  return true;
};
const together = active.filter((k) => !adapters[k].slow);
await Promise.all([
  (async () => { for (const { code } of fiats) { if (outOfTime('', code)) break; await Promise.all(together.map((k) => read(k, code))); } })(),
  ...active.filter((k) => adapters[k].slow).map(async (k) => { for (const { code } of fiats) { if (adapters[k].dead || outOfTime(k, code)) break; await read(k, code); } }),
]);

// 5. Write the books. Markets of the previous snapshot that were not read in this run stay published.
for (const { code } of [...fiats, ...keptFiats]) {
  const got = {};
  const kept = {};
  for (const k of everyExchange) {
    const s = state.get(`${k}/${code}`);
    if (s && s !== 'unlisted') got[k] = s;
    else if (!prevMarkets[k]?.[code]) continue;
    else if (s === 'unlisted') {
      // Read successfully, nothing there any more: the page stays, with an empty book.
      got[k] = { exchange: k, fiat: code, asset: ASSET, capturedAt: new Date().toISOString(), sourceUrl: adapters[k].url, supported: true, buyTotal: 0, sellTotal: 0, buy: [], sell: [] };
      report.sources[k].keptEmpty = (report.sources[k].keptEmpty ?? 0) + 1;
    } else kept[k] = carry(k, code); // failed, refused, out of time, not part of this run
  }
  // Some exchanges show another exchange's P2P ads. Mark an ad that the other market lists too (same advertiser, same price,
  // same side), so the site can say so instead of presenting one order book as two.
  for (const [k, b] of Object.entries(got)) {
    const origin = adapters[k].mirrors;
    const their = got[origin] ?? kept[origin];
    for (const side of ['buy', 'sell']) {
      const theirs = new Set((their?.[side] ?? []).map((x) => `${x.merchant}|${x.price}`));
      for (const x of b[side]) if (!x.shared && x.merchant && theirs.has(`${x.merchant}|${x.price}`)) x.shared = origin;
      report.sources[k].shared = (report.sources[k].shared ?? 0) + b[side].filter((x) => x.shared).length;
    }
    write(`books/${k}/${code}.json`, b);
  }
}

report.finishedAt = new Date().toISOString();
report.minutes = +((Date.now() - started) / 60_000).toFixed(1);
report.requests = requests;
report.fiats = fiats.length;
report.complete = !stopped;
report.errors = report.errors.slice(0, 200);
report.carriedCount = report.carried.length;
report.carried = report.carried.slice(0, 300);
write('report.json', report);
console.log(JSON.stringify({ ...report, errors: report.errors.length, carried: report.carriedCount }, null, 1));
if (!report.sources.mexc.markets) { console.error('No MEXC market could be read: this snapshot must not be published.'); process.exit(1); }
