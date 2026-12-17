#!/usr/bin/env node
// Build: index.html (links src/ files, for GitHub Pages and local dev) and dist/machi.html (one self-contained file).
// Usage: node tools/build.mjs [--test] [--check]   (dist/machi.html is built at release; --check covers index.html and sw.js)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const test = args.has('--test');
// --vendor-files (with --test): the single test file lists the vendored libraries by path instead of inlining them, so a private
// test page can carry them as separate files and stay under the artifact limit of 32 MiB a file
const vendorFiles = args.has('--vendor-files');
// --audio-files (with --test): the single test file loads its compact audio packs as separate script files (in the same
// order, at boot), so a private test page holding every district's audio stays under the artifact limit of 32 MiB a file
const audioFiles = args.has('--audio-files');
const man = JSON.parse(fs.readFileSync(path.join(root, 'src/manifest.json'), 'utf8'));
// owners' fragments (src/manifest.d/<owner>.json): each group's files are appended after the base list, fragments in name order
const fragDir = path.join(root, 'src/manifest.d');
const frags = fs.existsSync(fragDir) ? fs.readdirSync(fragDir).filter((f) => f.endsWith('.json')).sort() : [];
for (const f of frags) {
  const fr = JSON.parse(fs.readFileSync(path.join(fragDir, f), 'utf8'));
  for (const [g, list] of Object.entries(fr)) if (Array.isArray(list)) man[g] = (man[g] || []).concat(list);
}
const groups = ['core', 'engine', 'content', 'audio', 'shell', 'ex', 'boot'];
const lazy = man.audioLazy || [];
// v2: vendored libraries loaded only when needed (the Shelf's file import): the linked build lists their paths, the single file inlines them as text blocks
const vendorLazy = man.vendorLazy || [];
// the single file carries the compact packs (src/audio/compact, lower bitrates) when the pipeline wrote them
const compact = man.audioCompact || [];
const seen = new Set();
for (const f of [...(man.css || []), ...groups.flatMap((g) => man[g] || []), ...lazy, ...vendorLazy, ...compact, ...(man.audioIndexCompact ? [man.audioIndexCompact] : [])]) {
  if (seen.has(f)) { console.error('listed twice in the manifest: ' + f); process.exit(1); }
  seen.add(f);
  if (!fs.existsSync(path.join(root, f))) { console.error('missing file in manifest: ' + f); process.exit(1); }
}
// linked build (Pages): lazy audio packs load on demand through M.audio.ensure; the single file inlines every pack
const jsLinked = groups.flatMap((g) => man[g] || []);
// the single file's audio index lists only the clips it carries (echo story lines are text-only there)
const idxSwap = (f) => (man.audioIndexCompact && f === 'src/content/audio-index.js' ? man.audioIndexCompact : f);
const jsSingle = groups.flatMap((g) => (g === 'audio' ? (compact.length ? compact : (man.audio || []).concat(lazy)) : (man[g] || []).map(idxSwap)));
const css = man.css || [];
const audioSet = new Set(compact.length ? compact : (man.audio || []).concat(lazy));
const lazyMap = Object.fromEntries(lazy.map((f) => [path.basename(f, '.js'), f]));
// A test build runs as a claude.ai page inside the platform's own sandbox, where a page-level CSP could block the runtime's
// capabilities (db, downloads, sample): --test leaves the CSP meta out; index.html and the offline file keep it.
const tplRaw = fs.readFileSync(path.join(root, 'src/app.html'), 'utf8');
const tpl = test ? tplRaw.replace(/^[ \t]*<meta http-equiv="Content-Security-Policy"[^>]*>\r?\n?/im, '') : tplRaw;
const vendorMap = Object.fromEntries(vendorLazy.map((f) => [path.basename(f, '.js'), f]));
const buildOf = (single) => JSON.stringify({ name: man.name, version: man.version, release: man.release || man.version, test, single, audioLazy: single ? {} : lazyMap, vendor: single && !vendorFiles ? {} : vendorMap });
const fill = (styles, scripts, single) => tpl.replace('{{TITLE}}', man.name + (test ? ' (test build)' : ''))
  .replace('{{BUILD}}', buildOf(single)).replace('{{STYLES}}', () => styles).replace('{{SCRIPTS}}', () => scripts);
