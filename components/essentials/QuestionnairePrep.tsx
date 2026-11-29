'use client';

import Link from 'next/link';
import { useId } from 'react';
import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { RefChip } from '@/components/ui/RefChip';
import { PageHeader } from '@/components/ui/PageHeader';
import { checkQuestionnaire } from '@/lib/engine/essentials';
import { useProgress } from '@/lib/store/progress';

/** B3 Questionnaire preparation (SPEC §8, CE-04). Not the real questionnaire: who owns each section, and what evidence. */
export function QuestionnairePrep() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { essentials } = useContent();
  const setAnswer = useProgress((s) => s.setQuestionnaire);
  const checks = checkQuestionnaire(company, essentials, progress.questionnaire);
  const baseId = useId();

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
        <Link className="link" href="/essentials/">
          Module B
        </Link>{' '}
        / B3
      </nav>
      <PageHeader mark="B3" eyebrow="Module B · step 3 of 4" title="Prepare for the questionnaire">
        <p className="text-fg">{essentials.questionnaire.intro}</p>
        <p className="mt-3">
          <RefChip id="CE-04" />
        </p>
      </PageHeader>

      <ol className="mt-2">
        {essentials.questionnaire.sections.map((section, i) => {
          const answer = progress.questionnaire[section.id] ?? { evidence: [] };
          const check = checks.find((c) => c.sectionId === section.id);
          const selectId = `${baseId}-${section.id}-who`;
          return (
            <li key={section.id} className="grid gap-x-6 gap-y-3 border-b border-border py-6 md:grid-cols-[minmax(5rem,9rem)_1fr]">
              <span className="secnum" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 max-w-4xl">
              <h2 className="h2">
                <span className="sr-only">{i + 1}. </span>
                {section.title}
              </h2>
              <p className="mt-1">{section.description}</p>
              {section.requiresBoardLevel && <p className="mono mt-1 text-xs font-semibold uppercase">Needs a board-level person</p>}

              <label htmlFor={selectId} className="mt-3 block font-semibold">
                Who is responsible?
              </label>
              <select
                id={selectId}
                className="field mt-1 max-w-md"
                value={answer.personId ?? ''}
                onChange={(e) => setAnswer(company.id, section.id, { ...answer, personId: e.target.value || undefined })}
              >
                <option value="">Choose a person…</option>
                {company.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}, {p.jobTitle}
                    {p.isBoardLevel ? ' (board level)' : ''}
                  </option>
                ))}
              </select>

              <fieldset className="mt-4">
                <legend className="font-semibold">What evidence would they check before answering?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {essentials.questionnaire.evidenceOptions.map((o) => {
                    const checked = answer.evidence.includes(o.id);
                    return (
                      <label key={o.id} className={`choice flex cursor-pointer items-start gap-2 border p-2 ${checked ? 'border-2 border-fg bg-surface-2' : 'border-border-strong hover:border-fg'}`}>
                        <input
                          type="checkbox"
                          className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]"
                          checked={checked}
                          onChange={() =>
                            setAnswer(company.id, section.id, {
                              ...answer,
                              evidence: checked ? answer.evidence.filter((x) => x !== o.id) : [...answer.evidence, o.id],
                            })
                          }
                        />
                        <span>{o.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div aria-live="polite" className="mt-3">
                {(answer.personId || answer.evidence.length > 0) && check && (
                  <ul className="space-y-1">
                    {check.messages.map((m) => (
                      <li key={m.text} className={m.tone === 'good' ? 'text-ok-strong' : 'text-warn-strong'}>
                        <span aria-hidden="true" className="mono font-bold">
                          {m.tone === 'good' ? '✓ ' : '◆ '}
                        </span>
                        <span className="sr-only">{m.tone === 'good' ? 'Good: ' : 'Check: '}</span>
                        {m.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link className="btn btn-primary" href="/action-sheet/?v=essentials">
          Next: B4, write the readiness sheet
        </Link>
        <Link className="btn" href="/essentials/">
          Back to Module B
        </Link>
      </div>
    </main>
  );
}
