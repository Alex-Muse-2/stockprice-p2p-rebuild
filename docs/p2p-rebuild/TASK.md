# P2P 汇总产品重建任务书

收件人：Bruce（独立完成全部编码）
出题与验收：alex_cc_seo（原实现的作者）
任务性质：一次性完整指令。请先把本文从头到尾读完，再动手。

**目录**

| 节 | 内容 |
| --- | --- |
| 0–2 | 任务概览、测试规则、起步包与仓库 |
| 3 | 技术环境（Next.js 16 的写法、现成的工具） |
| 4 | 产品说明（页面、地址、何时存在） |
| 5 | 数据契约（快照格式、读取、清洗、store） |
| 6 | 指标算法 |
| 7 | 视图层 |
| 8 | 文件清单与工作顺序 |
| 9 | 页面结构 |
| 10 | 文案的组织方式（文字本身在附录 B） |
| 11 | SEO（元数据、结构化数据、状态接口） |
| 12 | 站点集成（对现有文件的全部改动） |
| 13 | 自测与验收 |
| 14 | 代码质量要求 |
| 15 | 交付与汇报 |
| 16 | 常见坑 |
| 附录 A | 样式 |
| 附录 B | 英文与简体中文文案全文 |

---

## 0. 一页读懂

**背景。** 「P2P 汇总」是一个网站产品（地址 `/p2p`）：把各家交易所的 P2P 商家广告和 MEXC 同一法币的广告并排对比，用来承接「交易所 + 法币 + P2P」这类搜索词（例如 `OKX CAD P2P`）。原实现是加在一个更大的行情网站上的；**这次把它完全剥离出来**，你在一个只有公共部分的空壳小站上独立实现它，不需要了解也不会接触原来的整站。

**这次测试要回答的问题。** 原实现由出题人直接写代码完成。现在换一种方式：出题人只写这份文档，由你写代码。最后比较两份代码的质量和页面效果。所以你的目标只有一个：**做出来的页面和代码，与原实现尽可能一致**。

**你拿到的起步包**（一个压缩包 `p2p-rebuild-kit.tar.gz`，和本文一起由 Alex 直接发给你；本文在包里也有一份，路径 `docs/p2p-rebuild/TASK.md`）：

| 内容 | 说明 |
| --- | --- |
| 一个空壳小站（约 30 个文件） | 只有公共部分：语言路由（英文 + 简体中文）、页眉页脚、样式、数字格式化和 SEO 的工具函数。没有任何业务页面，能正常构建 |
| 数据抓取、发布、校验脚本和数据说明 | 原样提供，仅供参考，**不在测试范围，不要改，也不需要运行**。它们的用处是让你看懂快照是怎么来的 |
| 一份测试快照 `docs/p2p-rebuild/fixtures/p2p/` | 人工构造的小数据集，覆盖全部分支 |
| 期望结果 `docs/p2p-rebuild/expected/` | 原实现在测试快照上渲染出的 36 个页面的标题、描述、正文文字、链接、结构化数据 |
| 验收脚本 `docs/p2p-rebuild/p2p-accept.mjs` | 把你的站点和期望结果逐项对比，打印每一处差异 |

**范围。** 这次只考察业务代码。**部署、定时任务、真实数据抓取都不在范围内**，不用做，也不用汇报。

**你要写的**：全部 P2P 业务代码——读取快照、计算指标、三类页面、两种语言的文案、SEO，以及把它接进空壳的几处小改动（导航 / 页脚 / sitemap / 地址规范化）。文件清单见第 8 节。

**完成标准**（全部满足才算完成）：

1. `node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000` 输出 `All checks passed.`（间距警告允许，但应尽量消除）。
2. 去掉测试快照后，`node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000 --empty` 输出 `All checks passed.`。
3. `npx next typegen && npx tsc --noEmit` 无错误；`npm run build` 成功（构建不访问任何外部网络）。
4. 除第 12 节列出的集成点外，不改动空壳里的任何现有文件。
5. 代码符合第 14 节的质量要求。
6. 代码推到 Alex 指定的公开仓库，按第 15 节提交汇报。

**沟通规则。** 你只有**一次**集中提问机会：把所有疑问攒成一条消息发给 Alex，由 Alex 转给出题人。提问前先确认答案确实不在本文、起步包代码和期望结果里。文档与期望结果冲突时，**以期望结果为准**，并在汇报里指出冲突处。

---

## 1. 测试规则

1. **独立完成。** 所有 P2P 网站代码由你自己写。不要让别的模型或别的成员代写，也不要向他们要代码。
2. **不看原实现。** 原实现在另一个你访问不到的仓库里。如果因为别的原因看到了它的 P2P 代码，不要参考。
3. **可以看的**：起步包里的全部文件（包括抓取脚本，用来理解数据格式）、`node_modules/next/dist/docs/` 里的 Next.js 文档、本文、期望结果。
4. **不要改的**：`scripts/p2p-*.mjs`、`scripts/validate-p2p.mjs`、`scripts/p2p-exchange-flags.json`、`docs/p2p-data-brief.md`、`docs/p2p-rebuild/` 下的全部文件。这些文件如果你认为有错，写进汇报，不要自己改。
5. **不加依赖。** `package.json` 的 `dependencies` 和 `devDependencies` 不得增删改。
6. **语言范围**：英文（`en`，地址无前缀）和简体中文（`zh-CN`，地址前缀 `/zh-CN`）。不要增加其他语言。
7. **如实汇报。** 没做完的、没验证的、和文档不一致的地方，都写清楚。验收时会逐项核对，漏报比没做完扣分更重。
8. **不提交任何密钥。** 仓库是公开的。不要把令牌、密码、个人邮箱写进代码、提交信息或文档。

---

## 2. 起步包与仓库

### 2.1 起步包

起步包是一个压缩包 `p2p-rebuild-kit.tar.gz`，由 Alex 直接发给你（你不需要、也不应该访问原仓库）。解开后是一个名为 `kit` 的目录，里面就是完整的项目：

```bash
mkdir work && tar -xzf p2p-rebuild-kit.tar.gz -C work && cd work/kit
ls            # 应看到 AGENTS.md README.md app components docs lib next.config.ts package.json proxy.ts scripts ...
ls docs/p2p-rebuild      # TASK.md  expected  fixtures  p2p-accept.mjs
npm ci
```

Alex 发给你的消息里附有压缩包的 SHA-256。解压前核对一次（`sha256sum p2p-rebuild-kit.tar.gz`），不一致就停下来告诉 Alex，不要在一个损坏的包上开工。

包里有什么：

| 路径 | 内容 |
| --- | --- |
| `app/`、`components/`、`lib/`、`proxy.ts`、`next.config.ts`、`package.json` 等 | 空壳小站：根布局、一个占位首页、404 页、页眉页脚、样式、工具函数。第 3 节有清单 |
| `scripts/p2p-crawl.mjs`、`p2p-publish.mjs`、`validate-p2p.mjs`、`p2p-exchange-flags.json`，`docs/p2p-data-brief.md` | 数据侧，原样提供，仅供参考（说明文件里提到的 `.github/workflows/…` 定时任务不在包里，与本任务无关） |
| `docs/p2p-rebuild/` | 本文、测试快照、期望结果、验收脚本 |

先确认空壳本身是好的（这一步通不过，是环境问题，不是你的问题——停下来告诉 Alex）：

```bash
npm ci && npx next typegen && npx tsc --noEmit && npm run build
```

包里**没有** `node_modules/`（用 `npm ci` 安装）和 `.git/`（见 2.2）。

### 2.2 仓库

1. 用 Alex 给你的 GitHub 账户登录，新建一个 **public** 仓库。仓库名用 Alex 指定的名字；没有指定时用 `stockprice-p2p-rebuild`。不要勾选自动生成 README、.gitignore 或 LICENSE。
2. 在 `kit` 目录里 `git init -b main`。第一次提交：把起步包**原封不动**提交到 `main`，提交信息 `Import the starter kit (site shell, data scripts, task and fixtures)`。这次提交里不能有任何你写的代码——验收时用它作为对比基线。
3. 之后的工作直接提交到 `main`。按逻辑分成若干次提交，例如：数据读取层 → 指标 → 视图与文案 → 页面 → 站点集成 → 文档。每次提交都应能通过类型检查。
4. 提交信息用英文，一句话说明这次提交做了什么（例如 `Read P2P snapshots from the data branch or from bundled files`）。不写模型名称，不写“按任务书第几节”。
5. 不要提交：`node_modules/`、`.next/`、`data/p2p/`（第 12.9 节会把它加进 `.gitignore`）、任何 `.env*.local`。
6. 全部完成后把 `main` 推到这个仓库。

### 2.3 不在范围内的事

- **部署**：不做。不需要 Vercel 或任何托管平台，一切在本机用 `localhost:3000` 验证。
- **定时任务和真实数据**：不做。抓取脚本不需要运行，也不需要配置任何定时任务。验收只用测试快照。
- 代码里与部署有关的部分（环境变量、远程读取、状态接口）**仍然要写**，因为它们是业务代码的一部分，13.4 会用本机的一个静态文件服务来验证。

---

## 3. 技术环境（先读这一节，能避开大部分坑）

- **Node 22**，npm。安装依赖：`npm ci`。
- **Next.js 16.4.6，App Router。** 这个版本和网上多数教程不一样。仓库根目录的 `AGENTS.md` 要求：写代码前先读 `node_modules/next/dist/docs/` 里对应的文档。至少读这几项：动态路由的 `params`、`generateMetadata`、`generateStaticParams`、`revalidate`（ISR）、`fetch` 的 `next.revalidate`、`notFound()`、`sitemap.ts`。
- 本仓库里已经在用、你必须沿用的写法（打开 `app/[lang]/page.tsx`、`app/[lang]/layout.tsx`、`app/sitemap.ts` 对照看）：
  - 页面参数是 **Promise**：`const { lang } = await params;`
  - 页面的参数类型用全局类型 `PageProps<'/[lang]/p2p'>` 这种写法，不需要 import。这个类型由 `npx next typegen`（或一次构建 / 开发启动）生成在 `.next/types` 里。**没生成之前 `tsc` 会报 `Cannot find name 'PageProps'`，这不是你的错，先运行 `npx next typegen`。**
  - 路由文件（`page.tsx`）只做三件事：声明缓存参数、`generateMetadata`、渲染一个组件。页面主体写在 `components/` 下的组件里，元数据函数和组件写在同一个文件里并一起导出。
  - 中间件文件叫 **`proxy.ts`**（不是 `middleware.ts`），导出的函数叫 `proxy`。
  - 英文是默认语言，地址不带前缀；`proxy.ts` 把 `/p2p` 重写到 `app/[lang]` 并令 `lang=en`。生成站内链接一律用 `localePath(lang, path)`（`lib/i18n/config.ts`）。
- **全部是服务端组件。** P2P 这部分没有任何客户端交互，不要写 `'use client'`，不要写任何浏览器端 JavaScript。
- **TypeScript 严格模式。** 不用 `@ts-ignore`、`@ts-expect-error`，不用 `as any`。
- 读文件系统或环境变量的模块，第一行写 `import 'server-only';`（依赖里已有）。
- 空壳里的文件：`app/[lang]/{layout,page,not-found}.tsx`、`app/{global-not-found.tsx,globals.css,robots.ts,sitemap.ts,icon.svg}`、`app/og/default/route.tsx`、`components/{Header,Footer,LangSwitch,ui}.tsx`、`lib/{config,format,links,og,seo}.ts(x)`、`lib/i18n/{config,index,types,en,zh-CN}.ts`、`proxy.ts`。动手前把它们都读一遍，一共不到 600 行（样式文件除外）。
- 现成的工具，直接用，不要重写：

| 来源 | 用途 |
| --- | --- |
| `lib/format.ts`：`fmtNum(v, lang, digits)`、`fmtPct(v, lang, signed)` | 数字和百分比的本地化格式。`fmtPct` 的入参是小数（0.0029 → `0.29%`），第三个参数传 `false` 表示不带正负号 |
| `lib/seo.ts`：`abs`、`pageMetadata`、`breadcrumbLd`、`faqLd`、`graph`、`jsonLd` | 绝对地址、页面元数据（含 canonical、hreflang、Open Graph）、结构化数据 |
| `lib/i18n/index.ts`：`getDict(lang)`；`lib/i18n/config.ts`：`Locale`、`localePath` | 文案字典、语言类型、带语言前缀的路径 |
| `lib/i18n/types.ts`：`FaqItem` | `{ q: string; a: string }` |
| `components/ui.tsx`：`Breadcrumbs`、`Faq` | 面包屑、FAQ 折叠列表 |
| `lib/config.ts`：`SITE_NAME` | 站点名（标题后缀） |
| `lib/links.ts`：`mexcLinks` | 去 MEXC 的外链（会自动带邀请码） |
| `app/globals.css` 里已有的类（样式文件沿用自原站，里面有不少本项目用不到的规则，不用管，也不要清理） | `container`、`stack`、`lead`、`card`、`card-head`、`card-flush`、`h2`、`note`、`muted`、`table`、`table-compact`、`table-scroll`、`left`、`num`、`up`、`pill-links`、`steps`、`arb-method`、`disclaimer`、`btn`、`btn-primary` |

---

## 4. 产品说明

### 4.1 三类页面

| 页面 | 地址（英文；中文在前面加 `/zh-CN`） | 内容 |
| --- | --- | --- |
| P2P 首页 | `/p2p` | 有对比数据的交易所（卡片）、MEXC 各法币市场（链接）、其他交易所（链接） |
| 交易所页 | `/p2p/{exchange}`，例如 `/p2p/okx` | 该交易所各法币与 MEXC 的对比一览表、交易所简介、MEXC 各法币市场、其他交易所。`/p2p/mexc` 是 MEXC 自己的概览 |
| 对比页 | `/p2p/{exchange}/{fiat}`，例如 `/p2p/okx/cad` | 买入和卖出两个方向的左右订单簿、深度对比表、分析、支付方式、购买步骤、FAQ、内链、数据说明 |
| MEXC 法币页 | `/p2p/mexc/{fiat}`，例如 `/p2p/mexc/cad` | 与对比页同一个组件，只有 MEXC 一栏（下文称「单边模式」） |

- `{exchange}` 是交易所的 slug（小写字母、数字、连字符，来自 CoinMarketCap，例如 `okx`、`coinbase-exchange`）。
- `{fiat}` 在地址里是**小写**货币代码（`cad`）；页面上显示和数据里都是大写（`CAD`）。
- 交易资产固定为 USDT（数据里每个订单簿带 `asset` 字段，页面显示用这个字段，不要写死）。
- MEXC 在代码里叫「home」，另一家交易所叫「rival」。左右并排时 **rival 在左，MEXC 在右**。

### 4.2 页面什么时候存在

「store」指第 5 节读出来的快照集合。

| 情况 | 结果 |
| --- | --- |
| 没有任何 P2P 数据（没有清单，或 MEXC 一个市场都没有） | 所有 `/p2p…` 地址返回 404；导航和页脚不出现 P2P 入口；sitemap 里没有 P2P 地址 |
| `/p2p` | 有数据就存在 |
| `/p2p/{exchange}` | `exchange` 在快照的交易所名单里就存在（哪怕它没有任何订单簿，页面说明情况并链接到 MEXC 各法币市场） |
| `/p2p/{exchange}/{fiat}`（exchange 不是 mexc） | **两边都有该法币的订单簿**时存在：该交易所有这个法币的快照，并且 MEXC 也有。订单簿里没有广告（空数组）也算有快照 |
| `/p2p/mexc/{fiat}` | MEXC 有该法币的订单簿时存在 |
| 其他一切（未知交易所、未知法币、只有一边有数据、多余的路径段） | 404 |

没有 P2P 市场的交易所只有交易所页，不生成各法币页面——避免产生大量内容雷同的页面。

### 4.3 设计原则（写代码时拿不准就回到这几条）

1. **页面只根据快照渲染。** 快照里没有的东西一律不显示，不估算，不补值。
2. **数据源出故障不能弄坏别的页面。** 页眉、页脚、sitemap 读不到 P2P 数据时，当作「没有数据」处理；P2P 页面自己读不到数据时抛错（这样已缓存的旧页面会被保留，而不是被一个空页面覆盖）。
3. **结论由数据决定。** MEXC 领先就写领先，相当就写相当；MEXC 明显落后时不下结论，改为分别介绍两个市场；对方没有广告时如实说明。任何情况下都不编造对 MEXC 有利的说法。
4. **数字和文案分离。** 所有数字先在视图层格式化成字符串，再交给文案模板。文案模板里不做任何计算和格式化。

---

## 5. 数据契约

### 5.1 快照的布局

站点读取的是「发布后」的布局（`scripts/p2p-publish.mjs` 的输出）：

```
manifest.json
books/{exchange}/{FIAT}.json      例如 books/okx/CAD.json
```

`manifest.json`：

```jsonc
{
  "generatedAt": "2026-12-01T12:00:00.000Z",        // 这次快照的生成时间
  "exchanges": [ { "rank": 1, "name": "Binance", "slug": "binance", "p2p": true, "p2pUrl": "https://p2p.binance.com/" } ],
  "fiats": [ { "code": "CAD", "name": "Canadian Dollar" } ],
  "markets": { "okx": { "CAD": "2026-12-01T11:42:30Z" } },   // 交易所 slug → 法币代码 → 该订单簿的抓取时间；有订单簿的市场才出现
  "refs": { "CAD": 1.4 }                                      // 法币代码 → 参考价（该法币全部广告报价的中位数）
}
```

`books/{exchange}/{FIAT}.json`：格式见 `docs/p2p-data-brief.md` 的「订单簿」一节。逐字段说明也在那里，这里不重复。

### 5.2 两种数据来源和环境变量

| 环境变量 | 含义 |
| --- | --- |
| `P2P_DATA_REPO` | `owner/repo`。设置后通过 GitHub 接口读取该仓库的数据分支 |
| `P2P_DATA_BRANCH` | 数据分支名，默认 `p2p-data` |
| `P2P_DATA_URL` | 任意静态地址前缀（去掉结尾的 `/`），其下的目录布局与 5.1 相同。与 `P2P_DATA_REPO` 同时设置时，**优先用它** |
| `P2P_DATA_TOKEN` | 可选。有就在请求里带 `Authorization: Bearer <token>` |

- `P2P_DATA_REPO` 或 `P2P_DATA_URL` 任一非空 → **远程模式**。
- 两者都没有 → **内置模式**：读 `data/p2p/` 目录下的文件（`process.cwd()` 下的 `data/p2p`）。

公开仓库最省事的配置是 `P2P_DATA_URL=https://raw.githubusercontent.com/<owner>/<repo>/p2p-data`，不需要令牌。

### 5.3 类型（`lib/p2p/data.ts` 导出，名字和字段必须一致）

```ts
export interface P2pExchange {
  rank: number;
  name: string;
  slug: string;
  /** 是否有 P2P 市场：true / false；null 表示尚未核实 */
  p2p: boolean | null;
  p2pUrl?: string | null;
}
export interface P2pFiat { code: string; name: string }
export interface P2pAd {
  merchant: string;
  /** 1 USDT 的法币价格 */
  price: number;
  /** 广告方剩余可成交的 USDT 数量 */
  available: number;
  /** 单笔限额，法币金额 */
  min: number;
  max: number;
  payments: string[];
  orders?: number | null;
  /** 0–1 */
  completionRate?: number | null;
  verified?: boolean | null;
  /** 同一条广告也挂在另一家交易所时，那家交易所的 slug */
  shared?: string | null;
}
export interface P2pBook {
  exchange: string;
  fiat: string;
  asset: string;
  capturedAt: string;
  sourceUrl?: string | null;
  supported?: boolean;
  /** 用户可以直接下单买入 USDT 的广告，价格从低到高 */
  buy: P2pAd[];
  /** 用户可以直接下单卖出 USDT 的广告，价格从高到低 */
  sell: P2pAd[];
  buyTotal?: number | null;
  sellTotal?: number | null;
}
export interface P2pStore {
  generatedAt: string;
  exchanges: P2pExchange[];
  fiats: P2pFiat[];
  /** 某交易所有订单簿的法币代码 */
  fiatsOf: (exchange: string) => string[];
  capturedAt: (exchange: string, fiat: string) => string | null;
  /** 法币的参考价；未知时为 null */
  ref: (fiat: string) => number | null;
  /** 一个市场的广告；该市场没有快照时为 null */
  book: (exchange: string, fiat: string) => Promise<P2pBook | null>;
}
```

`Manifest` 类型（5.1 的结构，`refs` 可选）只在模块内部使用，不导出。

### 5.4 读取规则

**远程读取**（一个内部函数，参数：文件相对路径、缓存秒数、可选的版本号）：

1. 地址：
   - 有 `P2P_DATA_URL`：`{P2P_DATA_URL}/{file}`，有版本号时加 `?v={版本号}`。请求头 `Accept: application/json`。
   - 否则：`https://api.github.com/repos/{P2P_DATA_REPO}/contents/{file}?ref={分支}`，有版本号时再加 `&v={版本号}`。请求头 `Accept: application/vnd.github.raw+json`。
   - 分支名和版本号都要 `encodeURIComponent`。
   - 有 `P2P_DATA_TOKEN` 时加 `Authorization: Bearer …`。
2. `fetch` 选项：`next: { revalidate: <缓存秒数>, tags: ['p2p'] }`，`signal: AbortSignal.timeout(12_000)`。
3. 结果：
   - HTTP 404 → 返回 `null`（文件不存在，表示还没有数据）。
   - 成功 → 返回解析后的 JSON。
   - 其他状态码或网络错误 → 记下失败原因；如果是**暂时性**失败则重试。暂时性 = 状态码 403、408、429、≥ 500，以及超时和网络异常。其他状态码（例如 401、400）不重试，直接结束。
   - 最多尝试 3 次：第 2 次之前等 400 毫秒，第 3 次之前等 1500 毫秒。
   - 最终仍失败 → `console.warn('[p2p] ' + 失败信息)`，然后**抛出**该错误。失败信息的格式：`P2P data {file}: HTTP {status}`；`P2P data {file}: no response` 只是循环开始前的初始值（防御性的默认值，正常情况下不会被输出）；网络异常或超时时用异常对象本身（不是 `Error` 实例时用 `new Error(String(e))`）。
