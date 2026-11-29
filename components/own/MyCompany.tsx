'use client';

/**
 * "Your own company" (SPEC §19): saved models on this device, three ways to create one (guided form, spreadsheet,
 * JSON file), export, and "Delete all my data". Nothing here sends anything anywhere.
 */
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useOwnContent } from '@/components/providers/ContentProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { useProgress } from '@/lib/store/progress';
import { deleteAllMyData, deleteOwnRecord, useOwnState } from '@/lib/own/registry';
import { answeredCount } from '@/lib/own/readiness';
import { download, fileSafe, ownExportText } from '@/lib/own/exportJson';
import { emptyDraft, type Draft, type OwnRecord, type Readiness } from '@/lib/own/types';
import type { BuildResult } from '@/lib/own/build';
import { ErrorSummary, TextField } from './fields';
import { OwnEditor } from './OwnEditor';
import { OwnPreview } from './OwnPreview';

type Mode =
  | { kind: 'list' }
  | { kind: 'edit'; draft: Draft; readiness: Readiness; id?: string }
  | { kind: 'preview'; title: string; draft?: Draft; readiness?: Readiness; result?: BuildResult; notes?: string[] };

const TEMPLATE = '/templates/your-company-template.xlsx';

export function MyCompany() {
  const own = useOwnContent();
  const { status, records } = useOwnState();
  const selected = useProgress((s) => s.companyId);
  const setCompany = useProgress((s) => s.setCompany);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [saved, setSaved] = useState<{ name: string; id: string; stored: boolean } | null>(null);

  const onSaved = (r: OwnRecord, stored: boolean) => {
    setCompany(r.id);
    setSaved({ name: r.company.name, id: r.id, stored });
    setMode({ kind: 'list' });
    requestAnimationFrame(() => document.getElementById('saved-status')?.focus());
  };

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader mark="Y" eyebrow="Your own company · stored on this device only" title={own.intro.title}>
        {own.intro.paragraphs.map((p, i) => (
          <p key={i} className={i ? 'mt-3' : 'text-fg'}>
            {p}
          </p>
        ))}
      </PageHeader>
      <aside aria-label="Not certification" className="mt-6 border border-l-4 border-border border-l-fg bg-surface px-4 py-3 text-sm text-muted">
        <p className="eyebrow text-fg">Readiness notes · not certification</p>
        <p className="mt-1 max-w-[80ch]">{own.notCertification}</p>
      </aside>

      {status === 'unavailable' && (
        <p role="status" className="mt-4 border border-l-4 border-warn border-l-warn bg-warn-soft px-4 py-3">
          This browser isn&apos;t letting the simulator store data on this device (for example in a private window). You can still build and use your company for this visit: use Export to keep a copy.
        </p>
      )}
      {saved && (
        <p id="saved-status" tabIndex={-1} role="status" className="mt-4 border border-l-4 border-ok border-l-ok bg-ok-soft px-4 py-3">
          {saved.name} is saved {saved.stored ? 'on this device' : 'for this visit only (this browser blocks storage: export it to keep it)'} and selected.{' '}
          <Link className="link" href={`/my-company/readiness/?id=${saved.id}`}>
            Next: answer the readiness questions
          </Link>
        </p>
      )}

      {mode.kind === 'edit' && (
        <div className="mt-8">
          <OwnEditor initial={mode.draft} readiness={mode.readiness} id={mode.id} onSaved={onSaved} onCancel={() => setMode({ kind: 'list' })} />
        </div>
      )}
      {mode.kind === 'preview' && (
        <section aria-labelledby="preview-h" className="mt-8 border border-border-strong bg-surface-2 p-3 sm:p-5">
          <h2 id="preview-h" className="h2">
            {mode.title}
          </h2>
          {mode.notes && mode.notes.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-sm text-muted">
              {mode.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
          <div className="mt-4">
            <OwnPreview draft={mode.draft} readiness={mode.readiness} result={mode.result} onSaved={onSaved} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {mode.draft && (
              <button type="button" className="btn" onClick={() => setMode({ kind: 'edit', draft: mode.draft!, readiness: mode.readiness ?? {} })}>
                Check it in the step-by-step form
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => setMode({ kind: 'list' })}>
              Cancel
            </button>
          </div>
        </section>
      )}

      {mode.kind === 'list' && (
        <>
          <Saved
            records={records}
            selected={selected}
            onUse={(r) => setCompany(r.id)}
            onEdit={(r) => setMode({ kind: 'edit', draft: r.draft, readiness: r.readiness, id: r.id })}
          />
          <Create
            takenIds={records.map((r) => r.id)}
            onStart={() => setMode({ kind: 'edit', draft: emptyDraft(), readiness: {} })}
            onPreview={(p) => setMode({ kind: 'preview', ...p })}
          />
          <DeleteAll count={records.length} />
        </>
      )}
    </main>
  );
}

function Section({ n, id, title, children }: { n: string; id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8 grid gap-4 border-b border-border pb-8 md:grid-cols-[minmax(5rem,9rem)_1fr] md:gap-x-6">
      <span className="secnum" aria-hidden="true">
        {n}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="h2">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

function Saved({ records, selected, onUse, onEdit }: { records: OwnRecord[]; selected: string | null; onUse: (r: OwnRecord) => void; onEdit: (r: OwnRecord) => void }) {
  const own = useOwnContent();
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <Section n="01" id="saved" title="Saved on this device">
      {records.length === 0 ? (
        <p className="mt-2 text-muted">Nothing saved yet. Create your company below.</p>
      ) : (
        <ul className="mt-3 border-t border-border-strong">
          {records.map((r) => {
            const n = answeredCount(r.draft.assets, r.readiness, own);
            const isSel = r.id === selected;
            return (
              <li key={r.id} className="grid gap-2 border-b border-border py-3 lg:grid-cols-[1fr_auto]" data-testid="own-record">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {r.company.name} {isSel && <span className="badge border-fg text-fg">Selected</span>}
                  </p>
                  <p className="mono text-xs uppercase text-muted">
                    {r.company.zones.length} areas · {r.company.assets.length} devices and services · readiness {n.answered} of {n.total} answered · saved {new Date(r.savedAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!isSel && (
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => onUse(r)}>
                      Use {r.company.name}
                    </button>
                  )}
                  <Link className="btn btn-sm" href={`/my-company/readiness/?id=${r.id}`}>
                    Readiness questions
                  </Link>
                  <button type="button" className="btn btn-sm" onClick={() => onEdit(r)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => download(new Blob([ownExportText(r)], { type: 'application/json' }), `${fileSafe(r.company.name)}.json`)}>
                    Export
                  </button>
                  {confirm === r.id ? (
                    <>
                      <button type="button" className="btn btn-sm" onClick={() => void deleteOwnRecord(r.id).then(() => setConfirm(null))}>
                        Yes, delete {r.company.name}
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirm(null)}>
                        Keep it
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-sm" onClick={() => setConfirm(r.id)}>
                      Delete
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {records.length > 0 && (
        <p className="mt-3 text-sm text-muted">
          The selected company is used by the factory, every module, the <Link className="link" href="/report/">readiness report</Link> and the{' '}
          <Link className="link" href="/danzell/">Danzell readiness</Link> page.
        </p>
      )}
    </Section>
  );
}

function Create({ takenIds, onStart, onPreview }: { takenIds: string[]; onStart: () => void; onPreview: (p: Omit<Extract<Mode, { kind: 'preview' }>, 'kind'>) => void }) {
  const own = useOwnContent();
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ where: 'sheet' | 'json'; list: string[] } | null>(null);
  const [busy, setBusy] = useState<'sheet' | 'json' | null>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  const jsonInput = useRef<HTMLInputElement>(null);

  const readSheet = async (file: File) => {
    setErrors(null);
    if (!name.trim()) return setErrors({ where: 'sheet', list: ['Type your company name first (it isn\'t in the spreadsheet).'] });
    setBusy('sheet');
    try {
      const [{ readWorkbook, MAX_UPLOAD_BYTES }, { parseSheets }] = await Promise.all([import('@/lib/own/xlsx'), import('@/lib/own/sheet')]);
      if (file.size > MAX_UPLOAD_BYTES) throw new Error('That file is larger than 5 MB. Use the template, which is much smaller.');
      const r = parseSheets(await readWorkbook(await file.arrayBuffer()), own, name.trim());
      if (r.errors.length) setErrors({ where: 'sheet', list: r.errors });
      else onPreview({ title: `From your spreadsheet: ${file.name}`, draft: r.draft, readiness: r.readiness, notes: r.notes });
    } catch (e) {
      setErrors({ where: 'sheet', list: [(e as Error).message] });
    } finally {
      setBusy(null);
      if (sheetInput.current) sheetInput.current.value = '';
    }
  };

  const readJson = async (file: File) => {
    setErrors(null);
    setBusy('json');
    try {
      const { importOwnJson } = await import('@/lib/own/json');
      const result = importOwnJson(await file.text(), own, takenIds);
      if (!result.ok) setErrors({ where: 'json', list: result.errors });
      else onPreview({ title: `From your file: ${file.name}`, result, draft: result.record.draft, readiness: result.record.readiness });
    } finally {
      setBusy(null);
      if (jsonInput.current) jsonInput.current.value = '';
    }
  };

  return (
    <Section n="02" id="create" title="Create your company">
      <p className="mt-1 max-w-[70ch] text-muted">Choose whichever is easiest. You can switch to the step-by-step form to check anything before saving.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="border border-border bg-surface p-4">
          <p className="eyebrow">Option A</p>
          <h3 className="h3 mt-1">Step by step</h3>
          <p className="mt-1 text-sm text-muted">A short guided form in plain words. About 10 minutes.</p>
          <button type="button" className="btn btn-primary mt-3" onClick={onStart}>
            Start the step-by-step form
          </button>
        </div>
        <div className="border border-border bg-surface p-4">
          <p className="eyebrow">Option B</p>
          <h3 className="h3 mt-1">Spreadsheet</h3>
          <p className="mt-1 text-sm text-muted">Download the template, fill it in (dropdowns help), then upload it here. It is read in your browser.</p>
          <a className="btn mt-3" href={TEMPLATE} download>
            Download the template (.xlsx)
          </a>
          <TextField className="mt-3" label="Company name" value={name} onChange={setName} hint="Needed for the spreadsheet route. It stays on this device." />
          <label className="mt-3 block text-sm font-semibold" htmlFor="sheet-file">
            Upload your filled-in spreadsheet
          </label>
          <input
            ref={sheetInput}
            id="sheet-file"
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="field mt-1"
            onChange={(e) => e.target.files?.[0] && void readSheet(e.target.files[0])}
          />
          {busy === 'sheet' && <p role="status">Reading the spreadsheet…</p>}
          {errors?.where === 'sheet' && (
            <div className="mt-3">
              <ErrorSummary title="The spreadsheet needs a few fixes:" errors={errors.list} />
            </div>
          )}
        </div>
        <div className="border border-border bg-surface p-4">
          <p className="eyebrow">Option C</p>
          <h3 className="h3 mt-1">Import a saved file</h3>
          <p className="mt-1 text-sm text-muted">A .json file you exported from this page earlier (for example on another device).</p>
          <label className="mt-3 block text-sm font-semibold" htmlFor="json-file">
            Choose the exported file
          </label>
          <input ref={jsonInput} id="json-file" type="file" accept=".json,application/json" className="field mt-1" onChange={(e) => e.target.files?.[0] && void readJson(e.target.files[0])} />
          {busy === 'json' && <p role="status">Reading the file…</p>}
          {errors?.where === 'json' && (
            <div className="mt-3">
              <ErrorSummary title="That file can't be imported:" errors={errors.list} />
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}

function DeleteAll({ count }: { count: number }) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle');
  return (
    <Section n="03" id="delete-all" title="Delete all my data">
      <p className="mt-1 max-w-[70ch] text-muted">
        Removes every company you created on this device, with its progress, report edits and Danzell notes. Exported files you saved elsewhere are not affected.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {step === 'confirm' ? (
          <>
            <button
              type="button"
              className="btn border-bad-bar"
              onClick={() =>
                void deleteAllMyData().then(() => {
                  setStep('done');
                })
              }
            >
              Yes, delete everything
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setStep('idle')}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => setStep('confirm')} disabled={count === 0}>
            Delete all my data
          </button>
        )}
        {step === 'done' && (
          <p role="status" className="font-semibold">
            Done: all your company data has been deleted from this device.
          </p>
        )}
      </div>
    </Section>
  );
}
