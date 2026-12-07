import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/config';

const SIZE = { width: 1200, height: 630 };

/** 1200x630 social card (Latin text only: the bundled OG font has no CJK glyphs). */
export function card(kicker: string, title: string) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'linear-gradient(135deg, #000 0%, #0b1530 100%)', color: '#fff', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 32, fontWeight: 700 }}>
          <div style={{ width: 48, height: 48, borderRadius: 14, background: '#0057FF', display: 'flex' }} />
          {SITE_NAME}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 40, color: '#a6abb5' }}>{kicker}</div>
          <div style={{ fontSize: 92, fontWeight: 800 }}>{title}</div>
        </div>
        <div style={{ fontSize: 26, color: '#848e9c' }}>{SITE_NAME}</div>
      </div>
    ),
    { ...SIZE, headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' } },
  );
}
