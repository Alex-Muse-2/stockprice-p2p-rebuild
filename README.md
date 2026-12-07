# P2P 小站（空壳）

一个只有公共部分的 Next.js 16 小站：语言路由（英文无前缀、简体中文 `/zh-CN`）、页眉页脚、样式、SEO 工具函数。业务页面还没有。

| 路径 | 内容 |
| --- | --- |
| `app/[lang]/` | 根布局、首页、404 页 |
| `app/sitemap.ts`、`app/robots.ts` | sitemap 与 robots（未设置 `ALLOW_INDEXING=1` 时禁止抓取） |
| `proxy.ts` | 语言路由（Next.js 16 里中间件的文件名是 `proxy.ts`） |
| `components/` | `Header`、`Footer`、`LangSwitch`、`ui`（`Logo`、`Breadcrumbs`、`Faq`） |
| `lib/config.ts` | 站点地址、站点名、MEXC 邀请码等环境变量 |
| `lib/format.ts` | 数字、百分比、日期格式化 |
| `lib/seo.ts` | 元数据与结构化数据的工具函数 |
| `lib/links.ts` | 去 MEXC 的链接 |
| `lib/i18n/` | 语言配置与两种语言的字典 |

## 运行

```bash
npm ci
npm run dev                      # http://localhost:3000
npx next typegen && npx tsc --noEmit
npm run build && npx next start -p 3000
```

## P2P 汇总（`/p2p`）

| 页面 | 地址 |
| --- | --- |
| P2P 首页 | `/p2p` |
| 交易所页 | `/p2p/{交易所}`（如 `/p2p/okx`，MEXC 为 `/p2p/mexc`） |
| 对比页 | `/p2p/{交易所}/{法币}`（如 `/p2p/okx/cad`）；MEXC 单边页为 `/p2p/mexc/{法币}` |

数据只来自快照：抓取脚本 `scripts/p2p-crawl.mjs` 采集各交易所公开 P2P 页面，`scripts/p2p-publish.mjs` 发布到数据分支，`scripts/validate-p2p.mjs` 校验快照格式。站点运行时按 `docs/p2p-data-brief.md` 的说明读取数据分支（环境变量 `P2P_DATA_REPO`、`P2P_DATA_TOKEN`、`P2P_DATA_URL`、`P2P_DATA_BRANCH`），也可以直接用内置的 `data/p2p/` 目录；都没有时 P2P 页面返回 404，页眉和页脚也不显示 P2P 入口。对比页只在双方都有该法币快照时生成。

分析结论由数据决定：比较买入价、卖出价、可见成交量、广告数量、支付方式数量、最小单笔金额和独立流动性七项；比参考价（各交易所广告报价的中位数）优 8% 以上的广告仍列出但不计入深度数据；价格按 1,000 USDT 订单的成交量加权均价比较，双方都够成交时才用均价，否则用最优价；MEXC 领先项比对方多 2 项以上为「MEXC 领先」，相差在 -1 到 1 之间为「大体相当」，MEXC 少 2 项以上时只描述双方订单簿而不排名，对方没有广告时只展示 MEXC 订单簿。

SEO：每个页面有 canonical、两种语言加 `x-default` 的 hreflang、Open Graph 和 JSON-LD（WebPage/CollectionPage、面包屑、广告 ItemList、FAQ）；P2P 地址全部进 sitemap，交易所页 0.7、法币页 0.6；去 MEXC 的外链带 `rel="noopener sponsored"`。

## SEO 要点

- 每个页面只有一个规范地址：英文无前缀，`/en/...` 308 跳转到无前缀地址；中文在 `/zh-CN/...`。
- 元数据统一由 `lib/seo.ts` 的 `pageMetadata()` 生成（canonical、hreflang、Open Graph）。
- 结构化数据统一用 `graph()` 组装、`jsonLd()` 输出。
