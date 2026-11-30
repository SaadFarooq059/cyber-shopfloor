import { Cloud, Cog, Database, Globe, Laptop, Mail, Monitor, Radio, Router, Smartphone, type LucideIcon } from 'lucide-react';
import type { ServiceIcon } from '@/lib/factory/cloud';
import type { AssetCategory } from '@/lib/schema/common';

/** One icon per device category, used on the 2D plan, its legend and the inspector. */
export const CATEGORY_ICON: Record<AssetCategory, LucideIcon> = { IT: Monitor, OT: Cog, Network: Router, Mobile: Smartphone, Cloud, IoT: Radio };

/** Icons for the cloud's service tiles (the same pictures the 3D tiles draw). */
export const SERVICE_ICON: Record<ServiceIcon, LucideIcon> = { mail: Mail, database: Database, web: Globe, device: Laptop, cloud: Cloud };