4. **并发上限 8。** 模块内维护一个计数器和等待队列：同一时刻最多 8 个请求在飞，其余排队。原因：一个交易所页要读两家交易所的全部订单簿，一次并发几百个请求会触发数据主机的防滥用限制。注意重试之间的等待不占用名额（只把 `fetch` 这一步放进名额里）。

为什么 404 返回 null 而其他失败要抛错：页面用 ISR 缓存。抛错时，Next.js 保留上一次生成成功的页面；如果把失败当成「没有数据」，一次网络抖动就会把已有页面变成 404。

**内置读取**：读 `data/p2p/{file}`，读不到或解析失败返回 `null`，不抛错。路径必须用 `path.join(process.cwd(), 'data', 'p2p')` 这种**静态可分析**的写法（`next.config.ts` 里已有 `outputFileTracingIncludes: './data/**/*.json'`，这样部署时文件才会被带上）。

**内置模式下的清单**（进程内只算一次，缓存在模块变量里；内置文件只随部署变化）：

1. 有 `data/p2p/manifest.json` 且含 `markets` → 直接用。
2. 否则尝试从抓取脚本的原始输出拼一个清单：读 `exchanges.json`（`{ updatedAt, exchanges }`）和 `fiats.json`（`{ fiats }`），任一缺失或为空 → 没有数据（`null`）。然后对每个交易所列出 `books/{slug}/` 下的文件，逐个读取：没有 `capturedAt` 或 `supported === false` 的跳过；其余记入 `markets[slug][代码] = capturedAt`（代码 = 文件名去掉 `.json`，这里不做大小写或格式校验——不合法的代码在 5.5 第 5 步会被过滤掉），并把买卖两边所有 `price > 0` 的价格收集到该法币的价格数组里（直接用文件里的值，不做类型转换）。参考价 = 把该数组升序排序后取下标 `Math.floor(长度 / 2)` 的元素。`generatedAt` 用 `exchanges.json` 的 `updatedAt`，没有时用 `new Date(0).toISOString()`。

### 5.5 `getP2pStore()`

`export const getP2pStore = cache(async (): Promise<P2pStore | null> => …)`，其中 `cache` 来自 `react`（同一次渲染里多处调用只读一次）。

1. 取清单：远程模式读 `manifest.json`，缓存 300 秒，不带版本号；内置模式用 5.4 的内置清单。
2. 清单为空、没有 `markets`、`exchanges` 或 `fiats` 不是数组 → 返回 `null`。
3. 法币：保留 `code` 匹配 `/^[A-Z]{3,5}$/` 的项，按 `code` 用 `localeCompare` 升序。
4. 交易所：保留 `slug` 匹配 `/^[a-z0-9][a-z0-9-]{0,48}$/` 且 `name` 非空的项，按 `rank` 升序。
5. 每个交易所的市场列表：`markets[slug]` 的键里，属于第 3 步保留法币的那些，用数组默认的 `.sort()` 升序（代码全是大写字母，结果与字母序相同）。
6. MEXC（slug `mexc`）的市场列表为空 → 返回 `null`。
7. 返回 store：
   - `fiatsOf(exchange)`：第 5 步的列表，未知交易所返回空数组。
   - `capturedAt(exchange, fiat)`：清单里的时间，没有则 `null`。
   - `ref(fiat)`：`refs[大写代码]`，必须是大于 0 的数字，否则 `null`。
   - `book(exchange, fiat)`：代码转大写；该交易所的市场列表里没有这个代码 → 直接返回 `null`（不发请求）。否则读 `books/{exchange}/{代码}.json`：远程模式缓存 86 400 秒，**版本号传清单的 `generatedAt`**（同一次快照内订单簿不会变，所以缓存一天；新快照的 `generatedAt` 不同，地址也就不同，自然读到新文件）。读到的对象没有 `capturedAt` → `null`；否则做 5.6 的清洗。同一个 store 对象内，同一个市场只读一次（用一个 `Map<string, Promise<…>>` 记住）。

### 5.6 清洗订单簿

数据来自外部，按不可信输入处理。

对 `buy`、`sell` 各自：

1. 不是数组 → 空数组。
2. 每条广告重建为 `P2pAd`：
   - `merchant`：转成字符串，缺失当空串，截到 60 个字符。
   - `price`、`available`、`min`、`max`：已经是有限数字就直接用，否则 `Number(值)`（所以 `"1.3970"` 这种字符串会变成数字）。
   - `payments`：是数组则每项转字符串、截到 60 个字符、去掉空串；不是数组 → 空数组。
   - `orders`、`completionRate`：`null` 或缺失 → `null`，否则同上转数字。
   - 转换得到 `NaN` 时不做额外处理（`price`、`available` 的 `NaN` 会在第 3 步被丢弃；其余字段的 `NaN` 保留，后面的指标计算只取有限数字）。不要为此加分支。
   - `verified`：是布尔值才保留，否则 `null`。
   - `shared`：是字符串且匹配 slug 的正则才保留，否则 `null`。
3. 丢弃 `price` 不大于 0 的，以及 `available` 小于 0 或不是有限数字的。
4. 排序：`buy` 按价格升序，`sell` 按价格降序（不要依赖输入顺序，测试快照里故意打乱了）。

订单簿本身：其余字段原样保留（用对象展开 `{ ...文件内容, 覆盖的字段 }`，不要逐个字段重建）；`exchange`、`fiat` 用调用时的参数覆盖（不信任文件里写的）；`asset` 为空时用 `'USDT'`；`supported` 取 `文件里的值 !== false`。

### 5.7 其余导出

| 导出 | 行为 |
| --- | --- |
| `getP2pStoreSafe()` | 调 `getP2pStore()`；抛错时 `console.warn('[p2p] ' + message)` 并返回 `null`。**只给页眉、页脚、sitemap 用** |
| `p2pExchange(store, slug)` | 按 slug 找交易所，找不到返回 `null` |
| `p2pFiat(store, code)` | 代码转大写后查找，找不到返回 `null` |
| `p2pRivals(store)` | 除 MEXC 外的全部交易所（保持 rank 顺序） |
| `p2pPairFiats(store, exchange)` | 该交易所的市场列表里，MEXC 也有的那些法币（保持字母顺序） |
| `hasP2pPair(store, exchange, fiat)` | `exchange` 不是 `mexc`，且 `p2pPairFiats` 包含大写后的 `fiat` |
| `p2pSourceStatus()` | 见下 |

`p2pSourceStatus()` 用于排查部署问题，**不返回任何密钥或仓库名**：

- 公共字段：`source`（`P2P_DATA_REPO` 非空 → `'github'`；否则 `P2P_DATA_URL` 非空 → `'url'`；否则 `'bundled'`）、`repoConfigured`（布尔）、`tokenConfigured`（布尔）、`branch`（分支名）。
- 内置模式：再加 `manifest: 'found' | 'missing'`（内置清单是否存在）。
- 远程模式：直接请求一次 `manifest.json`（地址和请求头同 5.4，但用 `cache: 'no-store'`，不重试，超时 12 秒）。再加 `manifest`（响应成功 → `'found'`，否则 `'unreadable'`）、`httpStatus`、`generatedAt`（成功时取 JSON 里的值，取不到为 `null`）。请求抛异常 → `{ …公共字段, manifest: 'unreadable', error: 异常的 name }`（是 `Error` 实例取 `.name`，否则 `'Error'`；连接被拒绝时 Node 给出的是 `TypeError`，超时是 `TimeoutError`，照实输出即可）。

### 5.8 路径常量（`lib/p2p/paths.ts`）

| 导出 | 值 |
| --- | --- |
| `P2P_ROOT` | `'/p2p'` |
| `HOME_EXCHANGE` | `'mexc'` |
| `p2pExchangePath(exchange)` | `/p2p/{exchange}` |
| `p2pPairPath(exchange, fiat)` | `/p2p/{exchange}/{fiat 转小写}` |

这个文件不 import `server-only`，也不依赖其他 P2P 模块：它只有几个常量，任何地方都可以安全引用。

---

## 6. 指标算法（`lib/p2p/metrics.ts`）

这个模块是纯函数，不读文件、不发请求，不 import `server-only`。只从 `lib/p2p/data.ts` import **类型**。

### 6.1 不计入的广告（outlier）

每个市场都会有一些远好于市价的广告：数量极小、限制特定用户或支付通道、或者已经失效。普通订单不能指望按这些价格成交，所以它们**显示在列表里，但不计入任何深度数字**。

- 常量 `OUTLIER = 0.08`（导出）。
- `isOutlier(ad, dir, ref)`（导出）：`ref` 为 `null` 或不大于 0 → `false`。买入方向：`ad.price < ref × (1 − 0.08)`。卖出方向：`ad.price > ref × (1 + 0.08)`。
- `ref` 是该法币的参考价（`store.ref(fiat)`）。

### 6.2 一条广告的可成交量

`tradable(ad)` = `ad.max > 0` 时取 `min(ad.available, ad.max / ad.price)`，否则取 `ad.available`。含义：一笔订单最多按广告的单笔上限成交。**只用于 6.3 的 1,000 USDT 均价**，其他数量指标都用 `available` 本身。

### 6.3 单边指标 `SideMetrics`

输入：一个方向的全部广告 `all`（已按 5.6 排好序）、方向、参考价。先得到 `ads` = `all` 里不是 outlier 的那些（顺序不变）。

```ts
export interface SideMetrics {
  ads: number;            // all.length —— 含 outlier
  outliers: number;       // all.length − ads.length
  merchants: number;      // ads 里不同 merchant 的个数（空串也算一个）
  available: number;      // ads 的 available 之和
  best: number | null;    // ads[0].price；没有则 null
  vwap1k: number | null;  // 见下
  near: number;           // 见下
  minLimit: number | null;// ads 里大于 0 的 min 的最小值
  maxLimit: number | null;// ads 里大于 0 的 max 的最大值
  payments: string[];     // all（含 outlier）里出现过的支付方式，去重，保持首次出现的顺序
  completion: number | null; // ads 里 completionRate 在 (0, 1] 内的那些的算术平均
}
```

- `vwap1k`（成交 1,000 USDT 的均价）：从最优广告依次往下取，`need = 1000`、`cost = 0`；对每条广告 `take = min(need, tradable(ad))`，`cost += take × price`，`need −= take`；`need ≤ 1e-9` 时停止。结束后 `need ≤ 1e-9` → `cost / 1000`，否则 `null`（订单簿不够深）。
- `near`（最优价 1% 以内的数量）：`best` 为 `null` → 0。买入方向：价格 `≤ best × 1.01` 的广告的 `available` 之和；卖出方向：价格 `≥ best × 0.99` 的。
- 注意 `ads` 和 `payments` 两个字段是**含** outlier 的，其余都**不含**。

### 6.4 订单簿指标 `BookMetrics`

`bookMetrics(book, ref = null)`（导出）：

```ts
export interface BookMetrics {
  buy: SideMetrics; sell: SideMetrics;
  payments: string[];     // 两边 payments 的并集，按 localeCompare 升序
  spread: number | null;  // 见下
  ads: number;            // buy.ads + sell.ads
  available: number;      // buy.available + sell.available
}
```

`spread`（买卖价差，立即买入再卖出的成本）：`buy.best` 和 `sell.best` 都有、`sell.best > 0`、并且 `buy.best ≥ sell.best` 时为 `buy.best / sell.best − 1`；否则 `null`。最优买入价低于最优卖出价说明这两条广告无法同时按报价成交（支付通道或限额不同），这种负价差不报告。

### 6.5 对比 `compareBooks(home, rival, rivalSharedShare = 0)`

从用户的角度比较 MEXC（home）和对方（rival）。

```ts
export type Outcome = 'home' | 'rival' | 'tie';
export interface Comparison {
  buyPrice: Outcome | null; sellPrice: Outcome | null; liquidity: Outcome | null;
  ads: Outcome | null; payments: Outcome | null; minLimit: Outcome | null;
  ownAds: Outcome | null;
  wins: number; losses: number; ties: number;
  verdict: 'better' | 'comparable' | 'neutral' | 'solo';
}
```

两个比较器，`h` 是 MEXC 的值，`r` 是对方的值，`tol` 是容差：

- **越低越好** `lower(h, r, tol)`：任一为 `null` → `null`；`h < r × (1 − tol)` → `'home'`；`h > r × (1 + tol)` → `'rival'`；否则 `'tie'`。
- **越高越好** `higher(h, r, tol)`：任一为 `null` → `null`；`h > r × (1 + tol)` → `'home'`；`h < r × (1 − tol)` → `'rival'`；否则 `'tie'`。

容差常量：价格 `0.001`（0.1%），规模 `0.15`（15%）。

| 指标 | 算法 |
| --- | --- |
| `buyPrice` | 两边的 `buy.vwap1k` 都不为 `null` → `lower(两边 vwap1k, 0.001)`；否则 `lower(两边 buy.best, 0.001)` |
| `sellPrice` | 两边的 `sell.vwap1k` 都不为 `null` → `higher(两边 vwap1k, 0.001)`；否则 `higher(两边 sell.best, 0.001)` |
| `liquidity` | 两边 `available` 都为 0 → `null`；否则 `higher(两边 available, 0.15)` |
| `ads` | 两边 `ads` 都为 0 → `null`；否则 `higher(两边 ads, 0.15)` |
| `payments` | 两边 `payments.length` 都为 0 → `null`；否则 `higher(两边 payments.length, 0)` |
| `minLimit` | 每边取 `min(buy.minLimit, sell.minLimit)`（忽略 `null`；两个都是 `null` 则该边为 `null`），然后 `lower(…, 0.15)` |
| `ownAds`（独立流动性） | `home.ads > 0`、`rival.ads > 0` 且 `rivalSharedShare ≥ 0.5` → `'home'`；否则 `null`。常量 `SHARED_MAJORITY = 0.5`（导出） |

`ownAds` 的含义：对方交易所的广告多数同时挂在第三家交易所（它展示的是别人的广告），而 MEXC 的广告发布在 MEXC 自己的市场，这一项记 MEXC 占优。`rivalSharedShare` 由视图层算好传入（7.3）。

统计：七项里不为 `null` 的，`'home'` 的个数是 `wins`，`'rival'` 的个数是 `losses`，其余是 `ties`。

结论 `verdict`，按顺序判断：

1. `rival.ads` 为 0：`home.ads` 大于 0 → `'solo'`，否则 `'neutral'`。
2. `home.ads` 为 0 → `'neutral'`。
3. `wins − losses ≥ 2` → `'better'`。
4. `wins − losses ≥ −1` → `'comparable'`。
5. 否则 → `'neutral'`（MEXC 明显落后：页面分别介绍两个市场，不排名）。

### 6.6 用测试快照核对（OKX / CAD 对 MEXC / CAD，参考价 1.4）

MEXC 买入方向 5 条广告，其中 `CheapUSDT`（1.25 < 1.288）是 outlier；卖出方向 3 条，其中 `TooGood`（1.53 > 1.512）是 outlier。

| 指标 | MEXC | OKX |
| --- | --- | --- |
| `ads`（买 + 卖） | 5 + 3 = 8 | 2 + 1 = 3 |
| `outliers` | 1 + 1 = 2 | 0 |
| 买入 `available` | 1200.5 + 3000 + 800 + 450.25 = 5450.75 | 300 + 250 = 550 |
| 卖出 `available` | 2500 + 600 = 3100 | 400 |
| 买入 `best` | 1.399 | 1.401 |
| 卖出 `best` | 1.395 | 1.389 |
| 买入 `vwap1k` | 1.399（第一条广告可成交 1200.5，够 1,000） | `null`（285.5 + 250 < 1000；第一条被单笔上限 400 CAD 限制为 400 / 1.401 ≈ 285.5） |
| 卖出 `vwap1k` | 1.395 | `null` |
| `spread` | 1.399 / 1.395 − 1 ≈ 0.29% | 1.401 / 1.389 − 1 ≈ 0.86% |
| 买入 `merchants` | 4（含一个空名字） | 2 |
| `payments.length` | 5 | 2 |
| `min(minLimit)` | 20 | 50 |

对比结果：`buyPrice`、`sellPrice`（都按最优广告比，因为 OKX 没有 `vwap1k`）、`liquidity`、`ads`、`payments`、`minLimit` 全是 `'home'`；`ownAds` 为 `null`（OKX 只有 1/3 的广告是共享的）。`wins = 6`、`losses = 0`、`ties = 0`，结论 `'better'`。

其余市场的结论（交易所页的表格里能看到）：Binance/CAD → `neutral`，Binance/EUR → `comparable`，Bitget/EUR → `better`，Toobit/EUR → `better`（含 `ownAds`），OKX/EUR → `solo`。

---

## 7. 视图层（`lib/p2p/view.ts` 与 `lib/p2p/copy.ts`）

视图层把 store 里的数据变成页面和文案需要的一切。它 import `server-only`。

### 7.1 格式化函数（都从 `lib/p2p/view.ts` 导出）

| 函数 | 规则 |
| --- | --- |
| `fiatName(code, lang)` | `new Intl.DisplayNames([lang], { type: 'currency' }).of(code)`，结果为空或抛异常时返回 `code` 本身。例：`CAD` → `Canadian Dollar` / `加拿大元` |
| `fmtFiat(v, fiat, lang, digits?)` | `v` 为 `null`、`undefined` 或非有限数字 → 返回 `null`。否则 `fmtNum(v, lang, 位数) + ' ' + fiat`。未传 `digits` 时位数按价格大小定：`v ≥ 1000` → 0 位；`v ≥ 10` → 2 位；`v ≥ 1` → 4 位；其余 → 5 位。例：`1,490 NGN`、`1.3990 CAD`、`0.86120 EUR` |
| `fmtQty(v, lang)` | `fmtNum(v, lang, v ≥ 100 ? 0 : 2)`。例：`5,451`、`85.50` |
| `fmtTime(iso)` | UTC 时间，格式 `YYYY-MM-DD HH:MM`（`new Date(iso).toISOString()` 取前 16 个字符，把 `T` 换成空格） |

价格位数**永远不用 3 位小数**：`88,550` 在一半语言里读作八万八千，在另一半语言里读作 88.55。

限额（`min`、`max`）用另一套位数：`v ≥ 100` → 0 位，否则 2 位（例：`50.00 CAD`、`1,000 CAD`）。视图层和对比页各有一处用到，各自写一个一行的小函数即可。

### 7.2 文案数据的类型（`lib/p2p/copy.ts`，只有类型，没有逻辑）

```ts
import type { Comparison } from '@/lib/p2p/metrics';

/** 一家交易所在对比中的数据，已格式化。null = 快照里没有 */
export interface P2pSideText {
  name: string;
  ads: number; buyAds: number; sellAds: number; merchants: number;
  outliers: number;
  buyBest: string | null; sellBest: string | null;
  buyVwap: string | null; sellVwap: string | null;
  buyAvail: string; sellAvail: string; totalAvail: string;
  buyNear: string; sellNear: string;
  spread: string | null;
  minLimit: string | null; maxLimit: string | null;
  payCount: number; payTop: string[];
  completion: string | null;
}
export interface P2pCopy {
  ex: string; fiat: string; fiatName: string; asset: string;
  time: string;
  refPrice: string | null;
  home: P2pSideText; rival: P2pSideText;
  cmp: Comparison;
  buyGap: string | null; sellGap: string | null; liqRatio: string | null;
  buyBasis: 'vwap' | 'best'; sellBasis: 'vwap' | 'best';
  buyVwapGap: string | null; sellVwapGap: string | null;
  sharedPay: number;
  shared: { name: string; count: number; total: number; counted: boolean } | null;
}
```

### 7.3 `getP2pView(store, exchangeSlug, fiatCode, lang)`

返回 `Promise<P2pView | null>`。`null` 表示这个页面不存在（调用方据此返回 404）。

```ts
export interface P2pView {
  exchange: P2pExchange; fiat: string; solo: boolean;
  ref: number | null;
  home: P2pBook; rival: P2pBook | null;
  hm: BookMetrics; rm: BookMetrics | null; cmp: Comparison | null;
  copy: P2pCopy;
  pay: { both: string[]; home: string[]; rival: string[] };
  sharedWith: P2pExchange | null;
  sharedNames: Record<string, string>;
}
```

步骤：

1. `fiat` = 代码转大写。交易所不在名单里，或法币不在名单里 → `null`。
2. `solo` = `exchangeSlug === 'mexc'`。不是单边模式且 `hasP2pPair` 为假 → `null`。
3. 并行读取 MEXC 的订单簿和（非单边时）对方的订单簿。MEXC 的读不到，或非单边时对方的读不到 → `null`。单边模式下 `rival` 是 `null`，而 `exchange` 就是名单里 MEXC 那一项（第 1 步按 `exchangeSlug` 找到的），所以单边模式下文案里的 `ex` 是 `MEXC`。
4. `ref = store.ref(fiat)`；`hm = bookMetrics(home, ref)`；`rm` = 有对方订单簿时 `bookMetrics(rival, ref)`，否则 `null`。
5. **共享广告来源。** 把对方买卖两边的广告合在一起（`rivalAds`）。统计 `shared` 非空且不等于 `exchangeSlug` 的广告，按 `shared` 的值计数。出现次数最多的那个来源记为 `top`（并列时取先出现的）。`rivalSharedShare` = 有 `top` 且 `rivalAds` 非空时 `top 的次数 / rivalAds.length`，否则 0。
6. `cmp` = 有 `rm` 时 `compareBooks(hm, rm, rivalSharedShare)`，否则 `null`。
7. **支付方式排名。** 对一个订单簿：买卖两边全部广告（含 outlier）里，每种支付方式被多少条广告接受；按广告数降序，相同时按名字 `localeCompare` 升序。MEXC 的排名记 `hp`，对方的记 `rp`（没有对方订单簿时为空数组）。
8. **两边的文案数据** `P2pSideText`（下表的 `m` 是该边的 `BookMetrics`；对方没有订单簿时，用一个空订单簿算出来的指标——空订单簿是一个模块级常量 `{ exchange: '', fiat: '', asset: 'USDT', capturedAt: '', buy: [], sell: [] }`，`bookMetrics(它)` 不传参考价；第 9 步 `cmp` 为空时的替代值 `compareBooks(hm, bookMetrics(空订单簿))` 用的也是它）：

