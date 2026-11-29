import type { AssetCategory, ScopeHint, SupplierKind, ZoneType } from '@/lib/schema/common';

export const CATEGORY_LABELS: Record<AssetCategory, string> = {
  IT: 'IT (computers)',
  OT: 'Operational technology (machines)',
  Cloud: 'Cloud service',
  Network: 'Network',
  Mobile: 'Mobile device',
  IoT: 'Smart sensor (IoT)',
};

export const ZONE_TYPE_LABELS: Record<ZoneType, string> = {
  office: 'Office',
  engineering: 'Engineering',
  production: 'Production',
  stores: 'Stores',
  cloud: 'Cloud and remote working',
  field: 'Outside the site',
};

export const SCOPE_HINT_LABELS: Record<ScopeHint, string> = {
  likelyInScope: 'Likely in scope',
  likelyOutOfScope: 'Likely out of scope',
  seekAdvice: 'Check / seek advice',
};

export const SUPPLIER_KIND_LABELS: Record<SupplierKind, string> = {
  itProvider: 'IT provider',
  machineVendor: 'Machine vendor',
  materialsSupplier: 'Materials supplier',
  logistics: 'Logistics',
  cloudHost: 'Cloud host',
  other: 'Other supplier',
};

export const ACCESS_LABELS = {
  remoteSupport: 'Remote support access',
  onSite: 'Comes on site',
  cloudService: 'Runs a cloud service for us',
  none: 'No system access',
} as const;
