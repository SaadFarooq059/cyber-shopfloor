/**
 * A log of every change to the factory's view (3D or 2D), 3D quality tier and WebGL state, each with its reason, so a
 * "the 3D view switched by itself" report can be traced. Kept in memory (the last 200), readable in the browser
 * console as `__factoryLog`, and written to the console at debug level. Nothing leaves the browser.
 */
export type ViewEvent = { at: number; kind: 'view' | 'quality' | 'gl'; from?: string; to: string; reason: string };

const events: ViewEvent[] = [];

export function logView(e: Omit<ViewEvent, 'at'>): void {
  const entry = { ...e, at: Math.round(typeof performance === 'undefined' ? 0 : performance.now()) };
  events.push(entry);
  if (events.length > 200) events.shift();
  if (typeof window !== 'undefined') {
    (window as Window & { __factoryLog?: ViewEvent[] }).__factoryLog = events;
    console.debug(`[factory] ${e.kind}: ${e.from ? `${e.from} → ` : ''}${e.to} (${e.reason})`);
  }
}

export function viewLog(): readonly ViewEvent[] {
  return events;
}