| 字段 | 取值 |
| --- | --- |
| `name` | MEXC 一侧固定 `'MEXC'`；对方一侧是 `exchange.name` |
| `ads`、`buyAds`、`sellAds` | `m.ads`、`m.buy.ads`、`m.sell.ads` |
| `merchants` | `max(m.buy.merchants, m.sell.merchants)` |
| `outliers` | `m.buy.outliers + m.sell.outliers` |
| `buyBest`、`sellBest` | `fmtFiat(m.buy.best …)`、`fmtFiat(m.sell.best …)` |
| `buyVwap`、`sellVwap` | `fmtFiat(m.buy.vwap1k …)`、`fmtFiat(m.sell.vwap1k …)` |
| `buyAvail`、`sellAvail`、`totalAvail` | `fmtQty` 作用于 `m.buy.available`、`m.sell.available`、`m.available` |
| `buyNear`、`sellNear` | `fmtQty` 作用于 `m.buy.near`、`m.sell.near` |
| `spread` | `m.spread` 为 `null` → `null`；否则 `fmtPct(m.spread, lang, false)` |
| `minLimit` | 两边 `minLimit` 里不为 `null` 的最小值，按限额位数格式化；都没有 → `null` |
| `maxLimit` | 两边 `maxLimit` 里不为 `null` 的最大值，按限额位数格式化；都没有 → `null` |
| `payCount` | `m.payments.length` |
| `payTop` | 第 7 步排名的前 4 个 |
| `completion` | 两边 `completion` 里不为 `null` 的求平均（是「两边平均值的平均」，不是全部广告的平均），`fmtPct(…, lang, false)`；都没有 → `null` |

9. **`P2pCopy` 的其余字段：**

| 字段 | 取值 |
| --- | --- |
| `ex` | `exchange.name` |
| `fiat` | 大写代码 |
| `fiatName` | `fiatName(fiat, lang)` |
| `asset` | `home.asset` |
| `time` | MEXC 和对方（如有）两个订单簿的 `capturedAt` 里**较早**的那个，`fmtTime` |
| `refPrice` | `fmtFiat(ref, fiat, lang)` |
| `cmp` | 第 6 步的 `cmp`；为 `null`（单边模式）时用 `compareBooks(hm, 空订单簿的指标)` |
| `buyGap` | 有对方时：两边 `buy.best` 都非空且不为 0 → `fmtPct(abs(home / rival − 1), lang, false)`；否则 `null` |
| `sellGap` | 同上，用 `sell.best` |
| `buyVwapGap`、`sellVwapGap` | 同上，用 `buy.vwap1k`、`sell.vwap1k` |
| `buyBasis` | 有对方且两边 `buy.vwap1k` 都非空 → `'vwap'`，否则 `'best'` |
| `sellBasis` | 同上，用 `sell.vwap1k` |
| `liqRatio` | 有对方时，两边 `available` 的大者除以小者；小者大于 0 → `fmtNum(比值, lang, 1) + '×'`，否则 `null`（一边有广告但可计入的数量为 0，例如全是 outlier；文案里对此有单独的分支，测试快照没有覆盖这种情况） |
| `sharedPay` | `hp` 里同时出现在 `rp` 里的个数 |
| `shared` | 有 `top` → `{ name: top 来源的显示名, count: top 的次数, total: rivalAds.length, counted: cmp.ownAds === 'home' }`；否则 `null` |

10. `pay`：`both` = `hp` 里也在 `rp` 里的；`home` = `hp` 里不在 `rp` 里的；`rival` = `rp` 里不在 `hp` 里的。各自保持排名顺序。
11. `sharedNames`：第 5 步出现过的**每个**来源 slug → 显示名。显示名：名单里有这家交易所就用它的 `name`；否则由 slug 推出——连字符换成空格，每个词首字母大写（`htx` → `Htx`，`gate-io` → `Gate Io`）。
12. `sharedWith`：`top` 来源在名单里对应的交易所对象，没有则 `null`。

### 7.4 另外两个导出

- `allP2pPairs(store)`：所有「两边都有快照」的交易所 × 法币组合，形如 `{ exchange: P2pExchange; fiat: string }[]`。顺序：交易所按 `p2pRivals` 的顺序，每家交易所内按 `p2pPairFiats` 的顺序。
- `seededPick(items, n, seed)`：从 `items` 里**确定性地**挑 `n` 个，用于「更多 P2P 对比」这组推荐链接。同一个页面每次渲染结果必须相同（否则每次重新生成页面 HTML 都会变）。算法必须完全一致，因为验收会比较链接顺序：
  1. `h = 2166136261`。对 `seed` 的每个字符：`h = Math.imul(h ^ 该字符的 charCodeAt(0), 16777619) >>> 0`。
  2. 复制一份数组 `a`。`i` 从 `a.length − 1` 递减到 1：先 `h = (Math.imul(h, 1664525) + 1013904223) >>> 0`，再 `j = h % (i + 1)`，交换 `a[i]` 和 `a[j]`。
  3. 返回 `a` 的前 `n` 个。

---

## 8. 文件清单

### 8.1 新建

| 文件 | 内容 | 大致行数（原实现） |
| --- | --- | --- |
| `lib/p2p/paths.ts` | 5.8 的路径常量 | 5 |
| `lib/p2p/data.ts` | 第 5 节：类型、远程 / 内置读取、store、状态 | 250 |
| `lib/p2p/metrics.ts` | 第 6 节 | 130 |
| `lib/p2p/copy.ts` | 7.2 的两个类型 | 40 |
| `lib/p2p/view.ts` | 第 7 节 | 125 |
| `lib/i18n/p2p.en.ts` | 英文文案（附录 B）。默认导出字典对象，并导出 `export type P2pDict = typeof <该对象>` | 240 |
| `lib/i18n/p2p.zh.ts` | 简体中文文案。默认导出，类型标注为 `P2pDict`（这样漏写或写错键会在类型检查时报错） | 225 |
| `components/P2pPair.tsx` | 导出 `p2pPairMetadata(lang, exchange, fiat)` 和组件 `P2pPair({ lang, exchange, fiat })`（9.1） | 250 |
| `components/P2pHubs.tsx` | 导出 `p2pHubMetadata(lang)`、`P2pHub({ lang })`、`p2pExchangeMetadata(lang, slug)`、`P2pExchangePage({ lang, slug })`（9.2、9.3） | 175 |
| `app/[lang]/p2p/page.tsx` | 路由文件（9.4） | 16 |
| `app/[lang]/p2p/[exchange]/page.tsx` | 路由文件 | 20 |
| `app/[lang]/p2p/[exchange]/[fiat]/page.tsx` | 路由文件 | 20 |
| `app/api/p2p-status/route.ts` | 状态接口（11.6） | 9 |

行数只是让你知道原实现的规模，**不是评分指标，不要为了凑行数压缩代码**。原实现的行宽上限约 120–160 个字符，文案字符串不折行（一段话一行）；你按同样的习惯写，行数会接近。差出三四成是正常的；差出一倍以上，通常说明有重复或者多余的抽象。

### 8.2 修改（只改第 12 节写明的地方）

`components/Header.tsx`、`components/Footer.tsx`、`app/sitemap.ts`、`proxy.ts`、`lib/links.ts`、`lib/i18n/en.ts`、`lib/i18n/zh-CN.ts`、`app/globals.css`、`.env.example`、`.gitignore`、`README.md`。

除此之外不动任何现有文件。

### 8.3 模块依赖方向

```
paths.ts  ←  data.ts  ←  metrics.ts(仅类型)  ←  copy.ts(仅类型)  ←  view.ts  ←  components  ←  app 路由
                                                                     ↑
                                                       i18n/p2p.*.ts(仅 import copy.ts 的类型和 FaqItem)
```

文案文件不 import `view.ts`、`data.ts`、`format.ts`：它们只接收已经格式化好的字符串。

### 8.4 建议的工作顺序

每一步结束都有一个可以自己确认的检查点。前一步没通过，不要做后一步。

| 步 | 做什么 | 检查点 |
| --- | --- | --- |
| 1 | 读 `AGENTS.md`、第 3 节列出的 Next.js 文档、空壳的全部文件 | 能说清 `params`、`revalidate`、`generateStaticParams` 在本仓库里怎么写 |
| 2 | `lib/p2p/paths.ts`、`lib/p2p/data.ts`、`app/api/p2p-status/route.ts` | 放好测试快照后，`/api/p2p-status` 返回 `manifest: 'found'` |
| 3 | `lib/p2p/metrics.ts` | 写一个临时脚本或临时页面，算出 6.6 表里的每个数字（临时代码不要提交） |
| 4 | `lib/p2p/copy.ts`、`lib/p2p/view.ts` | `/p2p/okx/cad` 的 `P2pCopy` 与 `expected/en/p2p_okx_cad.json` 里出现的数字一致 |
| 5 | `lib/i18n/p2p.en.ts`，并接入 `lib/i18n/en.ts`（中文字典先临时指向英文字典，保证类型检查通过） | 类型检查通过 |
| 6 | `components/P2pPair.tsx` 和它的路由文件 | 验收脚本里英文的 9 个法币页通过 |
| 7 | `components/P2pHubs.tsx` 和两个路由文件 | 英文的 18 个页面全部通过 |
| 8 | `lib/i18n/p2p.zh.ts` | 36 个页面全部通过 |
| 9 | 第 12 节的站点集成 | 页眉、页脚、路由、sitemap 各项通过；`--empty` 和 `--remote` 两种模式通过 |
| 10 | README、`.env.example`、`.gitignore`；通读一遍自己的代码，按第 14 节逐条检查 | 类型检查、构建、三种模式的验收全部通过；`git diff <起步包提交>` 里没有多余改动 |

---

## 9. 页面结构

记号说明：`section.card` 表示 `<section class="card">`；缩进表示嵌套；`T` 是 `getDict(lang).p2p`，`P = T.pair`，`H = T.hub`，`X = T.exchange`，`d = getDict(lang)`。文案键的内容见附录 B。`F` 是大写法币代码，`ex` 是交易所显示名。所有站内链接的 `href` 都是 `localePath(lang, 路径)`，用 `next/link` 的 `Link`。

三个页面的最外层相同：

```
div.container
  script[type="application/ld+json"]        ← 结构化数据（第 11 节），用 dangerouslySetInnerHTML={jsonLd(ld)}
  Breadcrumbs                               ← components/ui.tsx
  div.stack
    header（行内样式 display: grid; gap: 8）
      h1（行内样式 fontSize: 28; fontWeight: 800）
      p.lead
    …各个 section…
    p.disclaimer                            ← P.disclaimer（三个页面都用这一条）
```

### 9.1 对比页 / MEXC 法币页（`components/P2pPair.tsx`）

**取数。** `store = await getP2pStore()`；`v = store && await getP2pView(store, exchange, fiat, lang)`；任一为空 → `notFound()`（`next/navigation`）。元数据函数里同样处理。

常量 `SHOWN = 15`：每个广告列表最多显示 15 行。

两个局部格式化函数：价格 `money(x)` = `fmtFiat(x, F, lang) ?? '—'`；限额 `lim(x)` = `fmtFiat(x, F, lang, x ≥ 100 ? 0 : 2) ?? '—'`。

**面包屑**（4 级）：`d.nav.home` → `/`；`T.crumb` → `/p2p`；`X.h1(ex)` → 交易所页；`F` → 本页。最后一级不带链接（`Breadcrumbs` 组件自己处理）。

**页头：**

- `h1`：单边模式 `P.homeH1(F)`，否则 `P.h1(ex, F)`。
- `p.lead`：单边模式 `P.homeLead(copy)`，否则 `P.lead(copy)`。
- 仅当 `copy.shared` 非空：`p.p2p-notice`，内容是 `P.shared.note(copy, copy.shared)`；如果 `v.sharedWith` 非空且它与 MEXC 在该法币上有对比页（`hasP2pPair`），在文字后面加一个空格和一个链接：文字 `P.linkPair(sharedWith.name, F)`，指向那一页。

**① 买入订单簿** `section.card[aria-labelledby="buy"]`

```
div.card-head
  h2#buy.h2          P.buyTitle(asset, F)
  span.note          P.buyNote
div.p2p-cols（单边模式再加类 p2p-solo）
  [非单边] 对方的广告表
  MEXC 的广告表
```

**② 卖出订单簿** `section.card[aria-labelledby="sell"]`：同上，`id="sell"`，用 `P.sellTitle`、`P.sellNote`、卖出方向的广告。

**一张广告表**（参数：显示名、该方向全部广告、该方向的广告总数、是否 MEXC、方向）：

先把广告重新排列：**计入的在前，outlier 在后**（两组内部保持原顺序）。这样列表第一行的价格和深度表里的最优价一致。

```
div.p2p-book（MEXC 的再加类 p2p-home）
  div.p2p-book-head
    h3                 显示名（对方的 ex，或 "MEXC"）
    span.muted         有广告："{money(第一行的价格)} · {fmtNum(总数, lang, 0)}"；没有广告："—"
  [有广告]
  div.table-scroll
    table.table.table-compact.p2p-table
      thead > tr
        th[scope=col].left    P.cols.merchant
        th[scope=col]         P.cols.price
        th[scope=col]         P.cols.available + " / " + P.cols.limits
        th[scope=col].left    P.cols.payments
      tbody
        tr（outlier 行加类 p2p-out）× 最多 15 行
          td.left
            span.p2p-merchant        merchant，空串显示 "—"
            [outlier] abbr.p2p-tag[title=P.notCountedTitle]      P.notCounted
            [不是 MEXC 的表，且 ad.shared 在 v.sharedNames 里有名字]
                      abbr.p2p-tag.p2p-shared[title=P.shared.tagTitle(名字)]   P.shared.tag(名字)
            [orders 或 completionRate 至少一个不为 null]
                      span.note      两项用 " · " 连接：P.orders(fmtNum(orders, lang, 0))、P.completion(fmtPct(completionRate, lang, false))；为 null 的那项省略
          td.num.strong              money(price)
          td.num
            "{fmtQty(available, lang)} {asset}"
            span.note                "{lim(min)} – {lim(max)}"          ← 中间是「空格 + 短横 – (U+2013) + 空格」
          td.left.p2p-pay            前 3 个支付方式用 ", " 连接；没有则 "—"；超过 3 个时后面加 " +{多出的个数}"
  [没有广告]
  p.muted.p2p-empty                  P.empty(显示名)
  [广告多于 15 条]
  p.note.p2p-more                    P.more(广告数 − 15)
```

「总数」：订单簿的 `buyTotal` / `sellTotal`（抓取时页面上显示的该市场广告总数）；为 `null` 或缺失时用本表的广告条数。

**③ 深度对比表** `section.card.card-flush[aria-labelledby="depth"]`

```
h2#depth.h2（行内样式 padding: '20px 20px 8px'）     P.depthTitle
div.table-scroll
  table.table.table-compact
    thead > tr
      th[scope=col].left     P.depthMetric
      [非单边] th[scope=col] ex
      th[scope=col]          "MEXC"
    tbody
      tr × 每个指标
        td.left              指标名
        [非单边] td.num      对方的值（对方胜出时再加类 "strong up"）
        td.num               MEXC 的值（非单边且 MEXC 胜出时再加类 "strong up"；单边模式不加）
```

行的顺序、内容和「胜出依据」（依据为 `'home'` 时 MEXC 那格高亮，为 `'rival'` 时对方那格高亮，其他情况都不高亮）：

| # | 指标名 | 对方 / MEXC 的值 | 胜出依据 |
| --- | --- | --- | --- |
| 1 | `P.depth.totalAds` | `ads` | `cmp.ads` |
| 2 | `P.depth.buyAds` | `buyAds` | — |
| 3 | `P.depth.sellAds` | `sellAds` | — |
| 4 | `P.depth.ref`（**仅当 `copy.refPrice` 非空才有这一行**） | 两格都是 `copy.refPrice` | — |
| 5 | `P.depth.outliers` | `outliers` | — |
| 6 | `P.shared.depth(copy.shared.name)`（**仅当 `copy.shared` 非空**） | 对方：`"{count} / {total}"`；MEXC：`P.shared.own` | `cmp.ownAds` |
| 7 | `P.depth.merchants` | `merchants` | — |
| 8 | `P.depth.buyBest` | `buyBest ?? '—'` | `buyBasis === 'best'` 时为 `cmp.buyPrice`，否则无 |
| 9 | `P.depth.sellBest` | `sellBest ?? '—'` | `sellBasis === 'best'` 时为 `cmp.sellPrice`，否则无 |
| 10 | `P.depth.buyVwap` | `buyVwap ?? '—'` | `buyBasis === 'vwap'` 时为 `cmp.buyPrice`，否则无 |
| 11 | `P.depth.sellVwap` | `sellVwap ?? '—'` | `sellBasis === 'vwap'` 时为 `cmp.sellPrice`，否则无 |
| 12 | `P.depth.totalAvail` | `totalAvail` | `cmp.liquidity` |
| 13 | `P.depth.buyAvail` | `buyAvail` | — |
| 14 | `P.depth.sellAvail` | `sellAvail` | — |
| 15 | `P.depth.buyNear` | `buyNear` | — |
| 16 | `P.depth.sellNear` | `sellNear` | — |
| 17 | `P.depth.spread` | `spread ?? '—'` | — |
| 18 | `P.depth.limits` | 有 `minLimit`：`"{minLimit} – {maxLimit}"`；否则 `'—'` | `cmp.minLimit` |
| 19 | `P.depth.pay` | `payCount` | `cmp.payments` |
| 20 | `P.depth.completion` | `completion ?? '—'` | — |

价格那两组行（8/9 与 10/11）只高亮「实际用来比较的那一行」：两边都够成交 1,000 USDT 时高亮均价行，否则高亮最优价行。

数量类的值是数字时直接转成字符串（`String(n)`），不做千分位格式化。

**④ 分析** `section.card[aria-labelledby="analysis"]`

```
h2#analysis.h2（行内样式 marginBottom: 10）    单边：P.homeAnalysisTitle(F)；否则 P.analysisTitle(ex, F)
div.p2p-prose
  p × 每段
```

段落：单边模式用 `P.homeAnalysis(copy)`；否则用 `P.analysis(copy)`，并且当 `copy.shared` 非空时，把 `P.shared.analysis(copy, copy.shared)` **插入为第 2 段**（下标 1）。

**⑤ 支付方式** `section.card[aria-labelledby="pay"]`——仅当 `v.pay` 的三个列表至少一个非空时渲染。

```
h2#pay.h2（行内样式 marginBottom: 4）    P.payTitle(F)
div.p2p-groups
  单边：  一组，标题 "MEXC"，内容是 pay.both 接 pay.home
  非单边：三组，依次为 P.payBoth → pay.both；P.payOnly('MEXC') → pay.home；P.payOnly(ex) → pay.rival
```

一组的结构（内容为空的组整组不渲染）：

```
div
  h3.p2p-sub                  组标题
  div.pill-links.p2p-chips
    span × 每个支付方式
```

**⑥ 购买步骤** `section.card[aria-labelledby="how"]`

```
h2#how.h2（行内样式 marginBottom: 14）     P.howTitle(F)
ol.steps
  li × P.how(F) 的每一步
    h3      步骤标题
    p       步骤说明
p（行内样式 marginTop: 16）
  a.btn.btn-primary[href=mexcLinks.p2p(lang)][rel="noopener sponsored"][target="_blank"]     P.cta
```

**⑦ FAQ** `section.card[aria-labelledby="faq"]`

```
h2#faq.h2（行内样式 marginBottom: 4）      单边：P.faqTitle('MEXC', F)；否则 P.faqTitle(ex, F)
Faq（components/ui.tsx）
```

FAQ 列表：`P.faq(copy, solo)`；当 `copy.shared` 非空时，把 `P.shared.faq(copy, copy.shared)` 插入到下标 `min(3, 当前条数)` 的位置。**这同一个列表也用于结构化数据**（第 11 节），所以先算好列表，再两处使用。

**⑧ 内链** `section.card[aria-label=P.linksRandom]`

```
div.p2p-groups
  三组链接
```

一组链接的结构（没有链接的组整组不渲染）：

```
div
  h3.p2p-sub           组标题
  div.pill-links
    Link × 每个链接
```

| 组 | 标题 | 链接 |
| --- | --- | --- |
| 同交易所 | `P.linksExchange(ex)` | 单边模式：MEXC 有订单簿的全部法币；否则：该交易所与 MEXC 都有的法币。去掉当前法币，取前 40 个。文字 `P.linkPair(ex, 法币)`，指向 `/p2p/{exchange}/{法币}` |
| 同法币 | `P.linksFiat(F)` | 非单边模式时先放一条 MEXC 的：文字 `P.linkPair('MEXC', F)`，指向 `/p2p/mexc/{F}`。然后是其余每家「不是当前交易所、且在 `F` 上有对比页」的交易所（rank 顺序）：文字 `P.linkPair(名字, F)` |
| 随机推荐 | `P.linksRandom` | `seededPick(候选, 10, "{exchange}/{F}")`。候选 = `allP2pPairs(store)` 里法币不是 `F` 且交易所不是当前交易所的。种子里的 `exchange` 是地址里的 slug，`F` 是大写代码，中间一个斜杠。文字 `P.linkPair(名字, 法币)` |

