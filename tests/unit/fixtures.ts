/* eslint-disable @typescript-eslint/no-explicit-any -- test fixtures are mutated freely to build invalid cases */
import fs from 'node:fs';
import path from 'node:path';

/** A fresh deep copy of the sample company, for mutating in tests. */
export function sampleCompany(): Record<string, any> {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/companies/yorvale.json'), 'utf8'));
}

/** Minimal valid scenario (test-only, not shipped content). */
export function validScenario(): Record<string, any> {
  return {
    id: 'T1',
    module: 'awareness',
    title: 'Test scenario',
    summary: 'A test.',
    track: 'messages',
    roles: ['manager'],
    zoneType: 'office',
    estimatedMinutes: 3,
    requires: { zoneTypes: ['office'], supplierKinds: ['materialsSupplier'] },
    learningAidRefs: ['AW-02'],
    startStepId: 's1',
    steps: [
      {
        id: 's1', type: 'message', channel: 'email', from: 'accounts@example.example',
        body: 'Please pay today or deliveries stop.',
        redFlags: [{ id: 'f1', quote: 'pay today', category: 'urgent', explanation: 'Pressure.' }],
        next: 'd1',
      },
      {
        id: 'd1', type: 'decision', prompt: 'What do you do?',
        choices: [
          { id: 'c1', label: 'Verify', next: 'o1', verdict: 'best', effects: {}, feedback: 'Good.', learningAidRef: 'AW-02' },
          { id: 'c2', label: 'Ask a manager', next: 'o1', verdict: 'acceptable', effects: { information: 5 }, feedback: 'OK.', learningAidRef: 'AW-02' },
          { id: 'c3', label: 'Pay', next: 'o2', verdict: 'risky', effects: { production: 20 }, feedback: 'Bad.', learningAidRef: 'AW-02' },
        ],
      },
      { id: 'o1', type: 'outcome', title: 'Fraud stopped', body: 'Well done.' },
      { id: 'o2', type: 'outcome', title: 'Money lost', body: 'It is gone.' },
    ],
  };
}
