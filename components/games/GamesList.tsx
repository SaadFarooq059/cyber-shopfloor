'use client';

import Link from 'next/link';
import { useCompany, useCompanyProgress } from '@/components/providers/ContentProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { usePlayableGames } from './usePlayableGames';
import { GAME_ICONS } from './icons';

/** The "Awareness games" section: six short games, 1–3 minutes each, solo or with a room (trainer mode). */
export function GamesList() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const games = usePlayableGames();
  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
        <Link className="link" href="/awareness/">
          Module A
        </Link>{' '}
        / Games
      </nav>
      <PageHeader mark="A" eyebrow="Module A · Cyber Security Awareness" title="Awareness games">
        <p className="text-fg">
          Six short games, one to three minutes each, set in {company.name}. Play on your own, or switch on trainer mode to play with a room: big type, the room votes and
          you click their answer, with optional team scores. Scores stay in this browser; there are no leaderboards.
        </p>
      </PageHeader>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="games-list">
        {games.map((g) => {
          const r = progress.games?.[g.id];
          const Icon = GAME_ICONS[g.kind];
          return (
            <li key={g.id} className="flex flex-col border-2 border-fg bg-surface">
              <div className="flex items-center gap-3 border-b-2 border-fg bg-brand px-4 py-2 text-brand-fg">
                <Icon size={22} aria-hidden="true" />
                <span className="mono font-bold">{g.id}</span>
                <span className="mono ml-auto text-xs font-semibold uppercase">~{g.minutes} min</span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="h3">{g.title}</h2>
                <p className="mt-1 flex-1 text-muted">{g.summary}</p>
                <p className="mono mt-3 text-xs uppercase text-muted" data-testid="game-last-score">
                  {r ? `Last score: ${r.score} / ${r.total}` : 'Not played yet'}
                </p>
                <Link className="btn btn-primary mt-3 self-start" href={`/games/${g.id}/`}>
                  Play {g.title}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-sm text-muted">
        Running a workshop? Add games to a session in{' '}
        <Link className="link" href="/facilitator/">
          Facilitator mode
        </Link>
        . Results feed the{' '}
        <Link className="link" href="/debrief/">
          debrief
        </Link>{' '}
        and the action sheet.
      </p>
    </main>
  );
}
