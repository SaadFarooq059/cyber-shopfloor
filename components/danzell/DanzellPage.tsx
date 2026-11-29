'use client';

/**
 * Danzell question set readiness (SPEC §19.3). The user uploads the official IASME Excel file; it is read in the
 * browser and each question is matched to their readiness by section. Question numbers, sections, statuses and
 * notes are saved on the device; the question text is kept in memory only and exported only if the user asks.
 * No file (or an unrecognised one): readiness by section with links to the official documents.
 */
import { useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { isOwnCompany, useCompany, useCompanyProgress, useCompanyReady, useContent, useDanzellContent, useOwnContent } from '@/components/providers/ContentProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { Disclaimer } from '@/components/ui/Disclaimer';
import { Pill } from '@/components/ui/Pill';
import { ErrorSummary } from '@/components/own/fields';
import { useProgress } from '@/lib/store/progress';
import { sectionReadiness, topicStatus, type SectionReadiness } from '@/lib/danzell/sections';
import type { DanzellQuestion } from '@/lib/danzell/parse';
import type { DanzellStatus } from '@/lib/engine/progress';
import { download, fileSafe } from '@/lib/own/exportJson';

const TONE: Record<DanzellStatus, 'ok' | 'warn' | 'bad' | 'norm'> = { ready: 'ok', check: 'warn', gap: 'bad', notAssessed: 'norm' };
type Q = { n: string; section: string; text?: string; autoFail?: string };

export function DanzellPage() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const ready = useCompanyReady();
  const content = useDanzellContent();
  const own = useOwnContent();
  const { site } = useContent();
  const update = useProgress((s) => s.updateDanzell);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [autoFails, setAutoFails] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: 'ok' | 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [includeText, setIncludeText] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const saved = progress.danzell;
  const mine = isOwnCompany(company);
  const L = content.statusLabels;

  const sections = useMemo(() => sectionReadiness(company, progress, content, own), [company, progress, content, own]);
  const bySection = useMemo(() => new Map(sections.map((s) => [s.id as string, s])), [sections]);
  const questions: Q[] = (saved?.questions ?? []).map((q) => ({ ...q, text: texts[q.n], autoFail: autoFails[q.n] ?? q.autoFail }));
  const statusOf = (key: string, suggested: DanzellStatus): DanzellStatus => (suggested === 'notAssessed' ? suggested : (saved?.status[key] ?? suggested));
  // Suggested status for a question: its automatic-fail topic on its own, else its section.
  const suggestedFor = (q: Q): DanzellStatus => (q.autoFail ? topicStatus(company, progress, q.autoFail, bySection.get(q.section)) : (bySection.get(q.section)?.status ?? 'check'));
  const sectionTitle = (id: string) => content.sections.find((s) => s.id === id)?.title ?? 'Other questions';
  const topicLabel = (id?: string) => content.autoFailTopics.find((t) => t.id === id)?.label;

  const upload = async (file: File) => {
    setBusy(true);
    setMessage(null);
    try {
      const [{ readWorkbook, MAX_UPLOAD_BYTES }, { parseDanzell }] = await Promise.all([import('@/lib/own/xlsx'), import('@/lib/danzell/parse')]);
      if (file.size > MAX_UPLOAD_BYTES) throw new Error('That file is larger than 5 MB. Use the Excel file from the IASME preview page.');
      const r = parseDanzell(await readWorkbook(await file.arrayBuffer()), content);
      if (r.mode === 'sections') {
        update(company.id, (d) => ({ ...d, questions: undefined, fileName: undefined }));
        setTexts({});
        setMessage({ kind: 'info', text: r.reason });
        return;
      }
      setTexts(Object.fromEntries(r.questions.map((q: DanzellQuestion) => [q.n, q.text])));
      setAutoFails(Object.fromEntries(r.questions.filter((q) => q.autoFail).map((q) => [q.n, q.autoFail!])));
      // Saved on the device: numbers, sections and automatic-fail flags only. Never the question text.
      update(company.id, (d) => ({ ...d, fileName: file.name, questions: r.questions.map((q) => ({ n: q.n, section: q.section, ...(q.autoFail ? { autoFail: q.autoFail } : {}) })) }));
      const other = r.questions.filter((q) => q.section === 'other').length;
      setMessage({ kind: 'ok', text: `Read ${r.questions.length} questions from ${file.name}.${other ? ` ${other} couldn't be matched to a section: check them yourself.` : ''}` });
    } catch (e) {
      setMessage({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const exportWorkbook = async () => {
    const { danzellWorkbook } = await import('@/lib/danzell/workbook');
    const storage = mine ? own.privacyNote : 'Fictional company model. Your notes are stored on this device only.';
    const blob = await danzellWorkbook({
      company: company.name,
      generatedAt: new Date().toISOString(),
      source: saved?.fileName ? `Questions from your file: ${saved.fileName}` : 'Sections only (no question file uploaded)',
      storage,
      notCertification: content.notCertification,
      disclaimer: mine ? site.disclaimer.ownCompanyText : site.disclaimer.text,
      includeText,
      rows: questions.map((q) => {
        const s = bySection.get(q.section);
        return {
          n: q.n,
          section: sectionTitle(q.section),
          autoFail: topicLabel(q.autoFail) ?? '',
          status: L[statusOf(q.n, suggestedFor(q))],
          evidence: s?.evidence ?? 'Check this question yourself',
          notes: saved?.notes[q.n] ?? '',
          ...(includeText && q.text ? { text: q.text } : {}),
        };
      }),
      sections: sections.map((s) => ({ title: s.title, status: L[statusOf(s.id, s.status)], reasons: s.reasons.join(' '), evidence: s.evidence, notes: saved?.notes[s.id] ?? '' })),
    });
    download(blob, `danzell-readiness-workbook-${fileSafe(company.name)}.xlsx`);
  };

  const setNote = (key: string, v: string) => update(company.id, (d) => ({ ...d, notes: { ...d.notes, [key]: v } }));
  const setStatus = (key: string, v: DanzellStatus | '') =>
    update(company.id, (d) => ({ ...d, status: v ? { ...d.status, [key]: v } : Object.fromEntries(Object.entries(d.status).filter(([k]) => k !== key)) }));

  const autoFailQs = questions.filter((q) => q.autoFail);

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="D" eyebrow={ready ? `Danzell readiness · ${company.name}` : 'Danzell readiness'} title={content.intro.title}>
        {content.intro.paragraphs.map((p, i) => (
          <p key={i} className={i ? 'mt-3' : 'text-fg'}>
            {p}
          </p>
        ))}
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
          <Official href={content.intro.previewUrl}>IASME: preview and download the Danzell questions</Official>
          <Official href={content.intro.requirementsUrl}>NCSC: Requirements for IT Infrastructure v3.3 (PDF)</Official>
        </p>
      </PageHeader>
      <aside aria-label="Not certification" className="mt-6 border border-l-4 border-border border-l-fg bg-surface px-4 py-3 text-sm text-muted">
        <p className="eyebrow text-fg">Readiness notes · not certification</p>
        <p className="mt-1 max-w-[80ch]">{content.notCertification}</p>
      </aside>
      <Disclaimer className="mt-4" />

      {!ready ? (
        <p role="status" className="mt-6">
          Loading…
        </p>
      ) : (
        <>
          <section aria-labelledby="dz-upload" className="mt-8 grid gap-4 border-b border-border pb-8 lg:grid-cols-2">
            <div>
              <h2 id="dz-upload" className="h2">
                Your question file
              </h2>
              <p className="mt-1 text-muted">Optional. Without it you still get readiness by section below.</p>
              <label htmlFor="dz-file" className="mt-3 block text-sm font-semibold">
                Upload the official Danzell Excel file (.xlsx)
              </label>
              <input ref={input} id="dz-file" type="file" accept=".xlsx,.xls" className="field mt-1" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
              {busy && <p role="status">Reading the file…</p>}
              <div aria-live="polite" className="mt-3">
                {message?.kind === 'error' ? (
                  <ErrorSummary title="That file couldn't be read:" errors={[message.text]} />
                ) : message ? (
                  <p className={`border border-l-4 px-3 py-2 ${message.kind === 'ok' ? 'border-ok border-l-ok bg-ok-soft' : 'border-warn border-l-warn bg-warn-soft'}`}>{message.text}</p>
                ) : saved?.fileName && !Object.keys(texts).length ? (
                  <p className="text-sm text-muted">
                    Using question numbers from {saved.fileName}. The question text isn&apos;t kept on this device: upload the file again to read it here.
                  </p>
                ) : null}
              </div>
              {saved?.questions && (
                <button type="button" className="btn btn-sm mt-3" onClick={() => (update(company.id, (d) => ({ ...d, questions: undefined, fileName: undefined })), setTexts({}), setMessage(null))}>
                  Forget the uploaded questions
                </button>
              )}
            </div>
            <div className="border border-border bg-surface p-4">
              <h2 className="h3">Danzell readiness workbook</h2>
              <p className="mt-1 text-sm text-muted">A spreadsheet with each question number (or section), your status, the evidence to gather and your notes, to work from when you complete the real assessment.</p>
              <label className="choice mt-3 flex min-h-11 cursor-pointer items-center gap-2">
                <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={includeText} onChange={(e) => setIncludeText(e.target.checked)} />
                <span>Include question text in my export</span>
              </label>
              <p className="text-sm text-muted">Off by default: the questions belong to IASME. Only text from the file you uploaded this visit can be included.</p>
              <button type="button" className="btn btn-primary mt-3" onClick={() => void exportWorkbook()}>
                Download the workbook (.xlsx)
              </button>
            </div>
          </section>

          {questions.length > 0 ? (
            <>
              {autoFailQs.length > 0 && (
                <section aria-labelledby="dz-autofail" className="mt-8 border border-l-4 border-bad-bar border-l-bad-bar bg-surface p-4">
                  <h2 id="dz-autofail" className="h2">
                    Automatic-fail questions first
                  </h2>
                  <p className="mt-1 text-muted">A gap on any of these fails the assessment, so deal with them first.</p>
                  <div className="mt-3 grid gap-3">
                    {autoFailQs.map((q) => (
                      <QuestionCard key={q.n} q={q} s={bySection.get(q.section)} topic={topicLabel(q.autoFail)} status={statusOf(q.n, suggestedFor(q))} note={saved?.notes[q.n] ?? ''} labels={L} onNote={setNote} onStatus={setStatus} overridden={!!saved?.status[q.n]} />
                    ))}
                  </div>
                </section>
              )}
              {[...content.sections.map((s) => s.id as string), 'other'].map((sid) => {
                const list = questions.filter((q) => q.section === sid && !q.autoFail);
                if (!list.length) return null;
                const s = bySection.get(sid);
                return (
                  <section key={sid} aria-labelledby={`dz-${sid}`} className="mt-8">
                    <h2 id={`dz-${sid}`} className="h2 flex flex-wrap items-center gap-3">
                      {sectionTitle(sid)} {s && <Pill tone={TONE[s.status]}>{L[s.status]}</Pill>}
                    </h2>
                    {s && <p className="mt-1 text-sm text-muted">{s.reasons.join(' ')}</p>}
                    <div className="mt-3 grid gap-3">
                      {list.map((q) => (
                        <QuestionCard key={q.n} q={q} s={s} status={statusOf(q.n, suggestedFor(q))} note={saved?.notes[q.n] ?? ''} labels={L} onNote={setNote} onStatus={setStatus} overridden={!!saved?.status[q.n]} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </>
          ) : (
            <section aria-labelledby="dz-sections" className="mt-8">
              <h2 id="dz-sections" className="h2">
                Readiness by section
              </h2>
              <p className="mt-1 max-w-[70ch] text-muted">
                From your {mine ? 'readiness answers' : 'model'} and Module B. Automatic-fail topics: {content.autoFailTopics.map((t) => t.label).join('; ')}.
              </p>
              <div className="mt-3 grid gap-3">
                {sections.map((s) => (
                  <SectionCard key={s.id} s={s} prefixes={content.sections.find((x) => x.id === s.id)?.prefixes.join(', ')} status={statusOf(s.id, s.status)} note={saved?.notes[s.id] ?? ''} labels={L} onNote={setNote} onStatus={setStatus} overridden={!!saved?.status[s.id]} autoFail={content.autoFailTopics.filter((t) => t.section === s.id).map((t) => t.label)} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}

function Official({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="link inline-flex items-center gap-1 font-semibold" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  );
}

type CardProps = {
  status: DanzellStatus;
  note: string;
  labels: Record<DanzellStatus, string>;
  onNote: (key: string, v: string) => void;
  onStatus: (key: string, v: DanzellStatus | '') => void;
  overridden: boolean;
};

function StatusAndNotes({ id, label, status, note, labels, onNote, onStatus, overridden }: CardProps & { id: string; label: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[15rem_1fr]">
      <div>
        {status === 'notAssessed' ? (
          <p className="text-sm font-semibold">Status</p>
        ) : (
          <label htmlFor={`st-${id}`} className="text-sm font-semibold">
            Your status<span className="sr-only"> for {label}</span>
          </label>
        )}
        {status === 'notAssessed' ? (
          // Information-only section (Insurance): nothing to rate.
          <p id={`st-${id}`} className="mt-1 flex min-h-11 items-center border border-border bg-surface-2 px-3 text-sm">
            {labels.notAssessed}: information only
          </p>
        ) : (
          <select id={`st-${id}`} className="field mt-1" value={overridden ? status : ''} onChange={(e) => onStatus(id, e.target.value as DanzellStatus | '')}>
            <option value="">Suggested: {labels[status]}</option>
            {(['ready', 'gap', 'check'] as const).map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        )}
      </div>
      <div>
        <label htmlFor={`nt-${id}`} className="text-sm font-semibold">
          Your notes<span className="sr-only"> for {label}</span>
        </label>
        <textarea id={`nt-${id}`} className="field mt-1 min-h-11 resize-y" rows={2} value={note} onChange={(e) => onNote(id, e.target.value)} />
      </div>
    </div>
  );
}

function QuestionCard({ q, s, topic, ...rest }: CardProps & { q: Q; s?: SectionReadiness; topic?: string }) {
  return (
    <article className="border border-border bg-surface p-3 sm:p-4" data-testid="dz-question" aria-labelledby={`q-${q.n}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`q-${q.n}`} className="mono font-semibold">
          {q.n}
        </h3>
        <Pill tone={TONE[rest.status]}>{rest.labels[rest.status]}</Pill>
        {topic && <span className="badge badge-warn h-auto whitespace-normal text-left">Automatic fail · {topic}</span>}
      </div>
      <p className="mt-1">{q.text ?? <span className="text-muted">Question text not kept on this device: see the official file.</span>}</p>
      <p className="mt-2 text-sm">
        <span className="font-semibold">Evidence to gather: </span>
        {s?.evidence ?? 'Check this question yourself against the official guidance.'}
      </p>
      <div className="mt-3">
        <StatusAndNotes id={q.n} label={`question ${q.n}`} {...rest} />
      </div>
    </article>
  );
}

function SectionCard({ s, autoFail, prefixes, ...rest }: CardProps & { s: SectionReadiness; autoFail: string[]; prefixes?: string }) {
  return (
    <article className="border border-border bg-surface p-3 sm:p-4" data-testid="dz-section" aria-labelledby={`s-${s.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`s-${s.id}`} className="h3">
          {prefixes && <span className="mono text-muted">{prefixes} · </span>}
          {s.title}
        </h3>
        <Pill tone={TONE[rest.status]}>{rest.labels[rest.status]}</Pill>
        {autoFail.length > 0 && <span className="badge badge-warn">Includes automatic-fail topics</span>}
      </div>
      <ul className="mt-1 list-disc pl-5 text-sm text-muted">
        {s.reasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ul>
      <p className="mt-2 text-sm">
        <span className="font-semibold">Evidence to gather: </span>
        {s.evidence}
      </p>
      <div className="mt-3">
        <StatusAndNotes id={s.id} label={s.title} {...rest} />
      </div>
    </article>
  );
}
