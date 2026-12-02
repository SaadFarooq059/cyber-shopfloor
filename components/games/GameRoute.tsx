'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCompany } from '@/components/providers/ContentProvider';
import { usePlayableGames } from './usePlayableGames';

// The player and each game's screen load only when a game page opens (first-load JS stays small).
const GamePlayer = dynamic(() => import('./GamePlayer'), { ssr: false, loading: () => <p className="p-6">Loading the game…</p> });

export function GameRoute({ gameId }: { gameId: string }) {
  const company = useCompany();
  const game = usePlayableGames().find((g) => g.id === gameId);
  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-6">
      <nav aria-label="Breadcrumb" className="mono mb-3 text-xs uppercase">
        <Link className="link" href="/awareness/">
          Module A
        </Link>{' '}
        /{' '}
        <Link className="link" href="/games/">
          Games
        </Link>{' '}
        / {gameId}
      </nav>
      {game ? (
        <GamePlayer key={`${company.id}-${game.id}`} game={game} companyId={company.id} />
      ) : (
        <p>
          This game needs things {company.name} doesn&apos;t have.{' '}
          <Link className="link" href="/games/">
            Pick another game
          </Link>
          .
        </p>
      )}
    </main>
  );
}
