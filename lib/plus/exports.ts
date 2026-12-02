/**
 * Module C results report as .xlsx: one sheet per section, each workbook carrying the disclaimer ("a simulation,
 * not a real assessment"). Loaded only when the export is clicked (pulls in SheetJS).
 */
import { writeWorkbook } from '@/lib/own/xlsx';
import type { PlusResults } from './report';

export async function plusResultsXlsx(r: PlusResults, opts: { company: string; generatedAt: string; disclaimer: string; severity: Record<string, string> }): Promise<Blob> {
  const sev = (s: string) => opts.severity[s] ?? s;
  return writeWorkbook(
    [
      {
        name: 'Summary',
        widths: [26, 110],
        rows: [
          ['Cyber Essentials Plus practice assessment', opts.company],
          ['Generated', opts.generatedAt.slice(0, 10)],
          ['Stage', r.stage === 'retest' ? 'After the retest' : 'Assessment day'],
          ['Sample code', r.code],
          ['Verdict', r.verdict === 'pass' ? 'Likely pass' : 'Likely fail'],
          ['Why', r.reason],
          ...(r.certificateLost ? [['Certificate', 'Cyber Essentials certificate also lost']] : []),
          ['Disclaimer', opts.disclaimer],
        ],
      },
      {
        name: 'Results by test',
        widths: [10, 34, 10, 60, 80],
        rows: [['Test', 'What is tested', 'Result', 'Devices tested', 'What failed'], ...r.tests.map((t) => [t.id, t.title, t.result === 'pass' ? 'Pass' : 'Fail', t.tested.join('; '), t.failed.map((f) => `${f.device}: ${f.problem}`).join('; ')])],
      },
      {
        name: 'Weaknesses found',
        widths: [36, 24, 28, 60, 16, 26, 60, 20, 12, 14],
        rows: [
          ['Device', 'Zone', 'Control (Danzell)', "What's wrong", 'Severity', 'Found by', 'Recommended fix', 'Owner', 'Target date', 'After retest'],
          ...r.weaknesses.map((w) => [w.device, w.zone, w.section, w.problem, sev(w.severity), `${w.test} ${w.testTitle}`, w.fix, w.owner, w.date, w.status ?? '']),
        ],
      },
      {
        name: 'Not tested (hidden)',
        widths: [36, 24, 24, 90],
        rows: [['Device', 'Zone', 'Group', 'Problems (not seen by the assessor)'], ...r.hidden.map((h) => [h.device, h.zone, h.group, h.problems.map((x) => `${x.section}: ${x.problem} (${sev(x.severity)})`).join('; ')])],
      },
      ...(r.retest
        ? [
            {
              name: 'Retest',
              widths: [10, 30, 60, 32, 10, 70, 50],
              rows: [['Test', 'What is tested', 'Fix chosen', 'What it changed', 'Result', 'Explanation', 'Still failing / not checked'], ...r.retest.rows.map((x) => [x.test, x.title, x.fix, x.scope, x.result === 'pass' ? 'Pass' : 'Fail', x.explanation, [...x.stillFailing, ...x.missed.map((m) => `${m} (not checked)`)].join('; ')])],
            },
          ]
        : []),
      {
        name: 'Action plan',
        widths: [6, 16, 70, 70, 50, 20, 12],
        rows: [['#', 'Priority', 'Action', 'Why', 'Devices', 'Owner', 'Target date'], ...r.plan.map((x, i) => [i + 1, sev(x.severity), x.action, x.why, [...x.devices, ...x.hiddenDevices.map((d) => `${d} (not tested)`)].join('; '), x.owner, x.date])],
      },
    ],
    `CE Plus practice results: ${opts.company}`,
  );
}
