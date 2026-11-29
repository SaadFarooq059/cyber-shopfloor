import { WithScenarios } from '@/components/providers/WithScenarios';
import type { Metadata } from 'next';
import { Facilitator } from '@/components/facilitator/Facilitator';

export const metadata: Metadata = { title: 'Facilitator mode' };

export default function Page() {
  return (
    <WithScenarios>
      <Facilitator />
    </WithScenarios>
  );
}
