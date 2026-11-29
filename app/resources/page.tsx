import type { Metadata } from 'next';
import { ResourcesPage } from '@/components/resources/ResourcesPage';

export const metadata: Metadata = { title: 'NCSC and official resources' };

export default function Page() {
  return <ResourcesPage />;
}
