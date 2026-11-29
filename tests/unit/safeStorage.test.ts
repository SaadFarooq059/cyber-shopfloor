import { describe, expect, it } from 'vitest';
import { createSafeStorage } from '@/lib/store/safeStorage';

const throwing = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('quota'); },
  removeItem: () => { throw new Error('blocked'); },
} as unknown as Storage;

describe('createSafeStorage', () => {
  it('never throws when storage throws', () => {
    const s = createSafeStorage(() => throwing);
    expect(s.getItem('k')).toBeNull();
    expect(() => s.setItem('k', 'v')).not.toThrow();
    expect(() => s.removeItem('k')).not.toThrow();
  });

  it('works with no storage at all', () => {
    const s = createSafeStorage(() => undefined);
    expect(s.getItem('k')).toBeNull();
    expect(() => s.setItem('k', 'v')).not.toThrow();
  });

  it('reads back what it writes', () => {
    const map = new Map<string, string>();
    const mem = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    } as unknown as Storage;
    const s = createSafeStorage(() => mem);
    s.setItem('k', 'v');
    expect(s.getItem('k')).toBe('v');
  });
});
