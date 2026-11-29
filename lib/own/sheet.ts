/**
 * The "Your own company" spreadsheet (SPEC §19.1): column definitions shared by the template generator
 * (scripts/build-own-template.ts) and the parser below, which turns sheet rows into a draft plus readiness answers.
 * Rows refer to each other by name. Errors name the sheet and the spreadsheet row number. Pure: no SheetJS, no Zod.
 */
import { ASSET_CATEGORIES, DATA_TYPES, ROLE_KEYS, SUPPLIER_ACCESS, SUPPLIER_KINDS, ZONE_TYPES } from '@/lib/schema/keys';
import type { OwnContent } from '@/lib/schema/own';
import type { Answer, Draft, DraftAsset, Readiness } from './types';

export type Cell = string | number | boolean | null | undefined;
/** Sheet name → rows (first row is the header row), as read from the workbook. */
export type SheetRows = Record<string, Cell[][]>;

type Labels = OwnContent['labels'];
export type Column = { key: string; header: string; required?: boolean; list?: (labels: Labels) => string[]; note: string };

const yesNo = () => ['Yes', 'No'];
const answers = (own: Pick<OwnContent, 'answers'>) => [own.answers.yes, own.answers.no, own.answers.unsure];

export function sheetSpec(own: Pick<OwnContent, 'labels' | 'questions' | 'answers'>): { name: string; columns: Column[] }[] {
  return [
    {
      name: 'Zones',
      columns: [
        { key: 'name', header: 'Zone name', required: true, note: 'An area of your business, e.g. Office, Production floor, Stores.' },
        { key: 'type', header: 'Type', required: true, list: (l) => Object.values(l.zoneTypes), note: 'Pick from the list.' },
        { key: 'description', header: 'Description', note: 'Optional: what happens there.' },
      ],
    },
    {
      name: 'Assets',
      columns: [
        { key: 'name', header: 'Device or service', required: true, note: 'e.g. Office PCs, Router, Email and files, CNC machine.' },
        { key: 'zone', header: 'Zone', required: true, note: 'A zone name from the Zones sheet.' },
        { key: 'category', header: 'Type', required: true, list: (l) => Object.values(l.categories), note: 'Pick from the list.' },
        { key: 'units', header: 'How many', note: 'Optional: how many of them (1 to 50).' },
        { key: 'internet', header: 'Connected to the internet?', required: true, list: yesNo, note: 'Yes or No.' },
        { key: 'owner', header: 'Owner (job title)', note: 'Optional: a job title from the People sheet.' },
        { key: 'suppliers', header: 'Suppliers', note: 'Optional: supplier names from the Suppliers sheet, separated by commas.' },
        { key: 'description', header: 'Description', note: 'Optional: what it is used for.' },
        ...own.questions.map((q) => ({
          key: `q:${q.id}`,
          header: q.short,
          list: () => answers(own),
          note: `${q.text} Leave blank if it doesn't apply. Asked for: ${q.appliesTo.map((c) => own.labels.categories[c]).join(', ')}.`,
        })),
      ],
    },
    {
      name: 'People',
      columns: [
        { key: 'jobTitle', header: 'Job title', required: true, note: 'e.g. Finance Manager. Job titles are better than names.' },
        { key: 'name', header: 'Name (optional)', note: 'Optional. It stays on your device.' },
        { key: 'role', header: 'Role', required: true, list: (l) => Object.values(l.roles), note: 'Pick from the list.' },
        { key: 'zone', header: 'Zone', required: true, note: 'Where they mostly work: a zone name from the Zones sheet.' },
        { key: 'board', header: 'Board level?', list: yesNo, note: 'Yes for a director or owner.' },
      ],
    },
    {
      name: 'Suppliers',
      columns: [
        { key: 'name', header: 'Supplier name', required: true, note: 'e.g. your IT support company.' },
        { key: 'service', header: 'What they do for you', required: true, note: 'e.g. IT support, machine servicing.' },
        { key: 'kind', header: 'Type', list: (l) => Object.values(l.supplierKinds), note: 'Pick from the list.' },
        { key: 'access', header: 'Access to your systems', list: (l) => Object.values(l.access), note: 'Pick from the list.' },
      ],
    },
    {
      name: 'Data',
      columns: [
        { key: 'name', header: 'Data', required: true, note: 'e.g. Customer orders, Drawings, Payroll.' },
        { key: 'type', header: 'Type', required: true, list: (l) => Object.values(l.dataTypes), note: 'Pick from the list.' },
        { key: 'storedOn', header: 'Stored on', note: 'Device or service names from the Assets sheet, separated by commas.' },
      ],
    },
  ];
}

const norm = (v: Cell) => String(v ?? '').trim();
const fold = (v: Cell) => norm(v).toLowerCase().replace(/\s+/g, ' ');
const list = (v: Cell) => norm(v).split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);

