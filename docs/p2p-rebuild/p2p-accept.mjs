#!/usr/bin/env node
// Acceptance check for the P2P pages. No dependencies; needs Node 20 or newer.
//
//   node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000            compare a running site with expected/
//   node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000 --empty    check the "no P2P data" behaviour instead
//   node docs/p2p-rebuild/p2p-accept.mjs http://localhost:3000 --remote   same pages, site reading the fixture through P2P_DATA_URL
//
// The site must be running on the fixture snapshot (see TASK.md, section 13): data/p2p copied from
// docs/p2p-rebuild/fixtures/p2p, no P2P_DATA_* variables, no NEXT_PUBLIC_* variables.
// Exit code 0 = everything matches; 1 = at least one difference (each one is printed).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:\/\//.test(a)) || 'http://localhost:3000').replace(/\/$/, '');
const record = args.includes('--record');
const emptyMode = args.includes('--empty');
const remoteMode = args.includes('--remote');
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'expected');

const LANGS = [['en', ''], ['zh-CN', '/zh-CN']];
const PAGES = [
  '/p2p',
  '/p2p/binance', '/p2p/okx', '/p2p/bitget', '/p2p/toobit', '/p2p/mexc', '/p2p/coinbase-exchange', '/p2p/gate', '/p2p/deepcoin',
  '/p2p/okx/cad', '/p2p/binance/cad', '/p2p/binance/eur', '/p2p/bitget/eur', '/p2p/toobit/eur', '/p2p/okx/eur',
  '/p2p/mexc/cad', '/p2p/mexc/eur', '/p2p/mexc/ngn',
];
const NOT_FOUND = ['/p2p/nope', '/p2p/bad_slug', '/p2p/binance/brl', '/p2p/binance/xxx', '/p2p/mexc/brl', '/p2p/coinbase-exchange/cad', '/p2p/okx/ngn', '/p2p/okx/cad/extra'];
const REDIRECTS = [['/p2p/OKX/CAD', '/p2p/okx/cad'], ['/p2p/Binance', '/p2p/binance'], ['/zh-CN/p2p/OKX/CAD', '/zh-CN/p2p/okx/cad'], ['/en/p2p/okx/cad', '/p2p/okx/cad']];

let failures = 0;
let warnings = 0;
const fail = (where, msg) => { failures++; console.log(`FAIL  ${where}\n      ${msg}`); };
const warn = (where, msg) => { warnings++; console.log(`warn  ${where}\n      ${msg}`); };

const get = (p, opts = {}) => fetch(base + p, { redirect: 'manual', ...opts });
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1].toLowerCase(), decode(m[2])]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => attrs(m[0]));
/** Visible text: scripts, styles and comments dropped, every tag turned into a space, white space collapsed. */
const text = (html) => decode(html
  .replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const inner = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*)</${name}>`, 'i'))?.[1] ?? '';

function summarise(html, origin) {
  const o = (s) => (typeof s === 'string' ? s.split(origin).join('{ORIGIN}') : s);
  const deep = (v) => (Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : o(v));
  const main = inner(html, 'main');
  const links = tags(html, 'link');
  const metas = tags(html, 'meta');
  const meta = (key, val) => metas.find((m) => m[key] === val)?.content ?? null;
  const ld = [...main.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => deep(JSON.parse(m[1])));
  return {
    title: decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? ''),
    description: meta('name', 'description'),
    canonical: o(links.find((l) => l.rel === 'canonical')?.href ?? null),
    hreflang: Object.fromEntries(links.filter((l) => l.rel === 'alternate' && l.hreflang).map((l) => [l.hreflang, o(l.href)]).sort()),
    ogTitle: meta('property', 'og:title'),
    ogDescription: meta('property', 'og:description'),
    ogUrl: o(meta('property', 'og:url')),
    h1: [...main.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1])),
    h2: [...main.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => text(m[1])),
    links: tags(main, 'a').map((a) => a.href).filter(Boolean),
    text: text(main),
    jsonLd: ld,
  };
}

/** First difference between two JSON values, as "path: expected … got …"; null when equal. Object key order is ignored. */
function diff(exp, got, at = '') {
  if (typeof exp === 'string' && typeof got === 'string') {
    if (exp === got) return null;
    let i = 0;
    while (i < exp.length && exp[i] === got[i]) i++;
    const cut = (s) => JSON.stringify(s.slice(Math.max(0, i - 60), i + 100));
    return `${at || 'value'} differs at character ${i}\n      expected: …${cut(exp)}\n      got:      …${cut(got)}`;
  }
  if (Array.isArray(exp) && Array.isArray(got)) {
    for (let i = 0; i < Math.max(exp.length, got.length); i++) {
      if (i >= exp.length) return `${at}[${i}]: unexpected extra item ${JSON.stringify(got[i]).slice(0, 160)}`;
      if (i >= got.length) return `${at}[${i}]: missing item ${JSON.stringify(exp[i]).slice(0, 160)}`;
      const d = diff(exp[i], got[i], `${at}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  if (exp && got && typeof exp === 'object' && typeof got === 'object' && !Array.isArray(exp) && !Array.isArray(got)) {
    for (const k of new Set([...Object.keys(exp), ...Object.keys(got)])) {
      if (!(k in got)) return `${at}.${k}: missing (expected ${JSON.stringify(exp[k]).slice(0, 160)})`;
      if (!(k in exp)) return `${at}.${k}: unexpected (got ${JSON.stringify(got[k]).slice(0, 160)})`;
      const d = diff(exp[k], got[k], `${at}.${k}`);
      if (d) return d;
    }
    return null;
  }
  return exp === got ? null : `${at}: expected ${JSON.stringify(exp)}, got ${JSON.stringify(got)}`;
}

