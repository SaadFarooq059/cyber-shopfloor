import type { Metadata } from 'next';
import { WithOwnContent } from '@/components/providers/WithOwnContent';
import { DanzellPage } from '@/components/danzell/DanzellPage';

export const metadata: Metadata = { title: 'Danzell question set readiness' };

export default function Page() {
  return (
    <WithOwnContent>
      <DanzellPage />
    </WithOwnContent>
  );
}
