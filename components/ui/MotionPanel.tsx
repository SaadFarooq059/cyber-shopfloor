'use client';

import { useEffect, useRef } from 'react';
import { setMotion, useMotionSettings, type MotionSettings } from '@/lib/client/motion';
import { useSystemReducedMotion } from '@/lib/client/env';

const ROWS: { key: keyof MotionSettings; label: string; hint: string }[] = [
  { key: 'life', label: 'Factory life', hint: 'Machines, forklift, van, people and data flows move in the 3D factory.' },
  { key: 'reduce', label: 'Reduce motion', hint: 'No camera flights or ambient life. Effects become instant changes with the same labels.' },
  { key: 'sound', label: 'Sound effects', hint: 'Quiet clicks and tones for effects. Off by default.' },
  { key: 'tour', label: 'Auto-tour when idle', hint: 'The camera slowly circles the factory when nobody is using it, e.g. before a workshop starts.' },
];

/** Motion and sound settings, opened from the header. Loaded only when opened. */
export default function MotionPanel({ onClose }: { onClose: () => void }) {
  const { settings, suspended } = useMotionSettings();
  const system = useSystemReducedMotion();
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div id="motion-panel" role="group" aria-labelledby="motion-panel-title" className="absolute right-4 top-full z-40 mt-1 w-[min(22rem,calc(100vw-2rem))] border border-border-strong bg-surface p-3 shadow-lg">
      <p id="motion-panel-title" className="eyebrow">
        Motion and sound
      </p>
      <ul className="mt-2 space-y-2">
        {ROWS.map((r, i) => {
          const forced = r.key === 'reduce' && system;
          const checked = forced || (settings[r.key] && !(r.key === 'life' && suspended));
          const disabled = forced || ((r.key === 'life' || r.key === 'tour') && (system || settings.reduce));
          return (
            <li key={r.key}>
              <label className={`flex gap-2.5 ${disabled ? 'opacity-70' : 'cursor-pointer'}`}>
                <input
                  ref={i === 0 ? first : undefined}
                  type="checkbox"
                  className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--primary)]"
                  checked={checked && !(disabled && r.key !== 'reduce')}
                  disabled={disabled}
                  onChange={(e) => setMotion({ [r.key]: e.target.checked })}
                />
                <span>
                  <span className="font-semibold">{r.label}</span>
                  <span className="block text-sm text-muted">
                    {forced ? 'On because your device asks for reduced motion.' : r.hint}
                    {r.key === 'life' && suspended && settings.life && ' Paused for this visit because the frame rate dropped. Tick to try again.'}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-sm mt-3" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