/** Matches a cell to a key by its label or the key itself, ignoring case. */
function pick<K extends string>(v: Cell, keys: readonly K[], labels: Record<K, string>): K | undefined {
  const f = fold(v);
  return keys.find((k) => k.toLowerCase() === f || labels[k].toLowerCase() === f);
}
const yes = (v: Cell): boolean | undefined => {
  const f = fold(v);
  if (['yes', 'y', 'true', '1'].includes(f) || v === true || v === 1) return true;
  if (['no', 'n', 'false', '0'].includes(f) || v === false || v === 0) return false;
  return undefined;
};

export type SheetResult = { draft: Draft; readiness: Readiness; errors: string[]; notes: string[] };

/**
 * Parses the filled-in template. `name` is the company name typed on the page (the spreadsheet has no company
 * details: they're asked for in the form). Never throws: problems are returned as friendly errors.
 */
export function parseSheets(rows: SheetRows, own: Pick<OwnContent, 'labels' | 'questions' | 'answers'>, name: string): SheetResult {
  const errors: string[] = [];
  const notes: string[] = [];
  const spec = sheetSpec(own);
  const L = own.labels;
  const draft: Draft = { name, zones: [], assets: [], people: [], suppliers: [], data: [] };
  const readiness: Readiness = {};

  // Find each sheet (ignoring case) and map its header row to column keys.
  const table = (sheet: string) => {
    const s = spec.find((x) => x.name === sheet)!;
    const actual = Object.keys(rows).find((k) => k.trim().toLowerCase() === sheet.toLowerCase());
    if (!actual) {
      errors.push(`The ${sheet} sheet is missing. Start from the template so all the sheets are there.`);
      return [];
    }
    const [header = [], ...body] = rows[actual] ?? [];
    const index = new Map<string, number>();
    for (const col of s.columns) {
      // Template headers mark required columns with "*".
      const i = header.findIndex((h) => fold(h).replace(/\s*\*$/, '') === col.header.toLowerCase());
      if (i >= 0) index.set(col.key, i);
      else if (col.required) errors.push(`The ${sheet} sheet has no "${col.header}" column. Start from the template so the columns are right.`);
    }
    return body
      .map((cells, i) => ({ row: i + 2, get: (key: string) => (index.has(key) ? cells[index.get(key)!] : undefined) }))
      .filter((r) => s.columns.some((c) => norm(r.get(c.key)) !== ''));
  };

  const byName = <T extends { id: string }>(items: T[], nameOf: (t: T) => string) => (v: Cell) => items.find((t) => nameOf(t).toLowerCase() === fold(v));

  // Zones
  for (const r of table('Zones')) {
    const zname = norm(r.get('name'));
    const type = pick(r.get('type'), ZONE_TYPES, L.zoneTypes);
    if (!zname) errors.push(`Row ${r.row} on Zones: the zone needs a name.`);
    if (!type) errors.push(`Row ${r.row} on Zones: type '${norm(r.get('type'))}' isn't one of the options. Pick it from the list.`);
    if (zname && type) draft.zones.push({ id: `z-${draft.zones.length + 1}`, name: zname, type, ...(norm(r.get('description')) ? { description: norm(r.get('description')) } : {}) });
  }
  const zoneOf = byName(draft.zones, (z) => z.name);

  // Suppliers (before assets, which refer to them)
  for (const r of table('Suppliers')) {
    const sname = norm(r.get('name'));
    const service = norm(r.get('service'));
    if (!sname) errors.push(`Row ${r.row} on Suppliers: the supplier needs a name.`);
    if (!service) errors.push(`Row ${r.row} on Suppliers: say what ${sname || 'the supplier'} does for you.`);
    const kindCell = r.get('kind');
    const kind = norm(kindCell) ? pick(kindCell, SUPPLIER_KINDS, L.supplierKinds) : 'other';
    if (!kind) errors.push(`Row ${r.row} on Suppliers: type '${norm(kindCell)}' isn't one of the options. Pick it from the list.`);
    const accessCell = r.get('access');
    const access = norm(accessCell) ? pick(accessCell, SUPPLIER_ACCESS, L.access) : 'none';
    if (!access) errors.push(`Row ${r.row} on Suppliers: access '${norm(accessCell)}' isn't one of the options. Pick it from the list.`);
    if (sname && service && kind && access) draft.suppliers.push({ id: `s-${draft.suppliers.length + 1}`, name: sname, service, kind, access });
  }
  const supplierOf = byName(draft.suppliers, (s) => s.name);

  // People (before assets, which name owners by job title)
  for (const r of table('People')) {
    const jobTitle = norm(r.get('jobTitle'));
    const role = pick(r.get('role'), ROLE_KEYS, L.roles);
    const zone = zoneOf(r.get('zone'));
    if (!jobTitle) errors.push(`Row ${r.row} on People: the person needs a job title.`);
    if (!role) errors.push(`Row ${r.row} on People: role '${norm(r.get('role'))}' isn't one of the options. Pick it from the list.`);
    if (!zone) errors.push(`Row ${r.row} on People: zone '${norm(r.get('zone'))}' doesn't exist. Add it to the Zones sheet or fix the spelling.`);
    if (jobTitle && role && zone) {
      draft.people.push({
        id: `p-${draft.people.length + 1}`,
        jobTitle,
        ...(norm(r.get('name')) ? { name: norm(r.get('name')) } : {}),
        role,
        zoneId: zone.id,
        ...(yes(r.get('board')) ? { isBoardLevel: true } : {}),
      });
    }
  }
  const personOf = (v: Cell) => draft.people.find((p) => p.jobTitle.toLowerCase() === fold(v) || p.name?.toLowerCase() === fold(v));

  // Assets
  for (const r of table('Assets')) {
    const aname = norm(r.get('name'));
    const zone = zoneOf(r.get('zone'));
    const category = pick(r.get('category'), ASSET_CATEGORIES, L.categories);
    const internet = yes(r.get('internet'));
    const unitsCell = r.get('units');
    const units = norm(unitsCell) ? Number(unitsCell) : 1;
    const bad = errors.length;
    if (!aname) errors.push(`Row ${r.row} on Assets: the device or service needs a name.`);
    if (!zone) errors.push(`Row ${r.row} on Assets: zone '${norm(r.get('zone'))}' doesn't exist. Add it to the Zones sheet or fix the spelling.`);
    if (!category) errors.push(`Row ${r.row} on Assets: type '${norm(r.get('category'))}' isn't one of the options. Pick it from the list.`);
    if (internet === undefined) errors.push(`Row ${r.row} on Assets: "Connected to the internet?" must be Yes or No.`);
    if (!Number.isInteger(units) || units < 1 || units > 50) errors.push(`Row ${r.row} on Assets: "How many" must be a whole number from 1 to 50.`);
    const ownerCell = r.get('owner');
    const owner = norm(ownerCell) ? personOf(ownerCell) : undefined;
    if (norm(ownerCell) && !owner) errors.push(`Row ${r.row} on Assets: owner '${norm(ownerCell)}' isn't on the People sheet.`);
    const sup = list(r.get('suppliers')).map((s) => {
      const found = supplierOf(s);
      if (!found) errors.push(`Row ${r.row} on Assets: supplier '${s}' isn't on the Suppliers sheet.`);
      return found?.id;
    });
    const qa: Record<string, Answer> = {};
    for (const q of own.questions) {
      const v = fold(r.get(`q:${q.id}`));
      if (!v) continue;
      const a = v === own.answers.yes.toLowerCase() || v === 'yes' ? 'yes' : v === own.answers.no.toLowerCase() || v === 'no' ? 'no' : v === own.answers.unsure.toLowerCase() || v === 'unsure' ? 'unsure' : null;
      if (!a) errors.push(`Row ${r.row} on Assets: "${q.short}" must be ${own.answers.yes}, ${own.answers.no} or ${own.answers.unsure}.`);
      else if (category && !q.appliesTo.includes(category)) notes.push(`Row ${r.row} on Assets: "${q.short}" doesn't apply to ${L.categories[category]}, so it was ignored.`);
      else qa[q.id] = a;
    }
    if (errors.length > bad || !zone || !category || internet === undefined) continue;
    const asset: DraftAsset = {
      id: `a-${draft.assets.length + 1}`,
      name: aname,
      zoneId: zone.id,
      category,
      internetConnected: internet,
      ...(units > 1 ? { units } : {}),
      ...(owner ? { ownerId: owner.id } : {}),
      ...(sup.length ? { supplierIds: [...new Set(sup.filter((s): s is string => !!s))] } : {}),
      ...(norm(r.get('description')) ? { description: norm(r.get('description')) } : {}),
    };
    draft.assets.push(asset);
    if (Object.keys(qa).length) readiness[asset.id] = qa;
  }
  const assetOf = byName(draft.assets, (a) => a.name);

  // Data
  for (const r of table('Data')) {
    const dname = norm(r.get('name'));
    const type = pick(r.get('type'), DATA_TYPES, L.dataTypes);
    if (!dname) errors.push(`Row ${r.row} on Data: the data needs a name.`);
    if (!type) errors.push(`Row ${r.row} on Data: type '${norm(r.get('type'))}' isn't one of the options. Pick it from the list.`);
    const stored = list(r.get('storedOn')).map((a) => {
      const found = assetOf(a);
      if (!found) errors.push(`Row ${r.row} on Data: '${a}' isn't on the Assets sheet.`);
      return found?.id;
    });
    if (dname && type) draft.data.push({ id: `d-${draft.data.length + 1}`, name: dname, type, storedOn: stored.filter((s): s is string => !!s) });
  }

  if (!errors.length && !draft.zones.length) errors.push('The Zones sheet is empty: add at least one zone.');
  return { draft, readiness, errors, notes };
}
