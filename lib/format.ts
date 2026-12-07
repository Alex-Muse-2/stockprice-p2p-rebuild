import type { Locale } from '@/lib/i18n/config';

const nf = new Map<string, Intl.NumberFormat>();
function fmt(lang: Locale, opts: Intl.NumberFormatOptions) {
  const key = lang + JSON.stringify(opts);
  let f = nf.get(key);
  if (!f) nf.set(key, (f = new Intl.NumberFormat(lang, opts)));
  return f;
}

const DASH = '—';
const ok = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

export function priceDigits(v: number) {
  const a = Math.abs(v);
  return a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
}

/** $149.20 */
export function fmtUsd(v: number | null | undefined, lang: Locale, digits?: number) {
  if (!ok(v)) return DASH;
  const d = digits ?? priceDigits(v);
  return fmt(lang, { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
}

/** $3.62T / US$3.62万亿 */
export function fmtUsdCompact(v: number | null | undefined, lang: Locale, currency = 'USD') {
  if (!ok(v)) return DASH;
  return fmt(lang, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 2 }).format(v);
}

export function fmtCompact(v: number | null | undefined, lang: Locale) {
  if (!ok(v)) return DASH;
  return fmt(lang, { notation: 'compact', maximumFractionDigits: 2 }).format(v);
}

export function fmtNum(v: number | null | undefined, lang: Locale, digits = 2) {
  if (!ok(v)) return DASH;
  return fmt(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}

/** fraction -> "+4.50%" */
export function fmtPct(v: number | null | undefined, lang: Locale, signed = true) {
  if (!ok(v)) return DASH;
  return fmt(lang, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: signed ? 'exceptZero' : 'auto' }).format(v);
}

export function fmtDate(v: string | number | Date, lang: Locale, withTime = false) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return DASH;
  return new Intl.DateTimeFormat(lang, {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' } : {}),
  }).format(d);
}

export function trend(v: number | null | undefined): 'up' | 'down' | 'flat' {
  if (!ok(v) || v === 0) return 'flat';
  return v > 0 ? 'up' : 'down';
}

export const isNum = ok;
