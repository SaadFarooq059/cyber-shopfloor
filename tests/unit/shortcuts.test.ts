import { describe, expect, it } from 'vitest';
import { shortcutFor } from '@/components/facilitator/shortcuts';

const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods });
const el = (tagName: string) => ({ tagName, isContentEditable: false }) as unknown as EventTarget;

describe('facilitator shortcuts (SPEC §10)', () => {
  it('maps every documented key', () => {
    expect(shortcutFor(key('ArrowRight'), null)).toEqual({ type: 'next' });
    expect(shortcutFor(key('ArrowLeft'), null)).toEqual({ type: 'back' });
    expect(shortcutFor(key('r'), null)).toEqual({ type: 'revealFlags' });
    expect(shortcutFor(key('F'), null)).toEqual({ type: 'showFeedback' });
    expect(shortcutFor(key('3'), null)).toEqual({ type: 'choose', index: 2 });
    expect(shortcutFor(key('t'), null)).toEqual({ type: 'timer' });
    expect(shortcutFor(key('Escape'), null)).toEqual({ type: 'exit' });
    expect(shortcutFor(key('5'), null)).toBeNull();
  });
  it('ignores typing in fields (except Esc) and modifier combos', () => {
    expect(shortcutFor(key('r'), el('INPUT'))).toBeNull();
    expect(shortcutFor(key('1'), el('TEXTAREA'))).toBeNull();
    expect(shortcutFor(key('Escape'), el('INPUT'))).toEqual({ type: 'exit' });
    expect(shortcutFor(key('r', { ctrlKey: true }), null)).toBeNull();
    expect(shortcutFor(key('ArrowRight'), el('BUTTON'))).toEqual({ type: 'next' });
  });
});
