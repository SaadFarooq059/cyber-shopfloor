import type { Metadata } from 'next';
import { ControlsWalkthrough } from '@/components/essentials/ControlsWalkthrough';

export const metadata: Metadata = { title: 'B2 Five controls' };

export default function Page() {
  return <ControlsWalkthrough />;
}