**⑨ 数据说明** `section.card[aria-labelledby="method"]`

```
h2#method.h2（行内样式 marginBottom: 10）     P.methodTitle
ul.arb-method
  li × 每条
```

条目：`P.method(ex, copy.time)` 的全部；当 `copy.shared` 非空时在最后追加一条 `P.shared.method(copy, copy.shared)`。

最后是 `p.disclaimer`。

### 9.2 P2P 首页（`P2pHub`）

取数：`store = await getP2pStore()`，为空 → `notFound()`。算出：

- `rivals` = `p2pRivals(store)`
- `withData` = `rivals` 里 `p2pPairFiats` 非空的
- `others` = `rivals` 里不在 `withData` 里的
- `fiats` = `store.fiatsOf('mexc')`

面包屑（2 级）：`d.nav.home` → `/`；`T.crumb` → `/p2p`。
`h1`：`H.h1`。`p.lead`：`H.lead(withData.length, fiats.length)`。

```
section.card[aria-labelledby="with"]
  div.card-head
    h2#with.h2         H.withP2p
    span.note          H.withP2pNote
  div.p2p-grid
    Link.p2p-tile × withData 的每家（指向交易所页）
      strong           X.h1(名字)
      span.note        "{H.rank(rank)} · {H.markets(该交易所的对比法币数)}"

section.card[aria-labelledby="fiats"]
  div.card-head
    h2#fiats.h2        H.fiats
    span.note          H.fiatsNote
  div.pill-links
    Link[title=fiatName(法币, lang)] × fiats 的每个（指向 /p2p/mexc/{法币}）      P.linkPair('MEXC', 法币)

[others 非空]
section.card[aria-labelledby="others"]
  div.card-head
    h2#others.h2       H.without
    span.note          H.withoutNote
  div.pill-links
    Link × others 的每家（指向交易所页）      X.h1(名字)

p.disclaimer
```

### 9.3 交易所页（`P2pExchangePage`）

取数：`store`、`e = p2pExchange(store, slug)`，任一为空 → `notFound()`。

- `isHome` = `slug === 'mexc'`
- `homeFiats` = `store.fiatsOf('mexc')`
- `fiats` = `isHome` 时为 `homeFiats`，否则 `p2pPairFiats(store, slug)`
- `rows` = `isHome` 时为空；否则对 `fiats` 的每个法币并行调用 `getP2pView`，去掉返回 `null` 的
- `peers` = `p2pRivals(store)` 里不是本交易所、且 `p2pPairFiats` 非空的

导语 `lead`，按顺序判断：

1. `isHome` → `X.leadHome(fiats.length)`
2. `fiats` 非空 → `X.leadHas(e.name, fiats.length)`
3. `e.p2p === false` → `X.leadNone(e.name)`
4. 否则 → `X.leadUnknown(e.name)`

面包屑（3 级）：首页、`T.crumb`、`X.h1(e.name)`。`h1`：`X.h1(e.name)`。`p.lead`：上面的导语。

```
[rows 非空]
section.card.card-flush[aria-label=X.h1(e.name)]
  div.table-scroll
    table.table
      thead > tr（8 列，除第一列外都不加 left）
        th[scope=col].left   X.cols.fiat
        th[scope=col]        X.cols.buy(e.name)
        th[scope=col]        X.cols.buy('MEXC')
        th[scope=col]        X.cols.sell(e.name)
        th[scope=col]        X.cols.sell('MEXC')
        th[scope=col]        X.cols.ads(e.name)
        th[scope=col]        X.cols.ads('MEXC')
        th[scope=col]        X.cols.verdict
      tbody
        tr × rows 的每一行（v 是该法币的视图）
          td.left
            Link.p2p-fiat（指向对比页）
              strong         P.linkPair(e.name, v.fiat)
              span.note      v.copy.fiatName
          td.num             v.copy.rival.buyBest ?? '—'
          td.num             v.copy.home.buyBest ?? '—'
          td.num             v.copy.rival.sellBest ?? '—'
          td.num             v.copy.home.sellBest ?? '—'
          td.num             v.copy.rival.ads
          td.num             v.copy.home.ads
          td                 v.cmp 非空时 X.verdict[v.cmp.verdict]，否则 '—'

[不是 MEXC]
section.card[aria-labelledby="about"]
  h2#about.h2（行内样式 marginBottom: 8）     X.aboutTitle(e.name)
  p.p2p-prose        fiats 非空或 e.p2p 为真 → X.aboutHas(e.name, fiats.length, e.rank)；否则 X.aboutNone(e.name, e.rank)

section.card[aria-labelledby="mexc"]
  h2#mexc.h2（行内样式 marginBottom: 12）     X.mexcMarkets
  div.pill-links
    Link[title=fiatName(法币, lang)] × homeFiats 的每个     P.linkPair('MEXC', 法币)

[peers 非空]
section.card[aria-labelledby="peers"]
  h2#peers.h2（行内样式 marginBottom: 12）    X.others
  div.pill-links
    Link × peers 的每家      X.h1(名字)

p.disclaimer
```

已知的不完美之处，**照做，不要“修正”**（验收比较的是与原实现的一致性）：

- 名单里标了有 P2P、但还没有任何订单簿的交易所（测试快照里的 Gate），简介会写出「tracks the 0 fiat markets」。
- 共享广告只有 1 条时，英文提示语里有「1 of the 3 OKX ads … were also listed」「a OKX user」这类不够地道的搭配。

### 9.4 路由文件

三个文件结构相同，以首页为例说明各部分：

- `export const revalidate = 600;`——页面每 10 分钟最多重新生成一次；新快照发布后几分钟内生效。
- `type Props = PageProps<'/[lang]/p2p'>;`（另两个是 `'/[lang]/p2p/[exchange]'` 和 `'/[lang]/p2p/[exchange]/[fiat]'`）。
- `generateMetadata({ params })`：`await params` 后调用组件文件导出的元数据函数。
- 默认导出的页面组件：`await params` 后渲染组件。`lang` 传入前断言为 `Locale`（`lang as Locale`；非法语言已由 `app/[lang]/layout.tsx` 拦截）。

交易所页和对比页的路由文件还要加两行，首页不加：

- `export const dynamicParams = true;`
- `export function generateStaticParams() { return []; }`

含义：构建时一个页面也不预先生成（交易所有几百家），第一次被访问时生成，然后缓存。没有这个空的 `generateStaticParams`，这些带参数的页面会变成每次请求都动态渲染，失去缓存。

---

## 10. 文案的组织方式

文字本身在附录 B，逐字照写。这里只说组织方式。

- 两个字典文件：`lib/i18n/p2p.en.ts`（英文）和 `lib/i18n/p2p.zh.ts`（简体中文）。它们通过 `lib/i18n/en.ts`、`lib/i18n/zh-CN.ts` 里的 `p2p` 键接入全站字典，组件里用 `getDict(lang).p2p` 取用。
- 英文文件定义字典对象并导出它的类型 `P2pDict`；中文文件的对象标注为这个类型。这样两种语言的键和函数签名由编译器保证一致。
- 字典里的函数只做字符串拼接和条件判断。参数是已经格式化好的字符串和整数；不 import 任何格式化函数、数据模块或视图模块。
- 较长的文案（事实陈述、分析、FAQ）在文件顶部写成内部函数，再挂到字典对象上。英文的复数、`was / were`、`is / are` 就地用条件表达式处理，不要另建复数工具。
- 英文和中文的条件分支完全对应：同一组数据下，两种语言的段落数、FAQ 条数、每个可选句子是否出现，必须相同。

---

## 11. SEO

### 11.1 元数据

三个元数据函数都返回 `pageMetadata({ lang, path, title, description, absoluteTitle: true })`（`lib/seo.ts`）。`pageMetadata` 会生成 canonical、两种语言加 `x-default` 的 hreflang、Open Graph 和 Twitter 卡片。`path` 传**不带语言前缀**的路径（例如 `/p2p/okx/cad`，用 `p2pPairPath` 生成）。`absoluteTitle: true` 是因为标题模板里已经自带站点名。

| 函数 | title | description |
| --- | --- | --- |
| `p2pHubMetadata(lang)` | `H.title(SITE_NAME)` | `H.desc(withData.length, fiats.length)` |
| `p2pExchangeMetadata(lang, slug)` | MEXC：`X.homeTitle(SITE_NAME)`；其他：`X.title(e.name, SITE_NAME)` | MEXC：`X.leadHome(n)`；其他：`X.desc(e.name, n)`。`n` = MEXC 时为 MEXC 的法币数，否则为对比法币数 |
| `p2pPairMetadata(lang, exchange, fiat)` | 单边：`P.homeTitle(F, SITE_NAME)`；否则 `P.title(ex, F, SITE_NAME)` | 单边：`P.homeDesc(copy)`；否则 `P.desc(copy)` |

数据不存在时元数据函数也调用 `notFound()`。

### 11.2 结构化数据的通用部分

每个页面输出一个 `<script type="application/ld+json">`，内容是 `graph(…节点)`。记：

- `url` = `abs(localePath(lang, 本页路径))`
- 网站节点引用：`{ '@id': abs('/') + '#website' }`（照这个写法拼接，不要改成别的形式）
- 面包屑节点：`{ ...breadcrumbLd(crumbs, lang), '@id': url + '#breadcrumb' }`，`crumbs` 就是页面上那几级面包屑（`{ name, path }`，`path` 不带语言前缀）

### 11.3 对比页的节点（按顺序）

1. 页面：

```jsonc
{
  "@type": "WebPage", "@id": url, "url": url,
  "name": 本页 h1,
  "description": 本页 meta description,
  "inLanguage": lang,                       // "en" 或 "zh-CN"
  "isPartOf": { "@id": 网站节点引用 },
  "breadcrumb": { "@id": url + "#breadcrumb" },
  "dateModified": MEXC 订单簿的 capturedAt（原始字符串，不格式化）
}
```

2. 面包屑节点。
3. 对方的买入广告列表（仅非单边且对方买入方向有广告时）：`@id` 为 `url + '#rival-buy'`，名字用 `ex`。
4. MEXC 的买入广告列表（仅 MEXC 买入方向有广告时）：`@id` 为 `url + '#mexc-buy'`，名字用 `'MEXC'`。
5. `faqLd(faqs)`——与页面上显示的 FAQ 是同一个列表。

广告列表节点（第 3、4 项）的形状。广告顺序与页面一致（计入的在前，outlier 在后），`numberOfItems` 是该方向的广告条数，`itemListElement` 只放前 10 条：

```jsonc
{
  "@type": "ItemList", "@id": url + "#rival-buy",
  "name": "{名字} {asset}/{F} P2P",
  "numberOfItems": 广告条数,
  "itemListElement": [
    { "@type": "ListItem", "position": 1,
      "item": {
        "@type": "Offer",
        "name": "{asset} @ {price} {F}",          // price 是原始数字直接拼进字符串，不做格式化
        "price": price,                            // 数字
        "priceCurrency": F,
        "seller": { "@type": "Organization", "name": merchant，空串时用 名字 },
        "offeredBy": { "@type": "Organization", "name": 名字 }
      } }
  ]
}
```

### 11.4 首页的节点

1. `{ '@type': 'CollectionPage', '@id': url, url, name: H.h1, description: H.desc(…), inLanguage: lang, isPartOf, breadcrumb }`
2. 面包屑节点。
3. `{ '@type': 'ItemList', numberOfItems: withData.length, itemListElement: [ { '@type': 'ListItem', position, name: X.h1(名字), url: 该交易所页的绝对地址 } … ] }`

### 11.5 交易所页的节点

1. `{ '@type': 'CollectionPage', '@id': url, url, name: X.h1(e.name), description: 页面导语, inLanguage: lang, isPartOf, breadcrumb }`
2. 面包屑节点。
3. 仅当 `fiats` 非空：`{ '@type': 'ItemList', numberOfItems: fiats.length, itemListElement: [ { '@type': 'ListItem', position, name: P.linkPair(e.name, 法币), url: 该对比页的绝对地址 } … ] }`

键的先后顺序不影响验收，但键名、层级和值必须一致。

### 11.6 状态接口 `app/api/p2p-status/route.ts`

- `export const dynamic = 'force-dynamic';`
- `GET` 返回 `Response.json(await p2pSourceStatus(), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })`。

### 11.7 其他 SEO 要点

- 广告列表、深度表、分析、FAQ 全部在服务端输出为 HTML，不依赖浏览器端脚本。
- 每个页面只有一个 `h1`；各区块标题是 `h2`；广告表的交易所名、支付方式分组名、内链分组名、步骤标题是 `h3`。
- 去 MEXC 的外链带 `rel="noopener sponsored"`。
- `robots.txt` 不用改（现有逻辑：没有设置 `ALLOW_INDEXING=1` 时禁止一切抓取）。

---

## 12. 站点集成

以下是对现有文件的**全部**改动。每处都很小；做完后用 `git diff` 确认没有多改别的。

### 12.1 `lib/links.ts`

在 `mexcLinks` 对象里，`register` 之后加一项 `p2p`：接收 `lang`，地址是 `{MEXC_WEB}{MEXC_LANG[lang]}/buy-crypto/p2p`，并像 `register` 一样用 `withRef(…)` 包起来（自动带邀请码）。

### 12.2 `lib/i18n/en.ts` 与 `lib/i18n/zh-CN.ts`

- `en.ts`：import 英文 P2P 字典，在字典对象里 `footer` 之后、`notFound` 之前加一个键 `p2p`，值就是它。
- `zh-CN.ts`：同样的位置加 `p2p`，值是中文 P2P 字典。

不要把 P2P 文案直接写进这两个文件。

### 12.3 `components/Header.tsx`

- `Header` 改为 `async` 函数。开头 `await getP2pStoreSafe()`。
- 导航链接数组的最后（`home` 之后）：**仅当 store 非空时**追加一项，指向 `localePath(lang, P2P_ROOT)`，文字是 `getDict(lang).p2p.nav`。加一行注释说明「有 P2P 快照之后才出现入口」。
- 这个数组同时用于桌面导航和手机菜单，所以两处都会自动出现。

### 12.4 `components/Footer.tsx`

- `Footer` 改为 `async` 函数。开头 `await getP2pStoreSafe()`。
- 在第二栏里（标题为 `d.footer.explore` 的那个 `ul` 之后、同一个 `div` 之内），**仅当 store 非空时**追加：

```
h2（行内样式 marginTop: 20）     d.p2p.crumb
ul
  li > Link（指向 /p2p）          d.p2p.crumb
  li > Link × 最多 5 个            有对比数据的交易所（p2pRivals 里 p2pPairFiats 非空的，取前 5 个），指向交易所页，文字 d.p2p.exchange.h1(名字)
```

`app/[lang]/layout.tsx` 不需要改：服务端组件可以直接是 async 的。

### 12.5 `app/sitemap.ts`

- 新增一个内部 async 函数生成 P2P 条目，在默认导出的 `sitemap` 的返回数组里放在首页条目之后。
- 用文件里已有的 `entry(path, priority, changeFrequency, lastModified)`（它会为两种语言各生成一条并带上 hreflang）。
- store 用 `getP2pStoreSafe()`；为空 → 不产生任何条目。

| 页面 | priority | changeFrequency | lastModified |
| --- | --- | --- | --- |
| `/p2p` | 0.8 | `daily` | `new Date(store.generatedAt)` |
| 每个交易所页（名单里的**全部**交易所，含 MEXC 和没有数据的） | 有法币时 0.7，没有时 0.3 | `daily` | `new Date(store.generatedAt)` |
| 该交易所的每个法币页 | 0.6 | `daily` | `new Date(store.capturedAt(slug, 法币) ?? store.generatedAt)` |

「该交易所的法币」：MEXC → `store.fiatsOf('mexc')`；其他 → `p2pPairFiats(store, slug)`。顺序：先 `/p2p`，然后按名单顺序，每家交易所先是它的交易所页，紧接着是它的各法币页。「名单顺序」指 `store.exchanges` 的顺序（按 rank）。

### 12.6 `proxy.ts`

P2P 地址里的交易所和法币段统一为小写：`/p2p/OKX/CAD` → 308 跳转到 `/p2p/okx/cad`；带语言前缀的 `/zh-CN/p2p/OKX/CAD` → `/zh-CN/p2p/okx/cad`。

- 位置：函数体里取出 `pathname` 之后、「默认语言前缀跳转」（`/en/...` → 去掉前缀）那一段**之前**。
- 匹配：路径形如「可选的一个前缀段（`/` 加字母和连字符）+ `/p2p/` + 其余部分」，即正则 `^((?:\/[A-Za-z-]+)?\/p2p\/)(.+)$`。前缀段不必限定为已知语言（原实现没有限定，保持一致）。只把 `/p2p/` **之后**的部分转小写；语言前缀保持原样（`zh-CN` 含大写，不能动）。
- 其余部分本来就全是小写 → 不处理，继续往下走。
- 跳转写法照抄文件里已有的：`request.nextUrl.clone()`，改 `pathname`，`NextResponse.redirect(url, 308)`。

`/en/p2p/okx/cad` → `/p2p/okx/cad` 由现有逻辑完成，不用另写。

### 12.7 `app/globals.css`

一处改动：在 `.search { … }` 这一行之后、`/* Futures arbitrage pages */` 注释之前，加一段以 `/* P2P compilation pages */` 开头的样式。内容见附录 A，逐条照写。文件里的其他规则一律不动。

### 12.8 `.env.example`

文件末尾追加四个变量和注释（顺序：`P2P_DATA_REPO`、`P2P_DATA_TOKEN`、`P2P_DATA_URL`、`P2P_DATA_BRANCH`；后两个可以只出现在注释里），说明：P2P 快照的来源见 `docs/p2p-data-brief.md`；设置 `P2P_DATA_REPO`（示例值 `owner/repo`）后站点在运行时读取该仓库的数据分支；`P2P_DATA_TOKEN` 只需要对仓库内容的只读权限，公开仓库可以留空；也可以改用 `P2P_DATA_URL` 指向任意提供同样目录布局的静态地址；`P2P_DATA_BRANCH` 默认 `p2p-data`；都不设置且没有 `data/p2p` 时站点没有 P2P 页面。示例值一律留空或用占位符，不要写真实的值。

### 12.9 `.gitignore`

在文件末尾追加一行 `/data/p2p/`，上面加一行注释：抓取脚本的输出，由 `scripts/p2p-publish.mjs` 发布到数据分支，不提交到这里。

### 12.10 `README.md`

在「SEO 要点」这一节之前加一节「P2P 汇总（`/p2p`）」，用中文，写清楚：四类页面及地址（表格）；数据只来自快照，没有快照时页面 404、导航和页脚不显示入口；抓取、发布、校验脚本各是哪个文件；站点如何读取数据分支以及需要哪些环境变量；对比页只在两边都有快照时生成；分析结论如何由数据决定（比较哪几项、outlier 规则、1,000 USDT 均价、结论分级）；SEO 做了什么。篇幅 10–20 行，不要抄本任务书。

---

## 13. 自测与验收

### 13.1 准备

```bash
npm ci
mkdir -p data && rm -rf data/p2p && cp -r docs/p2p-rebuild/fixtures/p2p data/p2p      # 测试快照放到内置数据目录（先删再拷，否则会嵌套成 data/p2p/p2p）
```

运行验收时**不要设置**任何 `P2P_DATA_*` 和 `NEXT_PUBLIC_*` 环境变量，也不要有 `.env.local`。原因：期望结果是在默认配置下录制的（站点名 `StockPrice`、站点地址 `http://localhost:3000`、去 MEXC 的链接不带邀请码）。端口必须是 3000。

### 13.2 主验收

```bash
npm run build && npx next start -p 3000          # 一个终端
node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000     # 另一个终端
```

开发阶段可以用 `npx next dev -p 3000` 代替（改代码不用重新构建；但改了 `data/p2p` 要重启进程）。**最终验收必须在 `npm run build && npx next start` 下再跑一遍。**

脚本检查的内容：

| 项目 | 说明 |
| --- | --- |
| 36 个页面（18 个地址 × 2 种语言） | 状态码 200；`<title>`、meta description、canonical、hreflang、`og:title` / `og:description` / `og:url`、全部 `h1` 和 `h2`、`<main>` 里所有链接的 `href`（含顺序）、`<main>` 里的结构化数据（逐字段）、`<main>` 的可见文字 |
| 页眉、页脚 | 页眉有 `/p2p` 链接；页脚的 P2P 链接是 `/p2p` 加前 5 家有数据的交易所（测试快照里只有 4 家） |
| 路由 | 8 个不该存在的地址返回 404；4 个地址 308 跳转到规范地址 |
| `/api/p2p-status` | 返回内容和两个响应头 |
| `/sitemap.xml` | 36 个地址都在；不该有的不在；抽查 5 条的 priority、lastmod、changefreq |

可见文字的比较分两级：**忽略全部空白后必须完全相同**（不同则 `FAIL`）；空白也相同才算完全通过，仅空白不同时报 `warn`（不算失败，但请尽量消除——通常是句子之间多了或少了一个空格）。

### 13.3 「没有数据」验收

```bash
rm -rf data/p2p
npm run build && npx next start -p 3000          # 必须重新构建：/p2p 是预先生成的页面，内置清单在进程内也有缓存
node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000 --empty
```

检查：`/p2p…` 全部 404；页眉页脚没有 P2P 链接；sitemap 没有 P2P 地址；状态接口报告 `manifest: 'missing'`。做完后把测试快照拷回去。

