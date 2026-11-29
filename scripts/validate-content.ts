import { loadContent } from '../lib/content/load';

const report = loadContent();

for (const w of report.warnings) console.warn(`WARN  ${w.file}: ${w.message}`);
for (const e of report.errors) console.error(`ERROR ${e.file}: ${e.message}`);

console.log(
  `validate:content — ${report.companies.length} company model(s), ${report.scenarios.length} scenario(s), ` +
    `${report.learningAidRefs.length} learning aid refs, ${report.stats.length} stat(s); ` +
    `${report.errors.length} error(s), ${report.warnings.length} warning(s)`,
);

process.exit(report.errors.length ? 1 : 0);
