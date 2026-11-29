'use client';

/**
 * Optional sound effects (off by default; Motion settings). Synthesised in the browser with Web Audio: short,
 * quiet tones, no audio files, no network requests. Every call is wrapped so audio problems never break the app.
 */
import type { SoundKind } from './engine';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!A) return null;
      ctx = new A();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** [frequency Hz, start s, length s] notes for each kind; gentle sine/triangle tones. */
const NOTES: Record<SoundKind, { type: OscillatorType; notes: [number, number, number][] }> = {
  send: { type: 'sine', notes: [[660, 0, 0.08]] },
  tick: { type: 'triangle', notes: [[1200, 0, 0.03]] },
  block: { type: 'triangle', notes: [[180, 0, 0.12]] },
  lock: { type: 'square', notes: [[420, 0, 0.04], [300, 0.05, 0.05]] },
  ok: { type: 'sine', notes: [[523, 0, 0.09], [784, 0.09, 0.14]] },
  fail: { type: 'triangle', notes: [[392, 0, 0.12], [262, 0.12, 0.18]] },
  alarm: { type: 'triangle', notes: [[740, 0, 0.14], [554, 0.18, 0.14]] },
};

export function playSound(kind: SoundKind | undefined): void {
  if (!kind) return;
  const ac = audio();
  if (!ac) return;
  try {
    const spec = NOTES[kind];
    const t0 = ac.currentTime + 0.01;
    for (const [f, at, len] of spec.notes) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = spec.type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(0.06, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
      o.connect(g).connect(ac.destination);
      o.start(t0 + at);
      o.stop(t0 + at + len + 0.02);
    }
  } catch {
    /* audio unavailable */
  }
}
