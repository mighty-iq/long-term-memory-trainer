#!/usr/bin/env node
// The Shelf, simulated (PLAN-v2 §12 M3; owner s2). Two parts, both through the real engines (shelf-forms, shelf):
//  A. Ten texts the Shelf has never seen (tests/unit/fixtures/shelf-texts.json): paste → parts and ideas → ten days of
//     sessions. Every text gives ideas with two or more wordings, no gap leaks its answer, every dealt question has a
//     right answer among its options, and reviews follow. (The HTML page is read by the browser test, ex_shelf.py.)
//  B. Simulated learners over the starter shelf: an approximate responder whose memory of each idea grows with spaced
//     retrievals and fades between them (exponential forgetting, recognition easier than recall, ability varies by
//     learner). Reports first-try success (aim 70–85 %), reviews a day, ideas kept and coming back by themselves, the
//     never-seen share, wording repeats in the first five, and the 7- and 28-day checks (practised vs set aside).
// Exits non-zero when a check fails. Results in out/sim-shelf.json. Usage: node tests/sim/shelf.mjs [--learners N] [--days N]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? +process.argv[i + 1] : d; };
const NL = arg('learners', 40), DAYS = arg('days', 60);
const ctx = { console, Intl, structuredClone }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/shelf-forms.js', 'src/engine/shelf.js', 'src/content/starter-shelf.js', 'src/content/stories.js'])
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const M = ctx.M, F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);
const fails = [];
const check = (ok, msg) => { if (!ok) { fails.push(msg); console.log('FAIL', msg); } };

// ---- A: ten open texts ----
function textOf(t) {
  if (t.text) return t.text;
  if (t.stories) return M.content.stories.slice(t.stories[0], t.stories[1]).map((s) => '# ' + s.title.jp + '\n\n' + s.lines.map((l) => l.parts.map((p) => p.t).join('')).join('')).join('\n\n');
  const raw = fs.readFileSync(path.join(root, t.path), 'utf8'), at = t.start ? raw.indexOf(t.start) : 0;
  return raw.slice(Math.max(0, at), Math.max(0, at) + t.chars);
}
function session(state, map, now, rng, p) {
  const seg = S.createSegment({ state, now, tz: 0, rng: M.rng.make('seg' + now), retention: 0.85, shelfDocs: map }, 600000);
  const out = [];
  if (!seg) return out;
  let ms = 0;
  for (let k = 0; k < 120; k++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 'x' + now + '-' + k;
    const right = typeof p === 'function' ? p(t, now + ms) : rng.next() < p;
    if (t.step === 'tick' && !t.out) t.out = { got: t.ideas.filter((x, j) => j % 2 === 0).map((x) => x.id) };
    if (t.fmt === 'recall' && !t.out) t.out = { found: [], ticked: t.ideas.map((x) => x.id) };
    if (t.fmt === 'self') t.out = { self: right ? 'yes' : 'no' };
    seg.record({ id: t.id, at: now + ms, correct: t.fmt === 'study' ? true : right, rtMs: 6000 });
    state.log.push({ id: t.id, ex: t.ex, fmt: t.fmt, key: t.key, correct: t.fmt === 'study' ? true : right, at: now + ms, ns: t.fmt === 'study' || t.skipFeedback ? 1 : undefined, pr: t.probe ? 1 : undefined });
    out.push(t);
    ms += t.fmt === 'study' ? 40000 : 15000;
  }
  state.sessions.push({ id: 's' + now, end: now + ms });
  return out;
}
const fx = JSON.parse(fs.readFileSync(path.join(root, 'tests/unit/fixtures/shelf-texts.json'), 'utf8'));
const rowsA = [];
for (const t of fx.texts) {
  if (t.html) continue;
  const text = textOf(t), doc = F.build(text, {});
  check(doc.lang === t.lang, t.id + ': language ' + doc.lang + ' (want ' + t.lang + ')');
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = { [doc.id]: doc };
  S.add(state, doc, T0);
  const e = S.env(state, map), rng = M.rng.make('A' + t.id);
  let few = 0, leaks = 0;
  for (const it of doc.ideas) {
    const ctxI = { visible: (x) => e.visible(doc, x), pool: e.pool, procs: e.procs, stepPool: e.stepPool };
    const made = F.available(it, doc, ctxI).map((w) => F.make(it, doc, w, ctxI, rng.fork(it.id + w))).filter(Boolean);
    if (made.length < 2) few++;
    for (const q of made) {
      if (q.stem && (' ' + F.norm(q.stem.split(F.BLANK).join(' ')) + ' ').indexOf(' ' + F.normTerm(q.answer, doc.lang) + ' ') >= 0 && doc.lang !== 'ja') leaks++;
      if (q.options) check(q.options[q.answerIdx] === q.answer && new Set(q.options).size === q.options.length, t.id + ': a choice without one right answer');
    }
  }
  const dealt = [];
  for (const d of [0, 1, 2, 3, 5, 7, 10]) dealt.push(...session(state, map, T0 + d * DAY, rng.fork('d' + d), 0.8));
  const reviews = dealt.filter((x) => x.ex === 'shelf' && x.wid && x.stage !== 'probe').length;
  const row = { id: t.id, lang: doc.lang, parts: doc.sections.length, ideas: doc.ideas.length, kinds: doc.ideas.reduce((o, x) => (o[x.kind] = (o[x.kind] || 0) + 1, o), {}),
    fewWordings: few, leaks, dealt: dealt.length, reviews, forms: Array.from(new Set(dealt.map((x) => x.form).filter(Boolean))).sort().join(' ') };
  rowsA.push(row);
  check(doc.ideas.length >= 4, t.id + ': only ' + doc.ideas.length + ' ideas');
  check(few <= Math.ceil(doc.ideas.length * 0.25), t.id + ': ' + few + ' of ' + doc.ideas.length + ' ideas have fewer than two wordings');
  check(leaks === 0, t.id + ': ' + leaks + ' gaps leak their answer');
  check(dealt.some((x) => x.step === 'read') && reviews > 0, t.id + ': no first reading or no review in ten days');
}
console.log('A. open texts'); for (const r of rowsA) console.log('  ', JSON.stringify(r));

