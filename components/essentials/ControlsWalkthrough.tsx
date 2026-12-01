'use client';

import { Pill } from '@/components/ui/Pill';
import { ResourceLinks } from '@/components/resources/ResourceLinks';
import { PageHeader } from '@/components/ui/PageHeader';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useCountUp } from '@/components/ui/Meter';
import type { FixEvent } from './ControlsScene';
import { FullScreenRoot } from '@/components/ui/FullScreen';
import { revealInPanel, SelectedAssetNote, useSceneSelection } from '@/components/fx/SelectedAsset';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { RefChip } from '@/components/ui/RefChip';
import { ReadinessBars } from './ReadinessBars';
import {
  assessableFindings,
  budgetFor,
  budgetUsed,
  canAfford,
  chosenOption,
  CONTROL_REFS,
  SCOPE_LABELS,
} from '@/lib/engine/essentials';
import { useProgress } from '@/lib/store/progress';

const FIX_VERDICT = {
  best: { text: 'Best fix', icon: '✓', cls: 'border-ok-strong text-ok-strong' },
  acceptable: { text: 'Partly fixes it', icon: '~', cls: 'border-warn-strong text-warn-strong' },
  ineffective: { text: "Doesn't fix it", icon: '✕', cls: 'border-bad text-bad' },
} as const;

const FIX_TONE = { best: 'ok', acceptable: 'warn', ineffective: 'bad' } as const;

// The factory and the fix animations load with the 3D view, after the findings.
const ControlsScene = dynamic(() => import('./ControlsScene'), { ssr: false, loading: () => <div className="h-56 border border-border bg-surface" /> });
const SEVERITY = { high: 'High risk', medium: 'Medium risk', low: 'Low risk' } as const;

