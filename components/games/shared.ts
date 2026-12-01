import { useEffect, useRef } from 'react';
import type { Game } from '@/lib/schema/games';

/** What every game screen gets from the player. */
export type KindProps = {
  game: Game;
  answers: Record<string, string>;
  answer: (id: string, value: string) => void;
  /** Trainer mode: big type, answers revealed step by step (R). */
  trainer: boolean;
  onDone: () => void;
  /** Spot the hazards: the zone type played. */
  scene?: string;
};

/** A game key press: no modifiers, not while typing, not under an open dialog. */
export function isGameKey(e: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const el = e.target as HTMLElement | null;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return false;
  return typeof document === 'undefined' || !document.querySelector('dialog[open]');
}

/** Keys for a game screen: 1–4 answer, R reveal, → next. The latest handlers are always used. */
export function useGameKeys(handlers: { choose?: (n: number) => void; reveal?: () => void; next?: () => void }) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isGameKey(e) || e.shiftKey) return;
      const h = ref.current;
      if (/^[1-4]$/.test(e.key) && h.choose) {
        e.preventDefault();
        h.choose(Number(e.key));
      } else if ((e.key === 'r' || e.key === 'R') && h.reveal) {
        e.preventDefault();
        h.reveal();
      } else if (e.key === 'ArrowRight' && h.next) {
        e.preventDefault();
        h.next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export type Verdict = 'right' | 'wrong';

/** Splits text around quoted phrases so they can be highlighted (red flags, the telling part of an address). */
export function highlight(text: string, quotes: string[]): { text: string; hit: boolean }[] {
  const qs = quotes.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!qs.length) return [{ text, hit: false }];
  const esc = qs.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${esc.join('|')})`, 'gi');
  return text.split(re).filter((p) => p !== '').map((p) => ({ text: p, hit: qs.some((q) => q.toLowerCase() === p.toLowerCase()) }));
}
