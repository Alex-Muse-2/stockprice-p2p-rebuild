# P2P 汇总页：快照数据的抓取、发布与格式

站点的 P2P 汇总产品（`/p2p`）只根据快照数据渲染页面。整个流程是自动的：

1. **抓取**：`scripts/p2p-crawl.mjs` 读取 CoinMarketCap 交易所排名、MEXC 支持的 P2P 法币，以及各交易所的 USDT 商家广告，写成下文的格式。
2. **发布**：`scripts/p2p-publish.mjs` 校验格式、计算每种法币的参考价、生成索引，把快照推到本仓库的 `p2p-data` 分支。
3. **定时**：`.github/workflows/p2p-crawl.yml` 每 6 小时在 GitHub Actions 上执行一次以上两步，也可以在 Actions 页面手动触发。

网站运行时读取 `p2p-data` 分支，发布后约 10 分钟内页面自动更新，不需要重新部署。

手动运行：

```
node scripts/p2p-crawl.mjs data/p2p                 # 抓取到本地目录（已在 .gitignore 里）
node scripts/p2p-crawl.mjs data/p2p --fiats=CAD,EUR # 只抓部分法币
node scripts/validate-p2p.mjs data/p2p              # 只校验格式
node scripts/p2p-publish.mjs data/p2p --dry-run     # 生成快照但不推送
```

## 当前数据来源

| 交易所 | 状态 |
| --- | --- |
| MEXC、Binance、OKX、Bybit、Bitget、KuCoin、HTX | 公开接口，GitHub Actions 的机器可以访问 |
| Toobit、Poloniex、WEEX、LBank、Biconomy、BigONE | 公开接口，GitHub Actions 的机器可以访问。接口说明和响应样本在 `docs/p2p-sources/`。Biconomy 和 BigONE 的广告很少 |
| Gate | 拒绝来自 GitHub Actions 机器的访问，暂未抓取 |
| BingX | 广告接口要求请求签名，未签名的请求会被拒绝，暂未抓取 |
| Remitano | 公开接口可读，但按国家而不是按法币查询，金额单位待确认，暂未接入 |
| BTSE | 公开接口可读，但广告长期无人维护、价格失真，不接入 |
| 其他有 P2P 的交易所 | 见 `scripts/p2p-exchange-flags.json` 和 `docs/p2p-sources/`；多数公开接口当前没有广告，或没有找到公开接口 |

有几家交易所展示的是别家的广告，抓取脚本会给这些广告写上 `shared`：

- Toobit 展示 Bitget 的广告，Poloniex 展示 HTX 的广告。脚本把它们的广告与同一次快照里 Bitget、HTX 的广告比对，广告方和价格相同的就标注。
- LBank 的大部分广告来自 Bitget，接口里自带来源字段，直接采用。LBank 的数据从它官网 P2P 页面调用的接口域名 `ccapi.rerrkvifj.com` 读取（官网主域名不接受脚本请求）。
- WEEX 与 MEXC 用同一套系统，列表里来自 MEXC 的广告不计入 WEEX。

要增加一家交易所，在 `scripts/p2p-crawl.mjs` 的 `adapters` 里加一个适配器即可。如果某家只能从别的网络环境访问，可以在那台机器上运行同样的两条命令。

## 注意事项

- `p2p-data` 分支每次发布都会被整体覆盖（只保留一个提交），不要在这个分支上手工改动。
- **页面不会因为一次抓取失败而消失**。发布前，抓取脚本会读取上一次发布的快照（`--previous`）：
  - 某个市场这次没读到（请求失败、被限流、来源拒绝访问、运行超时、这次运行没有包含它），沿用上一次的数据，页面上的快照时间仍是原来那次的时间。
  - 某个市场这次读到了，但已经没有广告，或交易所不再列出这个法币，页面保留，广告列表为空。
  - MEXC 的法币列表里少了某个法币，或交易所掉出了排名，原有的页面同样保留。
  - 交易所排名读不到时，沿用上一次的交易所列表。
- 沿用的市场会记在 `report.json` 的 `carried` 里。某个市场连续 72 小时没有更新，`p2p-freshness.yml` 会报警，提示这个来源可能已经变了或在拒绝访问。
- 抓取脚本读不到 MEXC 时会中止，不发布任何内容。
- `.github/workflows/p2p-freshness.yml` 每 6 小时检查一次：最新快照超过 26 小时没更新就报警。
- 每次运行后，`p2p-data` 分支里的 `report.json` 记录了各交易所抓到的市场数、广告数和失败原因。

