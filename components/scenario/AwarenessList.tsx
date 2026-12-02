'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useCompany, useCompanyProgress, useScenarios } from '@/components/providers/ContentProvider';
import { RefChip } from '@/components/ui/RefChip';
import { ROLE_KEYS } from '@/lib/schema/keys';
import type { RoleKey } from '@/lib/schema/common';
import { replay, worstVerdict } from '@/lib/engine/run';
import { CHANNEL_LABELS, ROLE_LABELS, TRACK_LABELS } from './labels';
import { TRACKS } from '@/lib/schema/keys';
import { Pill } from '@/components/ui/Pill';

export function AwarenessList() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { available, hidden } = useScenarios();
  const [role, setRole] = useState<RoleKey | 'all'>('all');
  const shown = available.filter((a) => role === 'all' || a.scenario.roles.includes(role));
  const done = available.filter((a) => progress.awareness[a.raw.id]).length;

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <div className="grid gap-4 border-b border-border pb-6 md:grid-cols-[14rem_1fr]">
        <span className="secnum">A</span>
        <div>
          <p className="eyebrow">Module A · {company.name}</p>
          <h1 className="h1 mt-1">Cyber Security Awareness</h1>
          <p className="mt-2 max-w-[65ch] text-muted">
            Each incident starts with what one of your staff sees: an email, a phone call, a machine screen. Spot the warning signs, decide what to do, then
            see how it turns out. None takes more than five minutes.
          </p>
          <p className="mono mt-3 text-xs uppercase text-muted">
            {done} of {available.length} played
          </p>
        </div>
      </div>

      <aside aria-labelledby="games-cta" className="mt-6 flex flex-wrap items-center gap-4 border-2 border-fg bg-brand p-4 text-brand-fg" data-testid="games-cta">
        <div className="min-w-0 flex-1">
          <h2 id="games-cta" className="h3">
            Awareness games
          </h2>
          <p>Six quick games, 1–3 minutes each: spot the hazards, sort the inbox, check links, rush the patches, run the remote access desk and build a passphrase.</p>
        </div>
        <Link className="btn border-2 border-brand-fg bg-surface text-fg" href="/games/">
          Play the games
        </Link>
      </aside>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="eyebrow" id="role-filter">
          Show incidents for
        </span>
        <div role="group" aria-labelledby="role-filter" className="inline-flex flex-wrap border border-border-strong bg-surface">
          {(['all', ...ROLE_KEYS] as const).map((r, i) => (
            <button
              key={r}
              type="button"
              className={`min-h-10 px-3 text-sm font-semibold ${i ? 'border-l border-border-strong' : ''} ${role === r ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'}`}
              aria-pressed={role === r}
              onClick={() => setRole(r)}
            >
              {r === 'all' ? 'Everyone' : ROLE_LABELS[r]}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted" role="status">
          {shown.length} of {available.length} incidents
        </p>
      </div>

      {/* Grouped into tracks; each track lists its incidents in order. */}
      {TRACKS.map((track) => {
        const inTrack = shown.filter((a) => a.scenario.track === track);
        if (!inTrack.length) return null;
        return (
          <section key={track} aria-labelledby={`track-${track}`} className="mt-8" data-track={track}>
            <h2 id={`track-${track}`} className="h2 border-b border-border-strong pb-1">
              {TRACK_LABELS[track].title}
            </h2>
            <p className="mt-1 text-sm text-muted">{TRACK_LABELS[track].blurb}</p>
      <ol className="mt-2">
        {inTrack.map(({ raw, scenario }) => {
          const result = progress.awareness[raw.id];
          const v = result ? worstVerdict(replay(scenario, result.actions)) : null;
          const first = scenario.steps.find((st) => st.id === scenario.startStepId);
          const channel = first && 'channel' in first ? first.channel : 'observation';
          return (
            <li key={raw.id} className="grid gap-x-6 gap-y-2 border-b border-border py-4 md:grid-cols-[5rem_minmax(0,1fr)_14rem_10rem]">
              <span className="secnum text-fg" aria-hidden="true">
                {scenario.id}
              </span>
              <div className="min-w-0">
                <h3 className="h3">
                  <span className="sr-only">{scenario.id}: </span>
                  {scenario.title}
                </h3>
                <p className="mt-0.5 text-muted">{scenario.summary}</p>
                <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="chip">{CHANNEL_LABELS[channel] ?? channel}</span>
                  {scenario.roles.map((r) => (
                    <span key={r} className="chip">
                      {ROLE_LABELS[r]}
                    </span>
                  ))}
                  {scenario.learningAidRefs.map((r) => (
                    <RefChip key={r} id={r} compact />
                  ))}
                  {scenario.beyondHandout && <span className="chip" title={scenario.beyondHandout}>Beyond the handout</span>}
                </p>
              </div>
              <dl className="mono grid grid-cols-[5rem_1fr] content-start gap-y-1 text-xs uppercase">
                <dt className="text-muted">Where</dt>
                <dd>{company.zones.find((z) => z.type === scenario.zoneType)?.name}</dd>
                <dt className="text-muted">Time</dt>
                <dd>~{scenario.estimatedMinutes} min</dd>
                <dt className="text-muted">Last run</dt>
                <dd>
                  {v ? (
                    <Pill tone={v === 'best' ? 'ok' : v === 'acceptable' ? 'warn' : 'bad'}>{v === 'best' ? 'Best choices' : v === 'acceptable' ? 'Acceptable' : 'Risky choice'}</Pill>
                  ) : (
                    'Not played'
                  )}
                </dd>
              </dl>
              <div className="flex items-start md:justify-end">
                <Link className={`btn ${result ? '' : 'btn-primary'}`} href={`/awareness/${raw.id}/`}>
                  {result ? 'Play again' : 'Play'}
                  <span className="sr-only">: {scenario.title}</span>
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
          </section>
        );
      })}

      {hidden.length > 0 && (
        <section className="mt-8" aria-labelledby="hidden">
          <h2 id="hidden" className="h2">
            Not available for this company model
          </h2>
          <ul className="mt-2 list-disc pl-6">
            {hidden.map((h) => (
              <li key={h.scenario.id}>
                {h.scenario.id} {h.scenario.title}: needs {h.missing.join(', ')}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-wrap gap-2">
        <Link className="btn" href="/debrief/">
          See the debrief
        </Link>
        <Link className="btn" href="/action-sheet/">
          Open the Awareness action sheet
        </Link>
      </div>
    </main>
  );
}
