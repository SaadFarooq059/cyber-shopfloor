'use client';

import { useResolvedTheme } from '@/lib/client/env';

/** Light/dark switch. Stored locally as a convenience only (wrapped in try/catch). */
export function ThemeToggle() {
  const theme = useResolvedTheme();

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('css-theme', next);
    } catch {
      /* storage unavailable: the theme still applies for this visit */
    }
  };

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm mono text-xs uppercase tracking-wider"
      aria-pressed={theme === 'dark'}
      onClick={toggle}
      disabled={theme === null}
    >
      <span aria-hidden="true" className={`inline-block h-3 w-3 border border-fg ${theme === 'dark' ? 'bg-fg' : ''}`} />
      Dark theme
    </button>
  );
}