### 13.4 远程模式验收

```bash
rm -rf data/p2p
(cd docs/p2p-rebuild/fixtures/p2p && python3 -m http.server 8000) &
P2P_DATA_URL=http://127.0.0.1:8000 npm run build && P2P_DATA_URL=http://127.0.0.1:8000 npx next start -p 3000
node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000 --remote
```

页面应与内置模式完全相同；状态接口应报告 `source: 'url'`、`httpStatus: 200` 和快照时间。

然后手动确认故障时的行为（脚本不覆盖，结果写进汇报；必须在 `npm run build && npx next start` 下做，开发模式没有页面缓存）：

1. 停掉 8000 端口的服务。已经生成过的 P2P 页面（验收脚本访问过的那 36 个）仍能打开，内容不变（来自缓存）。
2. `/api/p2p-status` 返回 `manifest: 'unreadable'`（它每次都直接请求数据源，不走缓存）。
3. `/robots.txt`、`/sitemap.xml` 仍返回 200。
4. 进程没有退出，日志里没有未捕获的异常。

说明两点，免得误判：

- `[p2p] …` 警告只在**真的发起了读取并且失败**时才出现。数据源停掉后的几分钟内，页面和读取结果都还在缓存里，所以日志里可能一条警告都没有，这是正常的。
- 数据源不可用期间，一个**从未生成过**的 P2P 地址会返回 500，而不是 404。这是有意的：读取失败不等于「没有数据」（见 5.4 末尾的说明）。不要为了让它变成 404 而去吞掉异常。

### 13.5 在浏览器里看一遍

验收脚本只能证明文字和结构一致，不能证明页面好看。用测试快照（13.1 的状态）启动站点，在浏览器里打开 `/p2p`、`/p2p/binance`、`/p2p/binance/eur`、`/p2p/binance/cad`、`/p2p/mexc/ngn`、`/zh-CN/p2p/okx/cad`，按下面的清单目测。没有浏览器就跳过，在汇报里写「未做目测」即可，不算缺项。

- 桌面宽度（≥ 960 像素）：买入、卖出两个区块里，对方在左、MEXC 在右，两栏等宽；MEXC 一栏的边框和表头是品牌色。
- 手机宽度（375 像素）：两栏上下排列；页面本身没有横向滚动条，宽表格只在自己的容器里横向滚动。
- 很长的商家名会换行，不会把表格撑宽（`/p2p/binance/eur` 里有一个 70 多个字符的商家名）。
- outlier 行的文字是灰色，价格有删除线，名字后面有「not counted」小标签（`/p2p/binance/cad`）。
- 深度表里胜出的那一格是加粗的绿色。

### 13.6 调试建议

- 脚本的 `FAIL` 会给出第一处不同的位置和前后文。完整的期望值在 `docs/p2p-rebuild/expected/{语言}/{地址把 / 换成 _}.json`，例如 `expected/en/p2p_okx_cad.json`，里面的 `text` 字段就是整页的期望文字。
- 建议的攻克顺序（由易到难）：`/p2p/mexc/eur`（单边，没有 outlier）→ `/p2p/mexc/cad`（有 outlier、空商家名、支付方式超过 3 个）→ `/p2p/mexc/ngn`（17 条广告、价格无小数、卖出方向为空）→ `/p2p/okx/cad`（对比，按最优价比较，少数共享广告）→ `/p2p/binance/eur`（按 1,000 USDT 均价比较，结论「相当」）→ `/p2p/bitget/eur`（均价比较，MEXC 领先）→ `/p2p/binance/cad`（MEXC 落后，中立写法；负价差不显示）→ `/p2p/toobit/eur`（多数广告共享，独立流动性）→ `/p2p/okx/eur`（对方没有广告）→ 交易所页 → 首页 → 中文。
- 先让英文全部通过，再做中文。中文字典的结构和英文完全相同，只是字符串不同。

---

## 14. 代码质量要求

验收时会把你的代码和原实现逐文件对照。评判标准如下。

**风格——与仓库现有代码一致**

- 2 个空格缩进，单引号，语句末尾加分号，多行结构末尾加逗号。打开 `lib/seo.ts`、`lib/format.ts`、`components/ui.tsx`、`components/Footer.tsx` 看现有风格，照着写。
- 小工具用箭头函数常量；对外的主要函数用 `function` 或 `export const`。不写 class。
- 类型用 `interface`（对象形状）和 `type`（联合类型）。导出的类型和函数名与本文一致。
- 文件开头不写版权声明、作者、日期。

**注释**

- 用英文。只写「为什么」：约束、原因、容易被误解的地方（例如为什么 404 返回 null 而其他失败抛错、为什么价格不用 3 位小数、为什么 outlier 仍然显示）。
- 不写复述代码的注释（`// loop over ads`）。不写「按任务书要求」之类的话。不留 `TODO`、注释掉的代码、调试输出。
- 每个导出的类型字段，如果含义不是一眼能看出的（单位、是否含 outlier、取值范围），加一行说明。

**结构**

- 文件和职责划分按第 8 节，不新增文件、目录或抽象层（不要 service / repository / context / hook 之类）。
- 文案只出现在两个字典文件里。组件里允许直接出现的字面文字只有：`MEXC`、`—`、` · `、` – `、` / `、`+{n}`、`×`。
- 数字格式化只在视图层和组件里做，字典文件里不做。
- 同一份数据只读一次：元数据函数和页面组件都调用 `getP2pStore()` / `getP2pView()`，靠 `cache` 和 store 内部的 Map 去重，不要自己再加一层缓存，也不要为了「省一次调用」把数据通过奇怪的途径传来传去。
- **首页、页眉、页脚、sitemap 只读清单，不读任何订单簿。** 交易所页读该交易所和 MEXC 的订单簿。对比页只读两个订单簿。
- 没有未使用的变量、参数、导入、导出、字典键。

**健壮性**

- 外部数据按 5.6 清洗后才使用；不信任文件里的 `exchange`、`fiat`、数字类型、字符串长度。
- 错误处理只出现在第 5 节规定的边界（远程读取、内置读取、`getP2pStoreSafe`、`fiatName`、状态接口）。其他地方不写 `try / catch`，不吞异常。
- 结构化数据只通过 `jsonLd()` 输出（它会转义 `<`）。除此之外不使用 `dangerouslySetInnerHTML`。商家名、支付方式等外部文本一律作为普通文本渲染。
- 不在任何输出里暴露令牌、仓库名或环境变量的值。

**可访问性与 HTML**

- 表头单元格 `th` 带 `scope="col"`；每个区块用 `aria-labelledby` 指向它的 `h2`（没有 `h2` 的用 `aria-label`）。
- 小标签用 `abbr` 并带 `title` 说明。
- 列表渲染的 `key` 稳定且唯一（法币代码、slug、链接地址；广告行可用「商家名 + 序号」）。

---

## 15. 交付与汇报

代码推到仓库 `main` 之后，写一份汇报发给 Alex（由 Alex 转给出题人）。汇报用中文，包含且只包含以下各项：

1. **仓库地址**，以及起步包那次提交和最后一次提交的提交号。
2. **提交列表**：`git log --oneline` 的输出。
3. **验收结果**：三种模式下验收脚本输出的最后 30 行，原样粘贴（不要改写成「全部通过」）。
4. **类型检查与构建**：两条命令各自的结果；失败的贴出错误信息。
5. **13.4 的手动确认**：四项各自看到了什么。
6. **13.5 的目测**：做了还是没做；做了的话，清单里哪几项不符合。
7. **与任务书不一致的地方**：每一处写明位置、你的做法、原因。包括你认为任务书或期望结果有错的地方。
8. **没做完或没验证的部分**：逐项列出。没有就写「无」。
9. **提问机会**是否用过，用过的话问了什么。

不要写总结性的自我评价，不要写过程流水账。

---

## 16. 常见坑

1. `tsc` 报 `Cannot find name 'PageProps'`：先运行 `npx next typegen`。
2. 中间件写成了 `middleware.ts`：本仓库用的是 `proxy.ts`，改现有文件，不要新建。
3. 把 `params` 当普通对象用：它是 Promise，要 `await`。
4. 交易所页、对比页忘了空的 `generateStaticParams`：页面会变成每次请求都重新渲染。
5. 在页眉、页脚里用了 `getP2pStore()` 而不是 `getP2pStoreSafe()`：数据源一出故障，全站每个页面（包括首页和 404 页）一起报错。
6. 把读取失败当成「没有数据」返回 `null`：已有页面会在一次网络抖动后变成 404。只有 HTTP 404 才是「没有数据」。
7. `ads`、`payments` 这两个计数含 outlier，其余指标不含。弄反了会导致深度表和分析里的数字对不上。
8. `tradable`（单笔上限折算）只用于 1,000 USDT 均价。`available`、`near` 用的是广告的原始剩余数量。
9. `merchants` 是买卖两边各自去重后取较大值，不是合并去重。
10. `completion`（文案里的平均成单率）是「买入方向平均值」和「卖出方向平均值」的平均。
11. 快照时间 `time` 取两个订单簿里较早的那个；结构化数据的 `dateModified` 用的是 MEXC 订单簿的原始时间字符串。两者不是同一个值。
12. 价格位数：≥ 1000 不带小数，≥ 10 两位，≥ 1 四位，其余五位。限额和数量各有自己的规则（7.1）。
13. 广告列表里先显示计入的广告，outlier 排在最后；结构化数据里的顺序相同。
14. 共享广告的小标签只出现在**对方**的表里，并且只在来源有显示名时出现。
15. 分析的第 2 段、FAQ 的第 4 条、数据说明的最后一条，只有存在共享广告时才插入。
16. `seededPick` 的种子是 `{地址里的交易所 slug}/{大写法币代码}`，算法必须逐步一致，否则推荐链接的顺序对不上。
17. `proxy.ts` 里只把 `/p2p/` 之后的部分转小写。把整条路径转小写会破坏 `/zh-CN` 前缀。
18. React 会在相邻的文字片段之间插入 `<!-- -->` 注释，这是正常的，验收脚本会忽略。
19. 中文文案里的括号、逗号、引号是全角的（`（）`、`，`、`“”`），时间后面是 `（UTC）`；英文文案里 `UTC` 前面是一个空格。逐字照抄附录 B，不要“润色”。
20. 英文单复数：文案里凡是标了单复数分支的地方都要处理；没标的地方就是固定写法，哪怕读起来不通顺也不要改。
21. 运行验收时端口不是 3000，或设置了 `NEXT_PUBLIC_*` 变量：canonical、链接、标题会全部对不上。
22. 给组件起了一个叫 `ref` 的属性（例如把参考价传给广告表格）：`ref` 是 React 的保留属性，服务端组件里用它会让页面直接 500。参考价的属性叫 `refPrice` 之类的名字。
23. 改完 `data/p2p` 没有重新构建 / 重启：内置清单在进程内有缓存，预先生成的页面也有缓存。

---

## 附录 A：样式（`app/globals.css` 新增部分）

位置见 12.7。第一行是注释 `/* P2P compilation pages */`。下表每一行是一条规则，按顺序写，每条规则写成一行（与文件里其他规则的写法一致）。颜色全部用现有的 CSS 变量，不要写死颜色值。

| 选择器 | 声明 |
| --- | --- |
| `.p2p-cols` | `display: grid; gap: 16px;` |
| `@media (min-width: 960px)` 内：`.p2p-cols` | `grid-template-columns: repeat(2, minmax(0, 1fr));` |
| 同一个媒体查询内：`.p2p-cols.p2p-solo` | `grid-template-columns: minmax(0, 1fr);` |
| `.p2p-book` | `border: 1px solid var(--border); border-radius: 14px; overflow: hidden; min-width: 0;` |
| `.p2p-book.p2p-home` | `border-color: var(--brand);` |
| `.p2p-book-head` | `display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 12px 14px; background: var(--surface-2); font-size: 13px;` |
| `.p2p-book-head h3` | `font-size: 15px;` |
| `.p2p-home .p2p-book-head` | `background: var(--brand-soft);` |
| `.p2p-table td` | `vertical-align: top; white-space: normal;` |
| `.p2p-table td.num` | `white-space: nowrap;` |
| `.p2p-table .note` | `display: block; margin-top: 2px; white-space: nowrap;` |
| `.p2p-table th, .p2p-table td` | `padding: 9px 8px;` |
| `.p2p-table th:first-child, .p2p-table td:first-child` | `padding-inline-start: 14px;` |
| `.p2p-table td:first-child .note` | `white-space: normal;` |
| `.p2p-table td:first-child` | `min-width: 150px;` |
| `@media (max-width: 640px)` 内：`.p2p-table td:first-child` | `min-width: 132px;` |
| `.p2p-table .strong, .strong` | `font-weight: 700;` |
| `.p2p-merchant` | `font-weight: 600; word-break: break-word;` |
| `.p2p-out td` | `color: var(--text-3);` |
| `.p2p-out .strong` | `font-weight: 500; text-decoration: line-through;` |
| `.p2p-shared` | `background: var(--accent-soft, var(--surface-2)); color: var(--text-2);` |
| `.p2p-notice` | `padding: 10px 14px; border-radius: 10px; background: var(--surface-2); color: var(--text-2); font-size: 14px; line-height: 1.55;` |
| `.p2p-notice a` | `font-weight: 600; white-space: nowrap;` |
| `.p2p-tag` | `display: inline-block; margin-inline-start: 6px; padding: 1px 6px; border-radius: 4px; background: var(--surface-2); color: var(--text-3); font-size: 11px; font-weight: 500; text-decoration: none;` |
| `.p2p-pay` | `font-size: 12.5px; color: var(--text-2); min-width: 96px;` |
| `.p2p-empty` | `padding: 28px 14px; text-align: center;` |
| `.p2p-more` | `padding: 10px 14px; border-top: 1px solid var(--border);` |
| `.p2p-prose` | `color: var(--text-2); font-size: 15px; line-height: 1.75;` |
| `.p2p-prose p + p` | `margin-top: 12px;` |
| `.p2p-groups` | `display: grid; gap: 18px; margin-top: 10px;` |
| `.p2p-sub` | `font-size: 14px; font-weight: 600; margin-bottom: 8px; color: var(--text-2);` |
| `.p2p-chips span` | `display: inline-block; padding: 6px 12px; border: 1px solid var(--border); border-radius: 999px; font-size: 13px; color: var(--text-2);` |
| `.p2p-grid` | `display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));` |
| `.p2p-tile` | `display: grid; gap: 4px; padding: 14px 16px; border: 1px solid var(--border); border-radius: 12px; color: var(--text); text-decoration: none;` |
| `.p2p-tile:hover` | `border-color: var(--brand); color: var(--brand);` |
| `.p2p-fiat` | `display: grid; gap: 2px; color: var(--text);` |
| `.p2p-fiat:hover strong` | `color: var(--brand);` |

两个媒体查询各写成一行：`@media (min-width: 960px) { .p2p-cols { … } .p2p-cols.p2p-solo { … } }` 和 `@media (max-width: 640px) { .p2p-table td:first-child { … } }`。

---

## 附录 B：文案

### B.0 记号与规则

- 字典文件里的每一项要么是字符串，要么是「接收参数、返回字符串（或字符串数组、FAQ 数组）」的函数。
- `{x}` 表示代入参数或 `P2pCopy` / `P2pSideText` 的字段。本附录里 `d` 是 `P2pCopy`，`h = d.home`，`r = d.rival`，`cmp = d.cmp`，`s` 是 `d.shared`（非空时）。`{pair}` 是 `{d.asset}/{d.fiat}` 的简写。`MEXC` 是字面文字。
- `⟦条件 ▸ 文字⟧`：条件成立时才有这段文字，不成立时什么都没有。
- `⟦条件一 ▸ 文字一 ‖ 条件二 ▸ 文字二 ‖ 其他 ▸ 文字三⟧`：按顺序取第一个成立的。
- 「非空」指不是 `null`（对字符串字段，等价于「有值」）。
- 方括号里文字开头的空格、逗号、句号都是文字的一部分，照写。
- 标了「句 1、句 2…」的段落：英文里相邻句子之间恰好一个空格，中文里句子之间没有空格；被条件去掉的句子不留空格。
- **英文的 `list(数组)`**：0 项 → 空串；1 项 → 该项；多项 → 除最后一项外用 `, ` 连接，最后一项前面是 ` and `（`A and B`；`A, B and C`）。
- **中文的 `list(数组)`**：用顿号 `、` 连接。
- 两个字典文件各自在文件内写这个 `list` 和下面的 `sideFacts`、`analysis` 三个内部函数；不要跨文件共享。
- 所有文字逐字照写。不要改写、润色、统一标点或调整大小写。

### B.1 字典的键结构

英文字典对象的形状如下（中文相同）。`FaqItem` 来自 `lib/i18n/types.ts`，`P2pCopy` 来自 `lib/p2p/copy.ts`，`Shared` 是 `NonNullable<P2pCopy['shared']>`。

```
nav: string
crumb: string
hub:
  title(site) · desc(ex: number, fiats: number) · h1 · lead(ex: number, fiats: number)
  withP2p · withP2pNote · without · withoutNote · fiats · fiatsNote
  markets(n: number) · rank(n: number)
exchange:
  title(ex, site) · desc(ex, n: number) · homeTitle(site) · h1(ex)
  leadHas(ex, n) · leadNone(ex) · leadUnknown(ex) · leadHome(n)
  cols: fiat · buy(ex) · sell(ex) · ads(ex) · verdict
  verdict: better · comparable · neutral · solo
  mexcMarkets · aboutTitle(ex) · aboutHas(ex, n, rank) · aboutNone(ex, rank) · others
pair:
  title(ex, fiat, site) · desc(d) · h1(ex, fiat) · lead(d)
  homeTitle(fiat, site) · homeDesc(d) · homeH1(fiat) · homeLead(d)
  buyTitle(asset, fiat) · buyNote · sellTitle(asset, fiat) · sellNote
  cols: merchant · price · available · limits · payments
  empty(ex) · more(n: number) · notCounted · notCountedTitle
  orders(n: string) · completion(p: string)
  depthTitle · depthMetric
  depth: totalAds · totalAvail · buyAds · sellAds · outliers · ref · merchants · buyBest · sellBest
         buyVwap · sellVwap · buyAvail · sellAvail · buyNear · sellNear · spread · limits · pay · completion
  analysisTitle(ex, fiat) · homeAnalysisTitle(fiat)
  analysis(d): string[] · homeAnalysis(d): string[]
  payTitle(fiat) · payBoth · payOnly(ex)
  howTitle(fiat) · how(fiat): { h: string; p: string }[] · cta
  faqTitle(ex, fiat) · faq(d, solo: boolean): FaqItem[]
  linksExchange(ex) · linksFiat(fiat) · linksRandom · linkPair(ex, fiat)
  shared:
    tag(o) · tagTitle(o) · depth(o) · own
    note(d, s: Shared) · analysis(d, s) · faq(d, s): FaqItem · method(d, s)
  methodTitle · method(ex, time): string[] · disclaimer
```

未标类型的参数都是 `string`，未标返回值的函数都返回 `string`。

---

### B.2 英文（`lib/i18n/p2p.en.ts`）

#### B.2.1 顶层与首页

| 键 | 文字 |
| --- | --- |
| `nav` | `P2P` |
| `crumb` | `P2P Compilation` |
| `hub.title(site)` | `P2P Compilation: Compare Exchange P2P Merchant Ads with MEXC \| {site}` |
| `hub.desc(ex, fiats)` | `Side-by-side P2P order books: compare USDT merchant ads on {ex} crypto exchanges with MEXC P2P across {fiats} fiat currencies — prices, available volume, limits and payment methods.` |
| `hub.h1` | `P2P Compilation: Exchange P2P Markets Compared with MEXC` |
| `hub.lead(ex, fiats)` | `USDT merchant ads from the P2P markets of major exchanges, set next to MEXC P2P for the same fiat currency. {ex} exchanges and {fiats} fiat currencies are covered.` |
| `hub.withP2p` | `Exchanges with a P2P market` |
| `hub.withP2pNote` | `Pick an exchange to see its fiat markets compared with MEXC.` |
| `hub.without` | `Other exchanges` |
| `hub.withoutNote` | `These exchanges do not run a P2P market, or their P2P market has not been captured yet.` |
| `hub.fiats` | `MEXC P2P by fiat currency` |
| `hub.fiatsNote` | `The MEXC P2P order book for each supported fiat currency.` |
| `hub.markets(n)` | `{n} fiat market⟦n = 1 ▸ ‖ 其他 ▸ s⟧` |
| `hub.rank(n)` | `Rank #{n}` |

（表格里的 `\|` 就是竖线 `|`。标题里竖线两侧各一个空格。`hub.desc` 里的长横是 `—`，U+2014，两侧各一个空格。）

#### B.2.2 交易所页

