'use client';

/** NCSC and official resources (SPEC §19.4), grouped by what people need. Links only; nothing is fetched. */
import { useContent } from '@/components/providers/ContentProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { ResourceLink } from './ResourceLinks';

export function ResourcesPage() {
  const { resources } = useContent();
  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="i" eyebrow="Official help" title="NCSC and official resources">
        <p className="text-fg">Free, official help for UK organisations, grouped by what you need. Each link opens the publisher&apos;s own site in a new tab.</p>
        <p className="mt-3">The simulator doesn&apos;t send anything to these services. Where to report an incident depends on what happened: if you&apos;re unsure, start with the Cyber Incident Signposting Service.</p>
      </PageHeader>
      {resources.groups.map((g, i) => {
        const list = resources.resources.filter((r) => r.group === g.id);
        if (!list.length) return null;
        return (
          <section key={g.id} aria-labelledby={`res-${g.id}`} className="mt-8 grid gap-4 border-b border-border pb-8 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6">
            <span className="secnum" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0">
              <h2 id={`res-${g.id}`} className="h2">
                {g.title}
              </h2>
              <ul className="mt-3 border-t border-border">
                {list.map((r) => (
                  <li key={r.id} className="border-b border-border py-3" data-testid="resource">
                    <ResourceLink r={r} withSummary />
                    <span className="mono mt-0.5 block text-xs uppercase text-muted">Link checked {new Date(r.lastChecked).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </main>
  );
}
