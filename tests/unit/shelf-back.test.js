// The Shelf, second half (CONTRACTS-5 §4): the welcome-back round after the Shelf's own break (ideas most likely kept
// first, memory checks after the first few, no new part on a long wait, a note on the first trial). Counts come from
// the content and the params.
load('src/core/util.js'); load('src/core/rng.js'); load('src/engine/fsrs.js'); load('src/engine/actr.js');
load('src/engine/plan.js'); load('src/content/wfw-lex.js'); load('src/engine/wfw-score.js'); load('src/engine/wfw.js'); load('src/engine/wfw-quick.js'); load('src/engine/wfw-seg.js');
load('src/engine/shelf-forms.js'); load('src/engine/shelf.js'); load('src/content/starter-shelf.js');
const F = M.shelfForms, S = M.shelf, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 8);
const docs = () => M.starterShelf.map(F.fromStarter);
function fresh(list) {
  const state = { items: {}, log: [], sessions: [], profile: {}, game: {}, mat: { docs: {} } }, map = {};
  for (const d of list) { map[d.id] = d; S.add(state, d, T0); }
  return { state, map };
}
function play(state, map, now, p, ctx) {
  const seg = S.createSegment(Object.assign({ state, now, tz: 0, rng: M.rng.make('seg' + now), retention: 0.85, shelfDocs: map }, ctx || {}), 600000);
  if (!seg) return [];
  const out = [], rng = M.rng.make('ans' + now);
  let ms = 0;
  for (let k = 0; k < 200; k++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 's' + now + '-' + k;
    const right = rng.next() < p;
    if (t.step === 'tick') t.out = { got: t.ideas.map((x) => x.id) };
    if (t.fmt === 'recall') t.out = { found: t.ideas.slice(0, 1).map((x) => x.id), ticked: t.ideas.map((x) => x.id) };
    if (t.fmt === 'self') t.out = { self: 'yes' };
    if (t.ex === 'wfw') { const n = t.passage.toks.length; t.out = { mode: t.force || 'type', cue: t.cue, first: { share: 1, exact: n, total: n, extra: 0 }, hints: 0, ctx: t.frame.listener }; }
    seg.record({ id: t.id, at: now + ms, correct: t.fmt === 'study' ? true : right, rtMs: 5000 });
    out.push(t);
    ms += t.fmt === 'study' ? 30000 : 12000;
  }
  out.seg = seg;
  state.sessions.push({ id: 'x' + now, end: now + ms });
  return out;
}

test('welcome back: after the Shelf’s break the likely-kept ideas come first, checks after them, a note, no new part on a pile', () => {
  const { state, map } = fresh(docs());
  for (let d = 0; d < 10; d++) play(state, map, T0 + d * DAY, 0.85);
  const back = T0 + 40 * DAY;
  const before = {};
  for (const k of Object.keys(state.items)) if (state.items[k].fsrs) before[k] = state.items[k].fsrs.S;
  const tr = play(state, map, back, 0.85, { away: 30 });
  assert.ok(tr.seg.welcome, 'a welcome round');
  assert.equal(tr[0].note, 'Welcome back! First, ideas you most likely still know.');
  // the first review is the waiting idea with the highest stability before the round
  const dueKeys = tr.seg._debug.reviews.map((d) => d.key);
  assert.ok(dueKeys.length >= 2);
  const firstReview = tr.find((t) => t.stage === 'review');
  assert.ok(firstReview);
  const maxS = Math.max(...dueKeys.map((k) => before[k] || 0));
  assert.equal(before[dueKeys[0]], maxS, 'the highest stability leads the reviews');
  // memory checks never open the round
  assert.ok(!tr.slice(0, S.params.welcomeFirst).some((t) => t.probe), 'no memory check in the first answers');
  assert.ok(tr.seg.summary().lines[0].indexOf('Welcome back') === 0);
  if (dueKeys.length > S.params.welcomePile) assert.ok(!tr.some((t) => t.ex === 'shelf-first'), 'no new part on a long wait');
  // without a break: lowest recall first, no note
  const { state: s2, map: m2 } = fresh(docs());
  for (let d = 0; d < 10; d++) play(s2, m2, T0 + d * DAY, 0.85);
  const tr2 = play(s2, m2, T0 + 11 * DAY, 0.85, { away: 1 });
  assert.ok(!tr2.seg.welcome && !tr2[0].note);
});

