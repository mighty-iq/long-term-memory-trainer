// Family-wise check of the meters (review S7) with the players of measure-family-gen.js: a non-learner's run counts as
// a false alarm when any reading the Meters screen shows (near, mid, far, every part, the organic and context cards)
// says "up" at any look within 8 weeks; improvers gain --gain session SDs on every near part from day 10. Rules: --rule old (90 %, every look, no gate) or new
// (the params in meters-stats.js). Usage: node tests/unit/measure-family.mjs [--players 300] [--rule new] [--gain 0.5]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const NP = +arg('players', 300), RULE = arg('rule', 'new'), GAIN = +arg('gain', 0.5), RHO = +arg('rho', 0.3), Z = arg('z', null);
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, S = M.metersStats.params;
if (RULE === 'old') Object.assign(S, { z: 1.645, zSlow: 1.645, confirm: 0, gate: 0, ac: 0 });
if (Z) S.z = +Z;
if (arg('zslow', null)) S.zSlow = +arg('zslow', null);
vm.runInContext(fs.readFileSync(path.join(root, 'tests/unit/measure-family-gen.js'), 'utf8'), ctx, { filename: 'measure-family-gen.js' });
M.familySim.stub();
const player = (i, gain) => M.familySim.player(i, gain, RHO);
const t0 = Date.now(), non = [], imp = [];
for (let i = 0; i < NP; i++) non.push(player(i, 0));
for (let i = 0; i < NP; i++) imp.push(player(1e6 + i, GAIN));
const anyUp = (rs, maxDay) => rs.some((x) => x.d <= maxDay && x.up.length);
const looks = non.reduce((a, rs) => a + rs.length, 0), upLooks = non.reduce((a, rs) => a + rs.filter((x) => x.up.length).length, 0);
const who = {}; for (const rs of non) { const f = rs.find((x) => x.up.length); if (f) for (const k of f.up) who[k] = (who[k] || 0) + 1; }
const nearAt = (rs, day) => { const x = rs.filter((y) => y.d <= day).pop(); return x && x.near === 'up'; };
const rep = { rule: RULE, z: S.z, zSlow: S.zSlow, confirm: S.confirm, gate: S.gate, ac: S.ac, rho: RHO, players: NP, gain: GAIN,
  nonLearners: { anyUp8w: non.filter((rs) => anyUp(rs, 56)).length / NP, anyUp3w: non.filter((rs) => anyUp(rs, 21)).length / NP, perLook: upLooks / looks, firstUpBy: who },
  improvers: { nearUpDay21: imp.filter((rs) => nearAt(rs, 21)).length / NP, nearUpDay28: imp.filter((rs) => nearAt(rs, 28)).length / NP, nearUpWeek8: imp.filter((rs) => nearAt(rs, 55)).length / NP,
    nearEverBy21: imp.filter((rs) => rs.some((x) => x.d <= 21 && x.near === 'up')).length / NP },
  secs: Math.round((Date.now() - t0) / 1000) };
console.log(JSON.stringify(rep));
