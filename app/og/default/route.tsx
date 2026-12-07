import { card } from '@/lib/og';

export const revalidate = 86400;

export function GET() {
  return card('Snapshots of public merchant ads', 'P2P Market Data');
}
