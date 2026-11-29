'use client';

import { useState } from 'react';
import { useProgress } from '@/lib/store/progress';

/** "Reset progress" (SPEC §12), with an inline confirm step instead of a browser dialog. */
export function ResetProgress() {
  const reset = useProgress((s) => s.reset);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="no-print">
      {!confirming ? (
        <button type="button" className="btn" onClick={() => { setConfirming(true); setDone(false); }}>
          Reset progress
        </button>
      ) : (
        <div role="group" aria-label="Confirm reset" className="flex flex-wrap items-center gap-2">
          <span>Clear all progress, answers and your name from this browser?</span>
          <button type="button" className="btn btn-primary" onClick={() => { reset(); setConfirming(false); setDone(true); }} autoFocus>
            Yes, reset
          </button>
          <button type="button" className="btn" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      )}
      <p role="status" className="mt-2">{done ? 'Progress cleared.' : ''}</p>
    </div>
  );
}