/** B2 Five controls walkthrough with a readiness budget (SPEC §8, CE-03-*). */
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function ControlsWalkthrough() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { essentials } = useContent();
  const setFix = useProgress((s) => s.setFix);
  const refs = assessableFindings(company);
  const zonesWithFindings = company.zones.filter((z) => refs.some((r) => r.asset.zoneId === z.id));
  const [zoneId, setZoneId] = useState<string | null>(null);
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');
  const hashAsset = /^#fix-(.+)--.+$/.exec(hash)?.[1];
  const hashZone = company.assets.find((x) => x.id === hashAsset)?.zoneId;
  const activeZone = zonesWithFindings.find((z) => z.id === (zoneId ?? hashZone)) ?? zonesWithFindings[0];
  // Clicking a device in the 3D view (full screen) opens its area and brings its findings into view.
  const pick = useSceneSelection((id) => {
    const z = company.assets.find((a) => a.id === id)?.zoneId;
    if (z && zonesWithFindings.some((x) => x.id === z)) setZoneId(z);
    revealInPanel(`asset-${id}`);
  });
  const pickedRefs = pick.selected ? refs.filter((r) => r.asset.id === pick.selected) : [];
  const budget = budgetFor(company, essentials);
  const used = budgetUsed(company, progress.fixes);
  const usedShown = useCountUp(used);
  const labels = essentials.controls.labels;
  const [events, setEvents] = useState<FixEvent[]>([]);
  const n = useRef(0);

  // Arriving from the factory's "Cyber Essentials controls" (#fix-<asset>--<finding>): open that area and go to the finding.
  useEffect(() => {
    const m = /^#fix-(.+--.+)$/.exec(hash);
    if (!m) return;
    let tries = 0;
    const go = () => {
      const el = document.getElementById(`fix-${m[1]}`);
      if (el) {
        el.scrollIntoView({ block: 'start' });
        el.focus({ preventScroll: true });
      } else if (++tries < 20) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }, [hash]);

  return (
    <main id="main" className="sticky-offset mx-auto max-w-[90rem] px-4 py-8">
      <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
        <Link className="link" href="/essentials/">
          Module B
        </Link>{' '}
        / B2
      </nav>
      <PageHeader mark="B2" eyebrow="Module B · step 2 of 4" title="Fix findings against the five controls">
        <p className="text-fg">{essentials.controls.intro}</p>
      </PageHeader>
      <details className="mt-4 max-w-[75ch] border border-border bg-surface p-3">
        <summary className="cursor-pointer font-semibold">What to look out for</summary>
        <ul className="mt-2 list-disc pl-6">
          {essentials.controls.teachingPoints.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>

      <FullScreenRoot label="Fixing the findings" className="mt-4">
      <div className="z-10 border-b border-border bg-bg py-2 lg:sticky lg:top-12" data-fs-sticky="">
        <div className="flex flex-wrap items-center gap-3" role="status" aria-live="polite">
          <span className="mono text-lg font-bold">
            Budget used: <Ticking shown={usedShown} value={used} /> of {budget} points
          </span>
          <span className="text-muted">
            (<Ticking shown={budget - usedShown} value={budget - used} /> left)
          </span>
          {used > budget * 0.85 && <span className="badge badge-warn"><span aria-hidden="true">◆</span>Nearly spent</span>}
        </div>
        <SelectedAssetNote
          company={company}
          selected={pick.selected}
          detail={pickedRefs.length ? `${pickedRefs.filter((r) => progress.fixes[r.key]).length} of ${pickedRefs.length} finding${pickedRefs.length === 1 ? '' : 's'} fixed` : 'no findings to fix here'}
          onClear={pick.clear}
        />
        <div className="mt-1 h-3 w-full max-w-md border border-border-strong bg-surface-2" aria-hidden="true">
          <div className={`h-full transition-[width] duration-[600ms] ease-out ${used > budget * 0.85 ? 'bg-warn' : 'bg-border-strong'}`} style={{ width: `${Math.min(100, (used / budget) * 100)}%` }} />
        </div>
      </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]" data-fs-stack="">
          <div className="min-w-0">
            <div role="group" aria-label="Choose an area to visit" className="flex flex-wrap gap-2">
              {zonesWithFindings.map((z) => {
                const zf = refs.filter((r) => r.asset.zoneId === z.id);
                const done = zf.filter((r) => progress.fixes[r.key]).length;
                return (
                  <button key={z.id} type="button" className={`btn btn-sm ${activeZone?.id === z.id ? 'btn-primary' : ''}`} aria-pressed={activeZone?.id === z.id} onClick={() => setZoneId(z.id)}>
                    {z.name} ({done}/{zf.length})
                  </button>
                );
              })}
            </div>
  
            {activeZone && (
              <section aria-labelledby="zone-heading" className="mt-4">
                <h2 id="zone-heading" className="h2">
                  {activeZone.name}
                </h2>
                {company.assets
                  .filter((a) => a.zoneId === activeZone.id && refs.some((r) => r.asset.id === a.id))
                  .map((a) => {
                    const learnerScope = progress.scope[a.id];
                    return (
                      <article key={a.id} className="mt-4" aria-labelledby={`asset-${a.id}`}>
                        <h3 id={`asset-${a.id}`} className="scroll-mt-28 text-lg font-bold">
                          {a.name}
                        </h3>
                        {learnerScope === 'out' && (
                          <p className="mt-1 border-l-4 border-warn bg-surface p-2 text-sm">
                            In B1 you placed this {SCOPE_LABELS.out.toLowerCase()}. It is normally in scope: {a.scopeRationale}
                          </p>
                        )}
                        <ul className="mt-2 space-y-3">
                          {refs
                            .filter((r) => r.asset.id === a.id)
                            .map((ref) => {
                              const chosen = chosenOption(ref, progress.fixes);
                              const f = ref.finding;
                              return (
                                <li key={ref.key} id={`fix-${ref.asset.id}--${f.id}`} tabIndex={-1} className="card scroll-mt-28 outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus)]">
                                  <fieldset>
                                    <legend className="w-full">
                                      <span className="flex flex-wrap items-center gap-2 text-sm">
                                        <span className="eyebrow text-fg">{labels[f.control]}</span>
                                        <RefChip id={CONTROL_REFS[f.control]} compact />
                                        <span className={`badge ${f.severity === 'high' ? 'border-bad-bar text-bad' : 'badge-norm'}`}>{SEVERITY[f.severity]}</span>
                                      </span>
                                      <span className="mt-1 block text-lg font-bold">{f.title}</span>
                                    </legend>
                                    <p>{f.detail}</p>
                                    <ResourceLinks context={`control:${f.control}`} className="mt-2" />
                                    <div className="mt-2 grid gap-2">
                                      {f.fixOptions.map((o) => {
                                        const selected = chosen?.id === o.id;
                                        const affordable = selected || canAfford(company, progress.fixes, budget, ref.key, o.id);
                                        return (
                                          <label
                                            key={o.id}
                                            className={`choice flex cursor-pointer items-start gap-3 border p-2 ${selected ? 'border-2 border-fg bg-surface-2' : 'border-border-strong hover:border-fg'} ${affordable ? '' : 'cursor-not-allowed opacity-60'}`}
                                          >
                                            <input
                                              type="radio"
                                              className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]"
                                              name={`fix-${ref.key}`}
                                              checked={selected}
                                              disabled={!affordable}
                                              onChange={() => {
                                                setFix(company.id, ref.key, o.id);
                                                setEvents((e) => [...e, { key: `f${++n.current}`, assetId: ref.asset.id, control: f.control, verdict: o.verdict }]);
                                              }}
                                            />
                                            <span>
                                              {o.label}
                                              <span className="mono block text-xs uppercase text-muted">
                                                Cost: {o.cost} point{o.cost === 1 ? '' : 's'}
                                                {!affordable && ' · not enough budget left'}
                                              </span>
                                            </span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </fieldset>
                                  <div aria-live="polite">
                                    {chosen && (
                                      <div className="mt-2">
                                        <Pill tone={FIX_TONE[chosen.verdict]}>{FIX_VERDICT[chosen.verdict].text}</Pill>
                                        <p className="mt-1">{chosen.feedback}</p>
                                        <button type="button" className="btn btn-sm mt-2" onClick={() => setFix(company.id, ref.key, null)}>
                                          Undo this choice (refund {chosen.cost})
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                        </ul>
                      </article>
                    );
                  })}
              </section>
            )}
          </div>
  
          <aside aria-labelledby="readiness-heading" className="order-first lg:order-none" data-fs-order="first">
            {/* The factory stays in view while you work down the findings; the bars follow it. */}
            <div className="z-10 bg-bg lg:sticky lg:top-[6.6rem] lg:pt-1" data-fs-scene="">
              <ControlsScene events={events} zoneId={activeZone?.id ?? null} selectedAsset={pick.selected} onSelectAsset={pick.onSelectAsset} />
            </div>
            <div className="mt-3 border border-border bg-surface">
              <h2 id="readiness-heading" className="eyebrow panel-h">
                Readiness by control
              </h2>
              <ReadinessBars className="p-3" showUnresolved={false} compact />
            </div>
          </aside>
        </div>
      </FullScreenRoot>

      <section aria-label="Findings still open" className="mt-8 max-w-3xl border border-border bg-surface p-3">
        <ReadinessBars bars={false} />
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link className="btn btn-primary" href="/essentials/questionnaire/">
          Next: B3, prepare for the questionnaire
        </Link>
        <Link className="btn" href="/company/">
          See the results in the factory
        </Link>
      </div>
    </main>
  );
}

/** A number counting to its value: screen readers (and the page text) get the final value; the moving one is visual. */
function Ticking({ shown, value }: { shown: number; value: number }) {
  if (shown === value) return <>{value}</>;
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}
