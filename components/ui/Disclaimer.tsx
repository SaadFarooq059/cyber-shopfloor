'use client';

import { ExternalLink } from 'lucide-react';
import { isOwnCompany, useCompany, useContent } from '@/components/providers/ContentProvider';

/** SPEC §11 disclaimer: landing page, Module B and C intros, the action sheets and the readiness report. */
export function Disclaimer({ className = '' }: { className?: string }) {
  const { site } = useContent();
  const own = isOwnCompany(useCompany());
  return (
    <aside aria-label="Disclaimer" className={`border border-border border-l-4 border-l-fg bg-surface px-4 py-3 ${className}`}>
      <p className="eyebrow text-fg">Not an official assessment · {own ? 'your company, stored on this device only' : 'fictional company'}</p>
      <p className="mt-1 max-w-[80ch] text-sm leading-relaxed text-muted">{own ? site.disclaimer.ownCompanyText : site.disclaimer.text}</p>
    </aside>
  );
}

export function OfficialResources({ className = '' }: { className?: string }) {
  const { site } = useContent();
  return (
    <ul className={`border-t border-border ${className}`}>
      {site.officialResources.map((r) => (
        <li key={r.url} className="border-b border-border">
          <a className="flex items-center gap-3 px-1 py-2.5 hover:bg-surface-2" href={r.url} target="_blank" rel="noopener noreferrer">
            <span className="eyebrow w-14 shrink-0">{r.publisher}</span>
            <span className="min-w-0 flex-1 font-semibold underline decoration-1 underline-offset-3">
              {r.label}
              <span className="sr-only"> (opens in a new tab)</span>
              <span className="print-url block text-xs font-normal">{r.url}</span>
            </span>
            <ExternalLink size={16} aria-hidden="true" className="shrink-0 text-muted" />
          </a>
        </li>
      ))}
    </ul>
  );
}
