import type { Metadata } from 'next';
import { WithScenarios } from '@/components/providers/WithScenarios';
import { WithOwnContent } from '@/components/providers/WithOwnContent';
import { ReportPage } from '@/components/report/ReportPage';

export const metadata: Metadata = { title: 'Readiness report' };

export default function Page() {
  return (
    <WithScenarios>
      <WithOwnContent>
        <ReportPage />
      </WithOwnContent>
    </WithScenarios>
  );
}
