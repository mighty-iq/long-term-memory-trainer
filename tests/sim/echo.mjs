#!/usr/bin/env node
// Player-level story re-encounters (PLAN-v1.1 §1G). Simulated daily players go through the real session plan
// (M.plan.create) with the real content, the real session core and the real Stories engine (the story module and, when it is
// registered, the echo closer); every other segment is a stand-in that only takes time (as in modes.mjs) with its real
// role, modes and time bounds. For each word of bands 1–3 that a player first meets (its item's first meeting) at least
// ten days before the run ends, the sim counts the other stories read to the end in the ten days after that meeting that
// use the word, and reports the share of words with three or more: v1 (main stories only) against v1.1 (with the echo
// stories), per mode. It also reports the same share over the window of the content measure (docs/dev/CONTENT.md: the
// stories read before the player knows 250 more words) and the core's retention on the day's first reviews (the closer
// must not cost the scheduler its target). Reading a story takes 3.5 s a line plus 6 s; a quick-check answer takes 6 s
// (80 % right).
// Usage: node tests/sim/echo.mjs [--learners N] [--days N] [--mode guided|stories] [--minutes N] [--stories path]
//   --stories: a stories file with the echoes (default src/content/stories.js; before the content build that adds the
//   echoes, pass the file written by tools/content/echo.py --emit). Output: out/sim-echo.json.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const NL = +arg('learners', 4), DAYS = +arg('days', 40), ONLY = arg('mode', null), MIN = +arg('minutes', 15);
const STORIES = arg('stories', 'src/content/stories.js'), WINDOW = 10;

function world(withEcho) {
  const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
  const run = (f) => vm.runInContext(fs.readFileSync(path.isAbsolute(f) ? f : path.join(root, f), 'utf8'), ctx, { filename: f });
  for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
    'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js',
    'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/keep.js',
    'src/content/meta.js', 'src/content/kana.js', 'src/content/words.js', 'src/content/kanji.js', 'src/content/sents.js', 'src/content/world.js',
    'src/content/forms.js', 'src/content/grammar.js', STORIES, 'src/engine/stories.js', 'tests/sim/learner.js']) run(f);
  const M = ctx.M;
  if (!withEcho) M.content.stories = M.content.stories.filter((s) => !s.echo);
  // stand-ins: real roles, modes and bounds; trials that only take time
  const stand = (id, role, modes, minMs, maxMs) => M.plan.register(id, { role, title: id, modes, minMs, maxMs,
    create(c, budget) { let k = 0; return { next(now, ms) { if (ms >= budget) return null; k++; return { ex: 'demo', fmt: 'choice2', key: id + ':' + k, answer: 'a' }; }, record() { return null; }, summary() { return { title: id, lines: [], n: k, correct: k }; } }; } });
  stand('twins', 'module', { guided: 1, stories: 1 }, 90000, 270000);
  stand('wayfind', 'module', { guided: 1, stories: 0.5 }, 90000, 240000);
  stand('flow', 'module', { guided: 0.8 }, 60000, 150000);
  stand('ear', 'module', { guided: 0.8 }, 90000, 240000);
  stand('sparks', 'closer', { guided: 1, stories: 1 }, 15000, 90000);
  stand('forecast', 'closer', { guided: 1, stories: 1 }, 10000, 40000);
  stand('moment-note', 'closer', { guided: 1, stories: 1 }, 15000, 75000);
  return M;
}

