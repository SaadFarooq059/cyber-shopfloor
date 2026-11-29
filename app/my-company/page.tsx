import type { Metadata } from 'next';
import { WithOwnContent } from '@/components/providers/WithOwnContent';
import { MyCompany } from '@/components/own/MyCompany';

export const metadata: Metadata = { title: 'Your own company' };

export default function Page() {
  return (
    <WithOwnContent>
      <MyCompany />
    </WithOwnContent>
  );
}
