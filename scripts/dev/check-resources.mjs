// Dev only (never at runtime): checks every URL in content/resources.json still responds.
// Usage: node scripts/dev/check-resources.mjs [--update]   (--update sets lastChecked to today for links that work)
// Some sites (IASME, Action Fraud) put automated requests behind a Cloudflare check: those are reported as
// "blocked automated check" (open them in a browser to confirm), not as failures.
import fs from 'node:fs';

const FILE = 'content/resources.json';
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const update = process.argv.includes('--update');
const today = new Date().toISOString().slice(0, 10);
const UA = 'Mozilla/5.0 (compatible; resource link check)';

async function check(url) {
  if (url.startsWith('mailto:')) return { state: 'ok', note: 'email address (not fetched)' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html,application/pdf,*/*' } });
    const moved = res.url !== url ? ` → ${res.url}` : '';
    if (res.ok) return { state: 'ok', note: `${res.status}${moved}` };
    const cf = res.headers.get('cf-ray') || /cloudflare/i.test(res.headers.get('server') ?? '');
    if (cf && [403, 429, 503].includes(res.status)) return { state: 'blocked', note: `${res.status} Cloudflare check${moved}` };
    return { state: 'fail', note: `${res.status}${moved}` };
  } catch (e) {
    return { state: 'fail', note: e.name === 'AbortError' ? 'timed out' : e.message };
  } finally {
    clearTimeout(timer);
  }
}

const results = await Promise.all(data.resources.map(async (r) => ({ r, ...(await check(r.url)) })));
const mark = { ok: 'OK     ', blocked: 'BLOCKED', fail: 'FAIL   ' };
for (const x of results) console.log(`${mark[x.state]} ${x.r.id.padEnd(22)} ${x.note}`);
const failed = results.filter((x) => x.state === 'fail');
const blocked = results.filter((x) => x.state === 'blocked');
if (update) {
  for (const x of results) if (x.state === 'ok') x.r.lastChecked = today;
  fs.writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Updated lastChecked for ${results.filter((x) => x.state === 'ok').length} working links.`);
}
console.log(`${results.length - failed.length - blocked.length} ok, ${blocked.length} blocked automated check (confirm in a browser), ${failed.length} failed.`);
// Exit now: keep-alive connections would otherwise hold the process open for minutes.
process.exit(failed.length ? 1 : 0);
