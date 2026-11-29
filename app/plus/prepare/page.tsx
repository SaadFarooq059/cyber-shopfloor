import type { Metadata } from 'next';
import { PlusPrepare } from '@/components/plus/PlusPrepare';

export const metadata: Metadata = { title: 'C1 Before the assessor arrives' };

export default function Page() {
  return <PlusPrepare />;
}
