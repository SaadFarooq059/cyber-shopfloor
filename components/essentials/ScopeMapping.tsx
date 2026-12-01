'use client';

import { Pill } from '@/components/ui/Pill';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import type { ScopeEvent } from './ScopeScene';
import { FullScreenRoot } from '@/components/ui/FullScreen';
import { revealInPanel, SelectedAssetNote, useSceneSelection } from '@/components/fx/SelectedAsset';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { RefChip } from '@/components/ui/RefChip';
import { PageHeader } from '@/components/ui/PageHeader';
import { CATEGORY_LABELS } from '@/components/factory/labels';
import { SCOPE_LABELS, scopeVerdict, type ScopeAnswer, type ScopeVerdict } from '@/lib/engine/essentials';
import { useProgress } from '@/lib/store/progress';

const ANSWERS: ScopeAnswer[] = ['in', 'out', 'advice'];

// The factory with the scope boundary loads with the 3D view, after the list.
const ScopeScene = dynamic(() => import('./ScopeScene'), { ssr: false, loading: () => <div className="h-60 border border-border bg-surface lg:h-80" /> });
const SCOPE_TONE = { best: 'ok', acceptable: 'warn', incorrect: 'bad' } as const;
export const SCOPE_VERDICT_UI: Record<ScopeVerdict, { text: string; icon: string; cls: string }> = {
  best: { text: 'Good call', icon: '✓', cls: 'border-ok-strong text-ok-strong' },
  acceptable: { text: 'Acceptable', icon: '~', cls: 'border-warn-strong text-warn-strong' },
  incorrect: { text: 'Think again', icon: '✕', cls: 'border-bad text-bad' },
};

/** B1 Scope mapping (SPEC §8, CE-02). */
export function ScopeMapping() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { essentials } = useContent();
  const setScope = useProgress((s) => s.setScope);
  const [events, setEvents] = useState<ScopeEvent[]>([]);
  const n = useRef(0);
  const place = (assetId: string, answer: ScopeAnswer) => {
    setScope(company.id, assetId, answer);
    setEvents((e) => [...e, { key: `s${++n.current}`, assetId, answer }]);
  };
  // Clicking a device in the 3D view (full screen) brings its row into view.
  const pick = useSceneSelection((id) => revealInPanel(`scope-${id}`));
  const placed = company.assets.filter((a) => progress.scope[a.id]);
  const best = placed.filter((a) => scopeVerdict(a, progress.scope[a.id] as ScopeAnswer).verdict === 'best').length;

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
        <Link className="link" href="/essentials/">
          Module B
        </Link>{' '}
        / B1
      </nav>
      <PageHeader mark="B1" eyebrow="Module B · step 1 of 4" title="Decide what is in scope">
        <p className="text-fg">{essentials.scope.intro}</p>
        <p className="mt-3">
          <RefChip id="CE-02" />
        </p>
      </PageHeader>
      <p className="mt-4 max-w-[75ch] border border-l-4 border-border border-l-fg bg-surface p-3">{essentials.scope.teachingPoint}</p>

      <FullScreenRoot label="Scope mapping" className="mt-4">
        <div className="bg-bg py-1" data-fs-sticky="">
          <p className="mono text-sm font-semibold uppercase" role="status">
            Placed {placed.length} of {company.assets.length}
            {placed.length > 0 && ` · ${best} match our guidance`}
          </p>
          <SelectedAssetNote
            company={company}
            selected={pick.selected}
            detail={pick.selected ? (progress.scope[pick.selected] ? SCOPE_LABELS[progress.scope[pick.selected] as ScopeAnswer] : 'not placed yet') : undefined}
            onClear={pick.clear}
          />
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_26rem]" data-fs-stack="">
        <div className="h-fit lg:sticky lg:top-16 lg:col-start-2 lg:row-start-1" data-fs-scene="">
          <ScopeScene events={events} selectedAsset={pick.selected} onSelectAsset={pick.onSelectAsset} />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        {company.zones.map((z) => {
          const assets = company.assets.filter((a) => a.zoneId === z.id);
          if (!assets.length) return null;
          return (
            <section key={z.id} aria-labelledby={`zone-${z.id}`} className="mt-4 first:mt-0 lg:mt-8 lg:first:mt-0">
              <h2 id={`zone-${z.id}`} className="h2 border-b border-border-strong pb-1">
                <span className="mono mr-2 text-sm text-muted">{String(company.zones.indexOf(z) + 1).padStart(2, '0')}</span>
                {z.name}
              </h2>
              <ul>
                {assets.map((a) => {
                  const answer = progress.scope[a.id];
                  const fb = answer ? scopeVerdict(a, answer) : null;
                  return (
                    <li key={a.id} id={`scope-${a.id}`} className="scroll-mt-24 grid gap-x-6 gap-y-2 border-b border-border py-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      <fieldset className="min-w-0">
                        <legend className="font-bold">{a.name}</legend>
                        <p className="mono text-xs uppercase text-muted">
                          {CATEGORY_LABELS[a.category]} · {a.internetConnected ? 'internet connected' : 'not internet connected'}
                        </p>
                        <p className="mt-1">{a.description}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {ANSWERS.map((ans) => (
                            <label key={ans} className={`choice btn btn-sm cursor-pointer ${answer === ans ? 'btn-primary' : ''}`}>
                              <input
                                type="radio"
                                className="sr-only"
                                name={`scope-${a.id}`}
                                checked={answer === ans}
                                onChange={() => place(a.id, ans)}
                              />
                              {SCOPE_LABELS[ans]}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <div aria-live="polite">
                        {fb && (
                          <div className="xl:pt-6">
                            <Pill tone={SCOPE_TONE[fb.verdict]}>{SCOPE_VERDICT_UI[fb.verdict].text}</Pill>
                            <p className="mt-1">{fb.message}</p>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
  
        </div>
        </div>
      </FullScreenRoot>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link className="btn btn-primary" href="/essentials/controls/">
          Next: B2, fix the findings
        </Link>
        <Link className="btn" href="/essentials/">
          Back to Module B
        </Link>
      </div>
    </main>
  );
}
