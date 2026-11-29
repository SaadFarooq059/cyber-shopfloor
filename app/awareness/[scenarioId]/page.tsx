import { WithScenarios } from '@/components/providers/WithScenarios';
import type { Metadata } from 'next';
import { loadValidContent } from '@/lib/content/load';
import { ScenarioRoute } from '@/components/scenario/ScenarioRoute';

export const dynamicParams = false;

export function generateStaticParams() {
  return loadValidContent().scenarios.map((s) => ({ scenarioId: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ scenarioId: string }> }): Promise<Metadata> {
  const { scenarioId } = await params;
  const s = loadValidContent().scenarios.find((x) => x.id === scenarioId);
  return { title: s ? `${s.id}: ${s.title}` : 'Scenario' };
}

export default async function ScenarioPage({ params }: { params: Promise<{ scenarioId: string }> }) {
  const { scenarioId } = await params;
  return (
    <WithScenarios only={scenarioId}>
      <ScenarioRoute scenarioId={scenarioId} />
    </WithScenarios>
  );
}
