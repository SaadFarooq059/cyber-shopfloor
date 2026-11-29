'use client';

import { useCompany, useCompanyProgress, useContent } from '@/components/providers/ContentProvider';
import { PercentBar } from '@/components/ui/Meter';
import { controlReadiness, CONTROL_REFS, unresolvedFindings } from '@/lib/engine/essentials';

/** Five readiness bars plus the unresolved findings (SPEC §8 B2 output). */
export function ReadinessBars({
  className = '',
  showUnresolved = true,
  bars = true,
  compact = false,
}: {
  className?: string;
  showUnresolved?: boolean;
  /** False: only the list of open findings. */
  bars?: boolean;
  /** Bars without their notes (fits beside the factory view). */
  compact?: boolean;
}) {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { essentials } = useContent();
  const readiness = controlReadiness(company, progress.fixes);
  const unresolved = unresolvedFindings(company, progress.fixes);
  return (
    <div className={className}>
      {bars && (
      <ul className={compact ? 'space-y-2' : 'space-y-3'}>
        {readiness.map((r) => (
          <li key={r.control}>
            <PercentBar
              label={essentials.controls.labels[r.control]}
              percent={r.percent}
              note={compact ? undefined : r.total ? `${CONTROL_REFS[r.control]} · ${r.best} best, ${r.acceptable} partial, of ${r.total}` : CONTROL_REFS[r.control]}
            />
          </li>
        ))}
      </ul>
      )}
      {showUnresolved && (
        <div className={bars ? 'mt-4' : ''}>
          <p className="font-semibold">Findings still open: <span className="mono">{unresolved.length}</span></p>
          {unresolved.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-sm">
              {unresolved.map((u) => (
                <li key={u.key}>
                  {u.finding.title} <span className="text-muted">({u.asset.name})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
