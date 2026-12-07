import type { FaqItem } from '@/lib/i18n/types';
import type { P2pCopy, P2pSideText } from '@/lib/p2p/copy';
import type { P2pDict } from '@/lib/i18n/p2p.en';

type Shared = NonNullable<P2pCopy['shared']>;

function list(items: string[]): string {
  return items.join('、');
}

function sideFacts(x: P2pSideText, d: P2pCopy): string {
  if (x.ads === 0) return `本次快照中，${x.name} 没有 ${d.asset}/${d.fiat} 商家广告。`;
  const parts = [`${x.name} 共有 ${x.ads} 条 ${d.asset}/${d.fiat} 广告，来自 ${x.merchants} 个广告方，其中购买 ${d.asset} 的广告 ${x.buyAds} 条，出售 ${d.asset} 的广告 ${x.sellAds} 条`];
  if (x.buyBest) parts.push(`最低买入价为 ${x.buyBest}`);
  if (x.sellBest) parts.push(`最高卖出价为 ${x.sellBest}`);
  let out = `${parts.join('，')}。`;
  if (x.outliers > 0) out += `其中 ${x.outliers} 条比参考价${d.refPrice ? `（${d.refPrice}）` : ''}优惠 8% 以上，不计入价格和数量统计。`;
  out += `这些广告合计可成交 ${x.totalAvail} ${d.asset}（买入方向 ${x.buyAvail}，卖出方向 ${x.sellAvail}）。`;
  if (x.minLimit && x.maxLimit) out += `单笔限额从 ${x.minLimit} 到 ${x.maxLimit}。`;
  if (x.payCount > 0) out += `广告方支持 ${x.payCount} 种支付方式${x.payTop.length > 0 ? `，包括 ${list(x.payTop)}` : ''}。`;
  if (x.completion) out += `广告上显示的平均成单率为 ${x.completion}。`;
  return out;
}

const precautions = (d: P2pCopy) => `无论用哪个市场，注意事项都一样。只通过平台的下单流程交易，这样 ${d.asset} 会一直由平台托管，直到确认收款才放行。用本人名下的账户、按订单里显示的方式付款，钱没有真正转出之前不要点击“已付款”。下单前看一下广告方的成单数和成单率，第一次和某个广告方交易时先用较小的金额，所有沟通都留在平台内，出现纠纷时客服才能查证。对一笔 P2P 交易的结果来说，这些习惯比价格上的一点差别更重要。`;

const howToRead = (d: P2pCopy) => `如何理解深度数据：最优价格只代表最划算的那一条广告；“最优价 1% 以内的数量”表示在价格明显变动之前能成交多少；“买入或卖出 1,000 ${d.asset} 时每 1 ${d.asset} 的均价”则是从最优广告依次往下成交时，这个规模的订单实际成交的平均单价。如果一个市场的最优价很好看，但后面的数量很少，它其实比最优价稍差、但有很多广告支撑的市场更薄。因此本页把价格和数量放在一起看，而不是只看最优价。`;

const caveat = (d: P2pCopy) => `以上数字来自 ${d.ex} 和 MEXC 公开 P2P 页面在 ${d.time}（UTC）的一次快照。P2P 订单簿每分钟都在变化：广告方会上线、下线和调价，可用数量也会随成交减少。这里只统计了每个市场前几页的广告，所以合计数描述的是订单簿可见的头部，而不是平台上的全部广告。价格为广告方报价，未计入平台手续费；而且只有当你的金额落在广告限额内、并且能用广告支持的支付方式付款时，这个价格才真正可得。`;

