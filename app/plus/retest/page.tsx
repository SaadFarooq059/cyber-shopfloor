import type { Metadata } from 'next';
import { PlusRetest } from '@/components/plus/PlusRetest';

export const metadata: Metadata = { title: 'C3 Fix and retest' };

export default function Page() {
  return <PlusRetest />;
}
