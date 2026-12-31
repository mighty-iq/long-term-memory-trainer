#!/usr/bin/env node
// Importing a backup between two devices (src/core/store-join.js), simulated with the real session plan, content and
// store: six weeks on one device, 1 to 5 evenings on a new one (where the app meets known words as new), then every way
// the two histories can meet — both directions, twice, an old backup into its own later state, tabs and a running session
// that have not met the import yet, and a second exchange after both went on. Nothing the player had may go down (item
// stability, secured, comes back by itself, known cold, ladder and other levels, Word for word's block, points, cards,
// checks, stories) except an item answered wrong elsewhere after its last review. The two-tab rule in its place loses the
// weeks (--old shows it). Exits non-zero when something is lost.
// Usage: node tests/sim/import.mjs [--players 3] [--days 42] [--evenings 1,2,3,4,5] [--old]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const NP = +arg('players', 3), DAYS = +arg('days', 42), EV = String(arg('evenings', '1,2,3,4,5')).split(',').map(Number), OLD = process.argv.includes('--old');
const ctx = { console, Intl, structuredClone, TextEncoder, TextDecoder, setTimeout, clearTimeout }; ctx.globalThis = ctx; vm.createContext(ctx);
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), man = JSON.parse(read('src/manifest.json'));
for (const f of fs.readdirSync(path.join(root, 'src/manifest.d')).filter((x) => x.endsWith('.json')).sort()) { const j = JSON.parse(read('src/manifest.d/' + f)); for (const g in j) if (Array.isArray(j[g])) man[g] = (man[g] || []).concat(j[g]); }
for (const f of ['core', 'engine', 'content'].flatMap((g) => man[g] || []).concat(['tests/sim/two-devices.js'])) vm.runInContext(read(f), ctx, { filename: f });
const M = ctx.M;
if (OLD) M.storeSchema.mergeOrigins = M.storeSchema.merge;
let lost = 0, n = 0;
const t0 = Date.now();
for (let p = 1; p <= NP; p++) for (const k of EV) {
  const r = M.twoDevices.run(M.content, { seed: 'player ' + p, days: DAYS, evenings: k, reads: p % 2 === 1 }); // every other player starts the new device with words
  const bad = r.checks.filter((c) => c.lost.length); n += r.checks.length; lost += bad.length;
  console.log('player ' + p + ', ' + DAYS + ' days, then ' + k + (k === 1 ? ' evening' : ' evenings') + ' on the new device: ' + r.info.long.items + ' records there, ' + r.info.short.items + ' here, ' + r.info.both + ' on both; ' +
    (r.checks.length - bad.length) + ' of ' + r.checks.length + ' checks hold');
  for (const c of bad) { console.log('  LOST  ' + c.name + ': ' + c.lost.length); c.lost.slice(0, OLD ? 2 : 6).forEach((x) => console.log('        ' + x)); }
}
console.log(n + ' checks, ' + lost + ' with losses, ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(lost ? 1 : 0);
