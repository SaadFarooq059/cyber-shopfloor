import { describe, expect, it } from 'vitest';
import { CompanySchema, ScenarioSchema, type Company, type Scenario } from '@/lib/schema';
import {
  collectTokens,
  displayName,
  missingForScenario,
  parseToken,
  resolveScenario,
  resolveText,
  slugify,
  tokenProblems,
  tokenRequirements,
} from '@/lib/engine/tokens';
import { sampleCompany, validScenario } from './fixtures';

const company = (): Company => CompanySchema.parse(sampleCompany());
const scenario = (patch: (s: Record<string, any>) => void = () => {}): Scenario => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const s = validScenario();
  patch(s);
  return ScenarioSchema.parse(s);
};

describe('parseToken', () => {
  it('accepts every SPEC §6.4 token form', () => {
    expect(parseToken('company.name')).toEqual({ entity: 'company', field: 'name' });
    expect(parseToken('zone:production.name')).toEqual({ entity: 'zone', key: 'production', field: 'name' });
    expect(parseToken('supplier:materialsSupplier.slug')).toEqual({ entity: 'supplier', key: 'materialsSupplier', field: 'slug' });
    expect(parseToken('person:board.name')).toEqual({ entity: 'person', key: 'board', field: 'name' });
    expect(parseToken('person:operator.jobTitle')).toEqual({ entity: 'person', key: 'operator', field: 'jobTitle' });
    expect(parseToken('asset:OT.name')).toEqual({ entity: 'asset', key: 'OT', field: 'name' });
  });
  it('rejects unknown kinds, fields and shapes', () => {
    expect(parseToken('zone:canteen.name')).toBeNull();
    expect(parseToken('supplier:itProvider.phone')).toBeNull();
    expect(parseToken('company:x.name')).toBeNull();
    expect(parseToken('person.name')).toBeNull();
  });
});

describe('casting and resolution', () => {
  it('casts the first matching item and strips the "(fictional)" marker from names', () => {
    const c = company();
    expect(resolveText('{{company.name}}', c)).toBe('Yorvale Modular Ltd');
    expect(resolveText('{{supplier:materialsSupplier.name}}', c)).toBe('Ridge Steel Supplies');
    expect(resolveText('accounts@{{supplier:materialsSupplier.slug}}.example', c)).toBe('accounts@ridge-steel-supplies.example');
    expect(resolveText('{{person:operator.name}}, {{person:operator.jobTitle}}', c)).toBe('Tom Briggs, CNC Operator');
    expect(resolveText('{{person:board.firstName}}', c)).toBe('Sarah');
    expect(resolveText('{{zone:stores.name}}', c)).toBe('Stores & Dispatch');
    expect(resolveText('{{asset:OT.name}}', c)).toBe('CNC panel saw controller');
  });
  it('marks tokens it cannot fill instead of failing silently', () => {
    const c = company();
    c.suppliers = c.suppliers.filter((s) => s.kind !== 'logistics');
    expect(resolveText('Van from {{supplier:logistics.name}}', c)).toBe('Van from [missing: supplier:logistics.name]');
  });
  it('resolves every string in a scenario and leaves ids alone', () => {
    const s = scenario((x) => { x.steps[0].body = 'Hi from {{supplier:materialsSupplier.name}}. Please pay today or deliveries stop.'; });
    const r = resolveScenario(s, company());
    expect(r.steps[0]).toMatchObject({ id: 's1', body: 'Hi from Ridge Steel Supplies. Please pay today or deliveries stop.' });
  });
  it('slugify and displayName', () => {
    expect(displayName('PortalWorks (fictional)')).toBe('PortalWorks');
    expect(slugify('Fish & Chips (Fictional)')).toBe('fish-and-chips');
  });
});

describe('requirements', () => {
  it('derives requirements from tokens', () => {
    const req = tokenRequirements(['zone:office.name', 'supplier:itProvider.name', 'person:board.name', 'person:engineer.name', 'asset:IoT.name']);
    expect(req).toEqual({ zoneTypes: ['office'], supplierKinds: ['itProvider'], roles: ['engineer'], assetCategories: ['IoT'], boardLevel: true });
  });
  it('hides a scenario when the company lacks a declared or token-derived need', () => {
    const c = company();
    const s = scenario((x) => { x.steps[0].from = '{{person:board.name}}'; });
    expect(missingForScenario(s, c)).toEqual([]);
    c.suppliers = c.suppliers.filter((x) => x.kind !== 'materialsSupplier');
    c.people = c.people.map((p) => ({ ...p, isBoardLevel: false }));
    expect(missingForScenario(s, c)).toEqual(['supplier kind "materialsSupplier"', 'a board-level person']);
  });
  it('reports unknown tokens and tokens not declared in requires', () => {
    const s = scenario((x) => { x.steps[0].from = '{{supplier:logistics.name}} {{zone:moon.name}}'; });
    expect(tokenProblems(s)).toEqual([
      'unknown token "{{zone:moon.name}}"',
      'uses a supplier kind "logistics" token but requires.supplierKinds doesn\'t list it',
    ]);
    expect(collectTokens(s)).toContain('zone:moon.name');
  });
});
