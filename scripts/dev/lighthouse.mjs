// Dev tool: Lighthouse (mobile preset, simulated throttling) on every route. Usage: node scripts/dev/lighthouse.mjs <baseURL> <outJson>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const [base = 'http://localhost:4173', out = 'lighthouse.json', ...rest] = process.argv.slice(2);
const preset = rest.includes('--desktop') ? ['--preset=desktop'] : [];
const routes = ['/', '/company/', '/awareness/', '/awareness/A1/', '/awareness/A4/', '/essentials/', '/essentials/scope/', '/essentials/controls/', '/essentials/questionnaire/', '/action-sheet/', '/debrief/', '/facilitator/', '/about/'];
const results = {};
for (const r of routes) {
  const json = execFileSync('npx', ['-y', 'lighthouse@12', base + r, '--quiet', '--output=json', '--only-categories=performance,accessibility,best-practices', `--chrome-path=${chromium.executablePath()}`, '--chrome-flags=--headless=new --no-sandbox', ...preset], { maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CHROME_PATH: chromium.executablePath() } }).toString();
  const lh = JSON.parse(json);
  const c = lh.categories;
  results[r] = {
    perf: Math.round(c.performance.score * 100),
    a11y: Math.round(c.accessibility.score * 100),
    bp: Math.round(c['best-practices'].score * 100),
    fcp: Math.round(lh.audits['first-contentful-paint'].numericValue),
    lcp: Math.round(lh.audits['largest-contentful-paint'].numericValue),
    tbt: Math.round(lh.audits['total-blocking-time'].numericValue),
    cls: +lh.audits['cumulative-layout-shift'].numericValue.toFixed(3),
    failing: Object.values(lh.audits).filter((a) => a.score !== null && a.score < 0.9 && ['accessibility', 'best-practices'].some((cat) => lh.categories[cat].auditRefs.some((x) => x.id === a.id && x.weight > 0))).map((a) => a.id),
  };
  console.log(r, JSON.stringify(results[r]));
}
fs.writeFileSync(out, JSON.stringify(results, null, 2));
