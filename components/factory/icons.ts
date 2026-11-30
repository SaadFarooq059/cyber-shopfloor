import { Cloud, Cog, Monitor, Radio, Router, Smartphone, type LucideIcon } from 'lucide-react';
import type { AssetCategory } from '@/lib/schema/common';

/** One icon per device category, used on the 2D plan, its legend and the inspector. */
export const CATEGORY_ICON: Record<AssetCategory, LucideIcon> = { IT: Monitor, OT: Cog, Network: Router, Mobile: Smartphone, Cloud, IoT: Radio };
