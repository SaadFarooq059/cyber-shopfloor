'use client';

import { useEffect, useRef, useState } from 'react';
import { meterLevel, type MeterLevel } from '@/lib/engine/run';
import { usePrefersReducedMotion } from '@/lib/client/env';

/** The number shown counts up (or down) to the value over 600ms; instant under reduced motion. */
export function useCountUp(value: number): number {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced) {
      from.current = value;
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    const a = from.current;
    let id = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 600);
      const v = Math.round(a + (value - a) * (1 - Math.pow(1 - k, 3)));
      from.current = v;
      setShown(v);
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value, reduced]);
  return shown;
}

// HMI rule: grey while normal, orange for a warning level, red for an alarm level. The level is always written out too.
const LEVEL: Record<MeterLevel, { bar: string; text: string; mark: string }> = {
  Low: { bar: 'bg-border-strong', text: 'text-muted', mark: '' },
  Moderate: { bar: 'bg-border-strong', text: 'text-fg', mark: '' },
  High: { bar: 'bg-warn', text: 'text-warn-strong', mark: '◆ ' },
  Severe: { bar: 'bg-bad-bar', text: 'text-bad', mark: '▲ ' },
};

/** Impact meter (SPEC §9): bar, number and a written level — never colour alone. */
export function ImpactMeter({ label, value, large = false }: { label: string; value: number; large?: boolean }) {
  const level = meterLevel(value);
  // Screen readers get the final value at once; the bar and number fill smoothly to it.
  const shown = useCountUp(value);
  return (
    <div className={`grid items-center gap-x-3 ${large ? 'grid-cols-[9rem_1fr_7.5rem] text-xl' : 'grid-cols-[6.5rem_1fr_6.5rem] text-sm'}`}>
      <span className="font-semibold">{label}</span>
      <div
        role="meter"
        aria-label={`${label} damage`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value} out of 100, ${level}`}
        className={`relative w-full border border-border bg-surface-2 ${large ? 'h-4' : 'h-2.5'}`}
      >
        <div className={`h-full ${LEVEL[level].bar} transition-[width] duration-[600ms] ease-out`} style={{ width: `${Math.max(value, value ? 2 : 0)}%` }} />
        {[25, 50, 75].map((t) => (
          <span key={t} aria-hidden="true" className="absolute inset-y-0 w-px bg-border" style={{ left: `${t}%` }} />
        ))}
      </div>
      <span className={`mono text-right text-[0.85em] font-semibold ${LEVEL[level].text}`}>
        {LEVEL[level].mark}
        {level.toUpperCase()} <span className="font-normal text-muted">{String(shown).padStart(2, '0')}</span>
      </span>
    </div>
  );
}

/** Percentage bar for control readiness (SPEC §8 B2). Under 40% is an alarm, under 75% a warning. */
export function PercentBar({ label, percent, note }: { label: string; percent: number | null; note?: string }) {
  const shown = useCountUp(percent ?? 0);
  const text = percent === null ? 'No findings' : `${shown}%`;
  const state = percent === null ? 'none' : percent < 40 ? 'bad' : percent < 75 ? 'warn' : 'norm';
  const bar = { none: 'bg-border', bad: 'bg-bad-bar', warn: 'bg-warn', norm: 'bg-border-strong' }[state];
  const mark = { none: '', bad: '▲ ', warn: '◆ ', norm: '' }[state];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="min-w-0 font-semibold">{label}</span>
        <span className="mono shrink-0 font-semibold">
          {mark}
          {text}
        </span>
      </div>
      <div
        role="meter"
        aria-label={`${label} readiness`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? 0}
        aria-valuetext={percent === null ? 'no findings in this model' : `${percent} percent`}
        className="mt-1.5 h-2.5 w-full border border-border bg-surface-2"
      >
        <div className={`h-full ${bar} transition-[width] duration-[600ms] ease-out`} style={{ width: `${percent ?? 0}%` }} />
      </div>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}
