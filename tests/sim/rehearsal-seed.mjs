// A simulated player's save after some days of Word for word (tests/sim/rehearsal-player.js plays the real engine), for
// browser tests of the screens around the rounds. Prints { items, log, wfw, sessions } as JSON; the last round was
// yesterday at noon (UTC).
// Run: node tests/sim/rehearsal-seed.mjs <days> [seed] [ability] [way] [now in ms]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), ctx = vm.createContext({ console });
ctx.globalThis = ctx;
const load = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const [days = '20', seed = 's', A = '14', way = 'letters', now = String(Date.now())] = process.argv.slice(2), DAY = 86400000;
load('tests/sim/rehearsal-player.js');
ctx.M.wfwPlayer.FILES.forEach(load);
JSON.parse(fs.readFileSync(path.join(root, 'src/manifest.d/packs21.json'), 'utf8')).content.forEach(load);
const p = ctx.M.wfwPlayer.make({ seed, A: Number(A), way, fields: ['law', 'sea', 'phys'] }), n = Number(days), end = Math.floor(Number(now) / DAY) * DAY - DAY / 2, sessions = [];
for (let d = 0; d < n; d++) {
  const at = end - (n - 1 - d) * DAY, tr = p.round(at);
  sessions.push({ id: 'S' + at, start: at, end: at + tr.ms, n: tr.length, mode: 'free', activeMs: tr.ms, eng: ['S' + at] });
}
p.st.log.forEach((e) => { e.seg = 'wfw'; });
process.stdout.write(JSON.stringify({ items: p.st.items, log: p.st.log, wfw: p.st.profile.wfw, sessions }));
