#!/usr/bin/env node
// Records the identity fixture (CONTRACTS-4 §2, c2): three saved states of the v1.1 build, stored exactly as the app stores
// them (save schema 2, format 2 parts: tests/unit/fixtures/v11-save-<fresh|d10|d40>.json), and the session picks of that
// build for 20 seeded sessions from each (tests/unit/fixtures/identity-picks.json). The states come from a simulated
// player (tests/sim/learner.js) going through the real session plan with the real content once a day: d10 is a beginner
// after ten days, d40 a kana reader placed past the first 80 words after forty days with a four-day break.
// Run once, on the build whose behaviour is the reference: node tests/unit/track-identity-gen.mjs [--picks-only]
// (--picks-only keeps the saved states and records the picks again). The test is tests/unit/track-identity.test.js.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const FIX = 'tests/unit/fixtures', VERSION = '0.1.0', DAY = 86400000;
const picksOnly = process.argv.includes('--picks-only');

// The engines and content as the app loads them (manifest order, owners' fragments in name order), without the shell.
function world() {
  const man = JSON.parse(rd('src/manifest.json'));
  for (const fr of fs.readdirSync(path.join(root, 'src/manifest.d')).filter((f) => f.endsWith('.json')).sort()) {
    const j = JSON.parse(rd('src/manifest.d/' + fr)); for (const [g, l] of Object.entries(j)) if (Array.isArray(l)) man[g] = (man[g] || []).concat(l);
  }
  const ctx = { console, Intl, TextEncoder, TextDecoder, structuredClone }; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['core', 'engine', 'content'].flatMap((g) => man[g] || []).concat(['tests/sim/learner.js', 'tests/unit/track-identity-harness.js'])) vm.runInContext(rd(f), ctx, { filename: f });
  return ctx.M;
}

function buildSave(M, kind) {
  const C = M.content, I = M.identity, store = I.storage();
  const day0 = Date.UTC(2026, 10, 2), days = kind === 'fresh' ? 0 : kind === 'd10' ? 10 : 40;
  let clock = day0 + 9 * 3600000;
  const st = M.store.create({ storage: store, session: null, version: VERSION, listen: false, tab: 'fixture', now: () => clock });
  st.state.profile.id = 'fixture-' + kind;
  if (kind === 'd40') { st.state.profile.stage = 1; st.state.profile.placement = { kana: true, start: 80 }; }
  st.save('init');
  const L = M.sim.learner(1.0, 'fixture-' + kind), rr = M.rng.make('fixture-answers/' + kind);
  const gen = I.generic(C, rr);
  for (let d = 0; d < days; d++) {
    if (kind === 'd40' && d >= 31 && d <= 34) continue; // a four-day break
    const start = day0 + d * DAY + (17 + (d % 4)) * 3600000;
    clock = start;
    const mode = d % 5 === 3 ? 'stories' : 'guided';
    const out = I.play(st.state, C, start, 'fixture/' + kind + '/' + d, { minutes: 15, mode, tz: 0 }, (tr, now) => {
      if (tr.seg === 'core' && tr.ctx) { const r = L.respond(tr, now, 0); return r.result; }
      return gen(tr, now);
    });
    clock = out.end;
    const sid = out.sum.id, row = st.state.sessions[st.state.sessions.length - 1];
    try { M.plateau.afterSession(st.state, { sid, activeMs: row.activeMs, n: row.n }, clock, 0, C); } catch (e) { console.log('plateau', e.message); }
    try { M.readouts.afterSession(st.state, sid, clock); } catch (e) { console.log('readouts', e.message); }
    try { M.metersLog.capture(st.state, clock); } catch (e) { console.log('capture', e.message); }
    st.save('finish');
  }
  return store.dump();
}

function load(M, dump) {
  const st = M.store.create({ storage: M.identity.storage(dump), session: null, version: VERSION, listen: false, tab: 'load', now: () => Date.UTC(2027, 0, 1) });
  if (st.mode !== 'local') throw new Error('fixture save did not load: ' + st.mode + ' ' + st.reason);
  return st.state;
}

const t0 = Date.now();
fs.mkdirSync(path.join(root, FIX), { recursive: true });
const kinds = ['fresh', 'd10', 'd40'];
if (!picksOnly) for (const k of kinds) {
  const M = world(), dump = buildSave(M, k);
  fs.writeFileSync(path.join(root, FIX, 'v11-save-' + k + '.json'), JSON.stringify(dump, null, 0) + '\n');
  console.log(k, Object.keys(dump).length, 'keys', (JSON.stringify(dump).length / 1024).toFixed(0) + ' KB');
}
const out = { about: 'Session picks of the v1.1 build (tests/unit/track-identity-gen.mjs); compared by tests/unit/track-identity.test.js.', commit: '', states: {} };
try { out.commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch (e) { out.commit = '?'; }
for (const k of kinds) {
  const M = world(), dump = JSON.parse(rd(FIX + '/v11-save-' + k + '.json'));
  const state = load(M, dump);
  out.states[k] = M.identity.dealAll(state, M.content, k);
  const n = out.states[k].map((r) => r.n);
  console.log(k, 'sessions', n.length, 'trials', n.join(','), 'errors', out.states[k].reduce((a, r) => a + r.errors.length, 0));
}
fs.writeFileSync(path.join(root, FIX, 'identity-picks.json'), JSON.stringify(out, null, 1) + '\n');
console.log('done in', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