const fileOf = (lang, p) => path.join(dir, lang, `${p.slice(1).replace(/\//g, '_')}.json`);

async function pages() {
  for (const [lang, prefix] of LANGS) {
    for (const p of PAGES) {
      const where = `${prefix}${p}`;
      const res = await get(where);
      if (res.status !== 200) { fail(where, `HTTP ${res.status}, expected 200`); continue; }
      const got = summarise(await res.text(), base);
      if (record) { fs.mkdirSync(path.dirname(fileOf(lang, p)), { recursive: true }); fs.writeFileSync(fileOf(lang, p), `${JSON.stringify(got, null, 1)}\n`); continue; }
      const exp = JSON.parse(fs.readFileSync(fileOf(lang, p), 'utf8'));
      for (const k of ['title', 'description', 'canonical', 'hreflang', 'ogTitle', 'ogDescription', 'ogUrl', 'h1', 'h2', 'links', 'jsonLd']) {
        const d = diff(exp[k], got[k], k);
        if (d) fail(where, d);
      }
      const squeeze = (s) => s.replace(/\s+/g, '');
      const hard = diff(squeeze(exp.text), squeeze(got.text), 'page text (white space ignored)');
      if (hard) fail(where, hard);
      else { const soft = diff(exp.text, got.text, 'page text (spacing only)'); if (soft) warn(where, soft); }
    }
  }
}

async function chrome() {
  for (const [lang, prefix] of LANGS) {
    // /p2p is used rather than the home page: it does not need the MEXC market API.
    const html = await (await get(`${prefix}/p2p`)).text();
    const nav = tags(inner(html, 'header'), 'a').map((a) => a.href);
    if (!nav.includes(`${prefix}/p2p`)) fail(`${prefix}/p2p header`, `no navigation link to ${prefix}/p2p`);
    const footer = html.match(/<footer\b[\s\S]*<\/footer>/i)?.[0] ?? '';
    const want = [`${prefix}/p2p`, `${prefix}/p2p/binance`, `${prefix}/p2p/okx`, `${prefix}/p2p/bitget`, `${prefix}/p2p/toobit`];
    const have = tags(footer, 'a').map((a) => a.href).filter((h) => h.includes('/p2p'));
    const d = diff(want, have, 'footer P2P links');
    if (d) fail(`${prefix}/p2p footer`, d);
  }
}

async function routing() {
  for (const p of NOT_FOUND) for (const [, prefix] of LANGS) {
    const res = await get(prefix + p);
    if (res.status !== 404) fail(prefix + p, `HTTP ${res.status}, expected 404`);
  }
  for (const [from, to] of REDIRECTS) {
    const res = await get(from);
    const loc = res.headers.get('location') ?? '';
    const target = loc.startsWith('http') ? new URL(loc).pathname : loc;
    if (res.status !== 308 || target !== to) fail(from, `expected a 308 redirect to ${to}, got HTTP ${res.status} ${loc}`);
  }
}