| 键 | 文字 |
| --- | --- |
| `exchange.title(ex, site)` | `{ex} P2P Compilation: {ex} vs MEXC P2P by Fiat Currency \| {site}` |
| `exchange.desc(ex, n)` | `n` 不为 0：`{ex} P2P compared with MEXC P2P in {n} fiat currencies: best USDT buy and sell prices, number of merchant ads and available volume for each market.`<br>`n` 为 0：`Does {ex} have a P2P market? See what is known about {ex} P2P and browse MEXC P2P order books by fiat currency.` |
| `exchange.homeTitle(site)` | `MEXC P2P Compilation: USDT Merchant Ads by Fiat Currency \| {site}` |
| `exchange.h1(ex)` | `{ex} P2P Compilation` |
| `exchange.leadHas(ex, n)` | `{ex} P2P markets compared with MEXC P2P for {n} fiat currenc⟦n = 1 ▸ y ‖ 其他 ▸ ies⟧. Open a currency to see both order books side by side.` |
| `exchange.leadNone(ex)` | `{ex} does not operate a peer-to-peer (P2P) marketplace, so there are no {ex} merchant ads to compare. Below are the MEXC P2P order books by fiat currency.` |
| `exchange.leadUnknown(ex)` | `No {ex} P2P order book has been captured yet. Below are the MEXC P2P order books by fiat currency.` |
| `exchange.leadHome(n)` | `MEXC P2P order books for {n} fiat currencies: merchant ads for buying and selling USDT, with prices, limits and payment methods.` |
| `exchange.cols.fiat` | `Fiat` |
| `exchange.cols.buy(ex)` | `{ex} best buy` |
| `exchange.cols.sell(ex)` | `{ex} best sell` |
| `exchange.cols.ads(ex)` | `{ex} ads` |
| `exchange.cols.verdict` | `Snapshot result` |
| `exchange.verdict.better` | `MEXC ahead` |
| `exchange.verdict.comparable` | `Comparable` |
| `exchange.verdict.neutral` | `See both books` |
| `exchange.verdict.solo` | `Only MEXC had ads` |
| `exchange.mexcMarkets` | `MEXC P2P markets` |
| `exchange.aboutTitle(ex)` | `About {ex} P2P` |
| `exchange.aboutHas(ex, n, rank)` | `{ex} is ranked #{rank} in the CoinMarketCap exchange ranking and runs a P2P marketplace where users trade crypto directly with advertisers for local currency. This page tracks the {n} fiat market⟦n = 1 ▸ ‖ 其他 ▸ s⟧ that both {ex} and MEXC list, using USDT as the traded asset.` |
| `exchange.aboutNone(ex, rank)` | `{ex} is ranked #{rank} in the CoinMarketCap exchange ranking. It offers exchange trading but no peer-to-peer marketplace where users trade with merchants for local currency. If you are looking for P2P trading, the MEXC markets below list merchant ads for each supported fiat currency.` |
| `exchange.others` | `Other exchanges` |

#### B.2.3 对比页：短文案

| 键 | 文字 |
| --- | --- |
| `pair.title(ex, fiat, site)` | `{ex} {fiat} P2P Compilation: {ex} vs MEXC USDT/{fiat} Merchant Ads \| {site}` |
| `pair.desc(d)` | `{d.ex} {d.fiat} P2P vs MEXC: {r.ads} {d.ex} ads⟦r.buyBest 非空 ▸  from {r.buyBest}⟧ against {h.ads} MEXC ads⟦h.buyBest 非空 ▸  from {h.buyBest}⟧ for USDT/{d.fiat}. Compare prices, depth, limits and payment methods side by side.⟦d.shared 非空且 s.count × 2 ≥ s.total ▸  Most {d.ex} ads are shared with {s.name}.⟧` |
| `pair.h1(ex, fiat)` | `{ex} {fiat} P2P Compilation: {ex} vs MEXC` |
| `pair.lead(d)` | `{d.asset}/{d.fiat} ({d.fiatName}) merchant ads on {d.ex} P2P and MEXC P2P, side by side. Snapshot taken {d.time} UTC.` |
| `pair.homeTitle(fiat, site)` | `MEXC {fiat} P2P: USDT/{fiat} Merchant Ads, Prices & Payment Methods \| {site}` |
| `pair.homeDesc(d)` | `MEXC P2P order book for USDT/{d.fiat}: {h.ads} merchant ads⟦h.buyBest 非空 ▸ , buy from {h.buyBest}⟧⟦h.sellBest 非空 ▸ , sell at up to {h.sellBest}⟧. Limits, payment methods and available volume.` |
| `pair.homeH1(fiat)` | `MEXC {fiat} P2P: USDT/{fiat} Merchant Ads` |
| `pair.homeLead(d)` | `{d.asset}/{d.fiat} ({d.fiatName}) merchant ads on MEXC P2P. Snapshot taken {d.time} UTC.` |
| `pair.buyTitle(asset, fiat)` | `Buy {asset} with {fiat}` |
| `pair.buyNote` | `Ads you can take to buy, cheapest first.` |
| `pair.sellTitle(asset, fiat)` | `Sell {asset} for {fiat}` |
| `pair.sellNote` | `Ads you can take to sell, highest price first.` |
| `pair.cols.merchant` | `Advertiser` |
| `pair.cols.price` | `Price` |
| `pair.cols.available` | `Available` |
| `pair.cols.limits` | `Limits` |
| `pair.cols.payments` | `Payment methods` |
| `pair.empty(ex)` | `No {ex} ads in this snapshot.` |
| `pair.more(n)` | `+{n} more ads in the snapshot` |
| `pair.notCounted` | `not counted` |
| `pair.notCountedTitle` | `More than 8% better than the reference price: left out of the depth figures` |
| `pair.orders(n)` | `{n} orders` |
| `pair.completion(p)` | `{p} completion` |
| `pair.depthTitle` | `Order book depth` |
| `pair.depthMetric` | `Metric` |
| `pair.depth.totalAds` | `Ads collected` |
| `pair.depth.totalAvail` | `USDT across counted ads` |
| `pair.depth.buyAds` | `Buy ads` |
| `pair.depth.sellAds` | `Sell ads` |
| `pair.depth.outliers` | `Ads left out (over 8% better than reference)` |
| `pair.depth.ref` | `Reference price` |
| `pair.depth.merchants` | `Advertisers` |
| `pair.depth.buyBest` | `Lowest buy price` |
| `pair.depth.sellBest` | `Highest sell price` |
| `pair.depth.buyVwap` | `Avg. price to buy 1,000 USDT` |
| `pair.depth.sellVwap` | `Avg. price to sell 1,000 USDT` |
| `pair.depth.buyAvail` | `USDT offered (buy side)` |
| `pair.depth.sellAvail` | `USDT wanted (sell side)` |
| `pair.depth.buyNear` | `Buy volume within 1% of best` |
| `pair.depth.sellNear` | `Sell volume within 1% of best` |
| `pair.depth.spread` | `Buy/sell gap` |
| `pair.depth.limits` | `Order limits` |
| `pair.depth.pay` | `Payment methods` |
| `pair.depth.completion` | `Avg. completion rate` |
| `pair.analysisTitle(ex, fiat)` | `{ex} vs MEXC {fiat} P2P: depth analysis` |
| `pair.homeAnalysisTitle(fiat)` | `MEXC {fiat} P2P: depth summary` |
| `pair.payTitle(fiat)` | `{fiat} payment methods` |
| `pair.payBoth` | `On both` |
| `pair.payOnly(ex)` | `Only on {ex}` |
| `pair.howTitle(fiat)` | `How to buy USDT with {fiat} on MEXC P2P` |
| `pair.cta` | `Open MEXC P2P` |
| `pair.faqTitle(ex, fiat)` | `{ex} {fiat} P2P FAQ` |
| `pair.linksExchange(ex)` | `More {ex} P2P markets` |
| `pair.linksFiat(fiat)` | `{fiat} P2P on other exchanges` |
| `pair.linksRandom` | `More P2P comparisons` |
| `pair.linkPair(ex, fiat)` | `{ex} {fiat} P2P` |
| `pair.methodTitle` | `About this data` |
| `pair.disclaimer` | `P2P data is a point-in-time snapshot for information only and is not investment advice. Prices and availability change constantly; verify them on the exchange before trading. Trading digital assets involves risk.` |

`pair.how(fiat)`——四步，每步 `{ h, p }`：

| h | p |
| --- | --- |
| `Create a MEXC account` | `Sign up and complete identity verification, which P2P trading requires.` |
| `Choose a {fiat} ad` | `Open P2P, select USDT and your currency, then filter by payment method and amount.` |
| `Pay the advertiser` | `Place the order and pay with the selected method within the time limit. The USDT is held in escrow meanwhile.` |
| `Receive your USDT` | `Once the advertiser confirms the payment, the USDT is released to your account.` |

`pair.method(ex, time)`——四条：

1. `Both order books were read from the public P2P pages of {ex} and MEXC at about {time} UTC. The page does not update between snapshots.`
2. `USDT is the asset on both sides. Buy ads are sorted from the cheapest, sell ads from the highest price. Only ads on the first pages of each market are included.`
3. `Every market lists some ads far better than the going price: bait-sized, restricted or stale. Ads more than 8% better than the reference price (the median of all ads collected for the fiat across exchanges) are shown in the lists, marked, and left out of the depth figures. Each ad counts only up to its maximum order size. Prices are compared on an order of 1,000 USDT when both books can fill it, otherwise on the best ad.`
4. `Prices, limits and payment methods are those published by the advertisers. They are shown for comparison and are not offers made by this site.`

#### B.2.4 内部函数 `sideFacts(side, d)`：一家交易所的事实陈述

`side` 是 `P2pSideText`（下面用 `x` 表示）。

- `x.ads` 为 0：整段只有一句 `{x.name} showed no {d.asset}/{d.fiat} merchant ads in this snapshot.`
- 否则依次拼接：
  1. 把下面的片段用 `, ` 连接，末尾加 `.`：
     - `{x.name} listed {x.ads} {d.asset}/{d.fiat} ads from {x.merchants} advertisers: {x.buyAds} for buying {d.asset} and {x.sellAds} for selling it`
     - ⟦x.buyBest 非空 ▸ `the lowest price to buy was {x.buyBest}`⟧
     - ⟦x.sellBest 非空 ▸ `the highest price to sell was {x.sellBest}`⟧
  2. ⟦x.outliers > 0 ▸ ` {x.outliers} of these ⟦x.outliers = 1 ▸ was ‖ 其他 ▸ were⟧ priced more than 8% better than the reference price⟦d.refPrice 非空 ▸  of {d.refPrice}⟧ and ⟦x.outliers = 1 ▸ is ‖ 其他 ▸ are⟧ left out of the price and volume figures.`⟧
  3. ` Together these ads offered {x.totalAvail} {d.asset} ({x.buyAvail} on the buy side, {x.sellAvail} on the sell side).`
  4. ⟦x.minLimit 和 x.maxLimit 都非空 ▸ ` Order limits ranged from {x.minLimit} to {x.maxLimit} per trade.`⟧
  5. ⟦x.payCount > 0 ▸ ` Advertisers accepted {x.payCount} payment method⟦x.payCount = 1 ▸ ‖ 其他 ▸ s⟧⟦x.payTop 非空数组 ▸ , including {list(x.payTop)}⟧.`⟧
  6. ⟦x.completion 非空 ▸ ` The average completion rate shown on the ads was {x.completion}.`⟧

#### B.2.5 `pair.analysis(d)`：分析（返回段落数组）

先准备三段固定文字，三种写法都会用到：

**`precautions`**
`Whichever market you use, the same precautions apply. Trade only through the platform's order flow, so that the {d.asset} stays in escrow until the payment is confirmed. Pay from an account in your own name with the method shown in the order, and do not mark an order as paid before the money has left your account. Look at the advertiser's number of completed orders and completion rate, start with a smaller amount when you deal with someone for the first time, and keep all communication inside the platform so that support can review it if there is a dispute. These habits affect the outcome of a P2P trade more than a small difference in price.`

**`howToRead`**
`How to read the depth figures: the best price is the single most favourable ad; the amount within 1% of that price shows how much can be traded before the price moves noticeably; and the volume-weighted price for 1,000 {d.asset} is the average price per {d.asset} that an order of that size would actually get when filled from the best ads downwards. A market with a good headline price but little volume behind it is thinner than one whose best price is slightly worse but backed by many ads. For that reason this page reports price and volume together instead of the best price alone.`

**`caveat`**
`These figures come from one snapshot of the public P2P pages of {d.ex} and MEXC, taken at {d.time} UTC. P2P order books change by the minute: advertisers go online and offline, reprice, and their available amounts shrink as orders are filled. Only the ads listed on the first pages of each market are counted, so the totals describe the visible top of each book, not every ad on the platform. Prices shown are advertiser prices before any platform fee, and a quoted price is only reachable if your amount fits the ad's limits and you can pay with one of its payment methods.`

**写法一：`cmp.verdict` 为 `'neutral'`**（MEXC 明显落后或没有广告：分别描述，不排名）。8 段：

1. `This page puts the {pair} P2P order books of {d.ex} and MEXC side by side, as captured at {d.time} UTC. It describes what each market looked like at that moment so you can judge which one fits the trade you have in mind.`
2. `sideFacts(r, d)`
3. `sideFacts(h, d)`
4. `The two platforms shared {d.sharedPay} payment method⟦d.sharedPay = 1 ▸ ‖ 其他 ▸ s⟧ for {d.fiat} in this snapshot. Payment method is often the deciding factor in P2P trading: the best-priced ad is of no use if it only accepts a bank or wallet you do not have. Before comparing prices, filter each market by the payment method you will actually use, and check that your order size falls between the ad's minimum and maximum.`
5. `Which market suits you depends on the amount you want to trade, the payment methods available to you and the advertisers online when you place the order. A P2P market is made of individual advertisers, so the same platform can look very different from one hour to the next and from one currency to another. If you trade {d.fiat} regularly, it is worth checking both markets at the time of your trade.`
6. `precautions`
7. `howToRead`
8. `caveat`

**写法二：`cmp.verdict` 为 `'solo'`**（对方没有广告）。8 段：

1. `At {d.time} UTC, {d.ex} listed no {pair} merchant ads on its public P2P pages, while MEXC listed {h.ads}. This page therefore shows the MEXC order book for {d.fiat} and keeps the {d.ex} column empty for this snapshot.`
2. `sideFacts(h, d)`
3. `An empty book does not necessarily mean {d.ex} never has {d.fiat} liquidity: advertisers may simply have been offline at the time of the snapshot, or the market may be active only during local business hours. If you specifically want to trade on {d.ex}, check its P2P page again at the time you plan to trade.`
4. `For a buyer, the MEXC book offered {h.buyAvail} {d.asset}⟦h.buyBest 非空 ▸  starting at {h.buyBest}⟧⟦h.buyVwap 非空 ▸ , and an order of 1,000 {d.asset} would have filled at an average price of {h.buyVwap} per {d.asset}⟧. For a seller, it offered demand for {h.sellAvail} {d.asset}⟦h.sellBest 非空 ▸  at up to {h.sellBest}⟧⟦h.sellVwap 非空 ▸ , with 1,000 {d.asset} selling at an average price of {h.sellVwap} per {d.asset}⟧.⟦h.spread 非空 ▸  The gap between the best buy and best sell price, the cost of an immediate round trip, was {h.spread}.⟧`
5. `Based on this snapshot, MEXC was the only one of the two with visible {pair} P2P liquidity. That conclusion is limited to the moment of capture and to the ads on the first pages of each market.`
6. `precautions`
7. `howToRead`
8. `caveat`

**写法三：`'better'` 或 `'comparable'`**。8 段：

**第 1 段（概述）**
`This analysis compares the {pair} P2P order books of {d.ex} and MEXC as captured at {d.time} UTC. {d.ex} listed {r.ads} ads from {r.merchants} advertisers and MEXC listed {h.ads} ads from {h.merchants} advertisers. The comparison looks at price, available volume, order limits and payment methods, the four things that decide whether a P2P trade can actually be completed at the quoted price.`
⟦h.outliers + r.outliers > 0 ▸ ` Ads priced more than 8% better than the reference price for {d.fiat}⟦d.refPrice 非空 ▸  ({d.refPrice}, the median of all ads collected across exchanges)⟧ are shown in the lists above but left out of the figures below: {r.outliers} on {d.ex} and {h.outliers} on MEXC. Such ads are typically tiny, restricted or stale, and an ordinary order cannot expect to trade at them.`⟧

**第 2 段（买入）**，依次拼接：

- 开头：`Buying {d.asset} with {d.fiat}: `（冒号后一个空格）
- 若 `h.buyBest` 和 `r.buyBest` 都非空：
  - `the lowest price was {h.buyBest} on MEXC and {r.buyBest} on {d.ex}.`
  - 若 `d.buyBasis` 为 `'vwap'`：
    - ` The single best ad matters less than the ads behind it, so the comparison uses an order of 1,000 {d.asset} filled from the best ads downwards: its average price per {d.asset} would have been {h.buyVwap} on MEXC and {r.buyVwap} on {d.ex}`
    - ⟦cmp.buyPrice = 'home' ▸ `, {d.buyVwapGap} less on MEXC.` ‖ cmp.buyPrice = 'rival' ▸ `, {d.buyVwapGap} less on {d.ex}.` ‖ 其他 ▸ `, practically the same.`⟧
  - 否则（`'best'`）：
    - ⟦cmp.buyPrice = 'home' ▸ ` MEXC was {d.buyGap} cheaper.` ‖ cmp.buyPrice = 'rival' ▸ ` {d.ex} was {d.buyGap} cheaper.` ‖ 其他 ▸ ` The two were practically level.`⟧
    - ⟦h.buyVwap 或 r.buyVwap 非空 ▸ ` Only ⟦h.buyVwap 非空 ▸ MEXC ‖ 其他 ▸ {d.ex}⟧ had enough volume on the buy side to fill a 1,000 {d.asset} order (average price {h.buyVwap，为空时用 r.buyVwap}).`⟧
- 否则（至少一边没有买入广告）：
  - ⟦h.buyBest 非空 ▸ `MEXC had buy ads starting at {h.buyBest}, while {d.ex} had none` ‖ r.buyBest 非空 ▸ `{d.ex} had buy ads starting at {r.buyBest}, while MEXC had none` ‖ 其他 ▸ `neither platform had buy ads`⟧ 后接 ` in this snapshot.`
- 结尾（总是有）：` Volume within 1% of the best price was {h.buyNear} {d.asset} on MEXC and {r.buyNear} {d.asset} on {d.ex}.`

**第 3 段（卖出）**，依次拼接：

- 开头：`Selling {d.asset} for {d.fiat}: `
- 若 `h.sellBest` 和 `r.sellBest` 都非空：
  - `the highest price was {h.sellBest} on MEXC and {r.sellBest} on {d.ex}.`
  - 若 `d.sellBasis` 为 `'vwap'`：
    - ` Selling 1,000 {d.asset} into the best ads would have returned an average price per {d.asset} of {h.sellVwap} on MEXC and {r.sellVwap} on {d.ex}`
    - ⟦cmp.sellPrice = 'home' ▸ `, {d.sellVwapGap} more on MEXC.` ‖ cmp.sellPrice = 'rival' ▸ `, {d.sellVwapGap} more on {d.ex}.` ‖ 其他 ▸ `, practically the same.`⟧
  - 否则：
    - ⟦cmp.sellPrice = 'home' ▸ ` MEXC paid {d.sellGap} more.` ‖ cmp.sellPrice = 'rival' ▸ ` {d.ex} paid {d.sellGap} more.` ‖ 其他 ▸ ` The two were practically level.`⟧
    - ⟦h.sellVwap 或 r.sellVwap 非空 ▸ ` Only ⟦h.sellVwap 非空 ▸ MEXC ‖ 其他 ▸ {d.ex}⟧ had enough volume on the sell side to absorb 1,000 {d.asset} (average price {h.sellVwap，为空时用 r.sellVwap}).`⟧
- 否则：
  - ⟦h.sellBest 非空 ▸ `MEXC had sell ads at up to {h.sellBest}, while {d.ex} had none` ‖ r.sellBest 非空 ▸ `{d.ex} had sell ads at up to {r.sellBest}, while MEXC had none` ‖ 其他 ▸ `neither platform had sell ads`⟧ 后接 ` in this snapshot.`
- 总是有：` Volume within 1% of the best price was {h.sellNear} {d.asset} on MEXC and {r.sellNear} {d.asset} on {d.ex}.`
- ⟦h.spread 和 r.spread 都非空 ▸ ` The gap between the best buy and the best sell price, which is what an immediate round trip costs, was {h.spread} on MEXC and {r.spread} on {d.ex}.`⟧

**第 4 段（深度）**，三句：

1. `Depth: the listed ads offered {h.totalAvail} {d.asset} on MEXC ({h.buyAvail} to buy, {h.sellAvail} to sell) and {r.totalAvail} {d.asset} on {d.ex} ({r.buyAvail} to buy, {r.sellAvail} to sell).`
2. ⟦cmp.liquidity = 'home' 且 d.liqRatio 非空 ▸ `MEXC had about {d.liqRatio} the visible volume of {d.ex}.` ‖ cmp.liquidity = 'home' 且 d.liqRatio 为空 ▸ `Only MEXC had visible volume that counts.` ‖ cmp.liquidity = 'rival' 且 d.liqRatio 非空 ▸ `{d.ex} had about {d.liqRatio} the visible volume of MEXC.` ‖ cmp.liquidity = 'rival' 且 d.liqRatio 为空 ▸ `Only {d.ex} had visible volume that counts.` ‖ 其他 ▸ `Visible volume on the two platforms was of a similar size.`⟧
3. ⟦cmp.ads = 'home' ▸ `MEXC also had more ads to choose from ({h.ads} against {r.ads}), which makes it easier to find one that matches a given amount and payment method.` ‖ cmp.ads = 'rival' ▸ `{d.ex} had more ads to choose from ({r.ads} against {h.ads}).` ‖ 其他 ▸ `The number of ads was similar ({h.ads} on MEXC, {r.ads} on {d.ex}).`⟧

**第 5 段（限额与支付方式）**，依次拼接：

- 开头：`Order limits and payment methods: `
- ⟦h.minLimit 和 r.minLimit 都非空 ▸ `the smallest order accepted was {h.minLimit} on MEXC and {r.minLimit} on {d.ex}, and the largest {h.maxLimit，为空时用 —} and {r.maxLimit，为空时用 —}. `⟧（末尾有一个空格）
- `MEXC advertisers accepted {h.payCount} payment method⟦h.payCount = 1 ▸ ‖ 其他 ▸ s⟧⟦h.payTop 非空数组 ▸  (most often {list(h.payTop)})⟧ and {d.ex} advertisers {r.payCount}⟦r.payTop 非空数组 ▸  (most often {list(r.payTop)})⟧; {d.sharedPay} ⟦d.sharedPay = 1 ▸ was ‖ 其他 ▸ were⟧ available on both.`
- ` Payment method is often the deciding factor: a better price is only useful if the ad accepts a method you can pay with.`
- ⟦h.completion 和 r.completion 都非空 ▸ ` The average completion rate shown on the ads was {h.completion} on MEXC and {r.completion} on {d.ex}.`⟧

