import type { Metadata } from 'next';
import { loadValidContent } from '@/lib/content/load';
import { WithGames } from '@/components/providers/WithGames';
import { GameRoute } from '@/components/games/GameRoute';

export const dynamicParams = false;

export function generateStaticParams() {
  return loadValidContent().games.map((g) => ({ gameId: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const { gameId } = await params;
  const g = loadValidContent().games.find((x) => x.id === gameId);
  return { title: g ? `${g.title} (awareness game)` : 'Awareness game' };
}

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  return (
    <WithGames only={gameId}>
      <GameRoute gameId={gameId} />
    </WithGames>
  );
}
