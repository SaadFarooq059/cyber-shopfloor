import { Pill } from '@/components/ui/Pill';
import { VERDICT_LABELS } from './labels';

// Verdicts are status: green border for best, orange for acceptable, red for risky — always with a shape and a word.
export const VERDICT_TONE = {
  best: 'border-ok bg-ok-soft',
  acceptable: 'border-warn bg-warn-soft',
  risky: 'border-bad-bar bg-bad-soft',
} as const;
const VERDICT_PILL = { best: 'ok', acceptable: 'warn', risky: 'bad' } as const;
export const VERDICT_LEFT = { best: 'border-l-ok', acceptable: 'border-l-warn', risky: 'border-l-bad-bar' } as const;

export function VerdictBadge({ verdict, large = false }: { verdict: keyof typeof VERDICT_LABELS; large?: boolean }) {
  return (
    <Pill tone={VERDICT_PILL[verdict]} large={large}>
      {VERDICT_LABELS[verdict].text}
    </Pill>
  );
}
