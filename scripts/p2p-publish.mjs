#!/usr/bin/env node
// Publishes a P2P snapshot to the data branch the site reads at runtime (see lib/p2p/data.ts).
//
//   node scripts/p2p-publish.mjs [dir]            validate dir (default data/p2p), build the snapshot, push it
//   node scripts/p2p-publish.mjs [dir] --dry-run  validate and build only; prints the output folder
//
// Options: --branch=p2p-data  --remote=<git url> (default: this repo's origin)  --out=<folder>
//
// The branch holds one commit that is replaced on every publish (force push), so snapshots do not pile up
// in the repository history. It contains only data and is never deployed (vercel.json disables it).
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const src = path.resolve(args.find((a) => !a.startsWith('--')) || 'data/p2p');
const dryRun = args.includes('--dry-run');
const branch = flag('branch') || 'p2p-data';
if (!/^p2p-data[\w-]*$/.test(branch)) { console.error('Refusing to publish: the branch name must start with "p2p-data".'); process.exit(1); }

// 1. Validate
const here = path.dirname(fileURLToPath(import.meta.url));
const check = spawnSync(process.execPath, [path.join(here, 'validate-p2p.mjs'), src], { stdio: 'inherit' });
if (check.status !== 0) { console.error('Snapshot failed validation: nothing was published.'); process.exit(1); }

// 2. Build
const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
const out = path.resolve(flag('out') || fs.mkdtempSync(path.join(os.tmpdir(), 'p2p-publish-')));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'books'), { recursive: true });
const exchanges = read('exchanges.json').exchanges;
const fiats = read('fiats.json').fiats;
const known = new Set(fiats.map((f) => f.code));
const markets = {};
const prices = {}; // fiat -> every ad price collected, across exchanges and both sides
let books = 0;
for (const e of exchanges) {
  const dir = path.join(src, 'books', e.slug);
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    const code = file.replace(/\.json$/, '');
    if (!known.has(code)) continue;
    const b = read(`books/${e.slug}/${file}`);
    if (b.supported === false) continue;
    fs.mkdirSync(path.join(out, 'books', e.slug), { recursive: true });
    fs.writeFileSync(path.join(out, 'books', e.slug, file), JSON.stringify(b));
    (markets[e.slug] ??= {})[code] = b.capturedAt;
    for (const a of [...(b.buy ?? []), ...(b.sell ?? [])]) if (a.price > 0) (prices[code] ??= []).push(a.price);
    books++;
  }
}
const mexc = Object.keys(markets.mexc ?? {}).length;
if (!mexc) { console.error('Refusing to publish: the snapshot has no MEXC books, so the site could not build any page.'); process.exit(1); }
const generatedAt = new Date().toISOString();
// Reference price per fiat: the median of all collected ads. The site uses it to recognise ads that are too good to count.
const refs = Object.fromEntries(Object.entries(prices).map(([c, v]) => { v.sort((x, y) => x - y); return [c, v[v.length >> 1]]; }));
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ generatedAt, exchanges, fiats, markets, refs }));
if (fs.existsSync(path.join(src, 'report.json'))) fs.copyFileSync(path.join(src, 'report.json'), path.join(out, 'report.json')); // the crawler's run report, for troubleshooting
fs.writeFileSync(path.join(out, 'vercel.json'), `${JSON.stringify({ git: { deploymentEnabled: false } }, null, 2)}\n`);
fs.writeFileSync(path.join(out, 'README.md'), `P2P snapshot data, published by scripts/p2p-publish.mjs. Do not edit by hand.\n\nGenerated: ${generatedAt}\n`);
console.log(`Built snapshot ${generatedAt}: ${exchanges.length} exchanges, ${fiats.length} fiats, ${books} books (${mexc} MEXC markets) -> ${out}`);
if (dryRun) { console.log('Dry run: not pushed.'); process.exit(0); }

// 3. Push as the single commit of the data branch
const git = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
const remote = flag('remote') || git(process.cwd(), 'remote', 'get-url', 'origin');
git(out, 'init', '-q', '-b', branch);
git(out, 'add', '-A');
git(out, '-c', 'user.name=p2p-publish', '-c', 'user.email=p2p-publish@users.noreply.github.com', 'commit', '-q', '-m', `P2P snapshot ${generatedAt}`);
git(out, 'push', '-q', '--force', remote, `${branch}:${branch}`);
console.log(`Published to ${branch}. The site picks it up within about 10 minutes.`);
