import type { Metadata } from 'next';
import { PlusIntro } from '@/components/plus/PlusIntro';

export const metadata: Metadata = { title: 'Module C: Cyber Essentials Plus' };

export default function Page() {
  return <PlusIntro />;
}
