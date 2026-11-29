/**
 * npm run content:review
 * Writes the full text of every scenario, plus Module B and action sheet wording, into CONTENT_REVIEW.md
 * (between markers) so the subject-matter reviewer can read and approve it without opening JSON.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadValidContent } from '../lib/content/load';
import { buildContentReview } from '../lib/content/review';

const file = path.join(process.cwd(), 'CONTENT_REVIEW.md');
const START = '<!-- scenarios:start -->';
const END = '<!-- scenarios:end -->';
const block = `${START}\n${buildContentReview(loadValidContent())}\n${END}`;
const current = fs.readFileSync(file, 'utf8');
const next = current.includes(START)
  ? current.replace(new RegExp(`${START}[\\s\\S]*?${END}`), block)
  : `${current.trimEnd()}\n\n## Scenario and module text (full)\n\n${block}\n`;
if (next !== current) {
  fs.writeFileSync(file, next);
  console.log('CONTENT_REVIEW.md updated');
} else console.log('CONTENT_REVIEW.md already up to date');
