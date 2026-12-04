#!/usr/bin/env node
// Plateau detection on simulated learners (PLAN §7, M1 acceptance): planted stalls detected in >= 90% of learners within
// 800 answers of the stall's start; steady learners flagged in at most 10% over the whole run. Generators and the
// detection loop: tests/sim/plateau-gen.js. Usage: node tests/sim/plateau.mjs [--learners N] [--sessions N].
// Output: out/sim-plateau.json; exit 1 when a bound is missed.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NL = arg('learners', 400), NS = arg('sessions', 60);
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/ladder.js', 'src/engine/elo.js', 'src/engine/organic.js', 'src/engine/plateau.js', 'tests/sim/plateau-gen.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const t0 = Date.now();
const out = Object.assign({ learners: NL, sessions: NS }, ctx.M.simPlateau.run(NL, NS));
out.runtimeSec = (Date.now() - t0) / 1000;
const fail = [];
for (const k of ['learner', 'skill']) { if (out[k].detected < 0.9) fail.push(k + ' detection ' + out[k].detected); if (out[k].falseAlarms > 0.1) fail.push(k + ' false alarms ' + out[k].falseAlarms); }
out.fail = fail;
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim-plateau.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
process.exit(fail.length ? 1 : 0);