function runLearner(M, i, mode) {
  const U = M.util, DAY = U.DAY, C = M.content, L = M.sim.learner(0.7 + (0.8 * i) / Math.max(1, NL - 1), 'E' + i);
  const state = { items: {}, profile: { id: 'echo' + i, stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: MIN, experiments: false } }, log: [], sessions: [], game: {} };
  const rr = M.rng.make('answers/' + i), reads = [], day0 = Date.UTC(2026, 0, 5);
  const ix = {}; C.stories.forEach((s) => { ix[s.id] = s; });
  let stories = 0, echoes = 0, sessions = 0, pSum = 0, pN = 0;
  const knownAt = [];   // [time, words known] after each session, for the window of 250 words
  for (let d = 0; d < DAYS; d++) {
    let now = day0 + d * DAY + 18 * 3600000;
    const start = now, p = M.plan.create(state, C, now, M.rng.make('s/' + mode + '/' + i + '/' + d), { minutes: MIN, mode });
    let n = 0;
    for (let tr; (tr = p.next(now, now - start)); ) {
      if (++n > 900) throw new Error('runaway session');
      if (tr.ex === 'story') {
        const st = ix[tr.story];
        if (tr.step === 'read') {
          tr.out = { seen: st.lines.length, done: true, pred: null, gl: 0, en: 0, mc: {} };
          now += 3500 * st.lines.length + 6000;
          reads.push({ at: now, id: st.id, words: st.words, echo: !!st.echo });
          stories++; if (st.echo) echoes++;
          p.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: null, hint: false, at: now });
        } else {
          now += 6000;
          p.record({ id: tr.id, key: tr.key, correct: rr.next() < 0.8, near: false, rtMs: 4000, hint: false, at: now });
        }
        continue;
      }
      if (tr.seg !== 'core') { now += 25000; p.record({ id: tr.id, key: tr.key, correct: true, near: false, rtMs: 2000, hint: false, at: now }); continue; }
      const it = state.items[tr.key], first = !tr.isNew && it && it.fsrs && U.dayIndex(it.fsrs.last, 0) < U.dayIndex(now, 0);
      const r = L.respond(tr, now, 0);
      p.record(r.result);
      if (!r.study && first && d >= 14) { pSum += r.pTrue; pN++; }
      now = r.result.at + 1500;
    }
    state.sessions.push({ id: p.id, start, end: now, activeMs: now - start, n, correct: 0, newN: p.summary().newN });
    sessions++;
    knownAt.push([now, Object.keys(state.items).filter((k) => k.startsWith('w:') && k.endsWith('#mean')).length]);
  }
  // words of bands 1–3 first met at least WINDOW days before the end
  const end = day0 + DAYS * DAY, rows = [], rowsW = [];
  const knownBy = (t) => { let k = 0; for (const [at, n] of knownAt) { if (at <= t) k = n; else break; } return k; };
  for (const w of C.words) {
    if (w.band > 3) continue;
    const r = state.items[w.id + '#mean'];
    if (!r || typeof r.first !== 'number') continue;
    if (r.first <= end - WINDOW * DAY) rows.push(reads.filter((x) => x.at > r.first && x.at <= r.first + WINDOW * DAY && x.words.includes(w.id)).length);
    // the content measure's window: until the player knows 250 more words (only where the run got that far)
    const k0 = knownBy(r.first), last = knownAt.length ? knownAt[knownAt.length - 1][1] : 0;
    if (last >= k0 + 250) rowsW.push(reads.filter((x) => x.at > r.first && knownBy(x.at) <= k0 + 250 && x.words.includes(w.id)).length);
  }
  return { rows, rowsW, stories, echoes, sessions, pSum, pN, words: Object.keys(state.items).filter((k) => k.startsWith('w:') && k.endsWith('#mean')).length };
}

const t0 = Date.now(), out = { learners: NL, days: DAYS, minutes: MIN, stories: STORIES, window: WINDOW, modes: {} };
for (const mode of ['guided', 'stories']) {
  if (ONLY && ONLY !== mode) continue;
  out.modes[mode] = {};
  for (const [label, withEcho] of [['v1', false], ['v1.1', true]]) {
    const M = world(withEcho);
    if (withEcho && !M.content.stories.some((s) => s.echo)) { console.log('no echo stories in ' + STORIES + ' (pass --stories)'); continue; }
    const runs = []; for (let i = 0; i < NL; i++) runs.push(runLearner(M, i, mode));
    const all = runs.flatMap((r) => r.rows), n = all.length, allW = runs.flatMap((r) => r.rowsW);
    const sc = { words: n, ge3: n ? +(all.filter((k) => k >= 3).length / n).toFixed(3) : null, ge1: n ? +(all.filter((k) => k >= 1).length / n).toFixed(3) : null,
      wordsW: allW.length, ge3W: allW.length ? +(allW.filter((k) => k >= 3).length / allW.length).toFixed(3) : null,
      retention: +(runs.reduce((a, r) => a + r.pSum, 0) / Math.max(1, runs.reduce((a, r) => a + r.pN, 0))).toFixed(3),
      mean: n ? +(all.reduce((a, b) => a + b, 0) / n).toFixed(2) : null, storiesPerSession: +(runs.reduce((a, r) => a + r.stories, 0) / runs.reduce((a, r) => a + r.sessions, 0)).toFixed(2),
      echoesPerSession: +(runs.reduce((a, r) => a + r.echoes, 0) / runs.reduce((a, r) => a + r.sessions, 0)).toFixed(2), wordsMet: Math.round(runs.reduce((a, r) => a + r.words, 0) / runs.length),
      closer: !!M.plan.segments.echo };
    out.modes[mode][label] = sc;
    console.log(mode, label, JSON.stringify(sc));
  }
}
out.runtimeSec = (Date.now() - t0) / 1000;
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim-echo.json'), JSON.stringify(out, null, 1));
console.log('runtime', out.runtimeSec.toFixed(1) + 's');
