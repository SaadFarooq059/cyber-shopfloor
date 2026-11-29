'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useCompany } from '@/components/providers/ContentProvider';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

// Motion and sound settings load only when opened, to keep every page's first load small.
const MotionPanel = dynamic(() => import('./MotionPanel'), { ssr: false });

const LINKS = [
  { href: '/company/', label: 'Factory' },
  { href: '/my-company/', label: 'Your company' },
  { href: '/awareness/', label: 'A · Awareness' },
  { href: '/essentials/', label: 'B · Cyber Essentials' },
  { href: '/plus/', label: 'C · CE Plus' },
  { href: '/debrief/', label: 'Debrief' },
  { href: '/action-sheet/', label: 'Action sheets' },
  { href: '/facilitator/', label: 'Facilitator' },
  { href: '/about/', label: 'About' },
];

export function SiteHeader() {
  const pathname = usePathname() ?? '/';
  const company = useCompany();
  // The menu belongs to the page it was opened on, so it closes itself after navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [motionOpen, setMotionOpen] = useState(false);
  const open = openOn === pathname;
  const current = (href: string) => pathname === href || pathname.startsWith(href);

  return (
    <header className="no-print relative z-30 bg-ink md:sticky md:top-0">
      <div className="on-ink mx-auto flex max-w-[90rem] items-stretch gap-3 px-4">
        <Link href="/" className="mr-auto flex min-w-0 items-center gap-2.5 py-2">
          <BrandMark className="h-7 w-7 shrink-0" />
          <span className="min-w-0 leading-tight">
            <span className="mono block text-[0.8rem] font-semibold uppercase tracking-wider">Cyber Shopfloor</span>
            <span className="mono block truncate text-[0.7rem] uppercase tracking-wide text-muted">
              <span className="sr-only">Company model: </span>
              {company.name}
            </span>
          </span>
        </Link>
        <nav id="site-nav" aria-label="Main" className="hidden xl:flex">
          <NavList current={current} />
        </nav>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button
            type="button"
            className="btn btn-ghost btn-sm mono text-xs uppercase tracking-wider"
            aria-expanded={motionOpen}
            aria-controls="motion-panel"
            onClick={() => setMotionOpen((o) => !o)}
          >
            Motion
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm xl:hidden"
            aria-expanded={open}
            aria-controls="site-nav-mobile"
            onClick={() => setOpenOn(open ? null : pathname)}
          >
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {/* Yellow/black hazard band under the header, as on machinery guards */}
      <div className="hazard-stripe" aria-hidden="true" />
      {motionOpen && <MotionPanel onClose={() => setMotionOpen(false)} />}
      {open && (
        <nav id="site-nav-mobile" aria-label="Main" className="on-ink border-t border-border px-4 pb-3 xl:hidden">
          <NavList current={current} vertical />
        </nav>
      )}
    </header>
  );
}

function NavList({ current, vertical = false }: { current: (href: string) => boolean; vertical?: boolean }) {
  return (
    <ul className={vertical ? 'grid pt-1 sm:grid-cols-2' : 'flex items-stretch'}>
      {LINKS.map(({ href, label }) => {
        const active = current(href);
        return (
          <li key={href} className="flex">
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center border-b-2 px-2.5 text-sm ${vertical ? 'min-h-11' : ''} ${
                active ? 'border-brand-fg bg-brand font-semibold text-brand-fg' : 'border-transparent text-muted hover:text-fg hover:border-brand'
              }`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
