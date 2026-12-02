/**
 * When full screen was last left. In native full screen some browsers also deliver the Esc that left it to the
 * page; trainer mode uses Esc to end the session, so it ignores an Esc that arrives just after full screen ends.
 */
let lastExit = -Infinity;

export function markFullScreenExit(): void {
  lastExit = typeof performance === 'undefined' ? 0 : performance.now();
}

export function justLeftFullScreen(ms = 400): boolean {
  const now = typeof performance === 'undefined' ? 0 : performance.now();
  return now - lastExit < ms || (typeof document !== 'undefined' && !!document.fullscreenElement);
}
