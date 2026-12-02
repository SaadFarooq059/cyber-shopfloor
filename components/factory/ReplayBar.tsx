'use client';

import { Pause, Play, X } from 'lucide-react';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Incident replay controls: play/pause, a scrubber with the time, the events so far, and close. */
export function ReplayBar({
  title,
  t,
  total,
  playing,
  events,
  onPlay,
  onSeek,
  onClose,
}: {
  title: string;
  t: number;
  total: number;
  playing: boolean;
  events: { time: number; text: string }[];
  onPlay: (play: boolean) => void;
  onSeek: (t: number) => void;
  onClose: () => void;
}) {
  const past = events.filter((e) => e.time <= t + 0.01);
  return (
    <section aria-label={`Incident replay: ${title}`} className="mt-3 border border-border-strong bg-surface p-3" data-testid="replay">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="h3 mr-auto">Replay · {title}</h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onPlay(!playing)} aria-pressed={playing}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {playing ? 'Pause' : t >= total - 0.05 ? 'Play again' : 'Play'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          <X size={16} aria-hidden="true" /> Close replay
        </button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <label htmlFor="replay-scrub" className="sr-only">
          Replay position
        </label>
        <input
          id="replay-scrub"
          type="range"
          min={0}
          max={Math.max(0.1, total)}
          step={0.1}
          value={Math.min(t, total)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="h-6 w-full accent-[var(--brand)]"
          aria-valuetext={`${mmss(t)} of ${mmss(total)}`}
        />
        <span className="mono shrink-0 text-sm tabular-nums">
          {mmss(t)} / {mmss(total)}
        </span>
      </div>
      <ol className="mt-2 max-h-32 space-y-0.5 overflow-auto text-sm" aria-label="What happened so far">
        {past.length ? (
          past.map((e, i) => (
            <li key={i} className={i === past.length - 1 ? 'font-semibold' : 'text-muted'}>
              <span className="mono mr-2 text-xs">{mmss(e.time)}</span>
              {e.text}
            </li>
          ))
        ) : (
          <li className="text-muted">Press Play, or drag the slider, to see what happened.</li>
        )}
      </ol>
      {/* The newest event is announced while playing. */}
      <p className="sr-only" aria-live="polite">
        {playing ? past[past.length - 1]?.text : ''}
      </p>
    </section>
  );
}
