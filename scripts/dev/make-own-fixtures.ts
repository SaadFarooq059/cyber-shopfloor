/**
 * Test fixtures for "Your own company" spreadsheet upload (dummy, invented data only): a valid filled-in template
 * and a broken one with known mistakes. Usage: npx tsx scripts/dev/make-own-fixtures.ts
 */
import fs from 'node:fs';
import * as XLSX from 'xlsx';

const TEMPLATE = 'public/templates/your-company-template.xlsx';

function fill(rows: Record<string, (string | number)[][]>, out: string) {
  const wb = XLSX.read(fs.readFileSync(TEMPLATE), { type: 'buffer' });
  for (const [sheet, data] of Object.entries(rows)) XLSX.utils.sheet_add_aoa(wb.Sheets[sheet]!, data, { origin: 'A2' });
  fs.writeFileSync(out, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer);
  console.log(`wrote ${out}`);
}

const valid = {
  Zones: [
    ['Office', 'Office', 'Orders and accounts'],
    ['Workshop', 'Production', ''],
    ['Online services', 'Online services (cloud)', ''],
  ],
  // Device, Zone, Type, How many, Internet?, Owner, Suppliers, Description, then the readiness answers.
  Assets: [
    ['Office PCs', 'Office', 'Computer or laptop (IT)', 4, 'Yes', 'Office Manager', 'Dummy IT Ltd', '', 'No', 'Yes', 'Not sure', 'Yes', 'No', '', 'Yes', ''],
    ['Router', 'Office', 'Network device (router or Wi-Fi)', '', 'Yes', '', 'Dummy IT Ltd', '', 'Yes', 'Yes', '', 'No', '', '', 'Yes', 'Yes'],
    ['Email and files', 'Online services', 'Online service (Cloud)', '', 'Yes', '', '', '', '', '', '', 'Yes', 'Yes', 'No', '', ''],
    ['Press brake', 'Workshop', 'Machine or controller (OT)', '', 'No', 'Workshop Lead', '', '', 'Not sure', 'No', '', '', '', '', '', ''],
  ],
  People: [
    ['Office Manager', '', 'Manager', 'Office', 'Yes'],
    ['Workshop Lead', '', 'Engineer', 'Workshop', 'No'],
    ['Fabricator', '', 'Operator', 'Workshop', ''],
  ],
  Suppliers: [['Dummy IT Ltd', 'IT support', 'IT provider', 'Connects remotely for support']],
  Data: [['Customer orders', 'Customer information', 'Office PCs, Email and files']],
};
fill(valid, 'tests/fixtures/own-valid.xlsx');

fill(
  {
    Zones: [['Office', 'Office', '']],
    Assets: [
      ['Office PCs', 'Office', 'Computer or laptop (IT)', 2, 'Yes', '', '', ''],
      ['Forklift tablet', 'Warehouse', 'Phone or tablet (Mobile)', '', 'Yes', '', '', ''],
      ['Scanner', 'Office', 'Toaster', '', 'Maybe', '', '', ''],
    ],
    People: [['Office Manager', '', 'Boss', 'Office', 'Yes']],
    Suppliers: [],
    Data: [['Drawings', 'Designs and drawings', 'Plotter']],
  },
  'tests/fixtures/own-broken.xlsx',
);

// An exported company file (as "Export" writes it), from the unit-test draft.
import { loadValidContent } from '@/lib/content/load';
import { buildOwn } from '@/lib/own/build';
import { ownExportText } from '@/lib/own/exportJson';
import { DRAFT, READINESS } from '../../tests/fixtures/ownDraft';
const built = buildOwn(DRAFT, READINESS, loadValidContent().own, { now: new Date('2026-11-28T10:00:00Z') });
if (!built.ok) throw new Error(built.errors.join('\n'));
fs.writeFileSync('tests/fixtures/own-company.json', ownExportText(built.record).replace(/"exportedAt": "[^"]+"/, '"exportedAt": "2026-11-28T10:00:00.000Z"') + '\n');
console.log('wrote tests/fixtures/own-company.json');

// Danzell-style workbooks with DUMMY text (never IASME wording): one in a recognisable layout, one that isn't.
{
  const q = (n: string, t: string) => [n, `${t} (dummy test question)`, 'Dummy guidance'];
  const rows = [
    ['Sample question set for tests (not the real questions)'],
    [],
    ['Question Number', 'Question', 'Guidance'],
    // Section structure of the April 2026 booklet (A1–A8); question numbers and wording are made up.
    ['Your Company'],
    q('A1.1', 'What is the sample company called'),
    q('A1.2', 'Who will sign the sample declaration'),
    ['Scope of Assessment'],
    q('A2.1', 'Does the sample scope cover the whole organisation'),
    ['Insurance'],
    q('A3.1', 'Would the sample company like the included insurance'),
    ['Firewalls'],
    q('A4.1', 'Is there a sample firewall on the internet connection'),
    ['Secure Configuration'],
    q('A5.1', 'Is sample device locking set with a PIN or password'),
    ['Security Update Management'],
    q('A6.1', 'Is all sample software licensed and supported'),
    q('A6.4', 'Are sample operating system and router firmware high-risk updates installed within 14 days'),
    q('A6.5', 'Are sample application high-risk updates installed within 14 days'),
    ['User Access Control'],
    q('A7.1', 'Are sample admin accounts used only for admin work'),
    q('A7.9', 'Is MFA used for sample administrator accounts on the router'),
    q('A7.16', 'Is multi-factor authentication on for every sample cloud service account'),
    ['Malware Protection'],
    q('A8.1', 'Is sample malware protection turned on'),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Questions');
  fs.writeFileSync('tests/fixtures/danzell-sample.xlsx', XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer);
  const odd = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(odd, XLSX.utils.aoa_to_sheet([['Shopping list'], ['Bread', 2], ['Milk', 1]]), 'Sheet1');
  fs.writeFileSync('tests/fixtures/danzell-unrecognised.xlsx', XLSX.write(odd, { type: 'buffer', bookType: 'xlsx' }) as Buffer);
  console.log('wrote tests/fixtures/danzell-sample.xlsx and danzell-unrecognised.xlsx');
}
