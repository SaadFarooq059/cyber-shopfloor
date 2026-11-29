/**
 * Reads an uploaded Danzell question set workbook (SPEC §19.3) in the browser. The official file's layout isn't
 * bundled or assumed: the question-number and question columns are found by their headers, or failing that by the
 * shape of the numbers ("A4.1", "6.2.1"). Sections come from heading rows in the file, then the number prefix
 * (content/danzell.json), then keywords. Automatic-fail topics are matched by section and keywords (expected
 * question numbers only break ties). If no questions are found, the page falls back to sections only.
 * Pure: takes rows already read by SheetJS. The question text stays in memory; callers decide what to keep.
 */
import type { DanzellContent, DanzellSectionId } from '@/lib/schema/danzell';
import type { Cell, SheetRows } from '@/lib/own/sheet';

export type DanzellQuestion = { n: string; text: string; section: DanzellSectionId | 'other'; how: 'heading' | 'prefix' | 'keyword' | 'none'; autoFail?: string };
export type DanzellParse = { mode: 'questions'; questions: DanzellQuestion[]; sheet: string } | { mode: 'sections'; reason: string };

const str = (c: Cell) => String(c ?? '').replace(/\s+/g, ' ').trim();
const NUM_RE = /^[A-Z]{0,3}\d{1,2}(\.\d{1,3}){1,3}[a-z]?\.?$/i;
const NUM_HEADER = /^(question\s*)?(no\.?|number|num\.?|#|ref(erence)?|id)$|^q\s*(no\.?|number|#)$/i;
const TEXT_HEADER = /^(the\s+)?question(s)?(\s+text)?$/i;
const MIN_QUESTIONS = 5;

function findColumns(rows: Cell[][]): { header: number; num: number; text: number } | null {
  // 1. A header row naming both columns.
  for (let r = 0; r < Math.min(rows.length, 40); r++) {
    const cells = rows[r]!.map(str);
    const num = cells.findIndex((c) => NUM_HEADER.test(c));
    const text = cells.findIndex((c, i) => i !== num && TEXT_HEADER.test(c));
    if (num >= 0 && text >= 0) return { header: r, num, text };
  }
  // 2. The column where most cells look like question numbers; the text is the wordiest other column.
  const width = Math.max(0, ...rows.map((r) => r.length));
  let best = { col: -1, hits: 0 };
  for (let c = 0; c < width; c++) {
    const hits = rows.filter((r) => NUM_RE.test(str(r[c]))).length;
    if (hits > best.hits) best = { col: c, hits };
  }
  if (best.hits < MIN_QUESTIONS) return null;
  const qRows = rows.filter((r) => NUM_RE.test(str(r[best.col])));
  let text = -1;
  let longest = 0;
  for (let c = 0; c < width; c++) {
    if (c === best.col) continue;
    const avg = qRows.reduce((n, r) => n + str(r[c]).length, 0) / qRows.length;
    if (avg > longest) {
      longest = avg;
      text = c;
    }
  }
  return text >= 0 && longest >= 10 ? { header: -1, num: best.col, text } : null;
}

export function parseDanzell(rows: SheetRows, content: Pick<DanzellContent, 'sections' | 'autoFailTopics'>): DanzellParse {
  const headingOf = (text: string): DanzellSectionId | undefined => {
    const t = text.toLowerCase().replace(/^[a-z]?\d+[.:)\s-]*/i, '').replace(/[:.]$/, '').trim();
    return content.sections.find((s) => s.headings.some((h) => t === h || t.startsWith(`${h} `) || t.startsWith(`${h}:`)))?.id;
  };
  const prefixOf = (n: string): DanzellSectionId | undefined => {
    const head = n.toUpperCase().split('.')[0]!;
    return content.sections.find((s) => s.prefixes.some((p) => p.toUpperCase() === head))?.id;
  };
  const keywordOf = (text: string): DanzellSectionId | undefined => {
    const t = text.toLowerCase();
    let best: { id?: DanzellSectionId; n: number } = { n: 0 };
    for (const s of content.sections) {
      const n = s.keywords.filter((k) => t.includes(k)).length;
      if (n > best.n) best = { id: s.id, n };
    }
    return best.id;
  };

  let found: { sheet: string; questions: DanzellQuestion[] } | null = null;
  for (const [sheet, all] of Object.entries(rows)) {
    const cols = findColumns(all);
    if (!cols) continue;
    let current: DanzellSectionId | undefined = headingOf(sheet);
    const seen = new Set<string>();
    const questions: DanzellQuestion[] = [];
    for (const row of all.slice(cols.header + 1)) {
      const n = str(row[cols.num]).replace(/\.$/, '');
      const text = str(row[cols.text]);
      if (!NUM_RE.test(n)) {
        // A row without a question number may be a section heading.
        const heading = row.map(str).find((c) => c && headingOf(c));
        if (heading) current = headingOf(heading);
        continue;
      }
      if (!text || seen.has(n.toUpperCase())) continue;
      seen.add(n.toUpperCase());
      const byHeading = current;
      const byPrefix = prefixOf(n);
      const byKeyword = keywordOf(text);
      const section = byHeading ?? byPrefix ?? byKeyword ?? 'other';
      const lower = text.toLowerCase();
      // Automatic-fail topics by section and keywords; the booklet's question numbers only break ties.
      const candidates = content.autoFailTopics.filter(
        (t) => (section === t.section || section === 'other') && t.keywords.some((k) => lower.includes(k)) && (!t.alsoAny || t.alsoAny.some((k) => lower.includes(k))),
      );
      const topic = candidates.find((t) => t.expectedRefs?.some((r) => r.toUpperCase() === n.toUpperCase())) ?? candidates[0];
      questions.push({ n, text, section, how: byHeading ? 'heading' : byPrefix ? 'prefix' : byKeyword ? 'keyword' : 'none', ...(topic ? { autoFail: topic.id } : {}) });
    }
    if (questions.length >= MIN_QUESTIONS && (!found || questions.length > found.questions.length)) found = { sheet, questions };
  }
  if (!found) return { mode: 'sections', reason: "The file's layout wasn't recognised (no question number and question columns were found), so readiness is shown by section instead." };
  return { mode: 'questions', questions: found.questions, sheet: found.sheet };
}
