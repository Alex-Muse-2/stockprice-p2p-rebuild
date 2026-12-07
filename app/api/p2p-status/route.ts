import { p2pSourceStatus } from '@/lib/p2p/data';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await p2pSourceStatus(), {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });
}
