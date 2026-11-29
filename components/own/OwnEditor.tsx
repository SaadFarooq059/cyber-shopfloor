'use client';

/**
 * Guided step-by-step form for the user's own company (SPEC §19.1): about, areas, people, suppliers, devices and
 * services, data, then check and save. Plain words for non-technical users; one step at a time.
 */
import { useEffect, useRef, useState } from 'react';
import { useOwnContent } from '@/components/providers/ContentProvider';
import { ASSET_CATEGORIES, DATA_TYPES, ROLE_KEYS, SUPPLIER_ACCESS, SUPPLIER_KINDS, ZONE_TYPES } from '@/lib/schema/keys';
import { nextId } from '@/lib/own/convert';
import { draftProblems, type DraftProblem } from '@/lib/own/validate';
import type { Draft, OwnRecord, Readiness } from '@/lib/own/types';
import { CheckField, CheckList, ErrorSummary, ItemCard, SelectField, TextField } from './fields';
import { OwnPreview } from './OwnPreview';

type Step = DraftProblem['step'] | 'check';
const STEPS: { id: Step; title: string; intro: string }[] = [
  { id: 'about', title: 'About your company', intro: 'Just the basics. Only the name is needed.' },
  { id: 'zones', title: 'Areas', intro: 'The main areas of your business. Add an "Online services" area for things like email and cloud storage.' },
  { id: 'people', title: 'People and roles', intro: 'A few key roles: who uses or looks after the systems, and who is board level.' },
  { id: 'suppliers', title: 'Suppliers', intro: 'Companies that look after your IT or machines, or provide online services.' },
  { id: 'assets', title: 'Devices and services', intro: 'Computers, phones, network kit, machines with controllers and the online services you use. Group similar ones ("Office PCs", how many: 6).' },
  { id: 'data', title: 'Data', intro: 'The information that matters most, and where it is kept.' },
  { id: 'check', title: 'Check and save', intro: 'See what the simulator built from your answers before saving it on this device.' },
];

const QUICK_ZONES: { name: string; type: (typeof ZONE_TYPES)[number] }[] = [
  { name: 'Office', type: 'office' },
  { name: 'Production floor', type: 'production' },
  { name: 'Stores', type: 'stores' },
  { name: 'Online services', type: 'cloud' },
];

const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