function analysis(d: P2pCopy): string[] {
  const { home: h, rival: r, cmp } = d;
  const pair = `${d.asset}/${d.fiat}`;
  if (cmp.verdict === 'neutral') {
    return [
      `本页把 ${d.ex} 和 MEXC 的 ${pair} P2P 订单簿并排展示，数据截取于 ${d.time}（UTC）。下面分别介绍两个市场在那一刻的情况，方便你判断哪一个更适合自己要做的交易。`,
      sideFacts(r, d),
      sideFacts(h, d),
      `本次快照中，两个平台在 ${d.fiat} 上共有 ${d.sharedPay} 种相同的支付方式。支付方式往往是 P2P 交易中起决定作用的因素：价格再好的广告，如果只支持你没有的银行或钱包，也用不上。比较价格之前，建议先在两个市场里按自己实际使用的支付方式筛选，并确认下单金额在广告的最小和最大限额之间。`,
      `哪个市场更合适，取决于你要交易的金额、你能用的支付方式，以及下单时在线的广告方。P2P 市场由一个个广告方组成，同一个平台在不同时段、不同法币上的表现可能差别很大。如果你经常交易 ${d.fiat}，建议在交易时把两个市场都看一下。`,
      precautions(d),
      howToRead(d),
      caveat(d),
    ];
  }
  if (cmp.verdict === 'solo') {
    return [
      `在 ${d.time}（UTC），${d.ex} 的公开 P2P 页面上没有 ${pair} 商家广告，而 MEXC 有 ${h.ads} 条。因此本页展示 MEXC 的 ${d.fiat} 订单簿，${d.ex} 一栏在本次快照中为空。`,
      sideFacts(h, d),
      `订单簿为空并不代表 ${d.ex} 从来没有 ${d.fiat} 流动性：广告方可能只是在快照时不在线，或者这个市场只在当地工作时间活跃。如果你确实想在 ${d.ex} 交易，建议在计划交易的时间再去它的 P2P 页面看一次。`,
      `对买家来说，MEXC 的订单簿可买入 ${h.buyAvail} ${d.asset}${h.buyBest ? `，最低价 ${h.buyBest}` : ''}${h.buyVwap ? `，买入 1,000 ${d.asset} 时，每 1 ${d.asset} 的成交均价为 ${h.buyVwap}` : ''}。对卖家来说，订单簿上有 ${h.sellAvail} ${d.asset} 的买盘${h.sellBest ? `，最高价 ${h.sellBest}` : ''}${h.sellVwap ? `，卖出 1,000 ${d.asset} 时，每 1 ${d.asset} 的成交均价为 ${h.sellVwap}` : ''}。${h.spread ? `最优买入价与最优卖出价之间的差距，也就是立即买入再卖出的成本，为 ${h.spread}。` : ''}`,
      `就本次快照而言，两者之中只有 MEXC 有可见的 ${pair} P2P 流动性。这个结论只适用于截取数据的那一刻，以及两个市场前几页的广告。`,
      precautions(d),
      howToRead(d),
      caveat(d),
    ];
  }
  const first = `本文比较 ${d.ex} 和 MEXC 的 ${pair} P2P 订单簿，数据截取于 ${d.time}（UTC）。${d.ex} 有 ${r.ads} 条广告，来自 ${r.merchants} 个广告方；MEXC 有 ${h.ads} 条广告，来自 ${h.merchants} 个广告方。比较从价格、可成交数量、单笔限额和支付方式四个方面展开，这四点决定了一笔 P2P 交易能否按报价真正完成。${h.outliers + r.outliers > 0 ? `比 ${d.fiat} 参考价${d.refPrice ? `（${d.refPrice}，即各交易所全部广告报价的中位数）` : ''}优惠 8% 以上的广告仍显示在上面的列表里，但不计入下面的数字：${d.ex} ${r.outliers} 条，MEXC ${h.outliers} 条。这类广告通常数量极小、有附加限制或已失效，普通订单不能指望按这些价格成交。` : ''}`;
  let buy = `用 ${d.fiat} 买入 ${d.asset}：`;
  if (h.buyBest && r.buyBest) {
    buy += `MEXC 的最低价为 ${h.buyBest}，${d.ex} 为 ${r.buyBest}。`;
    if (d.buyBasis === 'vwap') {
      buy += `最优的那一条广告没有它后面的广告重要，所以这里按买入 1,000 ${d.asset} 来比较：从最优广告依次往下成交，每 1 ${d.asset} 的均价在 MEXC 为 ${h.buyVwap}，在 ${d.ex} 为 ${r.buyVwap}${cmp.buyPrice === 'home' ? `，MEXC 低 ${d.buyVwapGap}。` : cmp.buyPrice === 'rival' ? `，${d.ex} 低 ${d.buyVwapGap}。` : '，基本持平。'}`;
    } else {
      buy += cmp.buyPrice === 'home' ? `MEXC 便宜 ${d.buyGap}。` : cmp.buyPrice === 'rival' ? `${d.ex} 便宜 ${d.buyGap}。` : '两边基本持平。';
      if (h.buyVwap || r.buyVwap) buy += `买入方向只有 ${h.buyVwap ? 'MEXC' : d.ex} 的广告数量足够成交 1,000 ${d.asset}（均价 ${h.buyVwap ?? r.buyVwap}）。`;
    }
  } else {
    buy += `本次快照中，${h.buyBest ? `MEXC 有买入广告，最低价 ${h.buyBest}，${d.ex} 没有` : r.buyBest ? `${d.ex} 有买入广告，最低价 ${r.buyBest}，MEXC 没有` : '两个平台都没有买入广告'}。`;
  }
  buy += `最优价 1% 以内的数量，MEXC 为 ${h.buyNear} ${d.asset}，${d.ex} 为 ${r.buyNear} ${d.asset}。`;
  let sell = `卖出 ${d.asset} 换 ${d.fiat}：`;
  if (h.sellBest && r.sellBest) {
    sell += `MEXC 的最高价为 ${h.sellBest}，${d.ex} 为 ${r.sellBest}。`;
    if (d.sellBasis === 'vwap') {
      sell += `从最优广告依次往下卖出 1,000 ${d.asset}，每 1 ${d.asset} 的均价在 MEXC 为 ${h.sellVwap}，在 ${d.ex} 为 ${r.sellVwap}${cmp.sellPrice === 'home' ? `，MEXC 高 ${d.sellVwapGap}。` : cmp.sellPrice === 'rival' ? `，${d.ex} 高 ${d.sellVwapGap}。` : '，基本持平。'}`;
    } else {
      sell += cmp.sellPrice === 'home' ? `MEXC 高 ${d.sellGap}。` : cmp.sellPrice === 'rival' ? `${d.ex} 高 ${d.sellGap}。` : '两边基本持平。';
      if (h.sellVwap || r.sellVwap) sell += `卖出方向只有 ${h.sellVwap ? 'MEXC' : d.ex} 的广告数量足够成交 1,000 ${d.asset}（均价 ${h.sellVwap ?? r.sellVwap}）。`;
    }
  } else {
    sell += `本次快照中，${h.sellBest ? `MEXC 有卖出广告，最高价 ${h.sellBest}，${d.ex} 没有` : r.sellBest ? `${d.ex} 有卖出广告，最高价 ${r.sellBest}，MEXC 没有` : '两个平台都没有卖出广告'}。`;
  }
  sell += `最优价 1% 以内的数量，MEXC 为 ${h.sellNear} ${d.asset}，${d.ex} 为 ${r.sellNear} ${d.asset}。`;
  if (h.spread && r.spread) sell += `最优买入价与最优卖出价之间的差距，也就是立即买入再卖出的成本，MEXC 为 ${h.spread}，${d.ex} 为 ${r.spread}。`;
  const depth = `深度：统计到的广告中，MEXC 合计可成交 ${h.totalAvail} ${d.asset}（买入 ${h.buyAvail}，卖出 ${h.sellAvail}），${d.ex} 合计 ${r.totalAvail} ${d.asset}（买入 ${r.buyAvail}，卖出 ${r.sellAvail}）。${cmp.liquidity === 'home' && d.liqRatio ? `MEXC 的可见数量约为 ${d.ex} 的 ${d.liqRatio}。` : cmp.liquidity === 'home' ? '只有 MEXC 有计入统计的可见数量。' : cmp.liquidity === 'rival' && d.liqRatio ? `${d.ex} 的可见数量约为 MEXC 的 ${d.liqRatio}。` : cmp.liquidity === 'rival' ? `只有 ${d.ex} 有计入统计的可见数量。` : '两个平台的可见数量规模相近。'}${cmp.ads === 'home' ? `MEXC 可选的广告也更多（${h.ads} 条对 ${r.ads} 条），更容易找到金额和支付方式都合适的一条。` : cmp.ads === 'rival' ? `${d.ex} 可选的广告更多（${r.ads} 条对 ${h.ads} 条）。` : `两边的广告数量相近（MEXC ${h.ads} 条，${d.ex} ${r.ads} 条）。`}`;
  let limits = '限额与支付方式：';
  if (h.minLimit && r.minLimit) limits += `MEXC 接受的最小单笔金额为 ${h.minLimit}，${d.ex} 为 ${r.minLimit}；最大单笔金额分别为 ${h.maxLimit ?? '—'} 和 ${r.maxLimit ?? '—'}。`;
  limits += `MEXC 的广告方支持 ${h.payCount} 种支付方式${h.payTop.length > 0 ? `（最常见的是 ${list(h.payTop)}）` : ''}，${d.ex} 的广告方支持 ${r.payCount} 种${r.payTop.length > 0 ? `（最常见的是 ${list(r.payTop)}）` : ''}，其中 ${d.sharedPay} 种两边都有。`;
  limits += '支付方式往往起决定作用：价格更好的广告，只有支持你能用的付款方式才有意义。';
  if (h.completion && r.completion) limits += `广告上显示的平均成单率，MEXC 为 ${h.completion}，${d.ex} 为 ${r.completion}。`;
  const names: Record<string, string> = {
    buyPrice: '买入价格',
    sellPrice: '卖出价格',
    liquidity: '可见数量',
    ads: '广告数量',
    payments: '支付方式数量',
    minLimit: '最小单笔金额',
    ownAds: '独立流动性（广告发布在自己的市场）',
  };
  const homeLed = (['buyPrice', 'sellPrice', 'liquidity', 'ads', 'payments', 'minLimit', 'ownAds'] as const).filter((k) => cmp[k] === 'home').map((k) => names[k]);
  const rivalLed = (['buyPrice', 'sellPrice', 'liquidity', 'ads', 'payments', 'minLimit', 'ownAds'] as const).filter((k) => cmp[k] === 'rival').map((k) => names[k]);
  let conclusion = `结论：在本次快照能够衡量的各项指标中，MEXC 领先 ${cmp.wins} 项，${d.ex} 领先 ${cmp.losses} 项，${cmp.ties} 项持平。`;
  if (homeLed.length > 0) conclusion += `MEXC 领先的是${list(homeLed)}。`;
  if (rivalLed.length > 0) conclusion += `${d.ex} 领先的是${list(rivalLed)}。`;
  conclusion += cmp.verdict === 'better' ? `综合来看，在截取数据的时刻，MEXC 的 ${pair} 市场是两者中更强的一个。` : `综合来看，在截取数据的时刻，两个 ${pair} 市场大体相当，没有明显的领先方；具体哪一个更合适，取决于交易金额和支付方式。`;
  return [first, buy, sell, depth, limits, conclusion, howToRead(d), caveat(d)];
}

