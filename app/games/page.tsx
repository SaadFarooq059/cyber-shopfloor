import type { Metadata } from 'next';
import { WithGames } from '@/components/providers/WithGames';
import { GamesList } from '@/components/games/GamesList';

export const metadata: Metadata = { title: 'Awareness games' };

export default function GamesPage() {
  return (
    <WithGames>
      <GamesList />
    </WithGames>
  );
}
