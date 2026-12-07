import type { MetadataRoute } from 'next';
import { HREFLANG, LOCALES, localePath } from '@/lib/i18n/config';
import { getP2pStoreSafe, p2pPairFiats } from '@/lib/p2p/data';
import { P2P_ROOT, p2pExchangePath, p2pPairPath } from '@/lib/p2p/paths';
import { abs } from '@/lib/seo';

export const revalidate = 3600;

function entry(path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'], lastModified: Date) {
  const languages: Record<string, string> = Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], abs(localePath(l, path))]));
  languages['x-default'] = abs(localePath('en', path));
  return LOCALES.map((l) => ({ url: abs(localePath(l, path)), lastModified, changeFrequency, priority, alternates: { languages } }));
}

async function p2pEntries(): Promise<MetadataRoute.Sitemap> {
  const store = await getP2pStoreSafe();
  if (!store) return [];
  const lastModified = new Date(store.generatedAt);
  const out: MetadataRoute.Sitemap = [...entry(P2P_ROOT, 0.8, 'daily', lastModified)];
  for (const e of store.exchanges) {
    const fiats = e.slug === 'mexc' ? store.fiatsOf('mexc') : p2pPairFiats(store, e.slug);
    out.push(...entry(p2pExchangePath(e.slug), fiats.length > 0 ? 0.7 : 0.3, 'daily', lastModified));
    for (const f of fiats) {
      out.push(...entry(p2pPairPath(e.slug, f), 0.6, 'daily', new Date(store.capturedAt(e.slug, f) ?? store.generatedAt)));
    }
  }
  return out;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  return [
    ...entry('/', 1, 'hourly', now),
    ...(await p2pEntries()),
  ];
}
