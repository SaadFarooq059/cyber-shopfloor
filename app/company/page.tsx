import { WithScenarios } from '@/components/providers/WithScenarios';
import { WithCeRules } from '@/components/providers/WithCeRules';
import type { Metadata } from 'next';
import { FactoryView } from '@/components/factory/FactoryView';

export const metadata: Metadata = { title: 'The factory' };

export default function CompanyPage() {
  return (
    <WithScenarios>
      <WithCeRules>
        <FactoryView />
      </WithCeRules>
    </WithScenarios>
  );
}
