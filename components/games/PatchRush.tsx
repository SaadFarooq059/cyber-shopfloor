'use client';

/**
 * Patch rush: put each update into a maintenance window, so high-risk and critical ones are in within 14 days of
 * release and production doesn't stop. Windows have limited room. "Check the schedule" marks each row (in trainer
 * mode, one row at a time with R).
 */
import { useEffect, useRef, useState } from 'react';
import type { PatchGame } from '@/lib/schema/games';
import { deadlineDay, patchOk, rightWindows } from '@/lib/games/engine';
import { RefChip } from '@/components/ui/RefChip';
import { useGameKeys, type KindProps } from './shared';

const SEV = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' } as const;

export default function PatchRush({ game: g, answer, trainer, onDone }: KindProps) {
  const game = g as PatchGame;
  const [plan, setPlan] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [shownRows, setShownRows] = useState(0);
  const [said, setSaid] = useState('');
  const result = useRef<HTMLHeadingElement>(null);
  const used = (wid: string) => Object.values(plan).filter((x) => x === wid).length;
  const visible = trainer ? shownRows : game.items.length;

  useEffect(() => {
    if (checked) result.current?.focus();
  }, [checked]);

  const check = () => {
    if (checked) return;
    for (const u of game.items) if (plan[u.id]) answer(u.id, plan[u.id]!);
    setChecked(true);
    setShownRows(trainer ? 1 : game.items.length);
    const ok = game.items.filter((u) => patchOk(game, u, plan[u.id])).length;
    setSaid(trainer ? 'Schedule locked in. Press R to reveal each row.' : `${ok} of ${game.items.length} updates scheduled well.`);
  };
  const reveal = () => {
    if (!checked || shownRows >= game.items.length) return;
    const u = game.items[shownRows]!;
    setShownRows(shownRows + 1);
    setSaid(`${u.title}: ${patchOk(game, u, plan[u.id]) ? 'right' : 'not right'}.`);
  };
  const allShown = checked && visible >= game.items.length;
  useGameKeys({ reveal: trainer ? reveal : undefined, next: () => (allShown ? onDone() : undefined) });

  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Maintenance windows" role="list">
        {game.windows.map((w) => (
          <div key={w.id} role="listitem" className={`border-2 p-3 ${w.stopsProduction ? 'border-dashed border-fg' : 'border-fg bg-surface'}`}>
            <p className="font-bold">{w.label}</p>
            <p className="mono text-sm uppercase">
              {used(w.id)} / {w.capacity} slots used{w.stopsProduction ? ' · stops production' : ''}
            </p>
          </div>
        ))}
      </div>

      <ul className="mt-4 border-t-2 border-fg" aria-label="Updates to schedule" data-testid="patch-table">
        {game.items.map((u, i) => {
          const last = deadlineDay(u);
          const show = checked && i < visible;
          const ok = patchOk(game, u, plan[u.id]);
          return (
            <li
              key={u.id}
              data-testid="patch-row"
              data-result={show ? (ok ? 'right' : 'wrong') : undefined}
              className="grid gap-x-4 gap-y-2 border-b border-border py-3 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_9rem_8rem_18rem] lg:items-center"
            >
              <div className="min-w-0">
                <p className="font-semibold">{u.title}</p>
                <p className="text-sm text-muted">{u.device}</p>
              </div>
              <p className="flex flex-wrap items-center gap-2 lg:block">
                <span className={`badge ${u.severity === 'critical' || u.severity === 'high' ? 'badge-warn' : 'badge-norm'}`}>
                  <span aria-hidden="true">{u.severity === 'critical' ? '▲' : u.severity === 'high' ? '◆' : '–'}</span>
                  {SEV[u.severity]}
                </span>
                {Number.isFinite(last) && <span className="mono text-xs uppercase lg:block">in by day {Math.max(0, last)}</span>}
              </p>
              <p className="mono text-sm">Released {u.daysSince === 0 ? 'today' : `${u.daysSince} day${u.daysSince === 1 ? '' : 's'} ago`}</p>
              <div className="min-w-0">
                <label className="sr-only" htmlFor={`win-${u.id}`}>
                  Window for {u.title}
                </label>
                <select id={`win-${u.id}`} className="field w-full" value={plan[u.id] ?? ''} disabled={checked} onChange={(e) => setPlan((p) => ({ ...p, [u.id]: e.target.value }))}>
                  <option value="">Choose a window…</option>
                  {game.windows.map((w) => {
                    const full = used(w.id) >= w.capacity && plan[u.id] !== w.id;
                    return (
                      <option key={w.id} value={w.id} disabled={full}>
                        {w.label}
                        {full ? ' (full)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              {show && (
                <p className="text-sm sm:col-span-2 lg:col-span-4">
                  <strong>
                    <span aria-hidden="true">{ok ? '✓ ' : '✗ '}</span>
                    {ok ? 'Right' : `Better: ${rightWindows(game, u).map((w) => w.label).join(' or ')}`}
                  </strong>{' '}
                  {u.explanation} <RefChip id={u.ref} compact />
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
      {!checked ? (
        <button type="button" className="btn btn-primary btn-lg mt-4" onClick={check}>
          Check the schedule
        </button>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h2 ref={result} tabIndex={-1} className="h3 outline-none">
            {allShown ? 'Schedule checked' : `Revealing row ${visible} of ${game.items.length}`}
          </h2>
          {!allShown && (
            <button type="button" className="btn btn-primary" onClick={reveal} aria-keyshortcuts="R">
              Reveal the next row (R)
            </button>
          )}
          {allShown && (
            <button type="button" className="btn btn-primary" onClick={onDone}>
              See results (→)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
