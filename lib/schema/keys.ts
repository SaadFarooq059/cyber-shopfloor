/** Key lists shared by schemas and client code. No Zod here, so client bundles stay small. */
export const IMPACT_KEYS = ['people', 'production', 'information', 'reputation'] as const;
export const CONTROL_KEYS = [
  'firewalls',
  'secureConfiguration',
  'securityUpdates',
  'userAccessControl',
  'malwareProtection',
] as const;
export const ROLE_KEYS = ['allStaff', 'operator', 'engineer', 'manager'] as const;
export const ASSET_CATEGORIES = ['IT', 'OT', 'Cloud', 'Network', 'Mobile', 'IoT'] as const;
export const SCOPE_HINTS = ['likelyInScope', 'likelyOutOfScope', 'seekAdvice'] as const;
export const ZONE_TYPES = ['office', 'engineering', 'production', 'stores', 'cloud', 'field'] as const;
export const SUPPLIER_KINDS = [
  'itProvider',
  'machineVendor',
  'materialsSupplier',
  'logistics',
  'cloudHost',
  'other',
] as const;
export const SUPPLIER_ACCESS = ['remoteSupport', 'onSite', 'cloudService', 'none'] as const;
export const DATA_TYPES = ['design', 'productionProgram', 'customer', 'financial', 'employee', 'credential'] as const;

/** Awareness tracks (the Awareness page groups scenarios by these). */
export const TRACKS = ['messages', 'people', 'devices', 'newtech'] as const;