**第 6 段（结论）**

先按固定顺序 `buyPrice, sellPrice, liquidity, ads, payments, minLimit, ownAds` 遍历 `cmp`：值为 `'home'` 的指标名进入「MEXC 领先」列表，值为 `'rival'` 的进入「对方领先」列表。指标名：

| 指标 | 名称 |
| --- | --- |
| `buyPrice` | `buy price` |
| `sellPrice` | `sell price` |
| `liquidity` | `visible volume` |
| `ads` | `number of ads` |
| `payments` | `payment method choice` |
| `minLimit` | `minimum order size` |
| `ownAds` | `independent liquidity (ads placed on its own market)` |

句子：

1. `Conclusion: of the criteria that could be measured in this snapshot, MEXC was ahead on {cmp.wins}, {d.ex} on {cmp.losses}, and {cmp.ties} ⟦cmp.ties = 1 ▸ was ‖ 其他 ▸ were⟧ level.`
2. ⟦「MEXC 领先」列表非空 ▸ `MEXC led on {list(该列表)}.`⟧
3. ⟦「对方领先」列表非空 ▸ `{d.ex} led on {list(该列表)}.`⟧
4. ⟦cmp.verdict = 'better' ▸ `On balance the MEXC {pair} market was the stronger of the two at the time of capture.` ‖ 其他 ▸ `On balance the two {pair} markets were comparable at the time of capture, with neither clearly ahead; the better choice for a given trade depends on the amount and the payment method.`⟧

**第 7 段**：`howToRead`。**第 8 段**：`caveat`。（写法三没有 `precautions`。）

#### B.2.6 `pair.homeAnalysis(d)`：MEXC 法币页的概况（3 段）

1. `sideFacts(h, d)`
2. `For a buyer, the book offered {h.buyAvail} {d.asset}⟦h.buyBest 非空 ▸  starting at {h.buyBest}⟧⟦h.buyVwap 非空 ▸ ; an order of 1,000 {d.asset} would have filled at an average price of {h.buyVwap} per {d.asset}⟧. For a seller, it showed demand for {h.sellAvail} {d.asset}⟦h.sellBest 非空 ▸  at up to {h.sellBest}⟧.⟦h.spread 非空 ▸  The gap between the best buy and best sell price was {h.spread}.⟧`
3. `These figures come from one snapshot of the public MEXC P2P page, taken at {d.time} UTC. Order books change by the minute, and only the ads on the first pages are counted.`

#### B.2.7 `pair.faq(d, solo)`

**单边模式（3 条）：**

| 问 | 答 |
| --- | --- |
| `What is the MEXC P2P price of USDT in {d.fiat}?` | h.buyBest 非空：`At {d.time} UTC the lowest MEXC P2P price to buy USDT with {d.fiat} was {h.buyBest}⟦h.sellBest 非空 ▸ , and the highest price to sell was {h.sellBest}⟧. P2P prices are set by advertisers and change constantly.`<br>否则：`MEXC had no {d.fiat} buy ads in the latest snapshot ({d.time} UTC).` |
| `Which payment methods does MEXC P2P accept for {d.fiat}?` | h.payCount > 0：`In the latest snapshot MEXC advertisers accepted {h.payCount} payment method⟦h.payCount = 1 ▸ ‖ 其他 ▸ s⟧ for {d.fiat}⟦h.payTop 非空数组 ▸ , including {list(h.payTop)}⟧. Each ad lists the methods its advertiser accepts.`<br>否则：`Each ad lists the payment methods its advertiser accepts.` |
| `Is P2P trading safe?` | `The crypto being sold is locked in escrow by the platform until the seller confirms the payment. Only pay through the method shown in the order, never mark an order as paid before paying, and keep communication inside the platform.` |

**对比模式（5 条）：**

| 问 | 答 |
| --- | --- |
| `Is {d.ex} or MEXC cheaper for buying USDT with {d.fiat}?` | h.buyBest 和 r.buyBest 都非空：`At {d.time} UTC the lowest price to buy USDT with {d.fiat} was {r.buyBest} on {d.ex} P2P and {h.buyBest} on MEXC P2P. P2P prices are set by individual advertisers and change constantly, so check both markets when you trade.`<br>否则：`In the latest snapshot ({d.time} UTC) ⟦r.buyBest 非空 ▸ {d.ex} had buy ads from {r.buyBest} and MEXC had none ‖ h.buyBest 非空 ▸ MEXC had buy ads from {h.buyBest} and {d.ex} had none ‖ 其他 ▸ neither platform had buy ads⟧.` |
| `How many {d.fiat} P2P ads do {d.ex} and MEXC have?` | `The snapshot counted {r.ads} USDT/{d.fiat} ads on {d.ex} ({r.buyAds} buy, {r.sellAds} sell) and {h.ads} on MEXC ({h.buyAds} buy, {h.sellAds} sell), offering {r.totalAvail} and {h.totalAvail} USDT respectively.` |
| `Which payment methods can I use for {d.fiat} P2P on {d.ex} and MEXC?` | `{d.ex} advertisers accepted {r.payCount} payment method⟦r.payCount = 1 ▸ ‖ 其他 ▸ s⟧⟦r.payTop 非空数组 ▸  (most often {list(r.payTop)})⟧ and MEXC advertisers {h.payCount}⟦h.payTop 非空数组 ▸  (most often {list(h.payTop)})⟧; {d.sharedPay} ⟦d.sharedPay = 1 ▸ was ‖ 其他 ▸ were⟧ available on both.` |
| `How is this comparison made?` | `Both order books are read from the public P2P pages of each exchange at about the same time ({d.time} UTC), using USDT as the asset. Only ads on the first pages are counted. Prices are advertiser prices before any fee.` |
| `Is P2P trading safe?` | `On both platforms the crypto being sold is locked in escrow until the seller confirms the payment. Only pay through the method shown in the order, never mark an order as paid before paying, and keep communication inside the platform.` |

#### B.2.8 `pair.shared`：共享广告

| 键 | 文字 |
| --- | --- |
| `tag(o)` | `also on {o}` |
| `tagTitle(o)` | `The same ad (same advertiser and price) is listed on {o} P2P` |
| `depth(o)` | `Ads also listed on {o} (of ads read)` |
| `own` | `Own ads` |

**`note(d, s)`**
`⟦s.count = s.total ▸ All {s.total} ‖ 其他 ▸ {s.count} of the {s.total}⟧ {d.ex} ads read in this snapshot ⟦s.count = 1 ▸ is ‖ 其他 ▸ are⟧ also listed on {s.name} P2P with the same advertiser and price⟦s.count = s.total ▸ ‖ 其他 ▸ ; they are marked "also on {s.name}"⟧. The two exchanges show one pool of P2P ads for {d.asset}/{d.fiat}, so the {d.ex} order book on this page largely repeats {s.name}'s and is not a separate market.`

**`analysis(d, s)`**
`Shared ads: {s.count} of the {s.total} {d.ex} ads in this snapshot were also listed on {s.name} P2P with the same advertiser and price. Exchanges that show one pool of ads give their users access to the same advertisers, so the depth reported here for {d.ex} is not extra liquidity on top of {s.name}'s: an order filled through one exchange reduces what is left on the other. The ads still count in the {d.ex} figures, because a {d.ex} user can take them. What differs between {d.ex} and {s.name} is everything around the ad: account and verification requirements, the limits each platform applies to its own users, the payment methods you can register, and how a dispute is handled. If you have already compared {s.name} with MEXC for {d.fiat}, expect the price and volume comparison for {d.ex} to come out much the same.`
⟦s.counted ▸ ` MEXC's ads, by contrast, are placed by advertisers on MEXC's own P2P market, so the MEXC depth on this page is liquidity that exists independently of any other exchange. This comparison counts that as a point in MEXC's favour: a market that relies on another exchange's ads has no depth of its own to fall back on if that arrangement changes, and its users compete for the same ads with the users of the exchange the ads come from.`⟧

**`faq(d, s)`**
问：`Why do {d.ex} and {s.name} show the same {d.fiat} P2P ads?`
答：`In this snapshot {s.count} of the {s.total} {d.ex} ads were also listed on {s.name} P2P with the same advertiser and price, which means the two exchanges show one pool of P2P ads for this market. You can take such an ad from either exchange; the account requirements, limits and dispute handling are those of the exchange where you place the order.⟦s.counted ▸  MEXC's {d.fiat} ads are placed on MEXC's own P2P market.⟧`

**`method(d, s)`**
`Ads marked "also on {s.name}" were found on {s.name} P2P in the same snapshot with the same advertiser and price, or are labelled by {d.ex} as coming from {s.name}. They count towards the {d.ex} figures because {d.ex} users can take them.⟦s.counted ▸  Because most of the {d.ex} ads read are shared in this way, independent liquidity is counted as one criterion in MEXC's favour.⟧`

英文里的引号是直引号 `"`，撇号是直撇号 `'`。

---

### B.3 简体中文（`lib/i18n/p2p.zh.ts`）

结构、条件、段落数量与英文完全相同，下面只给文字。中文里西文和数字两侧的空格、全角标点都照写。

#### B.3.1 顶层与首页

| 键 | 文字 |
| --- | --- |
| `nav` | `P2P` |
| `crumb` | `P2P 汇总` |
| `hub.title(site)` | `P2P 汇总：各交易所 P2P 商家广告与 MEXC 对比 \| {site}` |
| `hub.desc(ex, fiats)` | `并排对比 P2P 订单簿：{ex} 家加密货币交易所的 USDT 商家广告与 MEXC P2P 在 {fiats} 种法币上的对比，含价格、可成交数量、限额与支付方式。` |
| `hub.h1` | `P2P 汇总：各交易所 P2P 市场与 MEXC 对比` |
| `hub.lead(ex, fiats)` | `主要交易所 P2P 市场的 USDT 商家广告，与 MEXC P2P 同一法币的广告并排展示。覆盖 {ex} 家交易所、{fiats} 种法币。` |
| `hub.withP2p` | `有 P2P 市场的交易所` |
| `hub.withP2pNote` | `选择一家交易所，查看它各法币市场与 MEXC 的对比。` |
| `hub.without` | `其他交易所` |
| `hub.withoutNote` | `这些交易所没有 P2P 市场，或其 P2P 市场尚未采集。` |
| `hub.fiats` | `MEXC P2P 各法币市场` |
| `hub.fiatsNote` | `MEXC P2P 每种支持法币的订单簿。` |
| `hub.markets(n)` | `{n} 个法币市场` |
| `hub.rank(n)` | `排名第 {n}` |

#### B.3.2 交易所页

| 键 | 文字 |
| --- | --- |
| `exchange.title(ex, site)` | `{ex} P2P 汇总：{ex} 与 MEXC P2P 各法币对比 \| {site}` |
| `exchange.desc(ex, n)` | `n` 不为 0：`{ex} P2P 与 MEXC P2P 在 {n} 种法币上的对比：每个市场的 USDT 最优买入价和卖出价、商家广告数量与可成交数量。`<br>`n` 为 0：`{ex} 有 P2P 市场吗？了解 {ex} P2P 的情况，并按法币浏览 MEXC P2P 订单簿。` |
| `exchange.homeTitle(site)` | `MEXC P2P 汇总：各法币 USDT 商家广告 \| {site}` |
| `exchange.h1(ex)` | `{ex} P2P 汇总` |
| `exchange.leadHas(ex, n)` | `{ex} P2P 市场与 MEXC P2P 在 {n} 种法币上的对比。点开某个法币，可并排查看两边的订单簿。` |
| `exchange.leadNone(ex)` | `{ex} 没有点对点（P2P）交易市场，因此没有 {ex} 的商家广告可供对比。下面是 MEXC P2P 各法币的订单簿。` |
| `exchange.leadUnknown(ex)` | `目前还没有采集到 {ex} 的 P2P 订单簿。下面是 MEXC P2P 各法币的订单簿。` |
| `exchange.leadHome(n)` | `MEXC P2P {n} 种法币的订单簿：买入和卖出 USDT 的商家广告，含价格、限额与支付方式。` |
| `exchange.cols.fiat` | `法币` |
| `exchange.cols.buy(ex)` | `{ex} 最低买入价` |
| `exchange.cols.sell(ex)` | `{ex} 最高卖出价` |
| `exchange.cols.ads(ex)` | `{ex} 广告数` |
| `exchange.cols.verdict` | `快照结果` |
| `exchange.verdict.better` | `MEXC 领先` |
| `exchange.verdict.comparable` | `大体相当` |
| `exchange.verdict.neutral` | `查看两边订单簿` |
| `exchange.verdict.solo` | `仅 MEXC 有广告` |
| `exchange.mexcMarkets` | `MEXC P2P 市场` |
| `exchange.aboutTitle(ex)` | `关于 {ex} P2P` |
| `exchange.aboutHas(ex, n, rank)` | `{ex} 在 CoinMarketCap 交易所排名中位列第 {rank}，设有 P2P 市场，用户可以直接与广告方用本地货币买卖加密货币。本页跟踪 {ex} 与 MEXC 都支持的 {n} 个法币市场，交易资产为 USDT。` |
| `exchange.aboutNone(ex, rank)` | `{ex} 在 CoinMarketCap 交易所排名中位列第 {rank}。它提供交易所交易，但没有让用户与商家用本地货币直接交易的 P2P 市场。如果你要找 P2P 交易，下面的 MEXC 市场列出了每种支持法币的商家广告。` |
| `exchange.others` | `其他交易所` |

#### B.3.3 对比页：短文案

| 键 | 文字 |
| --- | --- |
| `pair.title(ex, fiat, site)` | `{ex} {fiat} P2P 汇总：{ex} 与 MEXC USDT/{fiat} 商家广告对比 \| {site}` |
| `pair.desc(d)` | `{d.ex} {d.fiat} P2P 与 MEXC 对比：USDT/{d.fiat} 上 {d.ex} 有 {r.ads} 条广告⟦r.buyBest 非空 ▸ ，最低 {r.buyBest}⟧，MEXC 有 {h.ads} 条⟦h.buyBest 非空 ▸ ，最低 {h.buyBest}⟧。并排对比价格、深度、限额与支付方式。⟦d.shared 非空且 s.count × 2 ≥ s.total ▸ {d.ex} 的多数广告与 {s.name} 相同。⟧` |
| `pair.h1(ex, fiat)` | `{ex} {fiat} P2P 汇总：{ex} 与 MEXC 对比` |
| `pair.lead(d)` | `{d.ex} P2P 与 MEXC P2P 的 {d.asset}/{d.fiat}（{d.fiatName}）商家广告并排对比。快照时间 {d.time}（UTC）。` |
| `pair.homeTitle(fiat, site)` | `MEXC {fiat} P2P：USDT/{fiat} 商家广告、价格与支付方式 \| {site}` |
| `pair.homeDesc(d)` | `MEXC P2P 的 USDT/{d.fiat} 订单簿：{h.ads} 条商家广告⟦h.buyBest 非空 ▸ ，买入最低 {h.buyBest}⟧⟦h.sellBest 非空 ▸ ，卖出最高 {h.sellBest}⟧。含限额、支付方式与可成交数量。` |
| `pair.homeH1(fiat)` | `MEXC {fiat} P2P：USDT/{fiat} 商家广告` |
| `pair.homeLead(d)` | `MEXC P2P 的 {d.asset}/{d.fiat}（{d.fiatName}）商家广告。快照时间 {d.time}（UTC）。` |
| `pair.buyTitle(asset, fiat)` | `用 {fiat} 买入 {asset}` |
| `pair.buyNote` | `可直接下单买入的广告，价格从低到高。` |
| `pair.sellTitle(asset, fiat)` | `卖出 {asset} 换 {fiat}` |
| `pair.sellNote` | `可直接下单卖出的广告，价格从高到低。` |
| `pair.cols.merchant` | `广告方` |
| `pair.cols.price` | `价格` |
| `pair.cols.available` | `可成交数量` |
| `pair.cols.limits` | `限额` |
| `pair.cols.payments` | `支付方式` |
| `pair.empty(ex)` | `本次快照中 {ex} 没有广告。` |
| `pair.more(n)` | `快照中另有 {n} 条广告` |
| `pair.notCounted` | `未计入` |
| `pair.notCountedTitle` | `比参考价优惠 8% 以上，不计入深度数字` |
| `pair.orders(n)` | `{n} 单` |
| `pair.completion(p)` | `成单率 {p}` |
| `pair.depthTitle` | `订单簿深度` |
| `pair.depthMetric` | `指标` |
| `pair.depth.totalAds` | `采集到的广告数` |
| `pair.depth.totalAvail` | `可成交 USDT 合计` |
| `pair.depth.buyAds` | `买入广告数` |
| `pair.depth.sellAds` | `卖出广告数` |
| `pair.depth.outliers` | `未计入的广告（比参考价优惠 8% 以上）` |
| `pair.depth.ref` | `参考价` |
| `pair.depth.merchants` | `广告方数量` |
| `pair.depth.buyBest` | `最低买入价` |
| `pair.depth.sellBest` | `最高卖出价` |
| `pair.depth.buyVwap` | `买入 1,000 USDT 均价` |
| `pair.depth.sellVwap` | `卖出 1,000 USDT 均价` |
| `pair.depth.buyAvail` | `买入方向可成交 USDT` |
| `pair.depth.sellAvail` | `卖出方向可成交 USDT` |
| `pair.depth.buyNear` | `最优价 1% 以内的买入数量` |
| `pair.depth.sellNear` | `最优价 1% 以内的卖出数量` |
| `pair.depth.spread` | `买卖价差` |
| `pair.depth.limits` | `单笔限额` |
| `pair.depth.pay` | `支付方式数量` |
| `pair.depth.completion` | `平均成单率` |
| `pair.analysisTitle(ex, fiat)` | `{ex} 与 MEXC {fiat} P2P 深度分析` |
| `pair.homeAnalysisTitle(fiat)` | `MEXC {fiat} P2P 深度概况` |
| `pair.payTitle(fiat)` | `{fiat} 支付方式` |
| `pair.payBoth` | `两边都支持` |
| `pair.payOnly(ex)` | `仅 {ex} 支持` |
| `pair.howTitle(fiat)` | `如何在 MEXC P2P 用 {fiat} 购买 USDT` |
| `pair.cta` | `前往 MEXC P2P` |
| `pair.faqTitle(ex, fiat)` | `{ex} {fiat} P2P 常见问题` |
| `pair.linksExchange(ex)` | `{ex} 的其他 P2P 市场` |
| `pair.linksFiat(fiat)` | `其他交易所的 {fiat} P2P` |
| `pair.linksRandom` | `更多 P2P 对比` |
| `pair.linkPair(ex, fiat)` | `{ex} {fiat} P2P` |
| `pair.methodTitle` | `数据说明` |
| `pair.disclaimer` | `P2P 数据为某一时刻的快照，仅供参考，不构成投资建议。价格和可成交数量随时变化，交易前请在交易所核实。数字资产交易有风险。` |

`pair.how(fiat)`：

| h | p |
| --- | --- |
| `注册 MEXC 账户` | `完成注册和身份认证，P2P 交易需要先通过认证。` |
| `选择一条 {fiat} 广告` | `进入 P2P，选择 USDT 和你的法币，再按支付方式和金额筛选。` |
| `向广告方付款` | `下单后，在限定时间内用所选方式付款。这期间 USDT 由平台托管。` |
| `收到 USDT` | `广告方确认收款后，USDT 会放行到你的账户。` |

`pair.method(ex, time)`：

1. `两边的订单簿均在 {time}（UTC）前后从 {ex} 和 MEXC 的公开 P2P 页面读取。两次快照之间页面不会更新。`
2. `两边的交易资产都是 USDT。买入广告按价格从低到高排列，卖出广告按价格从高到低排列。只包含每个市场前几页的广告。`
3. `每个市场都会有一些远好于市价的广告：数量极小、有附加限制或已失效。比参考价（该法币在各交易所全部广告报价的中位数）优惠 8% 以上的广告会显示在列表里并加以标注，但不计入深度数字。每条广告的数量最多按它的单笔上限计算。两边的订单簿都足够成交 1,000 USDT 时，价格按这个规模的成交均价比较，否则按最优广告比较。`
4. `价格、限额和支付方式均为广告方发布的内容，仅用于对比展示，不是本站发出的报价。`

#### B.3.4 内部函数 `sideFacts(side, d)`

- `x.ads` 为 0：`本次快照中，{x.name} 没有 {d.asset}/{d.fiat} 商家广告。`
- 否则依次拼接（中文各片段之间没有空格）：
  1. `{x.name} 共有 {x.ads} 条 {d.asset}/{d.fiat} 广告，来自 {x.merchants} 个广告方，其中购买 {d.asset} 的广告 {x.buyAds} 条，出售 {d.asset} 的广告 {x.sellAds} 条`
  2. ⟦x.buyBest 非空 ▸ `，最低买入价为 {x.buyBest}`⟧
  3. ⟦x.sellBest 非空 ▸ `，最高卖出价为 {x.sellBest}`⟧
  4. `。`
  5. ⟦x.outliers > 0 ▸ `其中 {x.outliers} 条比参考价⟦d.refPrice 非空 ▸ （{d.refPrice}）⟧优惠 8% 以上，不计入价格和数量统计。`⟧
  6. `这些广告合计可成交 {x.totalAvail} {d.asset}（买入方向 {x.buyAvail}，卖出方向 {x.sellAvail}）。`
  7. ⟦x.minLimit 和 x.maxLimit 都非空 ▸ `单笔限额从 {x.minLimit} 到 {x.maxLimit}。`⟧
  8. ⟦x.payCount > 0 ▸ `广告方支持 {x.payCount} 种支付方式⟦x.payTop 非空数组 ▸ ，包括 {list(x.payTop)}⟧。`⟧
  9. ⟦x.completion 非空 ▸ `广告上显示的平均成单率为 {x.completion}。`⟧

