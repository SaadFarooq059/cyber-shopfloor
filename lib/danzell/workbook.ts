/**
 * The "Danzell readiness workbook" (.xlsx, SPEC §19.3): question number, section, the user's status, evidence to
 * gather and notes, ready to work from when completing the real assessment. IASME question text is included only
 * when the user ticks "include question text in my export". Loaded only when the export is clicked.
 */
import { writeWorkbook } from '@/lib/own/xlsx';

export type WorkbookRow = { n: string; section: string; autoFail: string; status: string; evidence: string; notes: string; text?: string };

export async function danzellWorkbook(opts: {
  company: string;
  generatedAt: string;
  source: string;
  storage: string;
  notCertification: string;
  disclaimer: string;
  rows: WorkbookRow[];
  sections: { title: string; status: string; reasons: string; evidence: string; notes: string }[];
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
