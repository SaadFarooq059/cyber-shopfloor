import { loadValidContent } from '@/lib/content/load';
import { GamesProvider } from './ContentProvider';

/** Server component: gives a route the awareness games (all, or just one). Runs at build time. */
export function WithGames({ only, children }: { only?: string; children: React.ReactNode }) {
  const { games } = loadValidContent();
  return <GamesProvider games={only ? games.filter((g) => g.id === only) : games}>{children}</GamesProvider>;
}
