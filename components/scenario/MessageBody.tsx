'use client';

import { useMemo, useRef, useState } from 'react';
import type { FlagCategory } from '@/lib/schema/scenario';
import { segmentBody, type Segment } from '@/lib/engine/run';
import { FLAG_LABELS } from './labels';

type Flag = { id: string; quote: string; category: FlagCategory; explanation: string };

const CATEGORIES: FlagCategory[] = ['unexpected', 'urgent', 'unusual', 'secret'];

/**
 * Message text with red-flag spotting (SPEC §7). Every phrase is a button, so flags don't stand out;
 * the learner taps a phrase and tags it Unexpected / Urgent / Unusual / Secret.
 */
export function MessageBody({
  stepId,
  body,
  flags,
  tags,
  onTag,
  interactive,
  revealed,
}: {
  stepId: string;
  body: string;
  flags: Flag[];
  tags: Record<string, FlagCategory>;
  onTag: (key: string, category: FlagCategory | null) => void;
  interactive: boolean;
  revealed: boolean;
}) {
  const segments = useMemo(() => segmentBody(body, flags), [body, flags]);
  const byId = useMemo(() => new Map(flags.map((f) => [f.id, f])), [flags]);
  const [open, setOpen] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLSpanElement>());
  const found = flags.filter((f) => tags[f.id]);
  const falsePositives = Object.keys(tags).filter((k) => !byId.has(k)).length;
  const openSeg = segments.find((s) => s.key === open);

  const close = (focusKey?: string) => {
    setOpen(null);
    if (focusKey) requestAnimationFrame(() => buttons.current.get(focusKey)?.focus());
  };

  const renderSeg = (seg: Segment) => {
    const tagged = tags[seg.key];
    const flag = seg.flagId ? byId.get(seg.flagId) : undefined;
    const showAsFlag = flag && (tagged || revealed);
    const cls = showAsFlag ? 'flag-hit px-0.5' : tagged ? 'bg-surface-3 italic' : '';
    const label = showAsFlag ? (
      <span className="badge badge-warn mx-1 align-middle no-underline">
        <span aria-hidden="true">◆</span>
        {FLAG_LABELS[flag.category]}
        {tagged && <span className="sr-only">, you found this red flag</span>}
      </span>
    ) : null;

    if (!interactive || !seg.tappable) {
      return (
        <span key={seg.key} className={cls}>
          {seg.text}
          {label}
        </span>
      );
    }
    // Inline span with role="button" (not <button>): real buttons are atomic inline-blocks, which break the
    // sentence into blocks. Enter and Space work as on a native button.
    const toggle = () => setOpen(open === seg.key ? null : seg.key);
    return (
      <span key={seg.key}>
        <span
          role="button"
          tabIndex={0}
          ref={(el) => {
            if (el) buttons.current.set(seg.key, el);
            else buttons.current.delete(seg.key);
          }}
          aria-expanded={open === seg.key}
          aria-controls={`${stepId}-tagger`}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
          className={`cursor-pointer px-[3px] py-[3px] underline decoration-border-strong decoration-dotted decoration-[1.5px] underline-offset-[5px] [box-decoration-break:clone] hover:bg-surface-3 hover:decoration-fg ${cls} ${open === seg.key ? 'bg-surface-3 outline-2 outline-fg' : ''}`}
        >
          {seg.text}
          {tagged && !flag && <span className="sr-only"> (tagged {FLAG_LABELS[tagged]}, not one of our red flags)</span>}
        </span>
        {label}
      </span>
    );
  };

  return (
    <div>
      <p className="whitespace-pre-line text-lg leading-relaxed">{segments.map(renderSeg)}</p>

      {interactive && openSeg && (
        <div id={`${stepId}-tagger`} role="group" aria-label={`Tag the phrase “${openSeg.text.trim()}”`} className="mt-4 border-2 border-fg bg-surface p-3"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            // Close only this menu: not the surrounding dialog, and not facilitator "exit".
            e.preventDefault();
            e.stopPropagation();
            close(openSeg.key);
          }}>
          <p className="font-semibold">
            What makes “{openSeg.text.trim()}” suspicious?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORIES.map((c, i) => (
              <button
                key={c}
                type="button"
                className={`btn btn-sm ${tags[openSeg.key] === c ? 'btn-primary' : ''}`}
                aria-pressed={tags[openSeg.key] === c}
                autoFocus={i === 0}
                onClick={() => {
                  onTag(openSeg.key, c);
                  close(openSeg.key);
                }}
              >
                {FLAG_LABELS[c]}
              </button>
            ))}
            {tags[openSeg.key] && (
              <button type="button" className="btn btn-sm" onClick={() => { onTag(openSeg.key, null); close(openSeg.key); }}>
                Remove tag
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={() => close(openSeg.key)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {flags.length > 0 && (
        <div className="mt-4 border-t border-border pt-3" aria-live="polite">
          <p className="font-semibold">
            Red flags found: {found.length} of {flags.length}
            {falsePositives > 0 && (
              <span className="font-normal text-muted"> · {falsePositives} tagged phrase{falsePositives > 1 ? 's' : ''} not on our list</span>
            )}
          </p>
          {(found.length > 0 || revealed) && (
            <ul className="mt-2 space-y-1">
              {flags
                .filter((f) => tags[f.id] || revealed)
                .map((f) => {
                  const t = tags[f.id];
                  return (
                    <li key={f.id}>
                      <span className="font-semibold">“{f.quote}”</span> · {FLAG_LABELS[f.category]}
                      {t && t !== f.category && <span className="text-muted"> (you said {FLAG_LABELS[t]}: categories can overlap)</span>}
                      {!t && <span className="text-muted"> (not spotted)</span>}
                      <span className="block text-muted">{f.explanation}</span>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