## 快照格式

下面是抓取脚本输出的三类文件。

### 1. 交易所名单：`data/p2p/exchanges.json`

来源：<https://coinmarketcap.com/rankings/exchanges/>。

```json
{
  "updatedAt": "2026-12-02T10:00:00Z",
  "source": "https://coinmarketcap.com/rankings/exchanges/",
  "exchanges": [
    { "rank": 1, "name": "Binance", "slug": "binance", "p2p": true, "p2pUrl": "https://p2p.binance.com/" },
    { "rank": 5, "name": "Kraken", "slug": "kraken", "p2p": false, "p2pUrl": null }
  ]
}
```

- `slug`：用 CoinMarketCap 网址里的 slug，小写字母、数字和连字符。**必须包含 MEXC，slug 为 `mexc`。**
- `p2p`：该交易所有没有 P2P（C2C）商家广告市场。`true` 有，`false` 确认没有，`null` 还没核实。

### 2. MEXC 支持的 P2P 法币：`data/p2p/fiats.json`

来源：MEXC P2P 页面的法币下拉列表（全部）。

```json
{ "updatedAt": "2026-12-02T10:00:00Z", "fiats": [ { "code": "CAD", "name": "Canadian Dollar" } ] }
```

- `code`：大写的货币代码。

### 3. 订单簿（商家广告）：`data/p2p/books/{slug}/{FIAT}.json`

每个“交易所 × 法币”一个文件，例如 `data/p2p/books/okx/CAD.json`、`data/p2p/books/mexc/CAD.json`。交易资产统一为 **USDT**。

```json
{
  "exchange": "okx",
  "fiat": "CAD",
  "asset": "USDT",
  "capturedAt": "2026-12-02T10:00:12Z",
  "sourceUrl": "https://www.okx.com/p2p-markets/cad/buy-usdt",
  "supported": true,
  "buyTotal": 37,
  "sellTotal": 21,
  "buy": [
    { "merchant": "nickname", "price": 1.412, "available": 5230.5, "min": 100, "max": 5000,
      "payments": ["Interac e-Transfer", "Wise"], "orders": 1234, "completionRate": 0.985, "verified": true }
  ],
  "sell": [ ]
}
```

| 字段 | 说明 |
| --- | --- |
| `buy` | **用户可以直接下单买入 USDT** 的广告（即页面上“购买”标签下的列表），价格从低到高 |
| `sell` | **用户可以直接下单卖出 USDT** 的广告（“出售”标签下的列表），价格从高到低 |
| `price` | 1 USDT 的法币价格，数字 |
| `available` | 该广告剩余可成交的 USDT 数量，数字 |
| `min` / `max` | 单笔限额，法币金额，数字 |
| `payments` | 支付方式名称数组，用页面上显示的英文名称 |
| `orders` | 广告方的成单数（页面上显示哪个口径就用哪个），没有就省略 |
| `completionRate` | 成单率，0 到 1 之间的小数，例如 98.5% 写 `0.985`；没有就省略 |
| `shared` | 同一条广告同时挂在另一家交易所时，写那家交易所的 slug（例如 `bitget`）；没有就省略。页面会标注出来，说明两家展示的是同一批广告 |
| `verified` | 是否认证商家，没有就省略 |
| `buyTotal` / `sellTotal` | 该市场的广告总数（如果页面能看到），没有就省略 |
| `capturedAt` | 抓取时间，ISO 格式，UTC |
| `supported` | 该交易所有 P2P，但**不支持这个法币**时，写 `"supported": false`，`buy` 和 `sell` 留空数组 |

要求：

- 每个方向抓**前 50 条**广告（前几页）即可，默认排序、不加任何筛选条件。
- 该交易所支持这个法币，但当时没有广告：`supported` 为 `true`，数组留空。
- **同一法币下，各交易所和 MEXC 的抓取时间尽量接近**（最好相差 10 分钟以内），这样对比才公平。
- 范围：`fiats.json` 里的全部法币 ×（MEXC + 所有 `p2p: true` 的交易所）。MEXC 的每个法币都必须有文件，否则这个法币的页面建不出来。

## 抓取规则

- 只读公开页面或公开接口，**不登录、不下单、不点任何交易按钮**。
- 控制请求频率，遵守各站点的访问限制。遇到验证码或访问被拒，不要绕过，这个市场留空并在回报里说明。
- 数字原样记录，不要估算或补值。抓不到的字段省略，不要填 0。
