import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { parseSheets, sheetSpec } from '@/lib/own/sheet';
import { readWorkbook } from '@/lib/own/xlsx';
import { buildOwn } from '@/lib/own/build';

const { own } = loadValidContent();
const read = (f: string) => readWorkbook(new Uint8Array(fs.readFileSync(f)));

describe('own company spreadsheet (SPEC §19.1)', () => {
  it('the template matches the parser: same sheets and headers, required ones marked *', async () => {
    const rows = await read('public/templates/your-company-template.xlsx');
    expect(Object.keys(rows)).toEqual(['Instructions', 'Zones', 'Assets', 'People', 'Suppliers', 'Data']);
    for (const s of sheetSpec(own)) {
      expect(rows[s.name]?.[0]).toEqual(s.columns.map((c) => `${c.header}${c.required ? ' *' : ''}`));
    }
  });

  it('a filled-in template becomes a draft with readiness answers and builds', async () => {
    const r = parseSheets(await read('tests/fixtures/own-valid.xlsx'), own, 'Dummy Fab Test');
    expect(r.errors).toEqual([]);
    expect(r.draft.zones.map((z) => z.type)).toEqual(['office', 'production', 'cloud']);
    expect(r.draft.assets.find((a) => a.name === 'Office PCs')).toMatchObject({ units: 4, category: 'IT', ownerId: 'p-1', supplierIds: ['s-1'] });
    expect(r.readiness['a-1']).toMatchObject({ updates: 'no', malware: 'unsure', admin: 'no' });
    expect(r.draft.data[0]?.storedOn).toEqual(['a-1', 'a-3']);
    const b = buildOwn(r.draft, r.readiness, own);
    expect(b.ok).toBe(true);
  });

  it('a broken file gives row-by-row errors in plain words', async () => {
    const r = parseSheets(await read('tests/fixtures/own-broken.xlsx'), own, 'Dummy');
    expect(r.errors).toEqual([
      "Row 2 on People: role 'Boss' isn't one of the options. Pick it from the list.",
      "Row 3 on Assets: zone 'Warehouse' doesn't exist. Add it to the Zones sheet or fix the spelling.",
      "Row 4 on Assets: type 'Toaster' isn't one of the options. Pick it from the list.",
      'Row 4 on Assets: "Connected to the internet?" must be Yes or No.',
      "Row 2 on Data: 'Plotter' isn't on the Assets sheet.",
    ]);
  });

  it('a file that is not a spreadsheet gets a friendly error', async () => {
    await expect(readWorkbook(new TextEncoder().encode('\u0000\u0001not a workbook'))).rejects.toThrow(/couldn't be read as a spreadsheet/);
  });
});
