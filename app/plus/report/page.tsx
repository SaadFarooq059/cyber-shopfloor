import type { Metadata } from 'next';
import { PlusReport } from '@/components/plus/PlusReport';

export const metadata: Metadata = { title: 'Cyber Essentials Plus results' };

export default function Page() {
  return <PlusReport />;
}
