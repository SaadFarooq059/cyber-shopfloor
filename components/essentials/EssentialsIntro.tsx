'use client';

import Link from 'next/link';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { Disclaimer, OfficialResources } from '@/components/ui/Disclaimer';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RefChip } from '@/components/ui/RefChip';
import { assessableFindings, budgetFor, checkQuestionnaire } from '@/lib/engine/essentials';

export function EssentialsIntro() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { essentials } = useContent();
  const findings = assessableFindings(company);
  const placed = company.assets.filter((a) => progress.scope[a.id]).length;
  const fixed = findings.filter((f) => progress.fixes[f.key]).length;
  const sectionsDone = checkQuestionnaire(company, essentials, progress.questionnaire).filter((c) => c.personOk && progress.questionnaire[c.sectionId]?.evidence.length).length;

  const steps = [
    { code: 'B1', href: '/essentials/scope/', title: 'Decide what is in scope', ref: 'CE-02', status: `${placed} of ${company.assets.length} placed`, done: placed === company.assets.length },
    { code: 'B2', href: '/essentials/controls/', title: 'Fix findings against the five controls', ref: 'CE-03', status: `${fixed} of ${findings.length} findings dealt with`, done: fixed === findings.length && findings.length > 0 },
    { code: 'B3', href: '/essentials/questionnaire/', title: 'Prepare for the questionnaire', ref: 'CE-04', status: `${sectionsDone} of ${essentials.questionnaire.sections.length} sections ready`, done: sectionsDone === essentials.questionnaire.sections.length },
    { code: 'B4', href: '/action-sheet/?v=essentials', title: 'Write the readiness action sheet', ref: 'CE-05', status: progress.sheets.essentials ? 'Started' : 'Not started', done: !!progress.sheets.essentials },
    {
      code: 'B5',
      href: '/danzell/',
      title: 'Work through the Danzell readiness sheet (A1–A8)',
      ref: 'CE-04',
      status: progress.danzell && (Object.keys(progress.danzell.status).length || Object.keys(progress.danzell.notes).length) ? 'Started' : 'Built in: no upload needed',
      done: false,
    },
  ];

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="B" eyebrow={`Module B · ${company.name}`} title={essentials.intro.title}>
        {essentials.intro.paragraphs.map((p, i) => (
          <p key={i} className={i ? 'mt-3' : 'text-fg'}>
            {p}
          </p>
        ))}
        <p className="mt-3">
          <RefChip id="CE-01" />
        </p>
      </PageHeader>

      <Disclaimer className="mt-6" />

      <section className="mt-8 grid gap-4 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6" aria-labelledby="steps">
        <span className="secnum" aria-hidden="true">
          01
        </span>
        <div>
          <h2 id="steps" className="h2">
            Four steps for {company.name}
          </h2>
          <p className="mt-1 text-muted">
            Readiness budget for this model: <strong className="mono text-fg">{budgetFor(company, essentials)} points</strong>
          </p>
          <ol className="mt-4 border-t border-border-strong">
            {steps.map((s) => (
              <li key={s.href} className="grid items-center gap-x-4 gap-y-2 border-b border-border py-3 sm:grid-cols-[4rem_1fr_13rem_auto]">
                <span className="secnum text-fg text-[2rem]" aria-hidden="true">
                  {s.code}
                </span>
                <div className="min-w-0">
                  <p className="h3">
                    <span className="sr-only">{s.code}: </span>
                    {s.title}
                  </p>
                  <p className="mt-1">{s.ref === 'CE-03' ? <span className="chip"><span className="mono font-semibold text-fg">CE-03</span></span> : <RefChip id={s.ref} compact />}</p>
                </div>
                <p className="mono flex flex-wrap items-center gap-2 text-xs uppercase text-muted">
                  {s.status}
                  {s.done && <Pill tone="ok">Done</Pill>}
                </p>
                <Link className="btn" href={s.href}>
                  Open {s.code}
                  <span className="sr-only">: {s.title}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6" aria-labelledby="official">
        <span className="secnum" aria-hidden="true">
          02
        </span>
        <div>
          <h2 id="official" className="h2">
            Official sources
          </h2>
          <p className="mt-1 text-muted">
            For the scheme itself, always go to the official sources. <RefChip id="CE-06" compact />
          </p>
          <OfficialResources className="mt-3" />
        </div>
      </section>
    </main>
  );
}
