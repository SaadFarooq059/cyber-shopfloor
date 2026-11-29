import type { Metadata } from 'next';
import { PlusAssessment } from '@/components/plus/PlusAssessment';

export const metadata: Metadata = { title: 'C2 Assessment day' };

export default function Page() {
  return <PlusAssessment />;
}
