import { MEXC_INVITE_CODE, MEXC_WEB } from '@/lib/config';
import type { Locale } from '@/lib/i18n/config';

const MEXC_LANG: Record<Locale, string> = { en: '', 'zh-CN': '/zh-CN' };

function withRef(url: string) {
  return MEXC_INVITE_CODE ? `${url}${url.includes('?') ? '&' : '?'}inviteCode=${encodeURIComponent(MEXC_INVITE_CODE)}` : url;
}
/** Links to MEXC, localised and carrying the invite code when one is configured. */
export const mexcLinks = {
  register: (lang: Locale) => withRef(`${MEXC_WEB}${MEXC_LANG[lang]}/register`),
  p2p: (lang: Locale) => withRef(`${MEXC_WEB}${MEXC_LANG[lang]}/buy-crypto/p2p`),
};
