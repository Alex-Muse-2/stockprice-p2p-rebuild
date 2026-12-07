import type { Metadata } from 'next';
import { P2pPair, p2pPairMetadata } from '@/components/P2pPair';
import type { Locale } from '@/lib/i18n/config';

export const revalidate = 600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

type Props = PageProps<'/[lang]/p2p/[exchange]/[fiat]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, exchange, fiat } = await params;
  return p2pPairMetadata(lang as Locale, exchange, fiat);
}

export default async function Page({ params }: Props) {
  const { lang, exchange, fiat } = await params;
  return <P2pPair lang={lang as Locale} exchange={exchange} fiat={fiat} />;
}