async function status() {
  const res = await get('/api/p2p-status');
  if (res.status !== 200) return fail('/api/p2p-status', `HTTP ${res.status}`);
  const j = await res.json();
  const common = { repoConfigured: false, tokenConfigured: false, branch: 'p2p-data' };
  const exp = remoteMode ? { source: 'url', ...common, manifest: 'found', httpStatus: 200, generatedAt: '2026-12-01T12:00:00.000Z' }
    : { source: 'bundled', ...common, manifest: emptyMode ? 'missing' : 'found' };
  const d = diff(exp, j, 'body');
  if (d) fail('/api/p2p-status', d);
  if (!/no-store/.test(res.headers.get('cache-control') ?? '')) fail('/api/p2p-status', 'Cache-Control must contain no-store');
  if (!/noindex/.test(res.headers.get('x-robots-tag') ?? '')) fail('/api/p2p-status', 'X-Robots-Tag must contain noindex');
}

async function sitemap() {
  const res = await get('/sitemap.xml');
  if (res.status !== 200) return fail('/sitemap.xml', `HTTP ${res.status}`);
  const xml = await res.text();
  const locs = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]).replace(/^https?:\/\/[^/]+/, '') || '/'));
  if (emptyMode) {
    const p2p = [...locs].filter((l) => /(^|\/)p2p(\/|$)/.test(l));
    if (p2p.length) fail('/sitemap.xml', `lists P2P URLs although there is no P2P data: ${p2p.slice(0, 3).join(', ')}`);
    return;
  }
  for (const [, prefix] of LANGS) {
    for (const p of PAGES) if (!locs.has(prefix + p)) fail('/sitemap.xml', `missing ${prefix + p}`);
    for (const p of ['/p2p/binance/brl', '/p2p/coinbase-exchange/cad', '/p2p/bad_slug']) if (locs.has(prefix + p)) fail('/sitemap.xml', `must not list ${prefix + p}`);
  }
  const entry = (p) => xml.match(new RegExp(`<url>\\s*<loc>[^<]*${p.replace(/[/-]/g, '\\$&')}</loc>[\\s\\S]*?</url>`))?.[0] ?? '';
  const expect = [['/p2p', '0.8', '2026-12-01T12:00:00.000Z'], ['/p2p/okx', '0.7', '2026-12-01T12:00:00.000Z'], ['/p2p/coinbase-exchange', '0.3', '2026-12-01T12:00:00.000Z'], ['/p2p/okx/cad', '0.6', '2026-12-01T11:42:30.000Z'], ['/p2p/mexc/ngn', '0.6', '2026-12-01T11:48:00.000Z']];
  for (const [p, priority, lastmod] of expect) {
    const e = entry(p);
    if (!e.includes(`<priority>${priority}</priority>`)) fail('/sitemap.xml', `${p}: priority must be ${priority}`);
    if (!e.includes(`<lastmod>${lastmod}</lastmod>`)) fail('/sitemap.xml', `${p}: lastmod must be ${lastmod}`);
    if (!e.includes('<changefreq>daily</changefreq>')) fail('/sitemap.xml', `${p}: changefreq must be daily`);
  }
}

async function empty() {
  for (const [, prefix] of LANGS) {
    for (const p of ['/p2p', '/p2p/mexc', '/p2p/okx/cad']) {
      const res = await get(prefix + p);
      if (res.status !== 404) fail(prefix + p, `HTTP ${res.status}, expected 404 when there is no P2P data`);
    }
    const html = await (await get(`${prefix}/p2p`)).text();
    const hrefs = [...tags(inner(html, 'header'), 'a'), ...tags(html.match(/<footer\b[\s\S]*<\/footer>/i)?.[0] ?? '', 'a')].map((a) => a.href ?? '');
    const p2p = hrefs.filter((h) => /(^|\/)p2p(\/|$)/.test(h));
    if (p2p.length) fail(`${prefix}/p2p (404 page)`, `header or footer links to P2P although there is no data: ${p2p[0]}`);
  }
}

try {
  if (emptyMode) { await empty(); await status(); await sitemap(); }
  else { await pages(); if (!record) { await chrome(); await routing(); await status(); await sitemap(); } }
} catch (e) {
  fail('run', `${e.message}. Is the site running at ${base}?`);
}
if (record) console.log(`Recorded ${PAGES.length * LANGS.length} pages into ${dir}`);
else console.log(failures ? `\n${failures} failure(s), ${warnings} warning(s)` : `\nAll checks passed${warnings ? ` (${warnings} spacing warning(s))` : ''}.`);
process.exit(failures ? 1 : 0);