export function OwnEditor({ initial, readiness, id, onSaved, onCancel }: {
  initial: Draft;
  readiness: Readiness;
  id?: string;
  onSaved: (r: OwnRecord, stored: boolean) => void;
  onCancel: () => void;
}) {
  const own = useOwnContent();
  const L = own.labels;
  const [draft, setDraft] = useState<Draft>(initial);
  const [step, setStep] = useState<Step>('about');
  const [errors, setErrors] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const index = STEPS.findIndex((s) => s.id === step);
  const meta = STEPS[index]!;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (errors.length) document.getElementById('editor-errors')?.focus();
  }, [errors]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const patch = <K extends 'zones' | 'people' | 'suppliers' | 'assets' | 'data'>(k: K, i: number, v: Partial<Draft[K][number]>) =>
    setDraft((d) => ({ ...d, [k]: d[k].map((x, j) => (j === i ? { ...x, ...v } : x)) }));
  const remove = <K extends 'zones' | 'people' | 'suppliers' | 'assets' | 'data'>(k: K, i: number) => setDraft((d) => ({ ...d, [k]: d[k].filter((_, j) => j !== i) }));

  const go = (to: number) => {
    if (to > index && step !== 'check') {
      const problems = draftProblems(draft).filter((p) => p.step === step).map((p) => p.message);
      setErrors(problems);
      if (problems.length) return;
    } else setErrors([]);
    setStep(STEPS[to]!.id);
  };

  const opts = <K extends string>(keys: readonly K[], labels: Record<K, string>) => keys.map((k) => ({ value: k, label: labels[k] }));
  const zoneOpts = draft.zones.map((z) => ({ value: z.id, label: z.name || '(unnamed area)' }));

  return (
    <section aria-labelledby="editor-step" className="border border-border-strong bg-surface-2 p-3 sm:p-5">
      <nav aria-label="Steps">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {STEPS.map((s, i) => (
            <li key={s.id} aria-current={s.id === step ? 'step' : undefined} className={s.id === step ? 'font-semibold text-fg' : 'text-muted'}>
              <span className="mono">{String(i + 1).padStart(2, '0')}</span> {s.title}
            </li>
          ))}
        </ol>
      </nav>
      <h2 id="editor-step" ref={heading} tabIndex={-1} className="h2 mt-4">
        {meta.title}
        <span className="sr-only">
          {' '}
          (step {index + 1} of {STEPS.length})
        </span>
      </h2>
      <p className="mt-1 max-w-[70ch] text-muted">{meta.intro}</p>
      <div className="mt-4">
        <ErrorSummary id="editor-errors" title="Please fix this before going on:" errors={errors} />
      </div>

      <div className="mt-4 grid gap-3">
        {step === 'about' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Company name" required value={draft.name} onChange={(v) => set('name', v)} hint="It stays on this device." />
            <TextField label="Where you are" value={draft.location ?? ''} onChange={(v) => set('location', v)} hint="Optional, e.g. South Yorkshire." />
            <TextField label="What you make" value={draft.description ?? ''} onChange={(v) => set('description', v)} hint="Optional, one sentence." />
            <TextField label="Number of staff" type="number" inputMode="numeric" min={1} value={draft.headcount?.toString() ?? ''} onChange={(v) => set('headcount', num(v))} />
          </div>
        )}

        {step === 'zones' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">Quick add:</span>
              {QUICK_ZONES.filter((q) => !draft.zones.some((z) => z.name.toLowerCase() === q.name.toLowerCase())).map((q) => (
                <button key={q.name} type="button" className="btn btn-sm" onClick={() => set('zones', [...draft.zones, { id: nextId('z', draft.zones), ...q }])}>
                  + {q.name}
                </button>
              ))}
            </div>
            {draft.zones.map((z, i) => (
              <ItemCard key={z.id} legend={`Area ${i + 1}`} onRemove={() => remove('zones', i)} removeLabel={`Remove ${z.name || `area ${i + 1}`}`}>
                <TextField label="Name" required value={z.name} onChange={(v) => patch('zones', i, { name: v })} />
                <SelectField label="Type of area" value={z.type} onChange={(v) => patch('zones', i, { type: v })} options={opts(ZONE_TYPES, L.zoneTypes)} />
              </ItemCard>
            ))}
            <AddButton label="Add an area" onClick={() => set('zones', [...draft.zones, { id: nextId('z', draft.zones), name: '', type: 'office' }])} />
          </>
        )}

        {step === 'people' && (
          <>
            <p className="border-l-4 border-fg bg-surface px-3 py-2 text-sm">{own.namesHint}</p>
            {draft.people.map((p, i) => (
              <ItemCard key={p.id} legend={`Person ${i + 1}`} onRemove={() => remove('people', i)} removeLabel={`Remove ${p.jobTitle || `person ${i + 1}`}`}>
                <TextField label="Job title" required value={p.jobTitle} onChange={(v) => patch('people', i, { jobTitle: v })} />
                <TextField label="Name (optional)" value={p.name ?? ''} onChange={(v) => patch('people', i, { name: v || undefined })} />
                <SelectField label="Role" value={p.role} onChange={(v) => patch('people', i, { role: v })} options={opts(ROLE_KEYS, L.roles)} />
                <SelectField label="Works mostly in" value={p.zoneId} onChange={(v) => patch('people', i, { zoneId: v })} options={zoneOpts} placeholder="Choose an area" />
                <CheckField label="Board level (director or owner)" checked={!!p.isBoardLevel} onChange={(v) => patch('people', i, { isBoardLevel: v || undefined })} />
              </ItemCard>
            ))}
            <AddButton label="Add a person" onClick={() => set('people', [...draft.people, { id: nextId('p', draft.people), jobTitle: '', role: 'allStaff', zoneId: draft.zones[0]?.id ?? '' }])} />
          </>
        )}

        {step === 'suppliers' && (
          <>
            {draft.suppliers.map((s, i) => (
              <ItemCard key={s.id} legend={`Supplier ${i + 1}`} onRemove={() => remove('suppliers', i)} removeLabel={`Remove ${s.name || `supplier ${i + 1}`}`}>
                <TextField label="Supplier name" required value={s.name} onChange={(v) => patch('suppliers', i, { name: v })} />
                <TextField label="What they do for you" required value={s.service} onChange={(v) => patch('suppliers', i, { service: v })} />
                <SelectField label="Type" value={s.kind} onChange={(v) => patch('suppliers', i, { kind: v })} options={opts(SUPPLIER_KINDS, L.supplierKinds)} />
                <SelectField label="Access to your systems" value={s.access} onChange={(v) => patch('suppliers', i, { access: v })} options={opts(SUPPLIER_ACCESS, L.access)} />
              </ItemCard>
            ))}
            <AddButton label="Add a supplier" onClick={() => set('suppliers', [...draft.suppliers, { id: nextId('s', draft.suppliers), name: '', service: '', kind: 'itProvider', access: 'none' }])} />
          </>
        )}

        {step === 'assets' && (
          <>
            {draft.assets.map((a, i) => (
              <ItemCard key={a.id} legend={`Device or service ${i + 1}`} onRemove={() => remove('assets', i)} removeLabel={`Remove ${a.name || `device ${i + 1}`}`}>
                <TextField label="Name" required value={a.name} onChange={(v) => patch('assets', i, { name: v })} hint='e.g. "Office PCs", "Router", "Email and files", "CNC machine"' />
                <SelectField label="Type" value={a.category} onChange={(v) => patch('assets', i, { category: v, ...(v === 'Cloud' ? { internetConnected: true } : {}) })} options={opts(ASSET_CATEGORIES, L.categories)} />
                <SelectField label="Area" value={a.zoneId} onChange={(v) => patch('assets', i, { zoneId: v })} options={zoneOpts} placeholder="Choose an area" />
                <TextField label="How many" type="number" inputMode="numeric" min={1} max={50} value={a.units?.toString() ?? ''} onChange={(v) => patch('assets', i, { units: num(v) })} hint="Leave blank for one." />
                <CheckField label="Connected to the internet" checked={a.internetConnected} onChange={(v) => patch('assets', i, { internetConnected: v })} />
                <SelectField
                  label="Looked after by (optional)"
                  value={a.ownerId ?? ''}
                  onChange={(v) => patch('assets', i, { ownerId: v || undefined })}
                  options={draft.people.map((p) => ({ value: p.id, label: p.jobTitle || '(no job title)' }))}
                  placeholder="Nobody chosen"
                />
                <div className="sm:col-span-2">
                  <CheckList
                    legend="Suppliers involved (optional)"
                    items={draft.suppliers.map((s) => ({ id: s.id, label: s.name || '(unnamed supplier)' }))}
                    selected={a.supplierIds ?? []}
                    onChange={(ids) => patch('assets', i, { supplierIds: ids.length ? ids : undefined })}
                    empty="No suppliers added."
                  />
                </div>
              </ItemCard>
            ))}
            <AddButton
              label="Add a device or service"
              onClick={() => set('assets', [...draft.assets, { id: nextId('a', draft.assets), name: '', zoneId: draft.zones[0]?.id ?? '', category: 'IT', internetConnected: true }])}
            />
          </>
        )}

        {step === 'data' && (
          <>
            {draft.data.map((d, i) => (
              <ItemCard key={d.id} legend={`Data ${i + 1}`} onRemove={() => remove('data', i)} removeLabel={`Remove ${d.name || `data ${i + 1}`}`}>
                <TextField label="What it is" required value={d.name} onChange={(v) => patch('data', i, { name: v })} hint='e.g. "Customer orders", "Drawings", "Payroll"' />
                <SelectField label="Type" value={d.type} onChange={(v) => patch('data', i, { type: v })} options={opts(DATA_TYPES, L.dataTypes)} />
                <div className="sm:col-span-2">
                  <CheckList
                    legend="Kept on"
                    items={draft.assets.map((a) => ({ id: a.id, label: a.name || '(unnamed device)' }))}
                    selected={d.storedOn}
                    onChange={(ids) => patch('data', i, { storedOn: ids })}
                    empty="Add devices and services first."
                  />
                </div>
              </ItemCard>
            ))}
            <AddButton label="Add data" onClick={() => set('data', [...draft.data, { id: nextId('d', draft.data), name: '', type: 'customer', storedOn: [] }])} />
          </>
        )}

        {step === 'check' && <OwnPreview draft={draft} readiness={readiness} id={id} onSaved={onSaved} onFix={() => setStep('about')} />}
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
        {index > 0 && (
          <button type="button" className="btn" onClick={() => go(index - 1)}>
            Back
          </button>
        )}
        {step !== 'check' && (
          <button type="button" className="btn btn-primary" onClick={() => go(index + 1)}>
            Next: {STEPS[index + 1]!.title}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div>
      <button type="button" className="btn" onClick={onClick}>
        + {label}
      </button>
    </div>
  );
}
