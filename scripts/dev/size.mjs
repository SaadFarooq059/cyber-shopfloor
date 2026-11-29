// Dev tool: gzipped first-load JS and HTML per built page (out/). Usage: node scripts/dev/size.mjs
// jsKB is what a current browser downloads before the page is interactive and is what the limit applies to.
// Next also emits a legacy polyfill bundle as <script noModule>: every browser with ES-module support (all the
// browsers Next 16 targets) skips it, so it's reported separately as legacyKB (the first-load JS plus that bundle).
import fs from 'node:fs';
import zlib from 'node:zlib';
// Every exported page (out/**/index.html).
const walk = (d) => fs.readdirSync('out/' + d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() && e.name !== '_next' ? walk(d + e.name + '/') : e.name === 'index.html' ? [d + 'index.html'] : []));
const pages = walk('');
const LIMIT_KB = 200;
const gz = (b) => zlib.gzipSync(b, { level: 9 }).length;
const rows = pages.map((p) => {
  const html = fs.readFileSync('out/' + p);
  const tags = [...html.toString().matchAll(/<script\b[^>]*\bsrc="(\/_next\/static\/[^"]+\.js)"[^>]*>/g)];
  const size = (list) => [...new Set(list.map((m) => m[1]))].reduce((n, s) => n + gz(fs.readFileSync('out' + s)), 0);
  const modern = size(tags.filter((m) => !/\bnoModule\b/i.test(m[0])));
  const all = size(tags);
  return { page: '/' + p.replace(/index\.html$/, ''), jsKB: +(modern / 1024).toFixed(1), legacyKB: +(all / 1024).toFixed(1), htmlKB: +(gz(html) / 1024).toFixed(1), htmlRawKB: +(html.length / 1024).toFixed(1) };
});
console.table(rows);
const over = rows.filter((r) => r.jsKB > LIMIT_KB);
console.log(over.length ? `OVER ${LIMIT_KB} KB: ${over.map((r) => r.page).join(', ')}` : `All ${rows.length} pages under ${LIMIT_KB} KB first-load JS (largest ${Math.max(...rows.map((r) => r.jsKB))} KB).`);
if (over.length) process.exitCode = 1;
const three = fs.readdirSync('out/_next/static/chunks').filter((f) => f.endsWith('.js')).map((f) => ({ f, s: gz(fs.readFileSync('out/_next/static/chunks/' + f)) })).sort((a, b) => b.s - a.s)[0];
console.log(`largest lazy chunk: ${three.f} ${(three.s / 1024).toFixed(1)} KB gz`);
