import { WithScenarios } from '@/components/providers/WithScenarios';
import type { Metadata } from 'next';
import { Debrief } from '@/components/debrief/Debrief';

export const metadata: Metadata = { title: 'Debrief' };

export default function Page() {
  return (
    <WithScenarios>
      <Debrief />
    </WithScenarios>
  );
}