test('split the idea: offered after misses in three sessions in two kinds of question; split keeps the hold-out sample', () => {
  const doc = docs().find((d) => d.ideas.some((it) => S.splitParts(it, d.lang) && S.sample(d).held.concat(S.sample(d).twins).indexOf(it.id) < 0));
  assert.ok(doc, 'a starter text with a splittable idea outside the sample');
  const s0 = S.sample(doc), idea = doc.ideas.find((it) => S.splitParts(it, doc.lang) && s0.held.concat(s0.twins).indexOf(it.id) < 0);
  const { state, map } = fresh([doc]);
  S.put(doc);
  const e = S.env(state, map), k = S.key(doc.id, idea);
  state.items[k] = S.newRec(T0, { fsrs: M.fsrs.review(null, 3, T0) });
  const tally = { n: 0, ok: 0, probes: 0, probesOk: 0, self: 0 };
  const miss = (day, form) => S.recordTrial(state, e, { key: k, form, wid: form + ':0', stage: 'review' }, { correct: false }, {}, T0 + day * DAY, 0, { tally, relearn: [], n: 0, reviews: [] });
  miss(1, 'cz'); miss(2, 'cz');
  assert.ok(!state.items[k].sp, 'two days are not enough');
  miss(3, 'cz');
  assert.ok(!state.items[k].sp, 'one kind of question is not enough');
  miss(4, 'rg');
  assert.ok(state.items[k].sp && state.items[k].sp.why === S.SPLIT_WHY, 'offered, with the reason');
  assert.equal(tally.split, 1);
  // the split: two halves in the idea's place, the sample frozen, the old record kept as history
  const heard = [];
  const off = S.on('split', (x) => heard.push(x));
  const r = S.split(doc, idea.id);
  assert.deepEqual(r.to, [idea.id + 'a', idea.id + 'b']);
  assert.equal(r.doc.ideas.length, doc.ideas.length + 1);
  assert.ok(r.doc.ideas.every((x) => x.id !== idea.id));
  r.doc.ideas.filter((x) => x.of === idea.id).forEach((x) => { assert.ok(x.forms.terms.length >= 1); assert.equal(x.section, idea.section); });
  assert.deepEqual(S.sample(r.doc), s0, 'the hold-out sample does not move');
  assert.deepEqual(S.sample(JSON.parse(JSON.stringify(r.doc))), s0, 'not even after the document is stored and read back');
  S.put(r.doc);
  S.applySplit(state, doc.id, r.from, r.to, T0 + 5 * DAY);
  S.emit('split', { docId: doc.id, from: r.from, to: r.to });
  off();
  assert.deepEqual(state.items[k].split.to, r.to);
  assert.ok(!state.items[k].sp);
  r.to.forEach((id) => { const it = r.doc.ideas.find((x) => x.id === id), rk = S.key(doc.id, it); assert.ok(state.items[rk] && state.items[rk].fsrs && state.items[rk].from === idea.id); });
  assert.deepEqual(heard.map((x) => [x.docId, x.from, x.to.join(',')]), [[doc.id, idea.id, r.to.join(',')]]);
  // the halves come back tomorrow through the segment
  const e2 = S.env(state, { [doc.id]: r.doc });
  const due = S.due(state, e2, T0 + 6 * DAY, 0, 0.85).map((d) => d.idea.id);
  r.to.forEach((id) => assert.ok(due.indexOf(id) >= 0, id + ' due'));
  // declining: no offer again for a while
  const k2 = S.key(doc.id, r.doc.ideas.find((x) => x.id === r.to[0]));
  state.items[k2].sp = { at: T0, why: 'x' };
  S.declineSplit(state, k2, T0 + 6 * DAY);
  assert.ok(!state.items[k2].sp && state.items[k2].spNo);
  state.items[k2].mx = [[10, 'cz'], [11, 'rg'], [12, 'cz']];
  assert.ok(!S.splitDue(state.items[k2], T0 + 7 * DAY), 'declined recently');
  assert.ok(S.splitDue(state.items[k2], T0 + 6 * DAY + (S.params.splitAgainDays + 1) * DAY));
});

