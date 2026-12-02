'use client';

import { useMemo } from 'react';
import { useCompany, useGames } from '@/components/providers/ContentProvider';
import { resolveGame } from '@/lib/games/engine';
import type { Game } from '@/lib/schema/games';

/** The awareness games provided on this route, resolved for the selected company (tokens filled, unplayable ones left out). */
export function usePlayableGames(): Game[] {
  const games = useGames();
  const company = useCompany();
  return useMemo(() => games.map((g) => resolveGame(g, company)).filter((g): g is Game => !!g), [games, company]);
}
