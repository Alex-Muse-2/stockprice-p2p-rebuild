import Link from 'next/link';
import { SITE_NAME } from '@/lib/config';

export function SiteMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0057FF" />
      <path d="M6 21.5l6-6 4.5 4.5L26 10.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="26" cy="10.5" r="2.2" fill="#fff" />
    </svg>
  );
}

export function Logo({ href, className = 'logo' }: { href: string; className?: string }) {
  return (
    <Link href={href} className={className} aria-label={SITE_NAME}>
      <SiteMark />
      <span>{SITE_NAME}</span>
    </Link>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="crumbs">
        {items.map((it, i) =>
          it.href && i < items.length - 1 ? (
            <li key={i}><Link href={it.href}>{it.name}</Link></li>
          ) : (
            <li key={i} aria-current="page">{it.name}</li>
          ),
        )}
      </ol>
    </nav>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((f, i) => (
        <details key={i} open={i === 0}>
          <summary><h3 className="h3" style={{ display: 'inline', fontSize: 15 }}>{f.q}</h3></summary>
          <p className="answer">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
