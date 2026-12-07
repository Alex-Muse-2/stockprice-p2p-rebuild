import type { Locale } from './config';
import en, { type Dict } from './en';
import zh from './zh-CN';

const DICTS: Record<Locale, Dict> = { en, 'zh-CN': zh };

export function getDict(lang: Locale): Dict {
  return DICTS[lang];
}

export type { Dict };
