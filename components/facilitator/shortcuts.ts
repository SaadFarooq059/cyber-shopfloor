import { justLeftFullScreen } from '@/lib/client/fullscreenState';
/** Facilitator keyboard shortcuts (SPEC §10). */
export type ShortcutAction =
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'revealFlags' }
  | { type: 'showFeedback' }
  | { type: 'choose'; index: number }
  | { type: 'timer' }
  | { type: 'exit' };

export const SHORTCUT_HELP: { keys: string; action: string }[] = [
  { keys: '→', action: 'Next step (confirms the group choice; at the end, next scenario)' },
  { keys: '←', action: 'Back one step' },
  { keys: 'R', action: 'Reveal red flags' },
  { keys: 'F', action: 'Show feedback for the selected choice' },
  { keys: '1 – 4', action: 'Select the choice the room picked' },
  { keys: 'T', action: 'Start or pause the timer' },
  { keys: 'Shift+F', action: 'Full screen on or off (the scene fills the screen; the choices stay in a panel)' },
  { keys: 'Esc', action: 'Leave full screen; otherwise exit the session' },
];

/** Maps a key press to an action. Ignores typing in form fields and key combos with modifiers. */
export function shortcutFor(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'> & { shiftKey?: boolean }, target: EventTarget | null): ShortcutAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  // Shift+F is full screen in trainer mode (F alone shows the feedback).
  if (e.shiftKey && e.key.toLowerCase() === 'f') return null;
  // The Esc that just left full screen doesn't also end the session.
  if (e.key === 'Escape' && justLeftFullScreen()) return null;
  const el = target as HTMLElement | null;
  const tag = el?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable;
  if (typing && e.key !== 'Escape') return null;
  switch (e.key) {
    case 'ArrowRight':
      return { type: 'next' };
    case 'ArrowLeft':
      return { type: 'back' };
    case 'r':
    case 'R':
      return { type: 'revealFlags' };
    case 'f':
    case 'F':
      return { type: 'showFeedback' };
    case 't':
    case 'T':
      return { type: 'timer' };
    case 'Escape':
      return { type: 'exit' };
    case '1':
    case '2':
    case '3':
    case '4':
      return { type: 'choose', index: Number(e.key) - 1 };
    default:
      return null;
  }
}
