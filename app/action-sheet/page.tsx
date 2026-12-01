import { WithScenarios } from '@/components/providers/WithScenarios';
import { WithGames } from '@/components/providers/WithGames';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ActionSheet } from '@/components/sheets/ActionSheet';

export const metadata: Metadata = { title: 'Action sheet' };

export default function Page() {
  return (
    <Suspense fallback={<main id="main" className="mx-auto min-h-[130vh] max-w-4xl px-4 py-8">Loading the action sheet…</main>}>
      <WithScenarios>
        <WithGames>
          <ActionSheet />
        </WithGames>
      </WithScenarios>
    </Suspense>
  );
}
