import { WithScenarios } from '@/components/providers/WithScenarios';
import { WithGames } from '@/components/providers/WithGames';
import type { Metadata } from 'next';
import { Debrief } from '@/components/debrief/Debrief';

export const metadata: Metadata = { title: 'Debrief' };

export default function Page() {
  return (
    <WithScenarios>
      <WithGames>
        <Debrief />
      </WithGames>
    </WithScenarios>
  );
}
