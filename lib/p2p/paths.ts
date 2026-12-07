export const P2P_ROOT = '/p2p';
export const HOME_EXCHANGE = 'mexc';

export function p2pExchangePath(exchange: string) {
  return `/p2p/${exchange}`;
}

export function p2pPairPath(exchange: string, fiat: string) {
  return `/p2p/${exchange}/${fiat.toLowerCase()}`;
}
