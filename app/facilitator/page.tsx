import { WithScenarios } from '@/components/providers/WithScenarios';
import { WithGames } from '@/components/providers/WithGames';
import type { Metadata } from 'next';
import { Facilitator } from '@/components/facilitator/Facilitator';

export const metadata: Metadata = { title: 'Facilitator mode' };

export default function Page() {
  return (
    <WithScenarios>
      <WithGames>
        <Facilitator />
      </WithGames>
    </WithScenarios>
  );
}
