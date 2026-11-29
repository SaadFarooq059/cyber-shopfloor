'use client';

import { useContent } from '@/components/providers/ContentProvider';

/** Statistics are shown only with a named, dated source from content/stats.json. Renders nothing if there are none. */
export function Stats() {
  const { stats } = useContent();
  if (!stats.length) return null;
  return (
    <section aria-labelledby="stats" className="mt-10">
      <h2 id="stats" className="h2">Why it matters</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {stats.map((s) => (
          <li key={s.id} className="card">
            <p className="text-2xl font-bold">{s.value}</p>
            <p>{s.label}</p>
            <p className="mt-1 text-sm text-muted">
              Source:{' '}
              <a className="link" href={s.source.url} target="_blank" rel="noopener noreferrer">
                {s.source.name}
              </a>
              , {s.source.publisher}, {s.source.date}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
