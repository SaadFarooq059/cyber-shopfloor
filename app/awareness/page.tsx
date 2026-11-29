import { WithScenarios } from '@/components/providers/WithScenarios';
import type { Metadata } from 'next';
import { AwarenessList } from '@/components/scenario/AwarenessList';

export const metadata: Metadata = { title: 'Module A: Cyber Security Awareness' };

export default function AwarenessPage() {
  return (
    <WithScenarios>
      <AwarenessList />
    </WithScenarios>
  );
}