const zhDict: P2pDict = {
  nav: 'P2P',
  crumb: 'P2P 汇总',
  hub: {
    title: (site: string) => `P2P 汇总：各交易所 P2P 商家广告与 MEXC 对比 | ${site}`,
    desc: (ex: number, fiats: number) => `并排对比 P2P 订单簿：${ex} 家加密货币交易所的 USDT 商家广告与 MEXC P2P 在 ${fiats} 种法币上的对比，含价格、可成交数量、限额与支付方式。`,
    h1: 'P2P 汇总：各交易所 P2P 市场与 MEXC 对比',
    lead: (ex: number, fiats: number) => `主要交易所 P2P 市场的 USDT 商家广告，与 MEXC P2P 同一法币的广告并排展示。覆盖 ${ex} 家交易所、${fiats} 种法币。`,
    withP2p: '有 P2P 市场的交易所',
    withP2pNote: '选择一家交易所，查看它各法币市场与 MEXC 的对比。',
    without: '其他交易所',
    withoutNote: '这些交易所没有 P2P 市场，或其 P2P 市场尚未采集。',
    fiats: 'MEXC P2P 各法币市场',
    fiatsNote: 'MEXC P2P 每种支持法币的订单簿。',
    markets: (n: number) => `${n} 个法币市场`,
    rank: (n: number) => `排名第 ${n}`,
  },
  exchange: {
    title: (ex: string, site: string) => `${ex} P2P 汇总：${ex} 与 MEXC P2P 各法币对比 | ${site}`,
    desc: (ex: string, n: number) =>
      n !== 0
        ? `${ex} P2P 与 MEXC P2P 在 ${n} 种法币上的对比：每个市场的 USDT 最优买入价和卖出价、商家广告数量与可成交数量。`
        : `${ex} 有 P2P 市场吗？了解 ${ex} P2P 的情况，并按法币浏览 MEXC P2P 订单簿。`,
    homeTitle: (site: string) => `MEXC P2P 汇总：各法币 USDT 商家广告 | ${site}`,
    h1: (ex: string) => `${ex} P2P 汇总`,
    leadHas: (ex: string, n: number) => `${ex} P2P 市场与 MEXC P2P 在 ${n} 种法币上的对比。点开某个法币，可并排查看两边的订单簿。`,
    leadNone: (ex: string) => `${ex} 没有点对点（P2P）交易市场，因此没有 ${ex} 的商家广告可供对比。下面是 MEXC P2P 各法币的订单簿。`,
    leadUnknown: (ex: string) => `目前还没有采集到 ${ex} 的 P2P 订单簿。下面是 MEXC P2P 各法币的订单簿。`,
    leadHome: (n: number) => `MEXC P2P ${n} 种法币的订单簿：买入和卖出 USDT 的商家广告，含价格、限额与支付方式。`,
    cols: {
      fiat: '法币',
      buy: (ex: string) => `${ex} 最低买入价`,
      sell: (ex: string) => `${ex} 最高卖出价`,
      ads: (ex: string) => `${ex} 广告数`,
      verdict: '快照结果',
    },
    verdict: {
      better: 'MEXC 领先',
      comparable: '大体相当',
      neutral: '查看两边订单簿',
      solo: '仅 MEXC 有广告',
    },
    mexcMarkets: 'MEXC P2P 市场',
    aboutTitle: (ex: string) => `关于 ${ex} P2P`,
    aboutHas: (ex: string, n: number, rank: number) => `${ex} 在 CoinMarketCap 交易所排名中位列第 ${rank}，设有 P2P 市场，用户可以直接与广告方用本地货币买卖加密货币。本页跟踪 ${ex} 与 MEXC 都支持的 ${n} 个法币市场，交易资产为 USDT。`,
    aboutNone: (ex: string, rank: number) => `${ex} 在 CoinMarketCap 交易所排名中位列第 ${rank}。它提供交易所交易，但没有让用户与商家用本地货币直接交易的 P2P 市场。如果你要找 P2P 交易，下面的 MEXC 市场列出了每种支持法币的商家广告。`,
    others: '其他交易所',
  },
  pair: {
    title: (ex: string, fiat: string, site: string) => `${ex} ${fiat} P2P 汇总：${ex} 与 MEXC USDT/${fiat} 商家广告对比 | ${site}`,
    desc: (d: P2pCopy) => {
      const { home: h, rival: r, shared: s } = d;
      return `${d.ex} ${d.fiat} P2P 与 MEXC 对比：USDT/${d.fiat} 上 ${d.ex} 有 ${r.ads} 条广告${r.buyBest ? `，最低 ${r.buyBest}` : ''}，MEXC 有 ${h.ads} 条${h.buyBest ? `，最低 ${h.buyBest}` : ''}。并排对比价格、深度、限额与支付方式。${s && s.count * 2 >= s.total ? `${d.ex} 的多数广告与 ${s.name} 相同。` : ''}`;
    },
    h1: (ex: string, fiat: string) => `${ex} ${fiat} P2P 汇总：${ex} 与 MEXC 对比`,
    lead: (d: P2pCopy) => `${d.ex} P2P 与 MEXC P2P 的 ${d.asset}/${d.fiat}（${d.fiatName}）商家广告并排对比。快照时间 ${d.time}（UTC）。`,
    homeTitle: (fiat: string, site: string) => `MEXC ${fiat} P2P：USDT/${fiat} 商家广告、价格与支付方式 | ${site}`,
    homeDesc: (d: P2pCopy) => {
      const { home: h } = d;
      return `MEXC P2P 的 USDT/${d.fiat} 订单簿：${h.ads} 条商家广告${h.buyBest ? `，买入最低 ${h.buyBest}` : ''}${h.sellBest ? `，卖出最高 ${h.sellBest}` : ''}。含限额、支付方式与可成交数量。`;
    },
    homeH1: (fiat: string) => `MEXC ${fiat} P2P：USDT/${fiat} 商家广告`,
    homeLead: (d: P2pCopy) => `MEXC P2P 的 ${d.asset}/${d.fiat}（${d.fiatName}）商家广告。快照时间 ${d.time}（UTC）。`,
    buyTitle: (asset: string, fiat: string) => `用 ${fiat} 买入 ${asset}`,
    buyNote: '可直接下单买入的广告，价格从低到高。',
    sellTitle: (asset: string, fiat: string) => `卖出 ${asset} 换 ${fiat}`,
    sellNote: '可直接下单卖出的广告，价格从高到低。',
    cols: {
      merchant: '广告方',
      price: '价格',
      available: '可成交数量',
      limits: '限额',
      payments: '支付方式',
    },
    empty: (ex: string) => `本次快照中 ${ex} 没有广告。`,
    more: (n: number) => `快照中另有 ${n} 条广告`,
    notCounted: '未计入',
    notCountedTitle: '比参考价优惠 8% 以上，不计入深度数字',
    orders: (n: string) => `${n} 单`,
    completion: (p: string) => `成单率 ${p}`,
    depthTitle: '订单簿深度',
    depthMetric: '指标',
    depth: {
      totalAds: '采集到的广告数',
      totalAvail: '可成交 USDT 合计',
      buyAds: '买入广告数',
      sellAds: '卖出广告数',
      outliers: '未计入的广告（比参考价优惠 8% 以上）',
      ref: '参考价',
      merchants: '广告方数量',
      buyBest: '最低买入价',
      sellBest: '最高卖出价',
      buyVwap: '买入 1,000 USDT 均价',
      sellVwap: '卖出 1,000 USDT 均价',
      buyAvail: '买入方向可成交 USDT',
      sellAvail: '卖出方向可成交 USDT',
      buyNear: '最优价 1% 以内的买入数量',
      sellNear: '最优价 1% 以内的卖出数量',
      spread: '买卖价差',
      limits: '单笔限额',
      pay: '支付方式数量',
      completion: '平均成单率',
    },
    analysisTitle: (ex: string, fiat: string) => `${ex} 与 MEXC ${fiat} P2P 深度分析`,
    homeAnalysisTitle: (fiat: string) => `MEXC ${fiat} P2P 深度概况`,
    analysis,
    homeAnalysis: (d: P2pCopy): string[] => {
      const { home: h } = d;
      return [
        sideFacts(h, d),
        `对买家来说，订单簿可买入 ${h.buyAvail} ${d.asset}${h.buyBest ? `，最低价 ${h.buyBest}` : ''}${h.buyVwap ? `；买入 1,000 ${d.asset} 时，每 1 ${d.asset} 的成交均价为 ${h.buyVwap}` : ''}。对卖家来说，订单簿上有 ${h.sellAvail} ${d.asset} 的买盘${h.sellBest ? `，最高价 ${h.sellBest}` : ''}。${h.spread ? `最优买入价与最优卖出价之间的差距为 ${h.spread}。` : ''}`,
        `以上数字来自 MEXC 公开 P2P 页面在 ${d.time}（UTC）的一次快照。订单簿每分钟都在变化，这里只统计了前几页的广告。`,
      ];
    },
    payTitle: (fiat: string) => `${fiat} 支付方式`,
    payBoth: '两边都支持',
    payOnly: (ex: string) => `仅 ${ex} 支持`,
    howTitle: (fiat: string) => `如何在 MEXC P2P 用 ${fiat} 购买 USDT`,
    how: (fiat: string) => [
      { h: '注册 MEXC 账户', p: '完成注册和身份认证，P2P 交易需要先通过认证。' },
      { h: `选择一条 ${fiat} 广告`, p: '进入 P2P，选择 USDT 和你的法币，再按支付方式和金额筛选。' },
      { h: '向广告方付款', p: '下单后，在限定时间内用所选方式付款。这期间 USDT 由平台托管。' },
      { h: '收到 USDT', p: '广告方确认收款后，USDT 会放行到你的账户。' },
    ],
    cta: '前往 MEXC P2P',
    faqTitle: (ex: string, fiat: string) => `${ex} ${fiat} P2P 常见问题`,
    faq: (d: P2pCopy, solo: boolean): FaqItem[] => {
      const { home: h, rival: r } = d;
      if (solo) {
        return [
          {
            q: `MEXC P2P 上 USDT 的 ${d.fiat} 价格是多少？`,
            a: h.buyBest
              ? `在 ${d.time}（UTC），MEXC P2P 用 ${d.fiat} 买入 USDT 的最低价为 ${h.buyBest}${h.sellBest ? `，卖出的最高价为 ${h.sellBest}` : ''}。P2P 价格由广告方设定，随时在变。`
              : `最近一次快照（${d.time}，UTC）中，MEXC 没有 ${d.fiat} 买入广告。`,
          },
          {
            q: `MEXC P2P 的 ${d.fiat} 支持哪些支付方式？`,
            a: h.payCount > 0
              ? `最近一次快照中，MEXC 的广告方在 ${d.fiat} 上支持 ${h.payCount} 种支付方式${h.payTop.length > 0 ? `，包括 ${list(h.payTop)}` : ''}。每条广告都会列出该广告方接受的方式。`
              : '每条广告都会列出该广告方接受的支付方式。',
          },
          {
            q: 'P2P 交易安全吗？',
            a: '出售的加密货币会由平台托管，直到卖方确认收款才放行。请只通过订单中显示的方式付款，未付款前不要点击“已付款”，并始终在平台内沟通。',
          },
        ];
      }
      return [
        {
          q: `用 ${d.fiat} 买 USDT，${d.ex} 和 MEXC 哪个更便宜？`,
          a:
            h.buyBest && r.buyBest
              ? `在 ${d.time}（UTC），用 ${d.fiat} 买入 USDT 的最低价，${d.ex} P2P 为 ${r.buyBest}，MEXC P2P 为 ${h.buyBest}。P2P 价格由各个广告方设定，随时在变，交易时建议两边都看一下。`
              : `最近一次快照（${d.time}，UTC）中，${r.buyBest ? `${d.ex} 有买入广告，最低 ${r.buyBest}，MEXC 没有` : h.buyBest ? `MEXC 有买入广告，最低 ${h.buyBest}，${d.ex} 没有` : '两个平台都没有买入广告'}。`,
        },
        {
          q: `${d.ex} 和 MEXC 各有多少条 ${d.fiat} P2P 广告？`,
          a: `快照统计到 ${d.ex} 有 ${r.ads} 条 USDT/${d.fiat} 广告（买入 ${r.buyAds} 条，卖出 ${r.sellAds} 条），MEXC 有 ${h.ads} 条（买入 ${h.buyAds} 条，卖出 ${h.sellAds} 条），可成交数量分别为 ${r.totalAvail} 和 ${h.totalAvail} USDT。`,
        },
        {
          q: `${d.ex} 和 MEXC 的 ${d.fiat} P2P 支持哪些支付方式？`,
          a: `${d.ex} 的广告方支持 ${r.payCount} 种支付方式${r.payTop.length > 0 ? `（最常见的是 ${list(r.payTop)}）` : ''}，MEXC 的广告方支持 ${h.payCount} 种${h.payTop.length > 0 ? `（最常见的是 ${list(h.payTop)}）` : ''}，其中 ${d.sharedPay} 种两边都有。`,
        },
        {
          q: '这个对比是怎么做的？',
          a: `两边的订单簿在大致相同的时间（${d.time}，UTC）从各自交易所的公开 P2P 页面读取，交易资产均为 USDT。只统计前几页的广告。价格为广告方报价，未计入手续费。`,
        },
        {
          q: 'P2P 交易安全吗？',
          a: '两个平台都会把出售的加密货币托管起来，直到卖方确认收款才放行。请只通过订单中显示的方式付款，未付款前不要点击“已付款”，并始终在平台内沟通。',
        },
      ];
    },
    linksExchange: (ex: string) => `${ex} 的其他 P2P 市场`,
    linksFiat: (fiat: string) => `其他交易所的 ${fiat} P2P`,
    linksRandom: '更多 P2P 对比',
    linkPair: (ex: string, fiat: string) => `${ex} ${fiat} P2P`,
    shared: {
      tag: (o: string) => `${o} 同步广告`,
      tagTitle: (o: string) => `同一条广告（相同广告方、相同价格）也挂在 ${o} P2P`,
      depth: (o: string) => `同时挂在 ${o} 的广告（占已读取广告）`,
      own: '自有广告',
      note: (d: P2pCopy, s: Shared) => `本次快照读取的 ${s.total} 条 ${d.ex} 广告中，${s.count === s.total ? '全部' : `有 ${s.count} 条`}同时挂在 ${s.name} P2P，广告方和价格相同${s.count === s.total ? '' : `，列表中已标注“${s.name} 同步广告”`}。两家交易所在 ${d.asset}/${d.fiat} 上展示的是同一批 P2P 广告，因此本页的 ${d.ex} 订单簿与 ${s.name} 的大部分相同，并不是一个独立的市场。`,
      analysis: (d: P2pCopy, s: Shared) => `共享广告：本次快照的 ${s.total} 条 ${d.ex} 广告中，有 ${s.count} 条同时挂在 ${s.name} P2P，广告方和价格相同。展示同一批广告的交易所，用户面对的是同一批广告方，所以这里统计的 ${d.ex} 深度并不是在 ${s.name} 之外额外多出来的流动性：在其中一家成交的订单，会减少另一家的可成交数量。这些广告仍计入 ${d.ex} 的数字，因为 ${d.ex} 的用户确实可以下单。${d.ex} 与 ${s.name} 的差别在广告之外：账户与身份认证要求、平台对自己用户设定的限额、可以绑定的支付方式，以及发生纠纷时的处理方式。如果你已经看过 ${s.name} 与 MEXC 的 ${d.fiat} 对比，${d.ex} 的价格和数量对比结果会与之相近。${s.counted ? `相比之下，MEXC 的广告由广告方直接发布在 MEXC 自己的 P2P 市场，本页的 MEXC 深度是不依赖其他交易所的独立流动性。本次对比把这一点记为 MEXC 的优势：依靠别家广告的市场，一旦合作安排变化就没有自己的深度可用，它的用户还要和广告来源交易所的用户争抢同一批广告。` : ''}`,
      faq: (d: P2pCopy, s: Shared): FaqItem => ({
        q: `为什么 ${d.ex} 和 ${s.name} 的 ${d.fiat} P2P 广告是一样的？`,
        a: `本次快照的 ${s.total} 条 ${d.ex} 广告中，有 ${s.count} 条同时挂在 ${s.name} P2P，广告方和价格相同，说明两家交易所在这个市场展示的是同一批 P2P 广告。这类广告在任一家都可以下单；账户要求、限额和纠纷处理以你下单的那家交易所为准。${s.counted ? `MEXC 的 ${d.fiat} 广告发布在 MEXC 自己的 P2P 市场。` : ''}`,
      }),
      method: (d: P2pCopy, s: Shared) => `标注“${s.name} 同步广告”的广告，是在同一次快照中在 ${s.name} P2P 上找到了相同广告方、相同价格的广告，或者 ${d.ex} 自己标明来自 ${s.name}。这些广告计入 ${d.ex} 的数字，因为 ${d.ex} 的用户可以下单。${s.counted ? `由于已读取的 ${d.ex} 广告多数属于这种情况，“独立流动性”作为一项指标记为 MEXC 占优。` : ''}`,
    },
    methodTitle: '数据说明',
    method: (ex: string, time: string) => [
      `两边的订单簿均在 ${time}（UTC）前后从 ${ex} 和 MEXC 的公开 P2P 页面读取。两次快照之间页面不会更新。`,
      '两边的交易资产都是 USDT。买入广告按价格从低到高排列，卖出广告按价格从高到低排列。只包含每个市场前几页的广告。',
      '每个市场都会有一些远好于市价的广告：数量极小、有附加限制或已失效。比参考价（该法币在各交易所全部广告报价的中位数）优惠 8% 以上的广告会显示在列表里并加以标注，但不计入深度数字。每条广告的数量最多按它的单笔上限计算。两边的订单簿都足够成交 1,000 USDT 时，价格按这个规模的成交均价比较，否则按最优广告比较。',
      '价格、限额和支付方式均为广告方发布的内容，仅用于对比展示，不是本站发出的报价。',
    ],
    disclaimer: 'P2P 数据为某一时刻的快照，仅供参考，不构成投资建议。价格和可成交数量随时变化，交易前请在交易所核实。数字资产交易有风险。',
  },
};

export default zhDict;
