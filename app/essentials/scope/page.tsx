import type { Metadata } from 'next';
import { ScopeMapping } from '@/components/essentials/ScopeMapping';

export const metadata: Metadata = { title: 'B1 Scope mapping' };

export default function Page() {
  return <ScopeMapping />;
}
