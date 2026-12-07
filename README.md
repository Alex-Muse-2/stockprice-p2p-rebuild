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

## SEO 要点

- 每个页面只有一个规范地址：英文无前缀，`/en/...` 308 跳转到无前缀地址；中文在 `/zh-CN/...`。
- 元数据统一由 `lib/seo.ts` 的 `pageMetadata()` 生成（canonical、hreflang、Open Graph）。
- 结构化数据统一用 `graph()` 组装、`jsonLd()` 输出。
