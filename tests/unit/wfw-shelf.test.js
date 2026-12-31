// The Shelf's word-for-word ideas under v2.1 (CONTRACTS-6 §5, §4 v1 trials; src/engine/shelf.js, wfw-seg.js passageTrial and
// recordAttempt): a new line is read, then told back after other items; at once only when the round holds nothing else. They
// keep v2.0's schedule and known-cold rule, with the rehearsal's scoring, and their rows carry the same fields.
load('tests/sim/rehearsal-player.js'); M.wfwPlayer.FILES.forEach((f) => load(f)); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const S = M.shelf, F = M.shelfForms, W = M.wfw, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8), DOCS = M.starterShelf.map(F.fromStarter);
function world(docs) { const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = {}; docs.forEach((d) => { map[d.id] = d; S.add(state, d, T0); }); return { state, map }; }
const tell = (t, x) => { const n = t.passage.toks.length, ops = t.passage.toks.map((_, i) => ({ k: x && x.miss === i ? 'miss' : 'exact', t: i, a: 'x' })), ex = ops.filter((o) => o.k === 'exact').length; return Object.assign({ mode: t.force || 'letters', cue: 4, first: { ops, share: ex / n, exact: ex, total: n, extra: 0 }, right: ex === n, prompts: [], hints: 0, ctx: t.frame.listener, ms: 20000, slips: [] }, x && x.out); };
function play(w, now, o) {
  o = o || {}; const seg = S.createSegment({ state: w.state, now, tz: 0, rng: M.rng.make('s' + now), retention: 0.85, shelfDocs: w.map }, o.budget || 600000), out = []; if (!seg) return out; let ms = 0;
  for (let k = 0; k < 200; k++) {
    const t = seg.next(now + ms, ms); if (!t) break; t.id = 's' + now + '-' + k; t._ms = ms; if (t.step === 'tick') t.out = { got: t.ideas.map((x) => x.id) }; if (t.fmt === 'recall') t.out = { found: [], ticked: t.ideas.map((x) => x.id) }; if (t.fmt === 'self') t.out = { self: 'yes' }; if (t.step === 'more') t.out = { pick: 'done' };
    if (t.ex === 'wfw') t.out = t.step === 'look' ? { ms: 15000, looks: 1, by: 'read', again: 0, knew: false } : tell(t, o.tell && o.tell(t));
    ms += t.ex === 'wfw' ? 20000 : t.fmt === 'study' ? 30000 : 12000; const res = { id: t.id, at: now + ms, correct: true, rtMs: 5000 }; seg.record(res); t.res = res; out.push(t);
  }
  w.state.sessions.push({ id: 'x' + now, end: now + ms }); return out;
}
const mark = (w, doc, n) => { const l = doc.ideas.filter((it) => !S.sample(doc).held.includes(it.id) && it.kind !== 'step' && W.matPassage(doc, it)).slice(0, n || 1); l.forEach((it) => S.setVb(w.state, doc.id, it.id, true, T0)); return l.map((it) => 'mat/' + doc.id + '.' + it.id); };

test('a new line of a text is read, then told back after two other items at least; its record starts with the look', () => {
  const w = world(DOCS.slice(0, 2)); play(w, T0); const [id] = mark(w, DOCS[0]);
  let seen = null; for (let d = 1; d < 8 && !seen; d++) { const tr = play(w, T0 + d * DAY), i = tr.findIndex((t) => t.pid === id); if (i >= 0) seen = { tr, i }; }
  assert.ok(seen); const { tr, i } = seen, look = tr[i], j = tr.findIndex((t, k) => k > i && t.pid === id), later = tr[j]; assert.equal(look.step, 'look'); assert.equal(look.fmt, 'study'); assert.equal(later.step, 'later'); assert.ok(j - i >= 3, 'two others in between: ' + (j - i - 1));
  for (const t of [look, later]) { assert.ok(t.v1 && Array.isArray(t.strip) && !t.strip.length && t.passage && t.frame.mat.title === DOCS[0].title); } assert.equal(look.looks, 1); assert.equal(later.ask, 'own'); assert.equal(later.force, null);
  const r = w.state.items[id + '#vb']; assert.ok(r.vb && r.h.length === 1 && r.st === undefined && r.due === undefined, 'v2.0\u2019s record'); assert.deepEqual(look.res.x, { st: 'look', by: 'read', sc: 15, lg: 'en', sz: look.passage.size, cr: null, n: 1 });
  const x = later.res.x; assert.deepEqual(Object.keys(x), ['st', 'md', 'cu', 'ok', 'sh', 'of', 'hw', 'ht', 'pr', 'gp', 'sc', 'by', 'cr', 'sz', 'lg', 'sg', 'S', 'pz']); assert.deepEqual([x.st, x.md, x.ok, x.sh, x.S], ['later', 'letters', 1, 100, null]); assert.ok(x.gp >= 24 && x.gp < 400, 'gap ' + x.gp);
  // the next day it comes back as a review, once
  const n = play(w, look.res.at + DAY).filter((t) => t.pid === id); assert.deepEqual(n.map((t) => t.step), ['review']); assert.ok(n[0].res.x.S > 0);
});
test('with nothing else on the Shelf the line is read and told back in one step', () => {
  const doc = DOCS[0], w = world([doc]), [id] = mark(w, doc); w.state.mat.docs[doc.id].rest = 0; const seg = S.createSegment({ state: w.state, now: T0, tz: 0, rng: M.rng.make('a'), shelfDocs: { [doc.id]: Object.assign({}, doc, { sections: [], ideas: doc.ideas }) } }, 600000); let t = seg && seg.next(T0, 0); assert.ok(t && t.pid === id); assert.equal(t.step, 'new'); assert.ok(t.v1 && t.exp === 2);
});
test('a line that was read is told back in the same round, also when its time is up', () => {
  let n = 0; for (const budget of [120000, 150000, 180000, 240000, 300000]) { const w = world(DOCS.slice(0, 3)); play(w, T0); mark(w, DOCS[0], 3); for (let d = 1; d < 9; d++) { const tr = play(w, T0 + d * DAY, { budget }), look = tr.filter((t) => t.step === 'look' && t.ex === 'wfw'); assert.ok(look.length <= 1, 'one new line a round'); look.forEach((l) => { n++; const k = tr.findIndex((t) => t.pid === l.pid && t.step === 'later'); assert.ok(k > tr.indexOf(l) + 1, 'told back, with something in between'); }); } }
  assert.ok(n >= 8, 'lines ' + n);
});
test('known cold by v2.0\u2019s rule, typed and unaided; a word from Line! or another wrong word keeps it open', () => {
  const run = (f) => { const w = world([DOCS[0]]), [id] = mark(w, DOCS[0]); for (let d = 0; d < 45; d++) play(w, T0 + d * DAY, { tell: f }); return w.state.items[id + '#vb']; };
  assert.ok(run(null).known); assert.ok(!run(() => ({ out: { prompts: [2], hints: 1 } })).known); assert.ok(!run((t) => (t.step === 'cold' ? { miss: 1 } : null)).known);
});
