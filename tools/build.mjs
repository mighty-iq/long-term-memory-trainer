#!/usr/bin/env node
// Build: index.html (links src/ files, for GitHub Pages and local dev) and dist/machi.html (one self-contained file).
// Usage: node tools/build.mjs [--test] [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const test = args.has('--test');
const man = JSON.parse(fs.readFileSync(path.join(root, 'src/manifest.json'), 'utf8'));
const groups = ['core', 'engine', 'content', 'audio', 'shell', 'ex', 'boot'];
const js = groups.flatMap((g) => man[g] || []);
const css = man.css || [];
for (const f of [...css, ...js]) if (!fs.existsSync(path.join(root, f))) { console.error('missing file in manifest: ' + f); process.exit(1); }
const tpl = fs.readFileSync(path.join(root, 'src/app.html'), 'utf8');
const build = JSON.stringify({ name: man.name, version: man.version, test });
const fill = (styles, scripts) => tpl.replace('{{TITLE}}', man.name + (test ? ' (test build)' : ''))
  .replace('{{BUILD}}', build).replace('{{STYLES}}', () => styles).replace('{{SCRIPTS}}', () => scripts);
const linked = fill(css.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n'),
  js.map((f) => `<script src="${f}"></script>`).join('\n'));
const safe = (s, f) => { if (/<\/script/i.test(s)) { console.error('contains </script: ' + f); process.exit(1); } return s; };
const inlined = fill(css.map((f) => `<style>\n${fs.readFileSync(path.join(root, f), 'utf8')}\n</style>`).join('\n'),
  js.map((f) => `<script>\n${safe(fs.readFileSync(path.join(root, f), 'utf8'), f)}\n</script>`).join('\n'));
const outs = [['index.html', linked], ['dist/machi.html', inlined]];
if (test) outs[1][0] = 'dist/machi-test.html';
let stale = false;
for (const [rel, text] of outs) {
  const p = path.join(root, rel);
  if (args.has('--check')) {
    if (test) continue;
    if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) { console.error('stale: ' + rel); stale = true; }
  } else {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
    console.log(rel, (Buffer.byteLength(text) / 1048576).toFixed(2) + ' MB');
  }
}
if (stale) { console.error('run: node tools/build.mjs'); process.exit(1); }
