/** Rough text width in world units for the plan's sans-serif at a given size (generous, so text always fits). */
export function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += /[MW@#%]/.test(ch) ? 0.9 : /[A-Z0-9&]/.test(ch) ? 0.68 : /[il.,:;'!| ]/.test(ch) ? 0.3 : 0.55;
  return w * size;
}

/** Cuts text short with an ellipsis so it fits a width at a given size. */
export function fitText(text: string, size: number, maxW: number): string {
  let shown = text;
  while (shown.length > 2 && textWidth(shown, size) > maxW) shown = `${shown.slice(0, -2).trimEnd()}…`;
  return shown;
}
