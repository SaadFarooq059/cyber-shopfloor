'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Company } from '@/lib/schema/company';
import { ZONE_TYPE_LABELS } from './labels';
import type { Selection } from './types';

const KEY = 'css-tour-seen';

export function tourSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true; // no storage: don't keep offering the tour
  }
}
function markSeen() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* storage unavailable */
  }
}

type Step = { title: string; text: string; sel: Selection | null };

/**
 * First-visit guided tour: a short sequence of hotspots (the whole site, each area, the suppliers). Not a modal: the
 * page stays usable, and Back, Next and Skip are ordinary buttons (arrow keys work too while the panel has focus).
 */
export function GuidedTour({ company, onStep, onClose }: { company: Company; onStep: (sel: Selection | null) => void; onClose: () => void }) {
  const steps = useMemo<Step[]>(() => {
    const list: Step[] = [
      { title: `Welcome to ${company.name}`, text: 'This is the whole site. Each area has its own devices and people. Status tags show anything compromised or at risk.', sel: null },
      ...company.zones.map((z) => {
        const n = company.assets.filter((a) => a.zoneId === z.id).length;
        const p = company.people.filter((x) => x.zoneId === z.id).length;
        return { title: z.name, text: `${ZONE_TYPE_LABELS[z.type]}. ${n} device${n === 1 ? '' : 's'} or system${n === 1 ? '' : 's'}, ${p} ${p === 1 ? 'person' : 'people'}. ${z.description}`, sel: { kind: 'zone' as const, id: z.id } };
      }),
    ];
    if (company.suppliers.length)
      list.push({ title: 'Suppliers', text: `${company.suppliers.length} suppliers visit or connect to the site. Turn on the Suppliers layer to see the systems each one can reach.`, sel: { kind: 'supplier', id: company.suppliers[0]!.id } });
    list.push({ title: 'Over to you', text: 'Search to jump to anything, switch layers on and off, and pick an area to play the incidents set there.', sel: null });
    return list;
  }, [company]);
  const [i, setI] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const step = steps[i]!;
  // Only when the step changes (the parent's callback changes on every render).
  const onStepRef = useRef(onStep);
  useEffect(() => {
    onStepRef.current = onStep;
  });
  // Opening the tour leaves the current selection alone; stepping through it selects what each step is about.
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) onStepRef.current(steps[i]!.sel);
  }, [i, steps]);
  const close = () => {
    markSeen();
    onClose();
  };
  const go = (d: number) => {
    moved.current = true;
    setI((x) => Math.max(0, Math.min(steps.length - 1, x + d)));
  };
  return (
    <div
      ref={panel}
      role="region"
      aria-label="Guided tour"
      aria-live="polite"
      className="absolute bottom-2 left-2 z-20 w-[min(22rem,calc(100%-1rem))] border-2 border-fg bg-surface p-3 shadow-lg"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        else if (e.key === 'ArrowLeft') go(-1);
        else if (e.key === 'Escape') close();
      }}
      data-testid="guided-tour"
    >
      <p className="eyebrow">
        Tour · step {i + 1} of {steps.length}
      </p>
      <h2 className="h3 mt-1">{step.title}</h2>
      <p className="mt-1 text-sm">{step.text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={() => go(-1)} disabled={i === 0}>
          Back
        </button>
        {i < steps.length - 1 ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => go(1)}>
            Next
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={close}>
            Finish
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={close}>
          Skip tour
        </button>
      </div>
    </div>
  );
}
