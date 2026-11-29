'use client';

/**
 * Plays a list of cues: gives new ones start times, announces each text event when it happens (aria-live),
 * keeps a short visible log, plays optional sounds, and reports whether an effect is still playing (trainer mode
 * waits for it before the next step).
 */
import { useEffect, useRef, useState } from 'react';
import { eventTimes, scheduleCues, type Cue, type Scheduled } from './engine';
import { playSound } from './sound';
import { motionSettings } from '@/lib/client/motion';

export type FxTimeline = { scheduled: Scheduled[]; log: { id: number; text: string }[]; live: string; busy: boolean };

const nowS = () => performance.now() / 1000;

export function useFxTimeline(cues: Cue[], { speed = 1, instant = false }: { speed?: number; instant?: boolean } = {}): FxTimeline {
  const known = useRef(new Map<string, number>());
  const announced = useRef(new Set<string>());
  const nextId = useRef(1);
  const [state, setState] = useState<FxTimeline>({ scheduled: [], log: [], live: '', busy: false });
  const sig = cues.map((c) => c.key).join('|');
  const latest = useRef(cues);
  useEffect(() => {
    latest.current = cues;
  });

  useEffect(() => {
    const list = latest.current;
    const t = nowS();
    // Cues that left the run (stepped back) are forgotten, so they play again if they return.
    const keys = new Set(list.map((c) => c.key));
    for (const k of [...known.current.keys()]) if (!keys.has(k)) known.current.delete(k);
    for (const k of [...announced.current]) if (!keys.has(k.slice(0, k.lastIndexOf('@')))) announced.current.delete(k);

    const scheduled = scheduleCues(list, known.current, t, speed, instant);
    scheduled.forEach((c) => known.current.set(c.key, c.start));
    const end = scheduled.reduce((m, c) => Math.max(m, c.end), t);
    const timers: number[] = [];

    const fire = (batch: ReturnType<typeof eventTimes>) => {
      if (!batch.length) return;
      batch.forEach((e) => announced.current.add(e.key));
      setState((s) => ({
        ...s,
        log: [...s.log, ...batch.map((e) => ({ id: nextId.current++, text: e.text }))].slice(-5),
        live: batch.map((e) => e.text).join(' '),
      }));
      if (motionSettings().sound) playSound(batch[batch.length - 1]?.sound);
    };

    const pending = eventTimes(scheduled).filter((e) => !announced.current.has(e.key));
    const due = pending.filter((e) => e.time <= t + 0.02);
    for (const e of pending) if (e.time > t + 0.02) timers.push(window.setTimeout(() => fire([e]), (e.time - t) * 1000));
    // Commit the new schedule first, then announce what is already due.
    const raf = requestAnimationFrame(() => {
      setState((s) => ({ ...s, scheduled, busy: end > t + 0.05 }));
      fire(due);
    });
    if (end > t + 0.05) timers.push(window.setTimeout(() => setState((s) => ({ ...s, busy: false })), (end - t) * 1000 + 30));
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [sig, speed, instant]);

  return state;
}