test('split boundaries: strong clause boundaries only, never a list, a fronted clause or a step', () => {
  const P = (text, kind) => S.splitParts({ text, kind: kind || 'fact' }, 'en');
  assert.deepEqual(P('A fridge does not make cold; it moves heat out of the food and into the kitchen.'), ['A fridge does not make cold.', 'It moves heat out of the food and into the kitchen.']);
  assert.equal(P('Early on Saturday the farmers bring honey, eggs, and flowers down from the hills.'), null);
  assert.equal(P('When their home dries out, a tardigrade pulls in its legs and loses its water.'), null);
  assert.equal(P('Fill the kettle; then boil the water until it bubbles hard.', 'step'), null);
  assert.equal(P('Short one; short two.'), null);
});

// a text of many short parts, each with a few facts (for pacing toward a date)
function longDoc(parts) {
  const topics = ['copper', 'silver', 'granite', 'basalt', 'quartz', 'marble', 'slate', 'chalk', 'amber', 'jade', 'flint', 'pumice'];
  const text = topics.slice(0, parts).map((w, i) => '# The ' + w + ' room\n\nThe ' + w + ' room holds ' + (i + 3) + ' cabinets of polished samples. ' +
    'Visitors in the ' + w + ' room may touch the samples near the window. The guide for the ' + w + ' room is called Ms ' + w.charAt(0).toUpperCase() + w.slice(1) + 'wood. ' +
    'Lamps in the ' + w + ' room switch off at seven every evening.').join('\n\n');
  return F.build(text, { title: 'Museum rooms', src: 'paste' });
}

test('learn by a date: pacing, parts first and more than one a day when needed, higher recall, the hold-out kept', () => {
  const doc = longDoc(12), { state, map } = fresh([doc]);
  const today = Math.floor(T0 / DAY);
  // no date: one part a day at most from this source alone (newPerDay)
  assert.equal(S.byInfo(S.metaOf(state, doc.id), doc, state, T0, 0), null);
  S.setBy(state, doc.id, today + 5, T0);
  const b = S.byInfo(S.metaOf(state, doc.id), doc, state, T0, 0);
  assert.equal(b.left, 5); assert.equal(b.secLeft, doc.sections.length);
  assert.equal(b.pace, Math.min(S.params.byPaceMax, Math.ceil(doc.sections.length / Math.floor(5 * S.params.byReadShare))));
  assert.equal(b.retention, S.params.byNearRet);
  assert.equal(S.byInfo(S.metaOf(state, doc.id), doc, state, T0 + 6 * DAY, 0), null, 'the date has passed');
  S.setBy(state, doc.id, today + 60, T0);
  assert.equal(S.byInfo(S.metaOf(state, doc.id), doc, state, T0, 0).retention, S.params.byFarRet);
  // with a near date, one long segment reads more than one part
  S.setBy(state, doc.id, today + 4, T0);
  const tr = play(state, map, T0, 0.9);
  const reads = tr.filter((t) => t.step === 'read').length;
  assert.ok(reads >= 2, 'parts read in one segment toward the date: ' + reads);
  // a dated source's ideas come back at a higher recall target
  const k = Object.keys(state.items).find((x) => state.items[x].fsrs);
  const r = state.items[k];
  r.fsrs = Object.assign({}, r.fsrs, { S: 10, reps: 3, last: T0 - 10 * DAY });
  const R = M.fsrs.R(10, 10);
  assert.ok(R > 0.85 && R < S.params.byNearRet, 'between the two targets: ' + R);
  const e = S.env(state, map);
  assert.ok(S.due(state, e, T0, 0, 0.85).some((d) => d.key === k), 'due toward the date');
  S.setBy(state, doc.id, null, T0);
  assert.ok(!S.due(state, S.env(state, map), T0, 0, 0.85).some((d) => d.key === k), 'not due without it');
});

