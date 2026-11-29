'use client';

import Link from 'next/link';
import { useCompany, useContent, useScenarios, type AvailableScenario } from '@/components/providers/ContentProvider';
import { useProgress } from '@/lib/store/progress';
import { ScenarioPlayer } from './ScenarioPlayer';
import { useScenarioRun } from './useScenarioRun';

export function ScenarioRoute({ scenarioId }: { scenarioId: string }) {
  const company = useCompany();
  const { scenarios } = useContent();
  const { available, hidden } = useScenarios();
  const found = available.find((a) => a.raw.id === scenarioId);
  const missing = hidden.find((h) => h.scenario.id === scenarioId);

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-6">
      <nav aria-label="Breadcrumb" className="mono no-print mb-3 text-xs uppercase">
        <Link className="link" href="/awareness/">
          Module A
        </Link>{' '}
        / {scenarioId}
      </nav>
      {found ? (
        <LearnerPlayer key={`${company.id}-${scenarioId}`} item={found} companyId={company.id} />
      ) : (
        <div className="border border-border bg-surface p-4">
          <h1 className="h1">This incident isn’t available</h1>
          <p className="mt-2">
            {missing
              ? `“${missing.scenario.title}” needs something the ${company.name} model doesn't have: ${missing.missing.join(', ')}. Choose another company model on the home page, or pick a different scenario.`
              : scenarios.length
                ? 'This scenario does not exist.'
                : 'No scenarios have been loaded.'}
          </p>
          <Link className="btn mt-3" href="/awareness/">
            Back to Module A
          </Link>
        </div>
      )}
    </main>
  );
}

function LearnerPlayer({ item, companyId }: { item: AvailableScenario; companyId: string }) {
  const save = useProgress((s) => s.saveScenario);
  const ctl = useScenarioRun(item.scenario, (result) => save(companyId, item.raw.id, result));
  return (
    <ScenarioPlayer
      ctl={ctl}
      endActions={
        <Link className="btn btn-primary" href="/awareness/">
          Back to Module A
        </Link>
      }
    />
  );
}
