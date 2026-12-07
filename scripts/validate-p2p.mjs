#!/usr/bin/env node
// Checks data/p2p against the format described in docs/p2p-data-brief.md.
// Usage: node scripts/validate-p2p.mjs [dir]   (default: data/p2p). Exits 1 when a file would be rejected by the site.
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2] || 'data/p2p';
const errors = [];
const warns = [];
const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { errors.push(`${f}: ${e.message}`); return null; } };
const isIso = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s));

const ex = read('exchanges.json');
const slugs = new Set();
if (ex) {
  if (!isIso(ex.updatedAt)) errors.push('exchanges.json: updatedAt must be an ISO time');
  if (!Array.isArray(ex.exchanges) || !ex.exchanges.length) errors.push('exchanges.json: exchanges[] is empty');
  for (const e of ex.exchanges ?? []) {
    if (!/^[a-z0-9][a-z0-9-]{0,48}$/.test(e.slug ?? '')) errors.push(`exchanges.json: bad slug "${e.slug}"`);
    if (!e.name || !Number.isFinite(e.rank)) errors.push(`exchanges.json: ${e.slug}: name and rank are required`);
    if (![true, false, null].includes(e.p2p)) errors.push(`exchanges.json: ${e.slug}: p2p must be true, false or null`);
    if (slugs.has(e.slug)) errors.push(`exchanges.json: duplicate slug ${e.slug}`);
    slugs.add(e.slug);
  }
  if (!slugs.has('mexc')) errors.push('exchanges.json: MEXC (slug "mexc") must be in the list');
}
const fi = read('fiats.json');
const fiats = new Set();
if (fi) {
  for (const f of fi.fiats ?? []) { if (!/^[A-Z]{3,5}$/.test(f.code ?? '')) errors.push(`fiats.json: bad code "${f.code}"`); fiats.add(f.code); }
  if (!fiats.size) errors.push('fiats.json: fiats[] is empty');
}

let books = 0;
let ads = 0;
const booksDir = path.join(dir, 'books');
for (const slug of fs.existsSync(booksDir) ? fs.readdirSync(booksDir) : []) {
  if (!slugs.has(slug)) errors.push(`books/${slug}: not a slug from exchanges.json`);
  for (const file of fs.readdirSync(path.join(booksDir, slug))) {
    const rel = `books/${slug}/${file}`;
    const code = file.replace(/\.json$/, '');
    if (!fiats.has(code)) { errors.push(`${rel}: file name must be an upper-case fiat code from fiats.json`); continue; }
    const b = read(rel);
    if (!b) continue;
    books++;
    if (!isIso(b.capturedAt)) errors.push(`${rel}: capturedAt must be an ISO time`);
    if (b.supported === false) continue;
    for (const side of ['buy', 'sell']) {
      if (!Array.isArray(b[side])) { errors.push(`${rel}: ${side} must be an array`); continue; }
      b[side].forEach((a, i) => {
        const at = `${rel}: ${side}[${i}]`;
        if (!(a.price > 0)) errors.push(`${at}: price must be > 0`);
        if (!(a.available >= 0)) errors.push(`${at}: available must be a number (USDT)`);
        if (!(a.min >= 0) || !(a.max >= a.min)) errors.push(`${at}: min/max must be numbers in fiat with max >= min`);
        if (!Array.isArray(a.payments)) errors.push(`${at}: payments must be an array of names`);
        if (a.completionRate != null && !(a.completionRate >= 0 && a.completionRate <= 1)) errors.push(`${at}: completionRate must be between 0 and 1`);
        if (a.shared != null && !/^[a-z0-9][a-z0-9-]{0,48}$/.test(a.shared)) errors.push(`${at}: shared must be an exchange slug`);
        if (!a.merchant) warns.push(`${at}: merchant name is empty`);
        ads++;
      });
      const prices = b[side].map((a) => a.price);
      const sorted = [...prices].sort((x, y) => (side === 'buy' ? x - y : y - x));
      if (prices.join() !== sorted.join()) warns.push(`${rel}: ${side} is not sorted best price first (the site re-sorts it)`);
    }
  }
}
for (const code of fiats) if (!fs.existsSync(path.join(booksDir, 'mexc', `${code}.json`))) warns.push(`books/mexc/${code}.json is missing: no page can be built for ${code}`);

console.log(`${slugs.size} exchanges, ${fiats.size} fiats, ${books} books, ${ads} ads`);
for (const w of warns.slice(0, 40)) console.log(`warning: ${w}`);
if (warns.length > 40) console.log(`… and ${warns.length - 40} more warnings`);
for (const e of errors.slice(0, 60)) console.error(`error: ${e}`);
if (errors.length) { console.error(`${errors.length} error(s)`); process.exit(1); }
console.log('OK');