#### B.3.5 `pair.analysis(d)`

**`precautions`**
`无论用哪个市场，注意事项都一样。只通过平台的下单流程交易，这样 {d.asset} 会一直由平台托管，直到确认收款才放行。用本人名下的账户、按订单里显示的方式付款，钱没有真正转出之前不要点击“已付款”。下单前看一下广告方的成单数和成单率，第一次和某个广告方交易时先用较小的金额，所有沟通都留在平台内，出现纠纷时客服才能查证。对一笔 P2P 交易的结果来说，这些习惯比价格上的一点差别更重要。`

**`howToRead`**
`如何理解深度数据：最优价格只代表最划算的那一条广告；“最优价 1% 以内的数量”表示在价格明显变动之前能成交多少；“买入或卖出 1,000 {d.asset} 时每 1 {d.asset} 的均价”则是从最优广告依次往下成交时，这个规模的订单实际成交的平均单价。如果一个市场的最优价很好看，但后面的数量很少，它其实比最优价稍差、但有很多广告支撑的市场更薄。因此本页把价格和数量放在一起看，而不是只看最优价。`

**`caveat`**
`以上数字来自 {d.ex} 和 MEXC 公开 P2P 页面在 {d.time}（UTC）的一次快照。P2P 订单簿每分钟都在变化：广告方会上线、下线和调价，可用数量也会随成交减少。这里只统计了每个市场前几页的广告，所以合计数描述的是订单簿可见的头部，而不是平台上的全部广告。价格为广告方报价，未计入平台手续费；而且只有当你的金额落在广告限额内、并且能用广告支持的支付方式付款时，这个价格才真正可得。`

**写法一（`'neutral'`）**，8 段：

1. `本页把 {d.ex} 和 MEXC 的 {pair} P2P 订单簿并排展示，数据截取于 {d.time}（UTC）。下面分别介绍两个市场在那一刻的情况，方便你判断哪一个更适合自己要做的交易。`
2. `sideFacts(r, d)`
3. `sideFacts(h, d)`
4. `本次快照中，两个平台在 {d.fiat} 上共有 {d.sharedPay} 种相同的支付方式。支付方式往往是 P2P 交易中起决定作用的因素：价格再好的广告，如果只支持你没有的银行或钱包，也用不上。比较价格之前，建议先在两个市场里按自己实际使用的支付方式筛选，并确认下单金额在广告的最小和最大限额之间。`
5. `哪个市场更合适，取决于你要交易的金额、你能用的支付方式，以及下单时在线的广告方。P2P 市场由一个个广告方组成，同一个平台在不同时段、不同法币上的表现可能差别很大。如果你经常交易 {d.fiat}，建议在交易时把两个市场都看一下。`
6. `precautions`
7. `howToRead`
8. `caveat`

**写法二（`'solo'`）**，8 段：

1. `在 {d.time}（UTC），{d.ex} 的公开 P2P 页面上没有 {pair} 商家广告，而 MEXC 有 {h.ads} 条。因此本页展示 MEXC 的 {d.fiat} 订单簿，{d.ex} 一栏在本次快照中为空。`
2. `sideFacts(h, d)`
3. `订单簿为空并不代表 {d.ex} 从来没有 {d.fiat} 流动性：广告方可能只是在快照时不在线，或者这个市场只在当地工作时间活跃。如果你确实想在 {d.ex} 交易，建议在计划交易的时间再去它的 P2P 页面看一次。`
4. `对买家来说，MEXC 的订单簿可买入 {h.buyAvail} {d.asset}⟦h.buyBest 非空 ▸ ，最低价 {h.buyBest}⟧⟦h.buyVwap 非空 ▸ ，买入 1,000 {d.asset} 时，每 1 {d.asset} 的成交均价为 {h.buyVwap}⟧。对卖家来说，订单簿上有 {h.sellAvail} {d.asset} 的买盘⟦h.sellBest 非空 ▸ ，最高价 {h.sellBest}⟧⟦h.sellVwap 非空 ▸ ，卖出 1,000 {d.asset} 时，每 1 {d.asset} 的成交均价为 {h.sellVwap}⟧。⟦h.spread 非空 ▸ 最优买入价与最优卖出价之间的差距，也就是立即买入再卖出的成本，为 {h.spread}。⟧`
5. `就本次快照而言，两者之中只有 MEXC 有可见的 {pair} P2P 流动性。这个结论只适用于截取数据的那一刻，以及两个市场前几页的广告。`
6. `precautions`
7. `howToRead`
8. `caveat`

**写法三（`'better'` 或 `'comparable'`）**，8 段：

**第 1 段**
`本文比较 {d.ex} 和 MEXC 的 {pair} P2P 订单簿，数据截取于 {d.time}（UTC）。{d.ex} 有 {r.ads} 条广告，来自 {r.merchants} 个广告方；MEXC 有 {h.ads} 条广告，来自 {h.merchants} 个广告方。比较从价格、可成交数量、单笔限额和支付方式四个方面展开，这四点决定了一笔 P2P 交易能否按报价真正完成。`
⟦h.outliers + r.outliers > 0 ▸ `比 {d.fiat} 参考价⟦d.refPrice 非空 ▸ （{d.refPrice}，即各交易所全部广告报价的中位数）⟧优惠 8% 以上的广告仍显示在上面的列表里，但不计入下面的数字：{d.ex} {r.outliers} 条，MEXC {h.outliers} 条。这类广告通常数量极小、有附加限制或已失效，普通订单不能指望按这些价格成交。`⟧

**第 2 段（买入）**

- 开头：`用 {d.fiat} 买入 {d.asset}：`
- 若 `h.buyBest` 和 `r.buyBest` 都非空：
  - `MEXC 的最低价为 {h.buyBest}，{d.ex} 为 {r.buyBest}。`
  - 若 `d.buyBasis` 为 `'vwap'`：
    - `最优的那一条广告没有它后面的广告重要，所以这里按买入 1,000 {d.asset} 来比较：从最优广告依次往下成交，每 1 {d.asset} 的均价在 MEXC 为 {h.buyVwap}，在 {d.ex} 为 {r.buyVwap}`
    - ⟦cmp.buyPrice = 'home' ▸ `，MEXC 低 {d.buyVwapGap}。` ‖ cmp.buyPrice = 'rival' ▸ `，{d.ex} 低 {d.buyVwapGap}。` ‖ 其他 ▸ `，基本持平。`⟧
  - 否则：
    - ⟦cmp.buyPrice = 'home' ▸ `MEXC 便宜 {d.buyGap}。` ‖ cmp.buyPrice = 'rival' ▸ `{d.ex} 便宜 {d.buyGap}。` ‖ 其他 ▸ `两边基本持平。`⟧
    - ⟦h.buyVwap 或 r.buyVwap 非空 ▸ `买入方向只有 ⟦h.buyVwap 非空 ▸ MEXC ‖ 其他 ▸ {d.ex}⟧ 的广告数量足够成交 1,000 {d.asset}（均价 {h.buyVwap，为空时用 r.buyVwap}）。`⟧
- 否则：`本次快照中，⟦h.buyBest 非空 ▸ MEXC 有买入广告，最低价 {h.buyBest}，{d.ex} 没有 ‖ r.buyBest 非空 ▸ {d.ex} 有买入广告，最低价 {r.buyBest}，MEXC 没有 ‖ 其他 ▸ 两个平台都没有买入广告⟧。`
- 总是有：`最优价 1% 以内的数量，MEXC 为 {h.buyNear} {d.asset}，{d.ex} 为 {r.buyNear} {d.asset}。`

**第 3 段（卖出）**

- 开头：`卖出 {d.asset} 换 {d.fiat}：`
- 若 `h.sellBest` 和 `r.sellBest` 都非空：
  - `MEXC 的最高价为 {h.sellBest}，{d.ex} 为 {r.sellBest}。`
  - 若 `d.sellBasis` 为 `'vwap'`：
    - `从最优广告依次往下卖出 1,000 {d.asset}，每 1 {d.asset} 的均价在 MEXC 为 {h.sellVwap}，在 {d.ex} 为 {r.sellVwap}`
    - ⟦cmp.sellPrice = 'home' ▸ `，MEXC 高 {d.sellVwapGap}。` ‖ cmp.sellPrice = 'rival' ▸ `，{d.ex} 高 {d.sellVwapGap}。` ‖ 其他 ▸ `，基本持平。`⟧
  - 否则：
    - ⟦cmp.sellPrice = 'home' ▸ `MEXC 高 {d.sellGap}。` ‖ cmp.sellPrice = 'rival' ▸ `{d.ex} 高 {d.sellGap}。` ‖ 其他 ▸ `两边基本持平。`⟧
    - ⟦h.sellVwap 或 r.sellVwap 非空 ▸ `卖出方向只有 ⟦h.sellVwap 非空 ▸ MEXC ‖ 其他 ▸ {d.ex}⟧ 的广告数量足够成交 1,000 {d.asset}（均价 {h.sellVwap，为空时用 r.sellVwap}）。`⟧
- 否则：`本次快照中，⟦h.sellBest 非空 ▸ MEXC 有卖出广告，最高价 {h.sellBest}，{d.ex} 没有 ‖ r.sellBest 非空 ▸ {d.ex} 有卖出广告，最高价 {r.sellBest}，MEXC 没有 ‖ 其他 ▸ 两个平台都没有卖出广告⟧。`
- 总是有：`最优价 1% 以内的数量，MEXC 为 {h.sellNear} {d.asset}，{d.ex} 为 {r.sellNear} {d.asset}。`
- ⟦h.spread 和 r.spread 都非空 ▸ `最优买入价与最优卖出价之间的差距，也就是立即买入再卖出的成本，MEXC 为 {h.spread}，{d.ex} 为 {r.spread}。`⟧

注意「只有 … 的广告数量足够」这一句里，`MEXC` 或交易所名的前后各有一个空格（`只有 MEXC 的`）。

**第 4 段（深度）**

1. `深度：统计到的广告中，MEXC 合计可成交 {h.totalAvail} {d.asset}（买入 {h.buyAvail}，卖出 {h.sellAvail}），{d.ex} 合计 {r.totalAvail} {d.asset}（买入 {r.buyAvail}，卖出 {r.sellAvail}）。`
2. ⟦cmp.liquidity = 'home' 且 d.liqRatio 非空 ▸ `MEXC 的可见数量约为 {d.ex} 的 {d.liqRatio}。` ‖ cmp.liquidity = 'home' 且 d.liqRatio 为空 ▸ `只有 MEXC 有计入统计的可见数量。` ‖ cmp.liquidity = 'rival' 且 d.liqRatio 非空 ▸ `{d.ex} 的可见数量约为 MEXC 的 {d.liqRatio}。` ‖ cmp.liquidity = 'rival' 且 d.liqRatio 为空 ▸ `只有 {d.ex} 有计入统计的可见数量。` ‖ 其他 ▸ `两个平台的可见数量规模相近。`⟧
3. ⟦cmp.ads = 'home' ▸ `MEXC 可选的广告也更多（{h.ads} 条对 {r.ads} 条），更容易找到金额和支付方式都合适的一条。` ‖ cmp.ads = 'rival' ▸ `{d.ex} 可选的广告更多（{r.ads} 条对 {h.ads} 条）。` ‖ 其他 ▸ `两边的广告数量相近（MEXC {h.ads} 条，{d.ex} {r.ads} 条）。`⟧

**第 5 段（限额与支付方式）**

- 开头：`限额与支付方式：`
- ⟦h.minLimit 和 r.minLimit 都非空 ▸ `MEXC 接受的最小单笔金额为 {h.minLimit}，{d.ex} 为 {r.minLimit}；最大单笔金额分别为 {h.maxLimit，为空时用 —} 和 {r.maxLimit，为空时用 —}。`⟧
- `MEXC 的广告方支持 {h.payCount} 种支付方式⟦h.payTop 非空数组 ▸ （最常见的是 {list(h.payTop)}）⟧，{d.ex} 的广告方支持 {r.payCount} 种⟦r.payTop 非空数组 ▸ （最常见的是 {list(r.payTop)}）⟧，其中 {d.sharedPay} 种两边都有。`
- `支付方式往往起决定作用：价格更好的广告，只有支持你能用的付款方式才有意义。`
- ⟦h.completion 和 r.completion 都非空 ▸ `广告上显示的平均成单率，MEXC 为 {h.completion}，{d.ex} 为 {r.completion}。`⟧

**第 6 段（结论）**

指标名：

| 指标 | 名称 |
| --- | --- |
| `buyPrice` | `买入价格` |
| `sellPrice` | `卖出价格` |
| `liquidity` | `可见数量` |
| `ads` | `广告数量` |
| `payments` | `支付方式数量` |
| `minLimit` | `最小单笔金额` |
| `ownAds` | `独立流动性（广告发布在自己的市场）` |

1. `结论：在本次快照能够衡量的各项指标中，MEXC 领先 {cmp.wins} 项，{d.ex} 领先 {cmp.losses} 项，{cmp.ties} 项持平。`
2. ⟦「MEXC 领先」列表非空 ▸ `MEXC 领先的是{list(该列表)}。`⟧（「的是」后面没有空格）
3. ⟦「对方领先」列表非空 ▸ `{d.ex} 领先的是{list(该列表)}。`⟧
4. ⟦cmp.verdict = 'better' ▸ `综合来看，在截取数据的时刻，MEXC 的 {pair} 市场是两者中更强的一个。` ‖ 其他 ▸ `综合来看，在截取数据的时刻，两个 {pair} 市场大体相当，没有明显的领先方；具体哪一个更合适，取决于交易金额和支付方式。`⟧

**第 7 段**：`howToRead`。**第 8 段**：`caveat`。

#### B.3.6 `pair.homeAnalysis(d)`（3 段）

1. `sideFacts(h, d)`
2. `对买家来说，订单簿可买入 {h.buyAvail} {d.asset}⟦h.buyBest 非空 ▸ ，最低价 {h.buyBest}⟧⟦h.buyVwap 非空 ▸ ；买入 1,000 {d.asset} 时，每 1 {d.asset} 的成交均价为 {h.buyVwap}⟧。对卖家来说，订单簿上有 {h.sellAvail} {d.asset} 的买盘⟦h.sellBest 非空 ▸ ，最高价 {h.sellBest}⟧。⟦h.spread 非空 ▸ 最优买入价与最优卖出价之间的差距为 {h.spread}。⟧`
3. `以上数字来自 MEXC 公开 P2P 页面在 {d.time}（UTC）的一次快照。订单簿每分钟都在变化，这里只统计了前几页的广告。`

#### B.3.7 `pair.faq(d, solo)`

**单边模式（3 条）：**

| 问 | 答 |
| --- | --- |
| `MEXC P2P 上 USDT 的 {d.fiat} 价格是多少？` | h.buyBest 非空：`在 {d.time}（UTC），MEXC P2P 用 {d.fiat} 买入 USDT 的最低价为 {h.buyBest}⟦h.sellBest 非空 ▸ ，卖出的最高价为 {h.sellBest}⟧。P2P 价格由广告方设定，随时在变。`<br>否则：`最近一次快照（{d.time}，UTC）中，MEXC 没有 {d.fiat} 买入广告。` |
| `MEXC P2P 的 {d.fiat} 支持哪些支付方式？` | h.payCount > 0：`最近一次快照中，MEXC 的广告方在 {d.fiat} 上支持 {h.payCount} 种支付方式⟦h.payTop 非空数组 ▸ ，包括 {list(h.payTop)}⟧。每条广告都会列出该广告方接受的方式。`<br>否则：`每条广告都会列出该广告方接受的支付方式。` |
| `P2P 交易安全吗？` | `出售的加密货币会由平台托管，直到卖方确认收款才放行。请只通过订单中显示的方式付款，未付款前不要点击“已付款”，并始终在平台内沟通。` |

**对比模式（5 条）：**

| 问 | 答 |
| --- | --- |
| `用 {d.fiat} 买 USDT，{d.ex} 和 MEXC 哪个更便宜？` | h.buyBest 和 r.buyBest 都非空：`在 {d.time}（UTC），用 {d.fiat} 买入 USDT 的最低价，{d.ex} P2P 为 {r.buyBest}，MEXC P2P 为 {h.buyBest}。P2P 价格由各个广告方设定，随时在变，交易时建议两边都看一下。`<br>否则：`最近一次快照（{d.time}，UTC）中，⟦r.buyBest 非空 ▸ {d.ex} 有买入广告，最低 {r.buyBest}，MEXC 没有 ‖ h.buyBest 非空 ▸ MEXC 有买入广告，最低 {h.buyBest}，{d.ex} 没有 ‖ 其他 ▸ 两个平台都没有买入广告⟧。` |
| `{d.ex} 和 MEXC 各有多少条 {d.fiat} P2P 广告？` | `快照统计到 {d.ex} 有 {r.ads} 条 USDT/{d.fiat} 广告（买入 {r.buyAds} 条，卖出 {r.sellAds} 条），MEXC 有 {h.ads} 条（买入 {h.buyAds} 条，卖出 {h.sellAds} 条），可成交数量分别为 {r.totalAvail} 和 {h.totalAvail} USDT。` |
| `{d.ex} 和 MEXC 的 {d.fiat} P2P 支持哪些支付方式？` | `{d.ex} 的广告方支持 {r.payCount} 种支付方式⟦r.payTop 非空数组 ▸ （最常见的是 {list(r.payTop)}）⟧，MEXC 的广告方支持 {h.payCount} 种⟦h.payTop 非空数组 ▸ （最常见的是 {list(h.payTop)}）⟧，其中 {d.sharedPay} 种两边都有。` |
| `这个对比是怎么做的？` | `两边的订单簿在大致相同的时间（{d.time}，UTC）从各自交易所的公开 P2P 页面读取，交易资产均为 USDT。只统计前几页的广告。价格为广告方报价，未计入手续费。` |
| `P2P 交易安全吗？` | `两个平台都会把出售的加密货币托管起来，直到卖方确认收款才放行。请只通过订单中显示的方式付款，未付款前不要点击“已付款”，并始终在平台内沟通。` |

#### B.3.8 `pair.shared`

| 键 | 文字 |
| --- | --- |
| `tag(o)` | `{o} 同步广告` |
| `tagTitle(o)` | `同一条广告（相同广告方、相同价格）也挂在 {o} P2P` |
| `depth(o)` | `同时挂在 {o} 的广告（占已读取广告）` |
| `own` | `自有广告` |

**`note(d, s)`**
`本次快照读取的 {s.total} 条 {d.ex} 广告中，⟦s.count = s.total ▸ 全部 ‖ 其他 ▸ 有 {s.count} 条⟧同时挂在 {s.name} P2P，广告方和价格相同⟦s.count = s.total ▸ ‖ 其他 ▸ ，列表中已标注“{s.name} 同步广告”⟧。两家交易所在 {d.asset}/{d.fiat} 上展示的是同一批 P2P 广告，因此本页的 {d.ex} 订单簿与 {s.name} 的大部分相同，并不是一个独立的市场。`

**`analysis(d, s)`**
`共享广告：本次快照的 {s.total} 条 {d.ex} 广告中，有 {s.count} 条同时挂在 {s.name} P2P，广告方和价格相同。展示同一批广告的交易所，用户面对的是同一批广告方，所以这里统计的 {d.ex} 深度并不是在 {s.name} 之外额外多出来的流动性：在其中一家成交的订单，会减少另一家的可成交数量。这些广告仍计入 {d.ex} 的数字，因为 {d.ex} 的用户确实可以下单。{d.ex} 与 {s.name} 的差别在广告之外：账户与身份认证要求、平台对自己用户设定的限额、可以绑定的支付方式，以及发生纠纷时的处理方式。如果你已经看过 {s.name} 与 MEXC 的 {d.fiat} 对比，{d.ex} 的价格和数量对比结果会与之相近。`
⟦s.counted ▸ `相比之下，MEXC 的广告由广告方直接发布在 MEXC 自己的 P2P 市场，本页的 MEXC 深度是不依赖其他交易所的独立流动性。本次对比把这一点记为 MEXC 的优势：依靠别家广告的市场，一旦合作安排变化就没有自己的深度可用，它的用户还要和广告来源交易所的用户争抢同一批广告。`⟧

**`faq(d, s)`**
问：`为什么 {d.ex} 和 {s.name} 的 {d.fiat} P2P 广告是一样的？`
答：`本次快照的 {s.total} 条 {d.ex} 广告中，有 {s.count} 条同时挂在 {s.name} P2P，广告方和价格相同，说明两家交易所在这个市场展示的是同一批 P2P 广告。这类广告在任一家都可以下单；账户要求、限额和纠纷处理以你下单的那家交易所为准。⟦s.counted ▸ MEXC 的 {d.fiat} 广告发布在 MEXC 自己的 P2P 市场。⟧`

**`method(d, s)`**
`标注“{s.name} 同步广告”的广告，是在同一次快照中在 {s.name} P2P 上找到了相同广告方、相同价格的广告，或者 {d.ex} 自己标明来自 {s.name}。这些广告计入 {d.ex} 的数字，因为 {d.ex} 的用户可以下单。⟦s.counted ▸ 由于已读取的 {d.ex} 广告多数属于这种情况，“独立流动性”作为一项指标记为 MEXC 占优。⟧`

中文里的引号是弯引号 `“` `”`（U+201C、U+201D）。
