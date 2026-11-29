import { loadValidContent } from '@/lib/content/load';
import { ScenarioProvider } from './ContentProvider';

/** Server component: gives a page the scenarios it needs (all of them, or just one). Runs at build time. */
export function WithScenarios({ only, children }: { only?: string; children: React.ReactNode }) {
  const { scenarios } = loadValidContent();
  return <ScenarioProvider scenarios={only ? scenarios.filter((s) => s.id === only) : scenarios}>{children}</ScenarioProvider>;
}
