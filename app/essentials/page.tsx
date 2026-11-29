import type { Metadata } from 'next';
import { EssentialsIntro } from '@/components/essentials/EssentialsIntro';

export const metadata: Metadata = { title: 'Module B: Cyber Essentials Readiness' };

export default function Page() {
  return <EssentialsIntro />;
}
