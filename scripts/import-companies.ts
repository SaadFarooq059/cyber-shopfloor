/**
 * npm run import:companies
 * Maps every company JSON in content/source/ (unchanged, as supplied) to content/companies/<id>.json via the
 * adapter, and lists every generated default in CONTENT_REVIEW.md for review (SPEC §6.3).
 */
import fs from 'node:fs';
import path from 'node:path';
import { importSource } from '../lib/import/importSource';

const root = process.cwd();
const sourceDir = path.join(root, 'content/source');
const outDir = path.join(root, 'content/companies');
const reviewFile = path.join(root, 'CONTENT_REVIEW.md');
const START = '<!-- import:start -->';
const END = '<!-- import:end -->';

const files = fs.readdirSync(sourceDir).filter((f) => f.endsWith('.json')).sort();
const report: string[] = [];
let failed = false;

for (const file of files) {
  const rel = `content/source/${file}`;
  try {
    const { company, generated, warnings, overrides, overrideFile } = importSource(path.join(sourceDir, file), root);
    const out = path.join(outDir, `${company.id}.json`);
    const json = JSON.stringify(company, null, 2) + '\n';
    const changed = !fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== json;
    if (changed) fs.writeFileSync(out, json);
    console.log(`${changed ? 'wrote ' : 'same  '} content/companies/${company.id}.json  ← ${rel}  (${generated.length} generated, ${warnings.length} warnings)`);
    report.push(`### ${company.name} — \`content/companies/${company.id}.json\` (from \`${rel}\`)`, '');
    if (!generated.length && !warnings.length) report.push('Already in the internal format: nothing generated.', '');
    if (overrides.length) {
      report.push(`Overrides applied from \`${overrideFile}\` (the supplied file is unchanged):`, '');
      overrides.forEach((o) => report.push(`- ☐ ${o}`));
      report.push('');
    }
    if (generated.length) {
      report.push('Generated defaults (please review):', '');
      generated.forEach((g) => report.push(`- ☐ ${g}`));
      report.push('');
    }
    if (warnings.length) {
      report.push('Gaps and warnings:', '');
      warnings.forEach((w) => report.push(`- ${w}`));
      report.push('');
    }
  } catch (e) {
    failed = true;
    console.error(`ERROR ${rel}: ${(e as Error).message}`);
  }
}

const review = fs.readFileSync(reviewFile, 'utf8');
const block = `${START}\n_Updated by \`npm run import:companies\`. Do not edit between the markers._\n\n${report.join('\n').trim()}\n${END}`;
const next = review.includes(START) ? review.replace(new RegExp(`${START}[\\s\\S]*?${END}`), block) : `${review.trimEnd()}\n\n## Company model imports\n\n${block}\n`;
if (next !== review) fs.writeFileSync(reviewFile, next);
process.exit(failed ? 1 : 0);
