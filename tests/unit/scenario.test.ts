import { describe, expect, it } from 'vitest';
import { ScenarioSchema } from '@/lib/schema/scenario';
import { missingRequirements } from '@/lib/content/validate';
import { CompanySchema } from '@/lib/schema/company';
import { sampleCompany, validScenario } from './fixtures';

const messages = (v: unknown) => {
  const r = ScenarioSchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('ScenarioSchema', () => {
  it('accepts a valid scenario', () => {
    expect(messages(validScenario())).toEqual([]);
  });

  it('rejects a red flag quote that is not an exact substring of the body', () => {
    const s = validScenario();
    s.steps[0].redFlags[0].quote = 'pay tomorrow';
    expect(messages(s).join()).toMatch(/not an exact substring/);
  });

  it('rejects links to unknown steps', () => {
    const s = validScenario();
    s.steps[1].choices[0].next = 'missing';
    expect(messages(s).join()).toMatch(/unknown step "missing"/);
  });

  it('rejects loops', () => {
    const s = validScenario();
    s.steps[1].choices[0].next = 's1';
    expect(messages(s).join()).toMatch(/loop/);
  });

  it('rejects unreachable steps', () => {
    const s = validScenario();
    s.steps.push({ id: 'o3', type: 'outcome', title: 'Orphan', body: 'x' });
    expect(messages(s).join()).toMatch(/cannot be reached/);
  });

  it('requires a decision with best, acceptable and risky choices', () => {
    const s = validScenario();
    s.steps[1].choices[1].verdict = 'risky';
    expect(messages(s).join()).toMatch(/best, an acceptable and a risky/);
  });

  it('caps meter damage at 40 per choice', () => {
    const s = validScenario();
    s.steps[1].choices[2].effects = { production: 41 };
    expect(messages(s).length).toBeGreaterThan(0);
  });

  it('rejects scenarios over 5 minutes', () => {
    const s = validScenario();
    s.estimatedMinutes = 8;
    expect(messages(s).length).toBeGreaterThan(0);
  });

  it('checks sequence correctOrder covers every item', () => {
    const s = validScenario();
    s.steps[1].choices.forEach((c: { next: string }) => (c.next = 'q1'));
    s.steps.push({
      id: 'q1', type: 'sequence', prompt: 'Order these', learningAidRef: 'AW-05', next: 'o1',
      items: [{ id: 'a', label: 'Stop safely' }, { id: 'b', label: 'Report' }],
      correctOrder: ['a'],
    });
    s.steps = s.steps.filter((st: { id: string }) => st.id !== 'o2');
    expect(messages(s)).toEqual(['correctOrder must list every item id exactly once']);
  });
});

describe('missingRequirements', () => {
  it('is empty when the company has everything', () => {
    const s = ScenarioSchema.parse(validScenario());
    expect(missingRequirements(s, CompanySchema.parse(sampleCompany()))).toEqual([]);
  });

  it('names what the company lacks', () => {
    const s = ScenarioSchema.parse(validScenario());
    const c = sampleCompany();
    c.suppliers = c.suppliers.filter((x: { kind: string }) => x.kind !== 'materialsSupplier');
    expect(missingRequirements(s, c as never)).toEqual(['supplier kind "materialsSupplier"']);
  });
});
