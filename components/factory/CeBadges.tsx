import type { CeBadge } from '@/lib/ce/status';

const TONE: Record<CeBadge['tone'], string> = {
  ok: 'border-[var(--ok)] bg-surface text-[var(--ok-fg)]',
  warn: 'border-[var(--warn)] bg-[var(--warn)] text-[var(--warn-on)]',
  muted: 'border-border bg-surface text-muted',
  ink: 'border-fg bg-surface text-fg',
};

/** The five control badges above a device in 3D ("FW ✓ SC ▲ …"): letters and a mark on each, never colour alone. */
export function CeBadgeRow({ badges }: { badges: CeBadge[] }) {
  return (
    <span className="flex flex-nowrap gap-0.5 whitespace-nowrap" data-testid="ce-badges" aria-label={badges.map((b) => `${b.label}: ${b.text}`).join(', ')}>
      {badges.map((b) => (
        <span key={b.short} className={`mono inline-flex shrink-0 items-center gap-px whitespace-nowrap border px-0.5 text-[0.65rem] font-semibold leading-4 ${TONE[b.tone]}`} title={`${b.label}: ${b.text}`}>
          {b.short === 'CE' ? b.text : b.short}
          <span aria-hidden="true">{b.mark}</span>
        </span>
      ))}
    </span>
  );
}
