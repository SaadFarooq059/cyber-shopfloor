'use client';

import Link from 'next/link';
import { Disclaimer, OfficialResources } from '@/components/ui/Disclaimer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RefChip } from '@/components/ui/RefChip';
import { sampleSize } from '@/lib/engine/plus';
import { usePlus } from './usePlus';

/** /plus — Module C intro (SPEC §17). */
export function PlusIntro() {
  const { company, text, p, available, started, allChecked, failed, bPlayed, allUnits } = usePlus();
  const c1Answered = text.prepare.questions.filter((q) => p.c1[q.id]).length;

  const steps = [
    { code: 'C1', href: '/plus/prepare/', title: 'Before the assessor arrives', status: `${c1Answered} of ${text.prepare.questions.length} answered`, done: c1Answered === text.prepare.questions.length },
    { code: 'C2', href: '/plus/assessment/', title: 'Assessment day: five tests', status: started ? (allChecked ? `${5 - failed.length} of 5 passed` : 'In progress') : 'Not started', done: allChecked },
    { code: 'C3', href: '/plus/retest/', title: 'Fix the failures and face the retest', status: p.retestDone ? 'Retest done' : started && allChecked && failed.length ? `${failed.length} to fix` : '—', done: !!p.retestDone },
    { code: 'R', href: '/plus/report/', title: 'Read the results report and plan the fixes', status: started && allChecked ? (p.retestDone ? 'After the retest' : 'Ready') : '—', done: false },
    { code: 'C4', href: '/action-sheet/?v=plus', title: 'Write the Plus action sheet', status: p.sheet ? 'Started' : 'Not started', done: !!p.sheet },
  ];

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="C" eyebrow={`Module C · ${company.name}`} title={text.intro.title}>
        {text.intro.paragraphs.map((para, i) => (
          <p key={i} className={i ? 'mt-3' : 'text-fg'}>
            {para}
          </p>
        ))}
      </PageHeader>

      <Disclaimer className="mt-6" />

      <section aria-labelledby="key" className="mt-8 grid gap-4 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6">
        <span className="secnum" aria-hidden="true">
          01
        </span>
        <div>
          <h2 id="key" className="h2">
            Four things to know
          </h2>
          <ol className="mt-3 max-w-[75ch] border-t border-border">
            {text.intro.keyPoints.map((k, i) => (
              <li key={k} className="grid grid-cols-[2.5rem_1fr] border-b border-border py-2.5">
                <span className="mono font-semibold text-muted">{String(i + 1).padStart(2, '0')}</span>
                <span>{k}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 flex flex-wrap gap-2">
            <RefChip id="CEP-06" />
            <RefChip id="CEP-07" />
          </p>
        </div>
      </section>

      <section aria-labelledby="steps" className="mt-8 grid gap-4 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6">
        <span className="secnum" aria-hidden="true">
          02
        </span>
        <div>
          <h2 id="steps" className="h2">
            Four steps for {company.name}
          </h2>
          {available ? (
            <p className="mt-1 text-muted">
              {allUnits.length} in-scope devices, of which the assessor samples {sampleSize(company, text.sampling.table)} (a random pick from every group of the same type and operating system). Results follow{' '}
              {bPlayed ? (
                <>
                  your fixes in{' '}
                  <Link className="link" href="/essentials/controls/">
                    Module B
                  </Link>
                </>
              ) : (
                <>
                  the company as it stands, because{' '}
                  <Link className="link" href="/essentials/controls/">
                    Module B
                  </Link>{' '}
                  hasn’t been played
                </>
              )}
              .
            </p>
          ) : (
            <p className="mt-2 border border-l-4 border-border border-l-warn bg-surface p-3">
              This company model has no Cyber Essentials Plus data yet, so Module C isn’t available for it. Pick another model on the start page.
            </p>
          )}
          {available && (
            <ol className="mt-4 border-t border-border-strong">
              {steps.map((s) => (
                <li key={s.code} className="grid items-center gap-x-4 gap-y-2 border-b border-border py-3 sm:grid-cols-[4rem_1fr_12rem_auto]">
                  <span className="secnum text-[2rem] text-fg" aria-hidden="true">
                    {s.code}
                  </span>
                  <p className="h3">
                    <span className="sr-only">{s.code}: </span>
                    {s.title}
                  </p>
                  <p className="mono flex flex-wrap items-center gap-2 text-xs uppercase text-muted">
                    {s.status}
                    {s.done && <Pill tone="ok">Done</Pill>}
                  </p>
                  <Link className={`btn ${s.code === 'C1' && !s.done ? 'btn-primary' : ''}`} href={s.href}>
                    Open {s.code}
                    <span className="sr-only">: {s.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section aria-labelledby="official" className="mt-8 grid gap-4 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6">
        <span className="secnum" aria-hidden="true">
          03
        </span>
        <div>
          <h2 id="official" className="h2">
            Official sources
          </h2>
          <p className="mt-1 text-muted">This module describes what you see and decide. For the real test rules, use the official specification.</p>
          <OfficialResources className="mt-3" />
        </div>
      </section>
    </main>
  );
}
