'use client';

/**
 * Preview before saving (SPEC §19.1): builds the company with the same adapter and validation as supplied models
 * (loaded only now, so the page's first load stays small) and shows what came out, then saves it on the device.
 */
import { useEffect, useState } from 'react';
import { useOwnContent } from '@/components/providers/ContentProvider';
import { useOwnState, saveOwnRecord } from '@/lib/own/registry';
import type { BuildResult } from '@/lib/own/build';
import type { Draft, OwnRecord, Readiness } from '@/lib/own/types';
import { ErrorSummary } from './fields';

export function OwnPreview({ draft, readiness, id, result: given, onSaved, onFix }: {
  draft?: Draft;
  readiness?: Readiness;
  id?: string;
  /** An already-built result (JSON import); otherwise it is built from the draft. */
  result?: BuildResult;
  onSaved: (r: OwnRecord, stored: boolean) => void;
  onFix?: () => void;
}) {
  const own = useOwnContent();
  const { records } = useOwnState();
  const [built, setBuilt] = useState<BuildResult | null>(given ?? null);
  const [saving, setSaving] = useState(false);
  const takenKey = records.map((r) => r.id).join('|');

  useEffect(() => {
    if (given || !draft) return;
    let live = true;
    void import('@/lib/own/build').then(({ buildOwn }) => {
      if (live) setBuilt(buildOwn(draft, readiness ?? {}, own, { id, takenIds: takenKey ? takenKey.split('|') : [] }));
    });
    return () => {
      live = false;
    };
  }, [given, draft, readiness, own, id, takenKey]);

  if (!built) return <p role="status">Checking your company…</p>;
  if (!built.ok)
    return (
      <div className="grid gap-3">
        <ErrorSummary title="Some things need fixing before this can be saved:" errors={built.errors} />
        {onFix && (
          <div>
            <button type="button" className="btn" onClick={onFix}>
              Go back and fix
            </button>
          </div>
        )}
      </div>
    );

  const c = built.record.company;
  const findings = c.assets.reduce((n, a) => n + a.findings.length, 0);
  // The adapter's warnings are written for content authors; keep the ones that matter here, in plain words.
  const warnings = [
    ...(findings === 0 ? ['No gaps recorded yet: after saving, answer the readiness questions so the modules and report reflect your position.'] : []),
    ...(c.people.some((p) => p.isBoardLevel) ? [] : ['Nobody is marked as board level. The Cyber Essentials declaration must be signed by a board-level person, so add one if you can.']),
    ...built.warnings.filter((w) => !/^No (findings for control|Cyber Essentials findings|board-level person)/.test(w)),
  ];
  const counts = [
    ['Areas', c.zones.length],
    ['Devices and services', c.assets.length],
    ['People', c.people.length],
    ['Suppliers', c.suppliers.length],
    ['Data', c.dataAssets.length],
    ['Readiness findings', findings],
  ] as const;

  const save = async () => {
    setSaving(true);
    const stored = await saveOwnRecord(built.record);
    setSaving(false);
    onSaved(built.record, stored);
  };

  return (
    <div className="grid gap-4" data-testid="own-preview">
      <div className="border border-border bg-surface p-4">
        <p className="eyebrow">Preview · {own.privacyNote}</p>
        <p className="h3 mt-1">{c.name}</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
          {counts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-border py-1">
              <dt className="text-muted">{k}</dt>
              <dd className="mono font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted">
          Module C: {c.plus ? `${c.plus.devices.length} device type(s) and ${c.plus.cloud.length} cloud service(s) can be tested.` : 'not available until you add at least one in-scope computer, laptop, phone or tablet.'}
        </p>
      </div>
      {warnings.length > 0 && (
        <div className="border border-l-4 border-warn border-l-warn bg-warn-soft p-3">
          <p className="font-semibold">Worth knowing</p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {built.generated.length > 0 && (
        <details className="border border-border bg-surface p-3">
          <summary className="cursor-pointer font-semibold">What the simulator filled in ({built.generated.length})</summary>
          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
            {built.generated.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </details>
      )}
      <div>
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save on this device'}
        </button>
      </div>
    </div>
  );
}