// ---- B: simulated learners over the starter shelf ----
function learner(i) {
  const rng = M.rng.make('learner' + i), ability = Math.exp((rng.next() - 0.5) * 0.9); // 0.64 … 1.57
  // S = days until recall falls to 90 % (as in FSRS); a reading gives a short trace, a spaced success multiplies it,
  // a miss cuts it (calibrated so an average learner is near FSRS's default memory)
  const mem = {}; // idea key → { S (days), last }
  const strength = (k, now) => { const m = mem[k]; if (!m) return 0; return Math.pow(0.9, ((now - m.last) / DAY) / m.S); };
  const learn = (k, now, ok, read) => {
    const m = mem[k] || (mem[k] = { S: 0.25 * ability, last: now });
    const gap = (now - m.last) / DAY;
    if (read) { m.S = Math.max(m.S, 0.25 * ability); m.last = now; return; }
    if (ok) m.S = Math.min(400, Math.max(m.S * (1.5 + 2 * ability * Math.min(2, gap / Math.max(0.05, m.S))), gap < 0.1 ? 1.5 * ability : 0)); else m.S = Math.max(0.1, m.S * 0.4);
    m.last = now;
  };
  return { rng, ability, mem, strength, learn };
}
function runB(i) {
  const L = learner(i), docs = M.starterShelf.map(F.fromStarter), map = {};
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } };
  for (const d of docs) { map[d.id] = d; S.add(state, d, T0); }
  const stats = { first: 0, firstOk: 0, perDay: [], novel: 0, later: 0, early: {}, probes: { 7: { t: [0, 0], h: [0, 0] }, 28: { t: [0, 0], h: [0, 0] } } };
  const respond = (t, now) => {
    if (t.step === 'read') { const d = map[t.doc]; for (const it of d.ideas) if (it.section === t.section) L.learn(S.key(d.id, it), now, true, true); return true; }
    if (t.fmt === 'recall') { // recall a part: what comes back is typed (its key words found) or, now and then, only ticked
      const d = map[S.parse(t.key).docId], found = [], ticked = [];
      for (const x of t.ideas) { const it = d.ideas.find((y) => y.id === x.id), k = S.key(d.id, it), ok = L.rng.next() < L.strength(k, now); L.learn(k, now, ok, false); if (ok) (L.rng.next() < 0.7 ? found : ticked).push(x.id); }
      t.out = { found, ticked }; return found.length + ticked.length >= t.ideas.length / 2;
    }
    if (t.step === 'tick') { // the learner ticks what comes back; that recall is practice too
      const d = map[t.doc], got = [];
      for (const x of t.ideas) { const k = S.key(d.id, d.ideas.find((y) => y.id === x.id)), ok = L.rng.next() < L.strength(k, now); L.learn(k, now, ok, false); if (ok) got.push(x.id); }
      t.out = { got }; return true;
    }
    if (t.key) t.nw0 = (state.items[t.key] && state.items[t.key].nw) || 0;
    if (!t.key || t.fmt === 'study') return true;
    const p0 = L.strength(t.key, now), p = t.fmt === 'choice' ? p0 + (1 - p0) / t.options.length : t.fmt === 'order' ? p0 * 0.9 : p0 * 0.95;
    const ok = L.rng.next() < p;
    if (t.fmt !== 'self') L.learn(t.key, now, ok, false);
    const r = state.items[t.key];
    if (r && r.fsrs && M.util.dayIndex(r.fsrs.last, 0) < M.util.dayIndex(now, 0) && !t.probe && t.ex === 'shelf' && t.fmt !== 'recall' && t.fmt !== 'self') { stats.first++; if (ok) stats.firstOk++; }
    return ok;
  };
  for (let d = 0; d < DAYS; d++) {
    if (L.rng.next() < 0.15) { stats.perDay.push(0); continue; } // about one day in seven off
    const ts = session(state, map, T0 + d * DAY + 18 * 3600000, L.rng.fork('d' + d), respond);
    stats.perDay.push(ts.filter((x) => x.ex === 'shelf' && x.wid).length);
    for (const t of ts) if (t.stage === 'review' && t.nw0 >= S.params.firstFive) { stats.later++; if (t.novel) stats.novel++; }
    for (const t of ts) if (t.wid && t.ex === 'shelf' && !t.probe && t.nw0 < S.params.firstFive) { (stats.early[t.key] = stats.early[t.key] || []).push(t); }
  }
  let organic = 0, kept = 0, met = 0, repeats = 0, checked = 0;
  for (const k of Object.keys(state.items)) {
    const r = state.items[k];
    met++;
    if (S.organic(r).organic) organic++;
    if (S.kept(r, 0)) kept++;
  }
  // no wording repeats among an idea's first five reviews, when it had six or more wordings to choose from each time
  // (fewer: one key term and no neighbour, or a twin's kept term)
  for (const k of Object.keys(stats.early)) {
    const ts = stats.early[k].slice(0, S.params.firstFive);
    if (ts.length < S.params.firstFive || ts.some((t) => !(t.nAvail > S.params.firstFive))) continue;
    checked++;
    const r = state.items[k], f = (r.wd || []).slice(0, S.params.firstFive).filter((w) => !/^rc/.test(w));
    if ((r.nw || 0) <= (r.wd || []).length && new Set(f).size !== f.length) repeats++;
  }
  for (const id of Object.keys(map)) { const b = S.book(state, map[id], T0 + DAYS * DAY, 0); for (const d of [7, 28]) for (const g of ['t', 'h']) { stats.probes[d][g][0] += b.checks[d][g][0]; stats.probes[d][g][1] += b.checks[d][g][1]; } }
  return { ability: L.ability, first: stats.first, firstOk: stats.firstOk, perDay: stats.perDay, novel: stats.novel, later: stats.later, organic, kept, met, repeats, checked, probes: stats.probes };
}
const rowsB = [];
for (let i = 0; i < NL; i++) rowsB.push(runB(i));
const sum = (f) => rowsB.reduce((s, r) => s + f(r), 0);
const acc = sum((r) => r.firstOk) / Math.max(1, sum((r) => r.first));
const perDay = sum((r) => r.perDay.reduce((a, b) => a + b, 0)) / sum((r) => r.perDay.filter((x) => x > 0).length);
const novelShare = sum((r) => r.novel) / Math.max(1, sum((r) => r.later));
const pr = (d, g) => { const a = sum((r) => r.probes[d][g][0]), b = sum((r) => r.probes[d][g][1]); return { ok: a, n: b, share: b ? a / b : null }; };
const B = { learners: NL, days: DAYS, firstTry: +acc.toFixed(3), questionsPerActiveDay: +perDay.toFixed(1), novelShare: +novelShare.toFixed(3),
  ideasMet: +(sum((r) => r.met) / NL).toFixed(1), kept: +(sum((r) => r.kept) / NL).toFixed(1), comeBackByThemselves: +(sum((r) => r.organic) / NL).toFixed(1),
  repeatsInFirstFive: sum((r) => r.repeats), recordsChecked: sum((r) => r.checked),
  check7: { practised: pr(7, 't'), setAside: pr(7, 'h') }, check28: { practised: pr(28, 't'), setAside: pr(28, 'h') } };
console.log('B. simulated learners'); console.log(JSON.stringify(B, null, 1));
check(acc >= 0.6 && acc <= 0.95, 'first-try success ' + acc.toFixed(2) + ' outside 0.60–0.95 (aim 0.70–0.85)');
check(B.repeatsInFirstFive === 0, B.repeatsInFirstFive + ' records repeat a wording in their first five reviews');
check(novelShare > 0.03 && novelShare < 0.2, 'never-seen share ' + novelShare.toFixed(3));
check(B.comeBackByThemselves > 0, 'no idea comes back by itself after ' + DAYS + ' days');
check(B.check7.practised.share != null && B.check7.setAside.share != null && B.check7.practised.share > B.check7.setAside.share, 'the 7-day check does not separate practised from set-aside ideas');
check(perDay < 60, 'too many questions a day: ' + perDay.toFixed(1));
fs.mkdirSync(path.join(root, 'out'), { recursive: true });
fs.writeFileSync(path.join(root, 'out/sim-shelf.json'), JSON.stringify({ A: rowsA, B, fails }, null, 1));
console.log(fails.length ? fails.length + ' checks failed' : 'all checks passed');
process.exit(fails.length ? 1 : 0);