// v2.0.1: the linked build (GitHub Pages) can be installed as an app: a web app manifest, icons, and the service worker
// sw.js generated below from src/pwa/worker.js with the hash and size of every file it may cache (src/app/pwa.js registers it)
const pwaIcons = ['src/pwa/icon-192.png', 'src/pwa/icon-512.png', 'src/pwa/icon-maskable-512.png', 'src/pwa/apple-touch-icon.png'];
const pwaHead = ['<link rel="manifest" href="manifest.webmanifest">', '<meta name="theme-color" content="#171A33">',
  '<link rel="icon" type="image/png" sizes="192x192" href="src/pwa/icon-192.png">', '<link rel="apple-touch-icon" href="src/pwa/apple-touch-icon.png">',
  '<meta name="apple-mobile-web-app-title" content="Machi">', '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'];
const linked = fill(pwaHead.concat(css.map((f) => `<link rel="stylesheet" href="${f}">`)).join('\n'),
  jsLinked.map((f) => `<script src="${f}"></script>`).join('\n'), false);
const hash16 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
const entry = (f, buf) => [f, hash16(buf), buf.length];
const fileEntry = (f) => { if (!fs.existsSync(path.join(root, f))) { console.error('missing file for sw.js: ' + f); process.exit(1); } return entry(f, fs.readFileSync(path.join(root, f))); };
const swShell = [entry('index.html', Buffer.from(linked)), fileEntry('manifest.webmanifest')].concat(pwaIcons.map(fileEntry), css.map(fileEntry), jsLinked.map(fileEntry));
const swLazy = lazy.concat(vendorLazy).map(fileEntry);
const swVersion = crypto.createHash('sha256').update(JSON.stringify([swShell, swLazy])).digest('hex').slice(0, 12);
const swText = '// Machi\'s service worker: generated by tools/build.mjs from src/pwa/worker.js (do not edit by hand)\n' +
  'var FILES = { version: ' + JSON.stringify(swVersion) + ',\n  shell: [\n' + swShell.map((e) => '    ' + JSON.stringify(e)).join(',\n') +
  '\n  ],\n  lazy: [\n' + swLazy.map((e) => '    ' + JSON.stringify(e)).join(',\n') + '\n  ] };\n' + fs.readFileSync(path.join(root, 'src/pwa/worker.js'), 'utf8');
const safe = (s, f) => { if (/<\/script/i.test(s)) { console.error('contains </script: ' + f); process.exit(1); } return s; };
const inlined = fill(css.map((f) => `<style>\n${fs.readFileSync(path.join(root, f), 'utf8')}\n</style>`).join('\n'),
  jsSingle.map((f) => (audioFiles && test && audioSet.has(f) ? `<script src="${f}"></script>` : `<script>\n${safe(fs.readFileSync(path.join(root, f), 'utf8'), f)}\n</script>`)).concat(
    (vendorFiles ? [] : vendorLazy).map((f) => `<script type="text/plain" data-vendor="${path.basename(f, '.js')}">\n${safe(fs.readFileSync(path.join(root, f), 'utf8'), f)}\n</script>`)).join('\n'), true);
const outs = test ? [["dist/machi-test.html", inlined]] : [["index.html", linked], ["sw.js", swText], ["dist/machi.html", inlined]];
let stale = false;
for (const [rel, text] of outs) {
  const p = path.join(root, rel);
  if (args.has('--check')) {
    // dist/ is not tracked on the build branch (it is built at release), so --check verifies index.html and sw.js
    if (test || rel.startsWith('dist/')) continue;
    if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) { console.error('stale: ' + rel); stale = true; }
  } else {
    // no size limit by the owner's call (2026-12-16); GitHub refuses files over 100 MB and warns from 50 MB
    if (rel.startsWith('dist/') && Buffer.byteLength(text) > 95 * 1048576) { console.error(rel + ' is ' + (Buffer.byteLength(text) / 1048576).toFixed(2) + ' MiB, near GitHub\'s 100 MB limit for one file'); process.exit(1); }
    if (rel.startsWith('dist/') && Buffer.byteLength(text) > 50 * 1000000) console.warn('note: ' + rel + ' is over 50 MB; GitHub will warn on push');
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
    console.log(rel, (Buffer.byteLength(text) / 1048576).toFixed(2) + ' MB');
  }
}
if (stale) { console.error('run: node tools/build.mjs'); process.exit(1); }
