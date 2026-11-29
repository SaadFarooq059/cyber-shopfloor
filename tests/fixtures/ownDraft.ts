// A dummy "own company" draft for tests: invented names only (no real company data in fixtures).
import type { Draft, Readiness } from '@/lib/own/types';

export const DRAFT: Draft = {
  name: 'Dummy Widgets Test Co',
  description: 'Makes test widgets.',
  location: 'Testshire',
  headcount: 25,
  zones: [
    { id: 'z-1', name: 'Office', type: 'office' },
    { id: 'z-2', name: 'Workshop', type: 'production' },
    { id: 'z-3', name: 'Online services', type: 'cloud' },
  ],
  assets: [
    { id: 'a-1', name: 'Office PCs', zoneId: 'z-1', category: 'IT', internetConnected: true, units: 6, ownerId: 'p-1', supplierIds: ['s-1'] },
    { id: 'a-2', name: 'Router', zoneId: 'z-1', category: 'Network', internetConnected: true, supplierIds: ['s-1'] },
    { id: 'a-3', name: 'Email and files', zoneId: 'z-3', category: 'Cloud', internetConnected: true },
    { id: 'a-4', name: 'Laser cutter', zoneId: 'z-2', category: 'OT', internetConnected: false },
  ],
  people: [
    { id: 'p-1', jobTitle: 'Office Manager', role: 'manager', zoneId: 'z-1', isBoardLevel: true },
    { id: 'p-2', jobTitle: 'Machine Operator', role: 'operator', zoneId: 'z-2' },
  ],
  suppliers: [{ id: 's-1', name: 'Test IT Support', kind: 'itProvider', service: 'IT support', access: 'remoteSupport' }],
  data: [{ id: 'd-1', name: 'Customer orders', type: 'customer', storedOn: ['a-1', 'a-3'] }],
};

export const READINESS: Readiness = {
  'a-1': { updates: 'no', supported: 'yes', malware: 'unsure', defaults: 'yes', admin: 'no', firewall: 'yes' },
  'a-2': { defaults: 'no', firewall: 'yes', updates: 'yes', supported: 'yes', remote: 'yes' },
  'a-3': { mfa: 'no', admin: 'yes', defaults: 'yes' },
};
