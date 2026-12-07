import p2pEn from '@/lib/i18n/p2p.en';

const en = {
  meta: {
    homeTitle: (site: string) => `P2P Market Data | ${site}`,
    homeDesc: 'Snapshots of public P2P merchant ads, compared market by market.',
  },
  nav: {
    home: 'Home', signUp: 'Sign Up', menu: 'Menu', skip: 'Skip to content',
  },
  home: {
    h1: 'P2P market data',
    lead: 'Snapshots of public P2P merchant ads, compared market by market.',
  },
  footer: {
    about: (site: string) => `${site} shows snapshots of public market data for informational purposes.`,
    explore: 'Explore',
    risk: 'Risk warning: trading crypto assets involves significant risk. Prices shown are snapshots and may differ from the live market. Not investment advice.',
    rights: (y: number, site: string) => `© ${y} ${site}`,
  },
  p2p: p2pEn,
  notFound: { title: 'Page not found', text: 'We couldn’t find that page.', back: 'Back to the home page' },
};

export type Dict = typeof en;
export default en;
