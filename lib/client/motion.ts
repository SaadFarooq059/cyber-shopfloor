'use client';

/**
 * Motion and sound settings: Factory life, Reduce motion, Sound effects, Auto-tour.
 * Stored in this browser only, as a convenience (every read and write wrapped in try/catch);
 * the app works the same without storage. Kept tiny because the header loads it on every page.
 * The inline script in app/layout.tsx applies `data-motion="reduce"` before first paint.
 */
import { useSyncExternalStore } from 'react';

export type MotionSettings = {
  /** Ambient animation in the 3D factory: machines, forklift, van, people, data flows. */
  life: boolean;
  /** No camera flights, no ambient life; effects become instant state changes. */
  reduce: boolean;
  /** Optional sound effects, off by default. */
  sound: boolean;
  /** Camera circles the factory when nobody has touched it for a while (start of a workshop). */
  tour: boolean;
};

export const MOTION_KEY = 'css-motion';
const DEFAULTS: MotionSettings = { life: true, reduce: false, sound: false, tour: false };

let current: MotionSettings | null = null;
/** Factory life switched off for this visit because the frame rate dropped (not saved). */
let lifeSuspended = false;
const listeners = new Set<() => void>();
let snapshot: { settings: MotionSettings; suspended: boolean } | null = null;

function read(): MotionSettings {
  if (current) return current;
  let s = DEFAULTS;
  try {
    const raw = localStorage.getItem(MOTION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MotionSettings>;
      s = {
        life: typeof parsed.life === 'boolean' ? parsed.life : DEFAULTS.life,
        reduce: typeof parsed.reduce === 'boolean' ? parsed.reduce : DEFAULTS.reduce,
        sound: typeof parsed.sound === 'boolean' ? parsed.sound : DEFAULTS.sound,
        tour: typeof parsed.tour === 'boolean' ? parsed.tour : DEFAULTS.tour,
      };
    }
  } catch {
    /* storage unavailable: defaults */
  }
  current = s;
  return s;
}

function emit() {
  snapshot = null;
  listeners.forEach((l) => l());
}

export function setMotion(patch: Partial<MotionSettings>): void {
  current = { ...read(), ...patch };
  if (patch.life) lifeSuspended = false;
  try {
    localStorage.setItem(MOTION_KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable: applies for this visit */
  }
  if (current.reduce) document.documentElement.dataset.motion = 'reduce';
  else delete document.documentElement.dataset.motion;
  emit();
}

/** Turns Factory life off for this visit only (frame rate too low). */
export function suspendLife(): void {
  if (lifeSuspended) return;
  lifeSuspended = true;
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const SERVER = { settings: DEFAULTS, suspended: false };
function get() {
  return (snapshot ??= { settings: read(), suspended: lifeSuspended });
}

/** Current settings plus whether Factory life was suspended for low frame rate. */
export function useMotionSettings(): { settings: MotionSettings; suspended: boolean } {
  return useSyncExternalStore(subscribe, get, () => SERVER);
}

/** Non-hook read for event handlers and the effects engine. */
export function motionSettings(): MotionSettings {
  return typeof window === 'undefined' ? DEFAULTS : read();
}
