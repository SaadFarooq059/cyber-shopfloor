/**
 * SheetJS Community Edition (from the official cdn.sheetjs.com tarball) for reading and writing .xlsx in the
 * browser. Always imported dynamically, so it loads only when a spreadsheet is actually read or written.
 * Files never leave the browser.
 */
import type { SheetRows } from './sheet';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Reads every sheet as rows of cell values (first row = header). Throws a friendly error if it isn't a spreadsheet. */
export async function readWorkbook(data: ArrayBuffer | Uint8Array): Promise<SheetRows> {
  // Only real workbooks: .xlsx is a zip ("PK"), old .xls a compound file (D0 CF 11 E0). SheetJS would otherwise
  // happily read any text file as a one-column sheet.
  const b = data instanceof Uint8Array ? data : new Uint8Array(data);
  const zip = b[0] === 0x50 && b[1] === 0x4b;
  const cfb = b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;
  if (!zip && !cfb) throw new Error("This file couldn't be read as a spreadsheet. Save it as an Excel workbook (.xlsx) and try again.");
  const XLSX = await import('xlsx');
  let wb: import('xlsx').WorkBook;
  try {
    wb = XLSX.read(data, { type: 'array', cellDates: false, cellFormula: false, cellHTML: false });
  } catch {
    throw new Error("This file couldn't be read as a spreadsheet. Save it as an Excel workbook (.xlsx) and try again.");
  }
  return Object.fromEntries(
    wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(wb.Sheets[n]!, { header: 1, defval: null, blankrows: false, raw: true })]),
  );
}

/** Builds an .xlsx file (one sheet per entry) and returns it as a Blob for download. */
export async function writeWorkbook(sheets: { name: string; rows: (string | number | boolean | null)[][]; widths?: number[] }[], title: string): Promise<Blob> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  wb.Props = { Title: title };
  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    if (s.widths) ws['!cols'] = s.widths.map((wch) => ({ wch }));
    // Sheet names: max 31 characters, no []:*?/\
    XLSX.utils.book_append_sheet(wb, ws, s.name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31));
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer;
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
