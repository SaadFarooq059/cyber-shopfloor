/**
 * Report exports (SPEC §19.2): .xlsx with one sheet per section, and JSON. Both carry the generated date, the
 * storage note and the disclaimer. Loaded only when an export is clicked (pulls in SheetJS for .xlsx).
 */
import { writeWorkbook } from '@/lib/own/xlsx';
import { DANZELL_STATUS, FINDING_STATUS, type Report } from './build';

export type ReportNotes = { disclaimer: string; storage: string; notCertification: string };

export function reportJson(r: Report, notes: ReportNotes): string {
  return JSON.stringify({ kind: 'cyber-shopfloor-readiness-report', version: 1, ...notes, report: r }, null, 2);
}

export async function reportXlsx(r: Report, notes: ReportNotes): Promise<Blob> {
  const date = r.generatedAt.slice(0, 10);
  return writeWorkbook(
    [
      {
        name: 'About',
        widths: [24, 110],
        rows: [
          ['Readiness report', r.company.name],
          ['Generated', date],
          ['Storage', notes.storage],
          ['Not certification', notes.notCertification],
          ['Disclaimer', notes.disclaimer],
        ],
      },
      {
        name: 'Company',
        widths: [24, 80],
        rows: [
          ['Name', r.company.name],
          ['What you make', r.company.description],
          ['Location', r.company.location],
          ['Staff', r.company.headcount],
          ['Areas', r.company.areas],
          ['Devices and services', r.company.devices],
          ['People', r.company.people],
          ['Suppliers', r.company.suppliers],
          ['Board level', r.company.boardLevel.join(', ') || 'Nobody marked'],
        ],
      },
      { name: 'Scope', widths: [34, 22, 30, 22, 22], rows: [['Device or service', 'Area', 'Type', 'Your decision', 'Suggested'], ...r.scope.map((s) => [s.asset, s.area, s.type, s.decision, s.suggested])] },
      {
        name: 'Findings',
        widths: [26, 30, 50, 10, 18, 16, 50],
        rows: [
          ['Control', 'Device or service', 'Finding', 'Severity', 'Status', 'Automatic fail', 'Fix chosen'],
          ...r.controls.flatMap((c) => c.findings.map((f) => [c.label, f.asset, f.title, f.severity, FINDING_STATUS[f.status], f.autoFail ? 'Yes' : '', f.fix ?? ''])),
        ],
      },
      {
        name: 'Danzell readiness',
        widths: [28, 16, 70, 70],
        rows: [['Section', 'Status', 'Why', 'Evidence to gather'], ...r.danzell.map((s) => [s.title, DANZELL_STATUS[s.status], s.reasons.join(' '), s.evidence])],
      },
      {
        name: 'Danzell readiness sheet',
        widths: [34, 80, 34, 16, 24, 14],
        rows: [['Section', 'Check', 'Must meet / automatic fail', 'Status', 'Owner', 'Target date'], ...r.danzellSheet.map((c) => [c.section, c.check, c.flag, DANZELL_STATUS[c.status], c.owner, c.date])],
      },
      {
        name: 'CE Plus risks',
        widths: [10, 36, 14, 80],
        rows: [['Test', 'What is tested', 'Likely', 'Why'], ...(r.plus.available ? r.plus.tests.map((t) => [t.id, t.title, t.likely === 'fail' ? 'Would fail' : 'Would pass', t.reasons.join('; ')]) : [['', 'Not available: no in-scope computers, laptops, phones or tablets', '', '']])],
      },
      {
        name: 'CE Plus results',
        widths: [36, 28, 60, 16, 20, 12],
        rows: r.plus.results
          ? [
              ['Verdict', r.plus.results.verdict === 'pass' ? 'Likely pass' : 'Likely fail', r.plus.results.reason, `Sample code ${r.plus.results.code}`, r.plus.results.stage === 'retest' ? 'After the retest' : 'Assessment day', ''],
              [],
              ['Device', 'Control', "What's wrong", 'Severity', 'Owner', 'Target date'],
              ...r.plus.results.weaknesses.map((w) => [w.device, w.section, w.problem, w.severity === 'autoFail' ? 'Automatic fail' : w.severity === 'high' ? 'High' : 'Medium', w.owner, w.date]),
              [],
              ['Not tested, still a risk', ...r.plus.results.hidden.map((h) => h.device)],
              ['Disclaimer', 'A simulation, not a real assessment.'],
            ]
          : [['Practice assessment not run yet (Module C, assessment day).']],
      },
      {
        name: 'Awareness',
        widths: [8, 40, 30, 14, 14],
        rows: [['Scenario', 'Title', 'Outcome', 'Red flags', 'Completed'], ...(r.awareness.length ? r.awareness.map((a) => [a.id, a.title, a.outcome, a.flags, a.completed]) : [['', 'No scenarios played yet', '', '', '']])],
      },
      {
        name: 'Action plan',
        widths: [6, 60, 30, 24, 22, 24, 14, 8],
        rows: [['#', 'Action', 'Device or service', 'Control', 'Why first', 'Owner', 'Target date', 'Done'], ...r.plan.map((p) => [p.priority, p.action, p.asset, p.control, p.why, p.owner, p.date, p.done ? 'Yes' : ''])],
      },
    ],
    `Readiness report: ${r.company.name}`,
  );
}
