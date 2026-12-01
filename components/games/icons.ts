import { Eye, Inbox, KeyRound, Link2, MonitorDown, PlugZap } from 'lucide-react';
import type { GameKind } from '@/lib/schema/games';

export const GAME_ICONS: Record<GameKind, typeof Eye> = { spot: Eye, inbox: Inbox, links: Link2, patch: MonitorDown, remote: PlugZap, words: KeyRound };
