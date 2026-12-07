import type { MetadataRoute } from 'next';
import { HREFLANG, LOCALES, localePath } from '@/lib/i18n/config';
import { abs } from '@/lib/seo';

export const revalidate = 3600;

function entry(path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'], lastModified: Date) {
  const languages: Record<string, string> = Object.fromEntries(LOCALES.map((l) => [HREFLANG[l], abs(localePath(l, path))]));
  languages['x-default'] = abs(localePath('en', path));
  return LOCALES.map((l) => ({ url: abs(localePath(l, path)), lastModified, changeFrequency, priority, alternates: { languages } }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  return [
    ...entry('/', 1, 'hourly', now),
  ];
}
