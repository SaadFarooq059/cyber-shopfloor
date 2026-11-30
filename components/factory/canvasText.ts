'use client';

import { useEffect, useState } from 'react';

/** The page's own font (Archivo, self-hosted) for text drawn on canvas textures. */
export function pageFont(): string {
  if (typeof document === 'undefined') return 'sans-serif';
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-archivo').trim();
  return v ? `${v}, sans-serif` : 'sans-serif';
}

/** True once the page font has loaded (or can't), so canvas text isn't drawn in a fallback font. */
export function useFontReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts?.load);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void document.fonts
      .load(`700 64px ${pageFont()}`)
      .catch(() => undefined)
      .then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [ready]);
  return ready;
}
