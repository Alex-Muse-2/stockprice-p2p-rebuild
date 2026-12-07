import type { FaqItem } from '@/lib/i18n/types';
import type { P2pCopy, P2pSideText } from '@/lib/p2p/copy';

type Shared = NonNullable<P2pCopy['shared']>;

function list(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function sideFacts(x: P2pSideText, d: P2pCopy): string {
  if (x.ads === 0) return `${x.name} showed no ${d.asset}/${d.fiat} merchant ads in this snapshot.`;
  const parts = [`${x.name} listed ${x.ads} ${d.asset}/${d.fiat} ads from ${x.merchants} advertisers: ${x.buyAds} for buying ${d.asset} and ${x.sellAds} for selling it`];
  if (x.buyBest) parts.push(`the lowest price to buy was ${x.buyBest}`);
  if (x.sellBest) parts.push(`the highest price to sell was ${x.sellBest}`);
  let out = `${parts.join(', ')}.`;
  if (x.outliers > 0) out += ` ${x.outliers} of these ${x.outliers === 1 ? 'was' : 'were'} priced more than 8% better than the reference price${d.refPrice ? ` of ${d.refPrice}` : ''} and ${x.outliers === 1 ? 'is' : 'are'} left out of the price and volume figures.`;
  out += ` Together these ads offered ${x.totalAvail} ${d.asset} (${x.buyAvail} on the buy side, ${x.sellAvail} on the sell side).`;
  if (x.minLimit && x.maxLimit) out += ` Order limits ranged from ${x.minLimit} to ${x.maxLimit} per trade.`;
  if (x.payCount > 0) out += ` Advertisers accepted ${x.payCount} payment method${x.payCount === 1 ? '' : 's'}${x.payTop.length > 0 ? `, including ${list(x.payTop)}` : ''}.`;
  if (x.completion) out += ` The average completion rate shown on the ads was ${x.completion}.`;
  return out;
}

const precautions = (d: P2pCopy) => `Whichever market you use, the same precautions apply. Trade only through the platform's order flow, so that the ${d.asset} stays in escrow until the payment is confirmed. Pay from an account in your own name with the method shown in the order, and do not mark an order as paid before the money has left your account. Look at the advertiser's number of completed orders and completion rate, start with a smaller amount when you deal with someone for the first time, and keep all communication inside the platform so that support can review it if there is a dispute. These habits affect the outcome of a P2P trade more than a small difference in price.`;

const howToRead = (d: P2pCopy) => `How to read the depth figures: the best price is the single most favourable ad; the amount within 1% of that price shows how much can be traded before the price moves noticeably; and the volume-weighted price for 1,000 ${d.asset} is the average price per ${d.asset} that an order of that size would actually get when filled from the best ads downwards. A market with a good headline price but little volume behind it is thinner than one whose best price is slightly worse but backed by many ads. For that reason this page reports price and volume together instead of the best price alone.`;

const caveat = (d: P2pCopy) => `These figures come from one snapshot of the public P2P pages of ${d.ex} and MEXC, taken at ${d.time} UTC. P2P order books change by the minute: advertisers go online and offline, reprice, and their available amounts shrink as orders are filled. Only the ads listed on the first pages of each market are counted, so the totals describe the visible top of each book, not every ad on the platform. Prices shown are advertiser prices before any platform fee, and a quoted price is only reachable if your amount fits the ad's limits and you can pay with one of its payment methods.`;

function analysis(d: P2pCopy): string[] {
  const { home: h, rival: r, cmp } = d;
  const pair = `${d.asset}/${d.fiat}`;
  if (cmp.verdict === 'neutral') {
    return [
      `This page puts the ${pair} P2P order books of ${d.ex} and MEXC side by side, as captured at ${d.time} UTC. It describes what each market looked like at that moment so you can judge which one fits the trade you have in mind.`,
      sideFacts(r, d),
      sideFacts(h, d),
      `The two platforms shared ${d.sharedPay} payment method${d.sharedPay === 1 ? '' : 's'} for ${d.fiat} in this snapshot. Payment method is often the deciding factor in P2P trading: the best-priced ad is of no use if it only accepts a bank or wallet you do not have. Before comparing prices, filter each market by the payment method you will actually use, and check that your order size falls between the ad's minimum and maximum.`,
      `Which market suits you depends on the amount you want to trade, the payment methods available to you and the advertisers online when you place the order. A P2P market is made of individual advertisers, so the same platform can look very different from one hour to the next and from one currency to another. If you trade ${d.fiat} regularly, it is worth checking both markets at the time of your trade.`,
      precautions(d),
      howToRead(d),
      caveat(d),
    ];
  }
  if (cmp.verdict === 'solo') {
    return [
      `At ${d.time} UTC, ${d.ex} listed no ${pair} merchant ads on its public P2P pages, while MEXC listed ${h.ads}. This page therefore shows the MEXC order book for ${d.fiat} and keeps the ${d.ex} column empty for this snapshot.`,
      sideFacts(h, d),
      `An empty book does not necessarily mean ${d.ex} never has ${d.fiat} liquidity: advertisers may simply have been offline at the time of the snapshot, or the market may be active only during local business hours. If you specifically want to trade on ${d.ex}, check its P2P page again at the time you plan to trade.`,
      `For a buyer, the MEXC book offered ${h.buyAvail} ${d.asset}${h.buyBest ? ` starting at ${h.buyBest}` : ''}${h.buyVwap ? `, and an order of 1,000 ${d.asset} would have filled at an average price of ${h.buyVwap} per ${d.asset}` : ''}. For a seller, it offered demand for ${h.sellAvail} ${d.asset}${h.sellBest ? ` at up to ${h.sellBest}` : ''}${h.sellVwap ? `, with 1,000 ${d.asset} selling at an average price of ${h.sellVwap} per ${d.asset}` : ''}.${h.spread ? ` The gap between the best buy and best sell price, the cost of an immediate round trip, was ${h.spread}.` : ''}`,
      `Based on this snapshot, MEXC was the only one of the two with visible ${pair} P2P liquidity. That conclusion is limited to the moment of capture and to the ads on the first pages of each market.`,
      precautions(d),
      howToRead(d),
      caveat(d),
    ];
  }
  const first = `This analysis compares the ${pair} P2P order books of ${d.ex} and MEXC as captured at ${d.time} UTC. ${d.ex} listed ${r.ads} ads from ${r.merchants} advertisers and MEXC listed ${h.ads} ads from ${h.merchants} advertisers. The comparison looks at price, available volume, order limits and payment methods, the four things that decide whether a P2P trade can actually be completed at the quoted price.${h.outliers + r.outliers > 0 ? ` Ads priced more than 8% better than the reference price for ${d.fiat}${d.refPrice ? ` (${d.refPrice}, the median of all ads collected across exchanges)` : ''} are shown in the lists above but left out of the figures below: ${r.outliers} on ${d.ex} and ${h.outliers} on MEXC. Such ads are typically tiny, restricted or stale, and an ordinary order cannot expect to trade at them.` : ''}`;
  let buy = `Buying ${d.asset} with ${d.fiat}: `;
  if (h.buyBest && r.buyBest) {
    buy += `the lowest price was ${h.buyBest} on MEXC and ${r.buyBest} on ${d.ex}.`;
    if (d.buyBasis === 'vwap') {
      buy += ` The single best ad matters less than the ads behind it, so the comparison uses an order of 1,000 ${d.asset} filled from the best ads downwards: its average price per ${d.asset} would have been ${h.buyVwap} on MEXC and ${r.buyVwap} on ${d.ex}${cmp.buyPrice === 'home' ? `, ${d.buyVwapGap} less on MEXC.` : cmp.buyPrice === 'rival' ? `, ${d.buyVwapGap} less on ${d.ex}.` : ', practically the same.'}`;
    } else {
      buy += cmp.buyPrice === 'home' ? ` MEXC was ${d.buyGap} cheaper.` : cmp.buyPrice === 'rival' ? ` ${d.ex} was ${d.buyGap} cheaper.` : ' The two were practically level.';
      if (h.buyVwap || r.buyVwap) buy += ` Only ${h.buyVwap ? 'MEXC' : d.ex} had enough volume on the buy side to fill a 1,000 ${d.asset} order (average price ${h.buyVwap ?? r.buyVwap}).`;
    }
  } else {
    buy += `${h.buyBest ? `MEXC had buy ads starting at ${h.buyBest}, while ${d.ex} had none` : r.buyBest ? `${d.ex} had buy ads starting at ${r.buyBest}, while MEXC had none` : 'neither platform had buy ads'} in this snapshot.`;
  }
  buy += ` Volume within 1% of the best price was ${h.buyNear} ${d.asset} on MEXC and ${r.buyNear} ${d.asset} on ${d.ex}.`;
  let sell = `Selling ${d.asset} for ${d.fiat}: `;
  if (h.sellBest && r.sellBest) {
    sell += `the highest price was ${h.sellBest} on MEXC and ${r.sellBest} on ${d.ex}.`;
    if (d.sellBasis === 'vwap') {
      sell += ` Selling 1,000 ${d.asset} into the best ads would have returned an average price per ${d.asset} of ${h.sellVwap} on MEXC and ${r.sellVwap} on ${d.ex}${cmp.sellPrice === 'home' ? `, ${d.sellVwapGap} more on MEXC.` : cmp.sellPrice === 'rival' ? `, ${d.sellVwapGap} more on ${d.ex}.` : ', practically the same.'}`;
    } else {
      sell += cmp.sellPrice === 'home' ? ` MEXC paid ${d.sellGap} more.` : cmp.sellPrice === 'rival' ? ` ${d.ex} paid ${d.sellGap} more.` : ' The two were practically level.';
      if (h.sellVwap || r.sellVwap) sell += ` Only ${h.sellVwap ? 'MEXC' : d.ex} had enough volume on the sell side to absorb 1,000 ${d.asset} (average price ${h.sellVwap ?? r.sellVwap}).`;
    }
  } else {
    sell += `${h.sellBest ? `MEXC had sell ads at up to ${h.sellBest}, while ${d.ex} had none` : r.sellBest ? `${d.ex} had sell ads at up to ${r.sellBest}, while MEXC had none` : 'neither platform had sell ads'} in this snapshot.`;
  }
  sell += ` Volume within 1% of the best price was ${h.sellNear} ${d.asset} on MEXC and ${r.sellNear} ${d.asset} on ${d.ex}.`;
  if (h.spread && r.spread) sell += ` The gap between the best buy and the best sell price, which is what an immediate round trip costs, was ${h.spread} on MEXC and ${r.spread} on ${d.ex}.`;
  const depth = `Depth: the listed ads offered ${h.totalAvail} ${d.asset} on MEXC (${h.buyAvail} to buy, ${h.sellAvail} to sell) and ${r.totalAvail} ${d.asset} on ${d.ex} (${r.buyAvail} to buy, ${r.sellAvail} to sell). ${cmp.liquidity === 'home' && d.liqRatio ? `MEXC had about ${d.liqRatio} the visible volume of ${d.ex}.` : cmp.liquidity === 'home' ? 'Only MEXC had visible volume that counts.' : cmp.liquidity === 'rival' && d.liqRatio ? `${d.ex} had about ${d.liqRatio} the visible volume of MEXC.` : cmp.liquidity === 'rival' ? `Only ${d.ex} had visible volume that counts.` : 'Visible volume on the two platforms was of a similar size.'} ${cmp.ads === 'home' ? `MEXC also had more ads to choose from (${h.ads} against ${r.ads}), which makes it easier to find one that matches a given amount and payment method.` : cmp.ads === 'rival' ? `${d.ex} had more ads to choose from (${r.ads} against ${h.ads}).` : `The number of ads was similar (${h.ads} on MEXC, ${r.ads} on ${d.ex}).`}`;
  let limits = 'Order limits and payment methods: ';
  if (h.minLimit && r.minLimit) limits += `the smallest order accepted was ${h.minLimit} on MEXC and ${r.minLimit} on ${d.ex}, and the largest ${h.maxLimit ?? '—'} and ${r.maxLimit ?? '—'}. `;
  limits += `MEXC advertisers accepted ${h.payCount} payment method${h.payCount === 1 ? '' : 's'}${h.payTop.length > 0 ? ` (most often ${list(h.payTop)})` : ''} and ${d.ex} advertisers ${r.payCount}${r.payTop.length > 0 ? ` (most often ${list(r.payTop)})` : ''}; ${d.sharedPay} ${d.sharedPay === 1 ? 'was' : 'were'} available on both.`;
  limits += ' Payment method is often the deciding factor: a better price is only useful if the ad accepts a method you can pay with.';
  if (h.completion && r.completion) limits += ` The average completion rate shown on the ads was ${h.completion} on MEXC and ${r.completion} on ${d.ex}.`;
  const names: Record<string, string> = {
    buyPrice: 'buy price',
    sellPrice: 'sell price',
    liquidity: 'visible volume',
    ads: 'number of ads',
    payments: 'payment method choice',
    minLimit: 'minimum order size',
    ownAds: 'independent liquidity (ads placed on its own market)',
  };
  const homeLed = (['buyPrice', 'sellPrice', 'liquidity', 'ads', 'payments', 'minLimit', 'ownAds'] as const).filter((k) => cmp[k] === 'home').map((k) => names[k]);
  const rivalLed = (['buyPrice', 'sellPrice', 'liquidity', 'ads', 'payments', 'minLimit', 'ownAds'] as const).filter((k) => cmp[k] === 'rival').map((k) => names[k]);
  let conclusion = `Conclusion: of the criteria that could be measured in this snapshot, MEXC was ahead on ${cmp.wins}, ${d.ex} on ${cmp.losses}, and ${cmp.ties} ${cmp.ties === 1 ? 'was' : 'were'} level.`;
  if (homeLed.length > 0) conclusion += ` MEXC led on ${list(homeLed)}.`;
  if (rivalLed.length > 0) conclusion += ` ${d.ex} led on ${list(rivalLed)}.`;
  conclusion += cmp.verdict === 'better' ? ` On balance the MEXC ${pair} market was the stronger of the two at the time of capture.` : ` On balance the two ${pair} markets were comparable at the time of capture, with neither clearly ahead; the better choice for a given trade depends on the amount and the payment method.`;
  return [first, buy, sell, depth, limits, conclusion, howToRead(d), caveat(d)];
}

const enDict = {
  nav: 'P2P',
  crumb: 'P2P Compilation',
  hub: {
    title: (site: string) => `P2P Compilation: Compare Exchange P2P Merchant Ads with MEXC | ${site}`,
    desc: (ex: number, fiats: number) => `Side-by-side P2P order books: compare USDT merchant ads on ${ex} crypto exchanges with MEXC P2P across ${fiats} fiat currencies — prices, available volume, limits and payment methods.`,
    h1: 'P2P Compilation: Exchange P2P Markets Compared with MEXC',
    lead: (ex: number, fiats: number) => `USDT merchant ads from the P2P markets of major exchanges, set next to MEXC P2P for the same fiat currency. ${ex} exchanges and ${fiats} fiat currencies are covered.`,
    withP2p: 'Exchanges with a P2P market',
    withP2pNote: 'Pick an exchange to see its fiat markets compared with MEXC.',
    without: 'Other exchanges',
    withoutNote: 'These exchanges do not run a P2P market, or their P2P market has not been captured yet.',
    fiats: 'MEXC P2P by fiat currency',
    fiatsNote: 'The MEXC P2P order book for each supported fiat currency.',
    markets: (n: number) => `${n} fiat market${n === 1 ? '' : 's'}`,
    rank: (n: number) => `Rank #${n}`,
  },
  exchange: {
    title: (ex: string, site: string) => `${ex} P2P Compilation: ${ex} vs MEXC P2P by Fiat Currency | ${site}`,
    desc: (ex: string, n: number) =>
      n !== 0
        ? `${ex} P2P compared with MEXC P2P in ${n} fiat currencies: best USDT buy and sell prices, number of merchant ads and available volume for each market.`
        : `Does ${ex} have a P2P market? See what is known about ${ex} P2P and browse MEXC P2P order books by fiat currency.`,
    homeTitle: (site: string) => `MEXC P2P Compilation: USDT Merchant Ads by Fiat Currency | ${site}`,
    h1: (ex: string) => `${ex} P2P Compilation`,
    leadHas: (ex: string, n: number) => `${ex} P2P markets compared with MEXC P2P for ${n} fiat currenc${n === 1 ? 'y' : 'ies'}. Open a currency to see both order books side by side.`,
    leadNone: (ex: string) => `${ex} does not operate a peer-to-peer (P2P) marketplace, so there are no ${ex} merchant ads to compare. Below are the MEXC P2P order books by fiat currency.`,
    leadUnknown: (ex: string) => `No ${ex} P2P order book has been captured yet. Below are the MEXC P2P order books by fiat currency.`,
    leadHome: (n: number) => `MEXC P2P order books for ${n} fiat currencies: merchant ads for buying and selling USDT, with prices, limits and payment methods.`,
    cols: {
      fiat: 'Fiat',
      buy: (ex: string) => `${ex} best buy`,
      sell: (ex: string) => `${ex} best sell`,
      ads: (ex: string) => `${ex} ads`,
      verdict: 'Snapshot result',
    },
    verdict: {
      better: 'MEXC ahead',
      comparable: 'Comparable',
      neutral: 'See both books',
      solo: 'Only MEXC had ads',
    },
    mexcMarkets: 'MEXC P2P markets',
    aboutTitle: (ex: string) => `About ${ex} P2P`,
    aboutHas: (ex: string, n: number, rank: number) => `${ex} is ranked #${rank} in the CoinMarketCap exchange ranking and runs a P2P marketplace where users trade crypto directly with advertisers for local currency. This page tracks the ${n} fiat market${n === 1 ? '' : 's'} that both ${ex} and MEXC list, using USDT as the traded asset.`,
    aboutNone: (ex: string, rank: number) => `${ex} is ranked #${rank} in the CoinMarketCap exchange ranking. It offers exchange trading but no peer-to-peer marketplace where users trade with merchants for local currency. If you are looking for P2P trading, the MEXC markets below list merchant ads for each supported fiat currency.`,
    others: 'Other exchanges',
  },
  pair: {
    title: (ex: string, fiat: string, site: string) => `${ex} ${fiat} P2P Compilation: ${ex} vs MEXC USDT/${fiat} Merchant Ads | ${site}`,
    desc: (d: P2pCopy) => {
      const { home: h, rival: r, shared: s } = d;
      return `${d.ex} ${d.fiat} P2P vs MEXC: ${r.ads} ${d.ex} ads${r.buyBest ? ` from ${r.buyBest}` : ''} against ${h.ads} MEXC ads${h.buyBest ? ` from ${h.buyBest}` : ''} for USDT/${d.fiat}. Compare prices, depth, limits and payment methods side by side.${s && s.count * 2 >= s.total ? ` Most ${d.ex} ads are shared with ${s.name}.` : ''}`;
    },
    h1: (ex: string, fiat: string) => `${ex} ${fiat} P2P Compilation: ${ex} vs MEXC`,
    lead: (d: P2pCopy) => `${d.asset}/${d.fiat} (${d.fiatName}) merchant ads on ${d.ex} P2P and MEXC P2P, side by side. Snapshot taken ${d.time} UTC.`,
    homeTitle: (fiat: string, site: string) => `MEXC ${fiat} P2P: USDT/${fiat} Merchant Ads, Prices & Payment Methods | ${site}`,
    homeDesc: (d: P2pCopy) => {
      const { home: h } = d;
      return `MEXC P2P order book for USDT/${d.fiat}: ${h.ads} merchant ads${h.buyBest ? `, buy from ${h.buyBest}` : ''}${h.sellBest ? `, sell at up to ${h.sellBest}` : ''}. Limits, payment methods and available volume.`;
    },
    homeH1: (fiat: string) => `MEXC ${fiat} P2P: USDT/${fiat} Merchant Ads`,
    homeLead: (d: P2pCopy) => `${d.asset}/${d.fiat} (${d.fiatName}) merchant ads on MEXC P2P. Snapshot taken ${d.time} UTC.`,
    buyTitle: (asset: string, fiat: string) => `Buy ${asset} with ${fiat}`,
    buyNote: 'Ads you can take to buy, cheapest first.',
    sellTitle: (asset: string, fiat: string) => `Sell ${asset} for ${fiat}`,
    sellNote: 'Ads you can take to sell, highest price first.',
    cols: {
      merchant: 'Advertiser',
      price: 'Price',
      available: 'Available',
      limits: 'Limits',
      payments: 'Payment methods',
    },
    empty: (ex: string) => `No ${ex} ads in this snapshot.`,
    more: (n: number) => `+${n} more ads in the snapshot`,
    notCounted: 'not counted',
    notCountedTitle: 'More than 8% better than the reference price: left out of the depth figures',
    orders: (n: string) => `${n} orders`,
    completion: (p: string) => `${p} completion`,
    depthTitle: 'Order book depth',
    depthMetric: 'Metric',
    depth: {
      totalAds: 'Ads collected',
      totalAvail: 'USDT across counted ads',
      buyAds: 'Buy ads',
      sellAds: 'Sell ads',
      outliers: 'Ads left out (over 8% better than reference)',
      ref: 'Reference price',
      merchants: 'Advertisers',
      buyBest: 'Lowest buy price',
      sellBest: 'Highest sell price',
      buyVwap: 'Avg. price to buy 1,000 USDT',
      sellVwap: 'Avg. price to sell 1,000 USDT',
      buyAvail: 'USDT offered (buy side)',
      sellAvail: 'USDT wanted (sell side)',
      buyNear: 'Buy volume within 1% of best',
      sellNear: 'Sell volume within 1% of best',
      spread: 'Buy/sell gap',
      limits: 'Order limits',
      pay: 'Payment methods',
      completion: 'Avg. completion rate',
    },
    analysisTitle: (ex: string, fiat: string) => `${ex} vs MEXC ${fiat} P2P: depth analysis`,
    homeAnalysisTitle: (fiat: string) => `MEXC ${fiat} P2P: depth summary`,
    analysis,
    homeAnalysis: (d: P2pCopy): string[] => {
      const { home: h } = d;
      return [
        sideFacts(h, d),
        `For a buyer, the book offered ${h.buyAvail} ${d.asset}${h.buyBest ? ` starting at ${h.buyBest}` : ''}${h.buyVwap ? `; an order of 1,000 ${d.asset} would have filled at an average price of ${h.buyVwap} per ${d.asset}` : ''}. For a seller, it showed demand for ${h.sellAvail} ${d.asset}${h.sellBest ? ` at up to ${h.sellBest}` : ''}.${h.spread ? ` The gap between the best buy and best sell price was ${h.spread}.` : ''}`,
        `These figures come from one snapshot of the public MEXC P2P page, taken at ${d.time} UTC. Order books change by the minute, and only the ads on the first pages are counted.`,
      ];
    },
    payTitle: (fiat: string) => `${fiat} payment methods`,
    payBoth: 'On both',
    payOnly: (ex: string) => `Only on ${ex}`,
    howTitle: (fiat: string) => `How to buy USDT with ${fiat} on MEXC P2P`,
    how: (fiat: string) => [
      { h: 'Create a MEXC account', p: 'Sign up and complete identity verification, which P2P trading requires.' },
      { h: `Choose a ${fiat} ad`, p: 'Open P2P, select USDT and your currency, then filter by payment method and amount.' },
      { h: 'Pay the advertiser', p: 'Place the order and pay with the selected method within the time limit. The USDT is held in escrow meanwhile.' },
      { h: 'Receive your USDT', p: 'Once the advertiser confirms the payment, the USDT is released to your account.' },
    ],
    cta: 'Open MEXC P2P',
    faqTitle: (ex: string, fiat: string) => `${ex} ${fiat} P2P FAQ`,
    faq: (d: P2pCopy, solo: boolean): FaqItem[] => {
      const { home: h, rival: r } = d;
      if (solo) {
        return [
          {
            q: `What is the MEXC P2P price of USDT in ${d.fiat}?`,
            a: h.buyBest
              ? `At ${d.time} UTC the lowest MEXC P2P price to buy USDT with ${d.fiat} was ${h.buyBest}${h.sellBest ? `, and the highest price to sell was ${h.sellBest}` : ''}. P2P prices are set by advertisers and change constantly.`
              : `MEXC had no ${d.fiat} buy ads in the latest snapshot (${d.time} UTC).`,
          },
          {
            q: `Which payment methods does MEXC P2P accept for ${d.fiat}?`,
            a: h.payCount > 0
              ? `In the latest snapshot MEXC advertisers accepted ${h.payCount} payment method${h.payCount === 1 ? '' : 's'} for ${d.fiat}${h.payTop.length > 0 ? `, including ${list(h.payTop)}` : ''}. Each ad lists the methods its advertiser accepts.`
              : 'Each ad lists the payment methods its advertiser accepts.',
          },
          {
            q: 'Is P2P trading safe?',
            a: 'The crypto being sold is locked in escrow by the platform until the seller confirms the payment. Only pay through the method shown in the order, never mark an order as paid before paying, and keep communication inside the platform.',
          },
        ];
      }
      return [
        {
          q: `Is ${d.ex} or MEXC cheaper for buying USDT with ${d.fiat}?`,
          a:
            h.buyBest && r.buyBest
              ? `At ${d.time} UTC the lowest price to buy USDT with ${d.fiat} was ${r.buyBest} on ${d.ex} P2P and ${h.buyBest} on MEXC P2P. P2P prices are set by individual advertisers and change constantly, so check both markets when you trade.`
              : `In the latest snapshot (${d.time} UTC) ${r.buyBest ? `${d.ex} had buy ads from ${r.buyBest} and MEXC had none` : h.buyBest ? `MEXC had buy ads from ${h.buyBest} and ${d.ex} had none` : 'neither platform had buy ads'}.`,
        },
        {
          q: `How many ${d.fiat} P2P ads do ${d.ex} and MEXC have?`,
          a: `The snapshot counted ${r.ads} USDT/${d.fiat} ads on ${d.ex} (${r.buyAds} buy, ${r.sellAds} sell) and ${h.ads} on MEXC (${h.buyAds} buy, ${h.sellAds} sell), offering ${r.totalAvail} and ${h.totalAvail} USDT respectively.`,
        },
        {
          q: `Which payment methods can I use for ${d.fiat} P2P on ${d.ex} and MEXC?`,
          a: `${d.ex} advertisers accepted ${r.payCount} payment method${r.payCount === 1 ? '' : 's'}${r.payTop.length > 0 ? ` (most often ${list(r.payTop)})` : ''} and MEXC advertisers ${h.payCount}${h.payTop.length > 0 ? ` (most often ${list(h.payTop)})` : ''}; ${d.sharedPay} ${d.sharedPay === 1 ? 'was' : 'were'} available on both.`,
        },
        {
          q: 'How is this comparison made?',
          a: `Both order books are read from the public P2P pages of each exchange at about the same time (${d.time} UTC), using USDT as the asset. Only ads on the first pages are counted. Prices are advertiser prices before any fee.`,
        },
        {
          q: 'Is P2P trading safe?',
          a: 'On both platforms the crypto being sold is locked in escrow until the seller confirms the payment. Only pay through the method shown in the order, never mark an order as paid before paying, and keep communication inside the platform.',
        },
      ];
    },
    linksExchange: (ex: string) => `More ${ex} P2P markets`,
    linksFiat: (fiat: string) => `${fiat} P2P on other exchanges`,
    linksRandom: 'More P2P comparisons',
    linkPair: (ex: string, fiat: string) => `${ex} ${fiat} P2P`,
    shared: {
      tag: (o: string) => `also on ${o}`,
      tagTitle: (o: string) => `The same ad (same advertiser and price) is listed on ${o} P2P`,
      depth: (o: string) => `Ads also listed on ${o} (of ads read)`,
      own: 'Own ads',
      note: (d: P2pCopy, s: Shared) => `${s.count === s.total ? `All ${s.total}` : `${s.count} of the ${s.total}`} ${d.ex} ads read in this snapshot ${s.count === 1 ? 'is' : 'are'} also listed on ${s.name} P2P with the same advertiser and price${s.count === s.total ? '' : `; they are marked "also on ${s.name}"`}. The two exchanges show one pool of P2P ads for ${d.asset}/${d.fiat}, so the ${d.ex} order book on this page largely repeats ${s.name}'s and is not a separate market.`,
      analysis: (d: P2pCopy, s: Shared) => `Shared ads: ${s.count} of the ${s.total} ${d.ex} ads in this snapshot were also listed on ${s.name} P2P with the same advertiser and price. Exchanges that show one pool of ads give their users access to the same advertisers, so the depth reported here for ${d.ex} is not extra liquidity on top of ${s.name}'s: an order filled through one exchange reduces what is left on the other. The ads still count in the ${d.ex} figures, because a ${d.ex} user can take them. What differs between ${d.ex} and ${s.name} is everything around the ad: account and verification requirements, the limits each platform applies to its own users, the payment methods you can register, and how a dispute is handled. If you have already compared ${s.name} with MEXC for ${d.fiat}, expect the price and volume comparison for ${d.ex} to come out much the same.${s.counted ? ` MEXC's ads, by contrast, are placed by advertisers on MEXC's own P2P market, so the MEXC depth on this page is liquidity that exists independently of any other exchange. This comparison counts that as a point in MEXC's favour: a market that relies on another exchange's ads has no depth of its own to fall back on if that arrangement changes, and its users compete for the same ads with the users of the exchange the ads come from.` : ''}`,
      faq: (d: P2pCopy, s: Shared): FaqItem => ({
        q: `Why do ${d.ex} and ${s.name} show the same ${d.fiat} P2P ads?`,
        a: `In this snapshot ${s.count} of the ${s.total} ${d.ex} ads were also listed on ${s.name} P2P with the same advertiser and price, which means the two exchanges show one pool of P2P ads for this market. You can take such an ad from either exchange; the account requirements, limits and dispute handling are those of the exchange where you place the order.${s.counted ? ` MEXC's ${d.fiat} ads are placed on MEXC's own P2P market.` : ''}`,
      }),
      method: (d: P2pCopy, s: Shared) => `Ads marked "also on ${s.name}" were found on ${s.name} P2P in the same snapshot with the same advertiser and price, or are labelled by ${d.ex} as coming from ${s.name}. They count towards the ${d.ex} figures because ${d.ex} users can take them.${s.counted ? ` Because most of the ${d.ex} ads read are shared in this way, independent liquidity is counted as one criterion in MEXC's favour.` : ''}`,
    },
    methodTitle: 'About this data',
    method: (ex: string, time: string) => [
      `Both order books were read from the public P2P pages of ${ex} and MEXC at about ${time} UTC. The page does not update between snapshots.`,
      'USDT is the asset on both sides. Buy ads are sorted from the cheapest, sell ads from the highest price. Only ads on the first pages of each market are included.',
      'Every market lists some ads far better than the going price: bait-sized, restricted or stale. Ads more than 8% better than the reference price (the median of all ads collected for the fiat across exchanges) are shown in the lists, marked, and left out of the depth figures. Each ad counts only up to its maximum order size. Prices are compared on an order of 1,000 USDT when both books can fill it, otherwise on the best ad.',
      'Prices, limits and payment methods are those published by the advertisers. They are shown for comparison and are not offers made by this site.',
    ],
    disclaimer: 'P2P data is a point-in-time snapshot for information only and is not investment advice. Prices and availability change constantly; verify them on the exchange before trading. Trading digital assets involves risk.',
  },
};

export type P2pDict = typeof enDict;

export default enDict;
