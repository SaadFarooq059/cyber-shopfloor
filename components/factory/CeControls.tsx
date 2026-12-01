'use client';

/**
 * "Cyber Essentials controls" in the asset inspector: the five controls, whether each applies to this asset and why,
 * what to check on it, and its status from Module B or "Your own company" (a gap links to the fix in B2 or the row in
 * the readiness sheet, B5). Trainer view: larger type, and the controls revealed one at a time (key C).
 */
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useContent } from '@/components/providers/ContentProvider';
import { ResourceLink } from '@/components/resources/ResourceLinks';
import type { CeApplicability } from '@/lib/schema/ce';
import type { CeLevel } from '@/lib/ce/applicability';
import { STATUS_MARK, type AssetCeView, type CeStatus } from '@/lib/ce/status';

const LEVEL: Record<CeLevel, { mark: string; cls: string }> = {
  applies: { mark: '●', cls: 'border-fg text-fg' },
  partly: { mark: '◐', cls: 'border-fg text-fg' },
  notApplicable: { mark: '–', cls: 'badge-norm' },
  check: { mark: '?', cls: 'badge-warn' },
};
const STATUS_CLS: Record<CeStatus['kind'], string> = { met: 'badge-ok', gap: 'badge-alarm', notChecked: 'badge-norm' };

const TRAINER_KEY = 'css-ce-trainer';
function loadTrainer(): boolean {
  try {
    return sessionStorage.getItem(TRAINER_KEY) === '1';
  } catch {
    return false;
  }
}
function saveTrainer(on: boolean) {
  try {
    sessionStorage.setItem(TRAINER_KEY, on ? '1' : '0');
  } catch {
    /* storage unavailable: trainer view resets next visit */
  }
}

/** The C key: no modifiers, not while typing, not under an open dialog. */
export function isRevealKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'target'>): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'c') return false;
  const el = e.target as HTMLElement | null;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return false;
  return !document.querySelector('dialog[open]');
}

export function CeControls({ view, rules }: { view: AssetCeView; rules: CeApplicability }) {
  const { resources } = useContent();
  // Only rendered once something is selected (never on the server), so storage can be read straight away.
  const [trainer, setTrainer] = useState(loadTrainer);
  const [shown, setShown] = useState(1);
  const [said, setSaid] = useState('');
  const heads = useRef<(HTMLHeadingElement | null)[]>([]);
  const uid = useId();
  const total = view.controls.length;
  const visible = trainer && !view.outOfScope ? Math.min(shown, total) : total;

  const reveal = (focus: boolean) => {
    if (visible >= total) return;
    const next = visible + 1;
    setShown(next);
    const c = view.controls[next - 1]!;
    setSaid(`Control ${next} of ${total}: ${c.label}, ${rules.levels[c.level]}.`);
    if (focus) requestAnimationFrame(() => heads.current[next - 1]?.focus());
  };
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  });

  useEffect(() => {
    if (!trainer || view.outOfScope) return;
    const onKey = (e: KeyboardEvent) => {
      if (!isRevealKey(e)) return;
      e.preventDefault();
      revealRef.current(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trainer, view.outOfScope]);

  const toggleTrainer = () => {
    const on = !trainer;
    setTrainer(on);
    saveTrainer(on);
    setShown(1);
    setSaid(on ? `Trainer view on. Press C to show the next control.` : 'Trainer view off. All five controls shown.');
  };

  return (
    <section aria-labelledby={`${uid}-h`} data-testid="ce-controls" data-trainer={trainer ? '' : undefined} className={`border-t border-border pt-3 ${trainer ? 'text-lg' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${uid}-h`} className={trainer ? 'text-xl font-bold' : 'eyebrow text-fg'}>
          {rules.title}
        </h3>
        <button type="button" className={`btn btn-sm ${trainer ? 'btn-primary' : ''}`} aria-pressed={trainer} onClick={toggleTrainer} aria-keyshortcuts={trainer ? 'C' : undefined}>
          Trainer view
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">{rules.note}</p>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>

      {view.serviceType && (
        <p className="mt-2 text-sm" data-testid="ce-service-type">
          <span className="font-semibold">{rules.serviceTypes[view.serviceType].label}.</span> {view.who}
        </p>
      )}

      {view.cloudNote && (
        <p className="mt-2 border-l-4 border-fg pl-2 text-sm font-semibold" data-testid="ce-cloud-note">
          {view.cloudNote}
        </p>
      )}

      {view.outOfScope ? (
        <div className="mt-2 border-l-4 border-border-strong bg-surface-2 p-2" data-testid="ce-out-of-scope">
          <p className="font-semibold">
            <span aria-hidden="true">□ </span>
            {rules.outOfScope.title}
            {view.outOfScope.by === 'decision' ? ' (your Module B decision)' : ''}
          </p>
          <p className="mt-1 text-sm">
            {rules.outOfScope.text} {view.outOfScope.machine ? rules.outOfScope.machines : ''}
          </p>
        </div>
      ) : (
        <ol className="mt-2 space-y-3" aria-label={`${rules.title}${trainer ? `, ${visible} of ${total} shown` : ''}`}>
          {view.controls.slice(0, visible).map((c, i) => {
            const s = view.statuses[i];
            const lv = LEVEL[c.level];
            const res = c.resources.map((id) => resources.resources.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r).slice(0, 2);
            return (
              <li key={c.control} className="border border-border bg-surface p-2" data-testid="ce-control" data-control={c.control} data-level={c.level} data-status={s?.kind ?? 'none'}>
                <h4 id={`${uid}-${c.control}`} ref={(el) => void (heads.current[i] = el)} tabIndex={-1} className={`flex flex-wrap items-baseline gap-x-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)] ${trainer ? 'text-xl' : ''}`}>
                  {c.label}
                  <span className="mono text-xs font-normal text-muted">Danzell {c.danzell}</span>
                </h4>
                <p className="mt-1 flex flex-wrap gap-1.5">
                  <span className={`badge ${lv.cls}`}>
                    <span aria-hidden="true">{lv.mark}</span>
                    {rules.levels[c.level]}
                  </span>
                  {s && (
                    <span className={`badge ${STATUS_CLS[s.kind]}`} data-testid="ce-status">
                      <span aria-hidden="true">{STATUS_MARK[s.kind]}</span>
                      <span className="sr-only">Status: </span>
                      {rules.statuses[s.kind]}
                    </span>
                  )}
                </p>
                <p className="mt-1">{c.why}</p>
                {c.who && (
                  <p className="mt-1 text-sm" data-testid="ce-who">
                    <span className="font-semibold">{rules.responsibility.title}:</span> {c.who}
                  </p>
                )}
                <p className="mt-1 text-sm font-semibold">What to check on this device</p>
                <ul className="list-disc pl-5 text-sm">
                  {c.checks.map((k) => (
                    <li key={k}>{k}</li>
                  ))}
                </ul>
                {s && (
                  <p className="mt-1 text-sm">
                    <span className="text-muted">{s.reason}</span>{' '}
                    {s.link && (
                      <Link className="link font-semibold" href={s.link.href}>
                        {s.link.label}
                      </Link>
                    )}
                  </p>
                )}
                {res.length > 0 && (
                  <div className="mt-1 text-sm">
                    {res.map((r) => (
                      <ResourceLink key={r.id} r={r} />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {trainer && !view.outOfScope && visible < total && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => reveal(true)} aria-keyshortcuts="C">
            Show next control <kbd className="mono text-xs">C</kbd>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setShown(total);
              setSaid('All five controls shown.');
            }}
          >
            Show all
          </button>
        </div>
      )}
    </section>
  );
}
