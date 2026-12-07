import type { Metadata } from 'next';
import { P2pHub, p2pHubMetadata } from '@/components/P2pHubs';
import type { Locale } from '@/lib/i18n/config';

export const revalidate = 600;

type Props = PageProps<'/[lang]/p2p'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  return p2pHubMetadata(lang);
}

export default async function Page({ params }: Props) {
  const lang = (await params).lang as Locale;
  return <P2pHub lang={lang} />;
}
