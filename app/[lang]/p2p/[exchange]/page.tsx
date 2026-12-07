import type { Metadata } from 'next';
import { P2pExchangePage, p2pExchangeMetadata } from '@/components/P2pHubs';
import type { Locale } from '@/lib/i18n/config';

export const revalidate = 600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

type Props = PageProps<'/[lang]/p2p/[exchange]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, exchange } = await params;
  return p2pExchangeMetadata(lang as Locale, exchange);
}

export default async function Page({ params }: Props) {
  const { lang, exchange } = await params;
  return <P2pExchangePage lang={lang as Locale} slug={exchange} />;
}
