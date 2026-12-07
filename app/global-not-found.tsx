import type { Metadata } from 'next';
import './globals.css';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import NotFound from '@/app/[lang]/not-found';
import { SITE_NAME } from '@/lib/config';

export const metadata: Metadata = { title: `404 | ${SITE_NAME}`, robots: { index: false, follow: true } };

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <Header lang="en" />
        <main id="main"><NotFound /></main>
        <Footer lang="en" />
      </body>
    </html>
  );
}
