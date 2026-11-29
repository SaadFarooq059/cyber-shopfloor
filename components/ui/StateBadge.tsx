import type { AssetState } from '@/lib/engine/progress';
import { Pill, type Tone } from './Pill';

const TONE: Record<AssetState, Tone> = { compromised: 'bad', atRisk: 'warn', fixed: 'ok' };

/** Asset state tag: shape, colour and text together (SPEC §16). */
export function StateBadge({ state, label }: { state: AssetState; label: string }) {
  return <Pill tone={TONE[state]}>{label}</Pill>;
}
