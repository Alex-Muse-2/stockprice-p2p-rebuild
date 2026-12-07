import type { Comparison } from '@/lib/p2p/metrics';

/** One exchange's data in a comparison, already formatted. null = not in the snapshot. */
export interface P2pSideText {
  name: string;
  ads: number;
  buyAds: number;
  sellAds: number;
  merchants: number;
  outliers: number;
  buyBest: string | null;
  sellBest: string | null;
  buyVwap: string | null;
  sellVwap: string | null;
  buyAvail: string;
  sellAvail: string;
  totalAvail: string;
  buyNear: string;
  sellNear: string;
  spread: string | null;
  minLimit: string | null;
  maxLimit: string | null;
  payCount: number;
  payTop: string[];
  completion: string | null;
}

export interface P2pCopy {
  ex: string;
  fiat: string;
  fiatName: string;
  asset: string;
  time: string;
  refPrice: string | null;
  home: P2pSideText;
  rival: P2pSideText;
  cmp: Comparison;
  buyGap: string | null;
  sellGap: string | null;
  liqRatio: string | null;
  buyBasis: 'vwap' | 'best';
  sellBasis: 'vwap' | 'best';
  buyVwapGap: string | null;
  sellVwapGap: string | null;
  sharedPay: number;
  shared: { name: string; count: number; total: number; counted: boolean } | null;
}