test('learn by a date: a set-aside idea joins practice after its 7-day check when its 28-day check would come too late', () => {
  const doc = docs().find((d) => S.sample(d).held.length >= 1), { state, map } = fresh([doc]);
  const s = S.sample(doc), hid = doc.ideas.find((x) => x.id === s.held[0]);
  for (const it of doc.ideas) if (it.section === hid.section) state.items[S.key(doc.id, it)] = S.newRec(T0, S.heldNow(state, doc, it) ? { held: 1 } : null);
  const e = S.env(state, map), k = S.key(doc.id, hid);
  const probe = (at) => S.recordTrial(state, e, { key: k, probe: 7, held: true, form: 'cz', wid: 'cz:0' }, { correct: true }, {}, at, 0, { tally: { n: 0, ok: 0, probes: 0, probesOk: 0, self: 0 }, relearn: [], n: 0, reviews: [] });
  // a date far after the 28-day check: stays aside
  S.setBy(state, doc.id, Math.floor(T0 / DAY) + 90, T0);
  probe(T0 + 7 * DAY);
  assert.ok(!state.items[k].fsrs && state.items[k].ho.p7, 'still aside, checked at 7 days');
  // a date before the 28-day check (plus the margin): joins practice now
  delete state.items[k].ho.p7;
  S.setBy(state, doc.id, Math.floor(T0 / DAY) + 20, T0);
  probe(T0 + 7 * DAY);
  assert.ok(state.items[k].fsrs && state.items[k].ho.early && state.items[k].ho.p7, 'joined practice after its 7-day check');
  assert.ok(!S.heldNow(state, doc, hid));
  assert.ok(!S.probesDue(state, S.env(state, map), T0 + 29 * DAY).some((p) => p.idea.id === hid.id), 'no 28-day check for it');
});

test('learn word for word: a marked idea becomes a Word for word passage on track mat, dealt with its source', () => {
  const doc = docs()[0], { state, map } = fresh([doc]);
  const idea = doc.ideas.find((it) => !S.sample(doc).held.includes(it.id) && it.kind !== 'step');
  const p = M.wfw.matPassage(doc, idea);
  assert.equal(p.id, 'mat/' + doc.id + '.' + idea.id); assert.equal(p.track, 'mat'); assert.equal(p.text, idea.text);
  assert.ok(p.chunks.length >= 2 && p.chunkWords.every((c) => c[1] - c[0] <= 4), 'phrase groups of at most four words');
  assert.equal(M.wfw.matPassage(Object.assign({}, doc, { lang: 'ja' }), idea), null, 'English only');
  S.setVb(state, doc.id, idea.id, true, T0);
  assert.deepEqual(S.metaOf(state, doc.id).vb, [idea.id]);
  const events = [];
  M.game = { event: (x) => events.push(x) };
  let met = null;
  for (let d = 0; d < 40; d++) {
    const tr = play(state, map, T0 + d * DAY, 0.85);
    const w = tr.filter((t) => t.ex === 'wfw');
    w.forEach((t) => { assert.equal(t.pid, p.id); assert.equal(t.track, 'mat'); assert.ok(t.passage && t.frame.mat.title === doc.title); });
    if (w.length && met == null) { met = d; assert.equal(w[0].step, 'look', 'read first, told back after other items (v2.1)'); }
  }
  delete M.game;
  const r = state.items[p.id + '#vb'];
  assert.ok(met != null && r && r.vb, 'met and scheduled by Word for word (rec.vb)');
  assert.ok(r.known, 'known cold after weeks of exact cold checks');
  assert.ok(events.some((x) => x.type === 'vb-cold' && x.track === 'mat' && x.id === p.id));
  // Word for word's own segment never deals it
  assert.ok(M.wfwSeg.vbRecords(state).every((x) => x.id !== p.id));
  // unmarked: no longer dealt
  S.setVb(state, doc.id, idea.id, false, T0 + 40 * DAY);
  assert.deepEqual(S.vbWaiting(state, S.env(state, map), T0 + 90 * DAY, 0), { due: [], fresh: [] });
});
