import type { Evidence } from '@/lib/engine/plus';

const OUTCOME = {
  blocked: { text: 'Blocked', note: 'stopped before it arrived' },
  delivered: { text: 'Delivered', note: 'arrived, stopped when opened' },
  opened: { text: 'Opened', note: 'opened, nothing stopped it' },
} as const;

/**
 * What the assessor found for one item, shown neutrally (no colour) so the learner has to judge it.
 * Figures are tabular; ratings are written out.
 */
export function PlusEvidence({ evidence }: { evidence: Evidence }) {
  switch (evidence.kind) {
    case 'scan':
      return <p className="mono text-sm">{evidence.seen}</p>;
    case 'separation':
      return (
        <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="eyebrow pt-0.5">Task tried</dt>
          <dd>{evidence.task}</dd>
          <dt className="eyebrow pt-0.5">What happened</dt>
          <dd className="mono">{evidence.seen}</dd>
        </dl>
      );
    case 'mfa':
      return (
        <dl className="mono grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
          <dt className="text-muted">Normal account</dt>
          <dd>{evidence.normal ? 'MFA prompt shown' : 'Signed straight in, no MFA prompt'}</dd>
          <dt className="text-muted">Admin account</dt>
          <dd>{evidence.admin ? 'MFA prompt shown' : 'Signed straight in, no MFA prompt'}</dd>
        </dl>
      );
    case 'malware':
      return (
        <dl className="mono grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
          <dt className="text-muted">Test file by email</dt>
          <dd>
            {OUTCOME[evidence.email].text} <span className="text-muted">· {OUTCOME[evidence.email].note}</span>
          </dd>
          <dt className="text-muted">Test file by browser</dt>
          <dd>
            {OUTCOME[evidence.browser].text} <span className="text-muted">· {OUTCOME[evidence.browser].note}</span>
          </dd>
        </dl>
      );
    case 'patch':
      return (
        <div className="overflow-x-auto">
          <table className="table text-sm">
            <caption className="sr-only">Missing updates found by the scan</caption>
            <thead>
              <tr>
                <th scope="col">Missing update</th>
                <th scope="col" className="text-right">
                  CVSS
                </th>
                <th scope="col">Vendor rating</th>
                <th scope="col" className="text-right">
                  Days available
                </th>
              </tr>
            </thead>
            <tbody className="mono">
              {evidence.updates.map((u) => (
                <tr key={u.id}>
                  <td className="font-sans">{u.title}</td>
                  <td className="text-right">{u.cvss.toFixed(1)}</td>
                  <td className="uppercase">{u.vendorRating}</td>
                  <td className="text-right">{u.unsupported ? 'no fix exists' : u.daysAvailable}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}
