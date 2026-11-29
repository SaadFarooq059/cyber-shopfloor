import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WithOwnContent } from '@/components/providers/WithOwnContent';
import { OwnReadiness } from '@/components/own/OwnReadiness';

export const metadata: Metadata = { title: 'Readiness questions' };

export default function Page() {
  return (
    <WithOwnContent>
      {/* Reads ?id= on the client (static export). */}
      <Suspense fallback={<main id="main" className="mx-auto max-w-[90rem] px-4 py-8" />}>
        <OwnReadiness />
      </Suspense>
    </WithOwnContent>
  );
}
