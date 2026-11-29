'use client';

import Link from 'next/link';
import { useId, useMemo } from 'react';
import { isOwnCompany, useCompany, useCompanyProgress, useContent, useScenarios } from '@/components/providers/ContentProvider';
import { Disclaimer } from '@/components/ui/Disclaimer';
import { ResetProgress } from '@/components/ui/ResetProgress';
import { Stats } from '@/components/ui/Stats';
import { Pill } from '@/components/ui/Pill';
import { FactoryHero } from '@/components/factory/FactoryHero';
import { assetStatuses } from '@/lib/engine/progress';
import { useProgress } from '@/lib/store/progress';
import { MODULES } from '@/lib/config/modules';

export function Landing() {
  const { companies, scenarios } = useContent();
  const company = useCompany();
  const progress = useCompanyProgress();
  const setCompany = useProgress((s) => s.setCompany);
  const learnerName = useProgress((s) => s.learnerName);
  const setLearnerName = useProgress((s) => s.setLearnerName);
  const { available } = useScenarios();
  const nameId = useId();
  const statuses = useMemo(() => assetStatuses(company, scenarios, progress), [company, scenarios, progress]);
  const done = Object.keys(progress.awareness).length;

  // Site status per area: the worst state of any system in it.
  const areas = company.zones.map((z, i) => {
    const ids = company.assets.filter((a) => a.zoneId === z.id).map((a) => a.id);
    const states = ids.map((id) => statuses.get(id)?.state).filter(Boolean);
    const state = states.includes('compromised') ? 'compromised' : states.includes('atRisk') ? 'atRisk' : states.length ? 'fixed' : null;
    return { z, n: ids.length, state, code: String(i + 1).padStart(2, '0') };
  });

  const moduleProgress: Record<string, string> = {
    awareness: done ? `${done} of ${available.length} done` : 'Not started',
    essentials: Object.keys(progress.fixes).length || Object.keys(progress.scope).length ? 'In progress' : 'Not started',
    plus: progress.plus?.retestDone ? 'Retest done' : progress.plus?.sample?.length ? 'In progress' : 'Not started',
  };

  return (
    <main id="main">
      {/* Hero: the factory is the picture */}
      <section className="border-b-4 border-fg">
        <div className="mx-auto grid max-w-[90rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="hero-band px-4 py-8 lg:border-r lg:border-border-strong lg:py-12 lg:pr-10">
            <p className="eyebrow">Cyber security training simulation</p>
            <h1 className="display hero-title mt-3 max-w-[16ch]">Practise the cyber decisions your factory will face</h1>
            <p className="lead mt-4 max-w-[52ch]">
              Pick a fictional manufacturer and walk its site. Deal with incidents your staff could meet any Monday, then see what each choice does to
              people, production, information and reputation. You leave with an action sheet for your own site.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link className="btn btn-primary btn-lg" href="/awareness/">
                {done ? 'Carry on with Module A' : 'Start Module A'}
              </Link>
              <Link className="btn btn-lg" href="/company/">
                Walk the factory
              </Link>
            </div>

            <div className="mt-8 border border-border bg-surface">
              <div className="panel-h">
                <h2 className="eyebrow">Site status · {company.name}</h2>
                <span className="eyebrow">{company.assets.length} systems</span>
              </div>
              <table className="table text-sm">
                <thead className="sr-only">
                  <tr>
                    <th>Area</th>
                    <th>Systems</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {areas.map(({ z, n, state, code }) => (
                    <tr key={z.id}>
                      <td>
                        <span className="mono mr-2 text-xs text-muted">{code}</span>
                        {z.name}
                      </td>
                      <td className="mono w-10 text-right">{n}</td>
                      <td className="w-36">
                        {state === 'compromised' ? (
                          <Pill tone="bad">Alarm</Pill>
                        ) : state === 'atRisk' ? (
                          <Pill tone="warn">Warning</Pill>
                        ) : state === 'fixed' ? (
                          <Pill tone="ok">Verified</Pill>
                        ) : (
                          <Pill tone="norm">Normal</Pill>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="relative min-h-[300px] lg:min-h-[620px]">
            <FactoryHero company={company} statuses={statuses} className="absolute inset-0" />
            <Link
              href="/company/"
              className="mono absolute bottom-3 left-3 inline-flex min-h-11 items-center border border-brand-fg bg-brand px-3 text-xs font-semibold uppercase tracking-wider text-brand-fg hover:bg-[var(--brand-hover)]"
            >
              Open the factory · {company.name}
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[90rem] px-4">
        {/* 01 Company model */}
        <section className="grid gap-4 border-b border-border py-8 md:grid-cols-[14rem_1fr]">
          <div>
            <span className="secnum">01</span>
            <h2 className="h2 mt-2">Company model</h2>
            <p className="mt-1 text-sm text-muted">Pick the business closest to yours, or <Link className="link" href="/my-company/">build your own</Link>. The bundled models are fictional.</p>
          </div>
          <fieldset>
            <legend className="sr-only">Choose a company model</legend>
            <div className="border-t border-border">
              {companies.map((c) => {
                const checked = c.id === company.id;
                return (
                  <label
                    key={c.id}
                    data-testid="company"
                    className={`choice flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-3 py-3 ${checked ? 'bg-surface' : 'hover:bg-surface-2'}`}
                  >
                    <input type="radio" name="company" value={c.id} checked={checked} onChange={() => setCompany(c.id)} className="h-4 w-4 accent-[var(--primary)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{c.name}</span>
                      {isOwnCompany(c) && <span className="mono block text-xs uppercase text-fg">Your company (stored on this device)</span>}
                      <span className="block text-sm text-muted">{c.tagline}</span>
                    </span>
                    <span className="mono text-xs uppercase text-muted">
                      {c.location} · ~{c.headcount} staff · {c.zones.length} areas · {c.assets.length} systems
                    </span>
                    {checked && <span className="badge border-fg text-fg">Selected</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </section>

        {/* 02 Modules */}
        <section aria-labelledby="modules" className="grid gap-4 border-b border-border py-8 md:grid-cols-[14rem_1fr]">
          <div>
            <span className="secnum">02</span>
            <h2 id="modules" className="h2 mt-2">
              Workshop modules
            </h2>
            <p className="mt-1 text-sm text-muted">Work through them in order, or pick the one your session covers.</p>
          </div>
          <ol className="border-t border-border">
            {MODULES.map((m) => (
              <li key={m.key} className="grid items-center gap-x-4 gap-y-2 border-b border-border py-4 sm:grid-cols-[3rem_1fr_9rem_auto]">
                <span className="secnum text-fg" aria-hidden="true">
                  {m.letter}
                </span>
                <div>
                  <h3 className="h3">
                    <span className="sr-only">Module {m.letter}: </span>
                    {m.title}
                  </h3>
                  <p className="text-muted">{m.key === 'awareness' ? `${available.length} incidents, about 4 minutes each. ${m.blurb}` : m.blurb}</p>
                  {m.note && <p className="mono mt-1 text-xs uppercase text-muted">{m.note}</p>}
                </div>
                <span className="mono text-xs uppercase text-muted">{moduleProgress[m.key]}</span>
                <Link className={`btn ${m.key === 'awareness' ? 'btn-primary' : ''}`} href={m.href}>
                  Open Module {m.letter}
                </Link>
              </li>
            ))}
          </ol>
        </section>

        {/* 03 Facilitator */}
        <section aria-labelledby="facilitate" className="grid gap-4 border-b border-border py-8 md:grid-cols-[14rem_1fr]">
          <div>
            <span className="secnum">03</span>
            <h2 id="facilitate" className="h2 mt-2">
              Running a workshop?
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-[60ch]">
              Facilitator mode puts one scenario at a time on the projector in large type. Choose a playlist before the session and step through it from
              the keyboard.
            </p>
            <Link className="btn" href="/facilitator/">
              Set up a session
            </Link>
          </div>
        </section>

        <Stats />

        {/* 04 You */}
        <section aria-labelledby="you" className="grid gap-4 py-8 md:grid-cols-[14rem_1fr]">
          <div>
            <span className="secnum">04</span>
            <h2 id="you" className="h2 mt-2">
              Your name and progress
            </h2>
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
            <div>
              <label htmlFor={nameId} className="block font-semibold">
                Your name (optional)
              </label>
              <p className="text-sm text-muted">Printed on your action sheets only. Kept in this browser and nowhere else.</p>
              <input id={nameId} className="field mt-2" autoComplete="off" value={learnerName} onChange={(e) => setLearnerName(e.target.value)} />
              <div className="mt-4">
                <ResetProgress />
              </div>
            </div>
            <Disclaimer />
          </div>
        </section>
      </div>
    </main>
  );
}
