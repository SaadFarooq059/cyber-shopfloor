export type Tone = 'ok' | 'warn' | 'bad' | 'norm';
const CLASS: Record<Tone, string> = { ok: 'badge-ok', warn: 'badge-warn', bad: 'badge-alarm', norm: 'badge-norm' };
/** Shapes follow the HMI convention: ▲ alarm, ◆ warning, ✓ verified. */
export const TONE_MARK: Record<Tone, string> = { ok: '✓', warn: '◆', bad: '▲', norm: '–' };

/** Status tag: shape, text and colour together, so meaning never depends on colour alone. */
export function Pill({ tone, children, large = false }: { tone: Tone; children: React.ReactNode; large?: boolean }) {
  return (
    <span className={`badge ${CLASS[tone]} ${large ? 'px-2.5 text-base leading-8' : ''}`}>
      <span aria-hidden="true">{TONE_MARK[tone]}</span>
      {children}
    </span>
  );
}
