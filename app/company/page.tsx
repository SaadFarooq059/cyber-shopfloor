import { WithScenarios } from '@/components/providers/WithScenarios';
import type { Metadata } from 'next';
import { FactoryView } from '@/components/factory/FactoryView';

export const metadata: Metadata = { title: 'The factory' };

export default function CompanyPage() {
  return (
    <WithScenarios>
      <FactoryView />
    </WithScenarios>
  );
}
