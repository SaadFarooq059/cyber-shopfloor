'use client';

import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RefChip } from '@/components/ui/RefChip';
import { usePlus } from './usePlus';
import { PlusMain } from './PlusMain';

const VERDICT = { best: { tone: 'ok', text: 'Best choice' }, acceptable: { tone: 'warn', text: 'Acceptable' }, risky: { tone: 'bad', text: 'Risky' } } as const;

/** C1 — readiness checklist from the company model, then four common-mistake decisions (SPEC §17). */
export function PlusPrepare({ presenter = false }: { presenter?: boolean }) {
  const { company, text, p, update, allUnits, available } = usePlus();
  const cloud = company.assets.filter((a) => company.plus?.cloud.some((c) => c.assetId === a.id));
  const deviceTypes = company.plus?.devices.map((d) => company.assets.find((a) => a.id === d.assetId)?.name ?? d.assetId) ?? [];

  const checklist = [
    { id: 'chk-cert', title: 'Cyber Essentials certificate', body: text.prepare.checklist.certificate, detail: null },
    { id: 'chk-scope', title: 'Scope unchanged', body: text.prepare.checklist.scope, detail: null },
    { id: 'chk-devices', title: 'Every in-scope device listed', body: text.prepare.checklist.devices, detail: `${allUnits.length} devices in ${company.name}: ${deviceTypes.join('; ')}.` },
    { id: 'chk-accounts', title: 'Test accounts for every cloud service', body: text.prepare.checklist.accounts, detail: cloud.length ? `${cloud.length} cloud services: ${cloud.map((c) => c.name).join('; ')}. That's ${cloud.length * 2} test accounts.` : 'No in-scope cloud services in this model.' },
  ];
  const toggle = (id: string) => update((x) => ({ ...x, c1: x.c1[id] ? Object.fromEntries(Object.entries(x.c1).filter(([k]) => k !== id)) : { ...x.c1, [id]: 'done' } }));
  const choose = (qid: string, cid: string) => update((x) => ({ ...x, c1: { ...x.c1, [qid]: cid } }));

  return (
    <PlusMain presenter={presenter}>
      {!presenter && (
        <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
          <Link className="link" href="/plus/">
            Module C
          </Link>{' '}
          / C1
        </nav>
      )}
      <PageHeader mark="C1" eyebrow="Module C · step 1 of 4" title="Before the assessor arrives">
        <p className="text-fg">{text.prepare.intro}</p>
        <p className="mt-3">
          <RefChip id="CEP-06" />
        </p>
      </PageHeader>
      {!available && <p className="mt-4">Module C isn’t available for this company model.</p>}

      <section aria-labelledby="chk" className="grid gap-x-6 gap-y-3 border-b border-border py-8 md:grid-cols-[minmax(5rem,9rem)_1fr]">
        <span className="secnum" aria-hidden="true">
          01
        </span>
        <div className="min-w-0 max-w-4xl">
          <h2 id="chk" className="h2">
            Readiness checklist
          </h2>
          <p className="mt-1 text-muted">Tick each one off when you’re confident it’s true for {company.name}.</p>
          <ul className="mt-3 border-t border-border">
            {checklist.map((c) => {
              const done = !!p.c1[c.id];
              return (
                <li key={c.id} className="border-b border-border">
                  <label className="choice flex cursor-pointer items-start gap-3 px-1 py-3 hover:bg-surface-2">
                    <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--primary)]" checked={done} onChange={() => toggle(c.id)} />
                    <span className="min-w-0">
                      <span className="block font-semibold">{c.title}</span>
                      <span className="block">{c.body}</span>
                      {c.detail && <span className="mono mt-1 block text-xs uppercase text-muted">{c.detail}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mono mt-2 text-sm uppercase" role="status">
            {checklist.filter((c) => p.c1[c.id]).length} of {checklist.length} ticked
          </p>
        </div>
      </section>

      <section aria-labelledby="qs" className="grid gap-x-6 gap-y-3 py-8 md:grid-cols-[minmax(5rem,9rem)_1fr]">
        <span className="secnum" aria-hidden="true">
          02
        </span>
        <div className="min-w-0 max-w-4xl">
          <h2 id="qs" className="h2">
            What would you do?
          </h2>
          <ol className="mt-3 space-y-6">
            {text.prepare.questions.map((q, qi) => {
              const chosen = q.choices.find((c) => c.id === p.c1[q.id]);
              return (
                <li key={q.id} className="border-t border-border-strong pt-3">
                  <fieldset>
                    <legend className="font-semibold">
                      <span className="mono mr-2 text-muted">{String(qi + 1).padStart(2, '0')}</span>
                      {q.prompt}
                    </legend>
                    <div className="mt-2 grid gap-2">
                      {q.choices.map((c) => {
                        const selected = chosen?.id === c.id;
                        return (
                          <label key={c.id} className={`choice flex cursor-pointer items-start gap-3 border p-2.5 ${selected ? 'border-2 border-fg bg-surface-2' : 'border-border-strong bg-surface hover:border-fg'}`}>
                            <input type="radio" name={`c1-${q.id}`} className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" checked={selected} onChange={() => choose(q.id, c.id)} />
                            <span>{c.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  <div aria-live="polite">
                    {chosen && (
                      <div className="mt-3">
                        <Pill tone={VERDICT[chosen.verdict].tone}>{VERDICT[chosen.verdict].text}</Pill>
                        <p className="mt-1">{chosen.feedback}</p>
                        <p className="mt-1">
                          <RefChip id={q.ref} />
                        </p>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {!presenter && <div className="flex flex-wrap gap-2">
        <Link className="btn btn-primary" href="/plus/assessment/">
          Next: C2, assessment day
        </Link>
        <Link className="btn" href="/plus/">
          Back to Module C
        </Link>
      </div>}
    </PlusMain>
  );
}
