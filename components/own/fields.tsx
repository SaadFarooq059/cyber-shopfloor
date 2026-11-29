'use client';

/** Small labelled form controls for the "Your own company" pages. Every control has a visible label. */
import { useId } from 'react';

export function TextField({ label, value, onChange, hint, required, type = 'text', className = '', inputMode, min, max }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  required?: boolean;
  type?: 'text' | 'number';
  className?: string;
  inputMode?: 'numeric';
  min?: number;
  max?: number;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        {required && <span className="text-muted"> (required)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <input id={id} type={type} inputMode={inputMode} min={min} max={max} className="field mt-1" value={value} required={required} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function SelectField<K extends string>({ label, value, onChange, options, placeholder, className = '' }: {
  label: string;
  value: K | '';
  onChange: (v: K) => void;
  options: { value: K; label: string }[];
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select id={id} className="field mt-1" value={value} onChange={(e) => onChange(e.target.value as K)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CheckField({ label, checked, onChange, className = '' }: { label: string; checked: boolean; onChange: (v: boolean) => void; className?: string }) {
  return (
    <label className={`choice flex min-h-11 cursor-pointer items-center gap-2 ${className}`}>
      <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** A group of checkboxes (e.g. which suppliers look after a device). */
export function CheckList({ legend, items, selected, onChange, empty }: {
  legend: string;
  items: { id: string; label: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  empty: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      {items.length ? (
        <div className="mt-1 flex flex-wrap gap-x-5">
          {items.map((it) => (
            <CheckField
              key={it.id}
              label={it.label}
              checked={selected.includes(it.id)}
              onChange={(on) => onChange(on ? [...selected, it.id] : selected.filter((s) => s !== it.id))}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">{empty}</p>
      )}
    </fieldset>
  );
}

/** One item in a list (an area, a device…): a numbered fieldset with a remove button. */
export function ItemCard({ legend, onRemove, removeLabel, children }: { legend: string; onRemove: () => void; removeLabel: string; children: React.ReactNode }) {
  return (
    <fieldset className="border border-border bg-surface p-3 sm:p-4">
      <legend className="mono px-1 text-xs uppercase tracking-wider text-muted">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      <button type="button" className="btn btn-sm mt-3" onClick={onRemove}>
        {removeLabel}
      </button>
    </fieldset>
  );
}

export function ErrorSummary({ title, errors, id }: { title: string; errors: string[]; id?: string }) {
  if (!errors.length) return null;
  return (
    <div id={id} role="alert" tabIndex={-1} className="border border-l-4 border-bad-bar border-l-bad-bar bg-bad-soft p-3">
      <p className="font-semibold">{title}</p>
      <ul className="mt-1 list-disc pl-5">
        {errors.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </div>
  );
}
