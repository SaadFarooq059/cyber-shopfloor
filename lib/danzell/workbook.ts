/**
 * The "Danzell readiness workbook" (.xlsx, SPEC §19.3): the built-in readiness sheet (our own checks, by section,
 * with status, evidence, owner, date and notes), then each question number from an uploaded file, ready to work from when completing the real assessment. IASME question text is included only
 * when the user ticks "include question text in my export". Loaded only when the export is clicked.
 */
import { writeWorkbook } from '@/lib/own/xlsx';

export type WorkbookRow = { n: string; section: string; autoFail: string; status: string; evidence: string; notes: string; text?: string };
export type CheckRow = { section: string; check: string; flag: string; status: string; why: string; evidence: string; owner: string; date: string; notes: string };

export async function danzellWorkbook(opts: {
  company: string;
  generatedAt: string;
  source: string;
  storage: string;
  notCertification: string;
  disclaimer: string;
  rows: WorkbookRow[];
  sections: { title: string; status: string; reasons: string; evidence: string; notes: string }[];
  checks: CheckRow[];
  officialUrl: string;
  includeText: boolean;
}): Promise<Blob> {
  const head = ['Question number', 'Section', 'Automatic-fail topic', 'Your status', 'Evidence to gather', 'Your notes', ...(opts.includeText ? ['Question text (from your file)'] : [])];
  return writeWorkbook(
    [
      {
        name: 'About',
        widths: [24, 110],
        rows: [
          ['Danzell readiness workbook', opts.company],
          ['Generated', opts.generatedAt.slice(0, 10)],
          ['Source', opts.source],
          ['Question text', opts.includeText ? 'Included at your request (from the file you uploaded). It belongs to IASME: keep this workbook private.' : 'Not included. Read each question in the official file.'],
          ['Storage', opts.storage],
          ['Not certification', opts.notCertification],
          ['Disclaimer', opts.disclaimer],
          ['Official question set', `Download the Danzell questions from IASME: ${opts.officialUrl}`],
          ['Readiness sheet', 'Our own plain-English checks, written from the NCSC Requirements for IT Infrastructure v3.3. Not the IASME questions.'],
        ],
      },
      {
        name: 'Readiness sheet',
        widths: [34, 80, 34, 16, 60, 60, 24, 14, 50],
        rows: [
          ['Section', 'Check', 'Must meet / automatic fail', 'Your status', 'Why (from your readiness data)', 'Evidence to gather', 'Owner', 'Target date', 'Your notes'],
          ...opts.checks.map((c) => [c.section, c.check, c.flag, c.status, c.why, c.evidence, c.owner, c.date, c.notes]),
        ],
      },
      ...(opts.rows.length
        ? [{ name: 'Questions', widths: [14, 28, 34, 16, 70, 50, ...(opts.includeText ? [90] : [])], rows: [head, ...opts.rows.map((r) => [r.n, r.section, r.autoFail, r.status, r.evidence, r.notes, ...(opts.includeText ? [r.text ?? ''] : [])])] }]
        : []),
      { name: 'Sections', widths: [28, 16, 70, 70, 50], rows: [['Section', 'Status', 'Why', 'Evidence to gather', 'Your notes'], ...opts.sections.map((s) => [s.title, s.status, s.reasons, s.evidence, s.notes])] },
    ],
    `Danzell readiness workbook: ${opts.company}`,
  );
}
