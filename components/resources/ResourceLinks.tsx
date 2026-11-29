'use client';

import { ExternalLink } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import type { Resource } from '@/lib/schema/resources';

/** The 1–2 most relevant official resources for a place in the app (SPEC §19.4), from content/resources.json. */
export function ResourceLinks({ context, className = '', max = 2 }: { context: string; className?: string; max?: number }) {
  const { resources } = useContent();
  const list = resources.resources.filter((r) => r.contexts.includes(context)).slice(0, max);
  if (!list.length) return null;
  return (
    <aside aria-label="Official resources" className={`border-l-4 border-border-strong pl-3 ${className}`}>
      <p className="eyebrow">Official help</p>
      <ul className="mt-1 grid gap-1">
        {list.map((r) => (
          <li key={r.id}>
            <ResourceLink r={r} />
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function ResourceLink({ r, withSummary = false }: { r: Resource; withSummary?: boolean }) {
  const mail = r.url.startsWith('mailto:');
  return (
    <span className="block">
      <a className="link inline-flex items-baseline gap-1 font-semibold" href={r.url} {...(mail ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
        {r.title}
        <span className="sr-only">{mail ? ' (opens your email app)' : ' (opens in a new tab)'}</span>
        {!mail && <ExternalLink size={14} aria-hidden="true" className="shrink-0 self-center" />}
      </a>
      <span className="text-sm text-muted"> · {r.publisher}</span>
      {withSummary && <span className="block text-sm text-muted">{r.summary}</span>}
    </span>
  );
}
