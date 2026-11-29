/**
 * Writes the "Your own company" spreadsheet template (SPEC §19.1) to public/templates/your-company-template.xlsx:
 * an Instructions sheet and Zones, Assets, People, Suppliers, Data sheets with dropdowns for categories, types and
 * Yes/No answers. Columns come from lib/own/sheet.ts and wording from content/own.json, so the template and the
 * parser always agree (a unit test reads the template back).
 *
 * SheetJS Community Edition writes the cells; it can't write dropdowns, so they're added afterwards as Excel data
 * validation rules in each sheet's XML, using SheetJS's own zip reader/writer (CFB). Dev only: npm run build:template
 */
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { loadValidContent } from '@/lib/content/load';
import { sheetSpec } from '@/lib/own/sheet';

const OUT = path.join(process.cwd(), 'public/templates/your-company-template.xlsx');
const { own } = loadValidContent();
const spec = sheetSpec(own);
const ROWS = 200; // dropdowns apply to rows 2–200

const wb = XLSX.utils.book_new();
wb.Props = { Title: 'Your company: Cyber Shopfloor Simulator template', Author: 'Cyber Shopfloor Simulator', CreatedDate: new Date('2026-11-28T00:00:00Z') };

const instructions: string[][] = [
  ['Your company: spreadsheet template'],
  [''],
  ['Fill in the Zones, Assets, People, Suppliers and Data sheets, then upload this file on the "Your own company" page.'],
  ['The file is read in your browser. Nothing is uploaded or sent anywhere, and it is saved only on your device.'],
  [own.namesHint],
  ['Rows refer to each other by name: an asset\'s Zone must match a name on the Zones sheet, and so on.'],
  ['Columns marked * are required. Where a column has a dropdown, pick from the list.'],
  ['Readiness columns on Assets: answer Yes, No or Not sure. Leave blank if the question does not apply.'],
  [own.notCertification],
  [''],
  ['Sheet', 'Column', 'What to enter'],
  ...spec.flatMap((s) => s.columns.map((c) => [s.name, `${c.header}${c.required ? ' *' : ''}`, c.note])),
];
const ins = XLSX.utils.aoa_to_sheet(instructions);
ins['!cols'] = [{ wch: 14 }, { wch: 36 }, { wch: 110 }];
XLSX.utils.book_append_sheet(wb, ins, 'Instructions');

for (const s of spec) {
  const ws = XLSX.utils.aoa_to_sheet([s.columns.map((c) => `${c.header}${c.required ? ' *' : ''}`)]);
  ws['!cols'] = s.columns.map((c) => ({ wch: Math.max(14, Math.min(40, c.header.length + 4)) }));
  XLSX.utils.book_append_sheet(wb, ws, s.name);
}

const base = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', compression: true }) as Buffer;

// Add dropdowns: <dataValidations> goes after <sheetData> (and before pageMargins) in each sheet's XML.
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const zip = XLSX.CFB.read(base, { type: 'buffer' });
spec.forEach((s, i) => {
  const file = `/xl/worksheets/sheet${i + 2}.xml`; // sheet1 is Instructions
  const entry = XLSX.CFB.find(zip, file);
  if (!entry?.content) throw new Error(`missing ${file}`);
  const rules = s.columns
    .map((c, col) => ({ c, col }))
    .filter(({ c }) => c.list)
    .map(({ c, col }) => {
      const values = c.list!(own.labels);
      const formula = `"${values.join(',')}"`;
      if (formula.length > 255) throw new Error(`dropdown for ${s.name}/${c.header} is too long for Excel (${formula.length} > 255)`);
      const letter = XLSX.utils.encode_col(col);
      return `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Pick from the list" error="${esc(`Choose one of: ${values.join(', ')}`)}" sqref="${letter}2:${letter}${ROWS}"><formula1>${esc(formula)}</formula1></dataValidation>`;
    });
  if (!rules.length) return;
  const xml = Buffer.from(entry.content as Uint8Array).toString('utf8');
  const block = `<dataValidations count="${rules.length}">${rules.join('')}</dataValidations>`;
  const out = xml.includes('<pageMargins') ? xml.replace('<pageMargins', `${block}<pageMargins`) : xml.replace('</sheetData>', `</sheetData>${block}`);
  XLSX.CFB.utils.cfb_add(zip, file, Buffer.from(out, 'utf8'));
});

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, XLSX.CFB.write(zip, { fileType: 'zip', type: 'buffer', compression: true }) as Buffer);
console.log(`wrote ${path.relative(process.cwd(), OUT)}`);
