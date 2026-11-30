'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import type { Company } from '@/lib/schema/company';
import { CATEGORY_LABELS } from './labels';
import type { Selection } from './types';

type Item = { sel: Selection; name: string; hint: string };

/**
 * Search and jump: type part of a device, person, supplier or area name, pick it with the arrow keys and Enter (or a
 * click), and the factory selects it and flies the camera there. ARIA 1.2 combobox pattern.
 */
export function SearchBox({ company, onPick }: { company: Company; onPick: (s: Selection) => void }) {
  const id = useId();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const all = useMemo<Item[]>(
    () => [
      ...company.assets.map((a) => ({ sel: { kind: 'asset' as const, id: a.id }, name: a.name, hint: CATEGORY_LABELS[a.category] })),
      ...company.people.map((p) => ({ sel: { kind: 'person' as const, id: p.id }, name: p.name, hint: p.jobTitle })),
      ...company.suppliers.map((s) => ({ sel: { kind: 'supplier' as const, id: s.id }, name: s.name.replace(/\s*\(fictional\)$/i, ''), hint: `Supplier · ${s.service}` })),
      ...company.zones.map((z) => ({ sel: { kind: 'zone' as const, id: z.id }, name: z.name, hint: 'Area' })),
    ],
    [company],
  );
  const query = q.trim().toLowerCase();
  const results = query ? all.filter((i) => i.name.toLowerCase().includes(query) || i.hint.toLowerCase().includes(query)).slice(0, 8) : [];
  const shown = open && results.length > 0;
  const pick = (i: Item | undefined) => {
    if (!i) return;
    onPick(i.sel);
    setQ(i.name);
    setOpen(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      if (shown) {
        e.preventDefault();
        pick(results[active]);
      }
    } else if (e.key === 'Escape') {
      if (shown) {
        e.preventDefault();
        setOpen(false);
      } else setQ('');
    }
  };
  return (
    <div className="relative w-full sm:w-72">
      <label htmlFor={`${id}-q`} className="sr-only">
        Find a device, person, supplier or area
      </label>
      <Search size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        ref={input}
        id={`${id}-q`}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={shown ? `${id}-o${active}` : undefined}
        autoComplete="off"
        placeholder="Find and fly to…"
        className="field min-h-10 py-1 pl-8"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKey}
      />
      <ul id={`${id}-list`} role="listbox" aria-label="Matches" className={`absolute left-0 right-0 top-full z-40 mt-1 max-h-72 overflow-auto border border-border-strong bg-surface ${shown ? '' : 'hidden'}`}>
        {results.map((r, i) => (
          <li
            key={`${r.sel.kind}:${r.sel.id}`}
            id={`${id}-o${i}`}
            role="option"
            aria-selected={i === active}
            className={`cursor-pointer px-3 py-1.5 text-sm ${i === active ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'}`}
            onMouseDown={(e) => {
              e.preventDefault();
              pick(r);
            }}
            onMouseEnter={() => setActive(i)}
          >
            <span className="block font-semibold">{r.name}</span>
            <span className="block text-xs opacity-80">{r.hint}</span>
          </li>
        ))}
      </ul>
      {query && !results.length && open && (
        <p className="absolute left-0 right-0 top-full z-40 mt-1 border border-border-strong bg-surface px-3 py-1.5 text-sm" role="status">
          Nothing called “{q.trim()}”.
        </p>
      )}
    </div>
  );
}
