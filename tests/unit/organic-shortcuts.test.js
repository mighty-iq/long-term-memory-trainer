// Shortcut responders on spark and story questions (playbook: answer-only cues among the options, the middle option,
// priors from the item distribution, memory of earlier answers), plus one held-out responder written last.
// Options as the player sees them: M.sparks.build (spark questions), M.stories.meaningOptions / checkTrials (checks).
load('tests/unit/organic-helpers.js');
const { DAY, T0, C, blank, know } = M.orgT, SP = M.sparks, S = M.stories;
const SEEDS = 20, chance = 0.25;
const words = (s) => String(s).toLowerCase().match(/[a-z0-9]{3,}/g) || [];
function bigr(s) { s = String(s).toLowerCase(); const b = new Set(); for (let i = 0; i < s.length - 1; i++) b.add(s.slice(i, i + 2)); return b; }
function sim(a, b) { const A = bigr(a), B = bigr(b); let n = 0; A.forEach((x) => { if (B.has(x)) n++; }); return n / Math.max(1, Math.min(A.size, B.size)); }
// Every responder returns a probability per option index (ties split evenly), so content-based ones are not luck of ties.
function argmax(o, f) { const v = o.map(f), m = Math.max.apply(null, v); const t = v.map((x) => (x === m ? 1 : 0)), n = t.reduce((a, b) => a + b, 0); return t.map((x) => x / n); }
const POS = { first: (o) => o.map((x, i) => (i === 0 ? 1 : 0)), mid1: (o) => o.map((x, i) => (i === 1 ? 1 : 0)), mid2: (o) => o.map((x, i) => (i === 2 ? 1 : 0)), last: (o) => o.map((x, i) => (i === o.length - 1 ? 1 : 0)) };
const CUE = {
  longest: (o) => argmax(o, (x) => String(x).length), shortest: (o) => argmax(o, (x) => -String(x).length),
  overlap: (o, q) => { const qw = new Set(words(q)); return argmax(o, (x) => words(x).filter((w) => qw.has(w)).length); },
  odd: (o) => argmax(o, (x, i) => -o.reduce((a, y) => a + (y === x ? 0 : sim(x, y)), 0)),
  central: (o) => argmax(o, (x) => o.reduce((a, y) => a + (y === x ? 0 : sim(x, y)), 0))
};
function score(items, resp) { let s = 0; for (const it of items) s += resp(it.options, it.q, it)[it.answerIdx]; return s / items.length; }

// all spark story questions as built at run time, SEEDS shuffles each
const bank = [];
for (const st of C.stories) for (const d of st.details) for (let k = 0; k < SEEDS; k++) {
  const t = SP.build({ qid: d.id, type: d.type, src: 'story', enc: T0, story: st, detail: d, answer: d.answer }, C, M.rng.make('sb' + k + d.id), T0 + DAY, {});
  bank.push(Object.assign(t, { dtype: d.type }));
}
// priors from the rest of the bank (leave-one-out): how often a text is an answer / an option of that type
const ansN = {}, optN = {};
for (const st of C.stories) for (const d of st.details) { const t = d.type; ansN[t] = ansN[t] || {}; ansN[t][d.answer] = (ansN[t][d.answer] || 0) + 1; }
for (const it of bank.filter((x, i) => i % SEEDS === 0)) { const t = it.dtype; optN[t] = optN[t] || {}; it.options.forEach((o) => { optN[t][o] = (optN[t][o] || 0) + 1; }); }
const PRIOR = {
  prior: (o, q, it) => argmax(o, (x) => (ansN[it.dtype][x] || 0) - (x === it.answer ? 1 : 0)),
  consensus: (o, q, it) => argmax(o, (x) => (optN[it.dtype][x] || 0) - 1)
};

test('spark story questions: position responders at chance (the answer slot is shuffled at run time)', () => {
  for (const k in POS) { const s = score(bank, POS[k]); assert.ok(Math.abs(s - chance) < 0.03, k + ' ' + s.toFixed(3)); }
});

test('spark "who said it": a prior on who speaks most, or "pick a main character", stays near chance', () => {
  const sp = bank.filter((x) => x.dtype === 'speaker');
  assert.ok(sp.length >= 10 * SEEDS);
  const f = SP.speakerFreq(C), name2id = {};
  C.people.forEach((p) => { name2id[p.en] = p.id; });
  const most = score(sp, (o, q, it) => argmax(o, (x) => (f[name2id[x]] || 0) - (x === it.answer ? 1 : 0)));
  assert.ok(most <= chance + 0.08, 'most-frequent speaker ' + most.toFixed(3));
  sp.forEach((it) => assert.ok(it.options.every((x) => name2id[x]), 'all options are named people'));
});

// Content level (C2's story details): the numbers are printed every run. Answer length is a known cue in the bank
// (REQUESTS, v2 → C2): until the foils are rebalanced it has a looser guard (.5); every other responder stays ≤ chance + .15.
const LOOSE = { longest: 0.5 };
test('spark story questions: answer-only cues and bank priors (content level, regression guard; per-type numbers in the log)', () => {
  const rows = [], res = {};
  for (const [name, r] of Object.entries(Object.assign({}, CUE, PRIOR))) { res[name] = score(bank, r); rows.push(name + ' ' + res[name].toFixed(3)); }
  const by = {};
  for (const it of bank) { const t = it.dtype; by[t] = by[t] || []; by[t].push(it); }
  const worst = [];
  for (const t in by) if (by[t].length >= 5 * SEEDS) for (const [name, r] of Object.entries(Object.assign({}, CUE, PRIOR))) { const v = score(by[t], r); if (v > 0.4) worst.push(t + '/' + name + ' ' + v.toFixed(2)); }
  console.log('  [shortcuts] spark story bank (' + bank.length / SEEDS + ' details): ' + rows.join(', ') + (worst.length ? ' | per type > 0.40: ' + worst.join(', ') : ''));
  for (const name in res) assert.ok(res[name] <= (LOOSE[name] || chance + 0.15), name + ' ' + res[name].toFixed(3));
});

test('story check: target-word meaning options — position, length, consensus and answer priors near chance', () => {
  const items = [];
  for (const st of C.stories) for (let k = 0; k < 6; k++) S.checkTrials(st, C, M.rng.make('ck' + k + st.id), SP.OPEN0).filter((t) => t.ck === 'word').forEach((t) => items.push(t));
  assert.ok(items.length >= 300);
  // priors over distinct target entries (a story's target list), not over the repeated shuffles of the same item
  const ans = {}, opt = {}, gl = {};
  C.words.forEach((w) => { gl[w.id] = (w.gloss || [])[0]; });
  C.stories.forEach((st) => st.targets.forEach((w) => { if (gl[w]) ans[gl[w]] = (ans[gl[w]] || 0) + 1; }));
  // consensus over one presentation per item (foils are drawn afresh each time; the answer of an item never changes)
  const one = {};
  items.forEach((t) => { const k = t.story + '|' + t.word; if (!one[k]) { one[k] = t; t.options.forEach((o) => { opt[o] = (opt[o] || 0) + 1; }); } });
  const R = Object.assign({}, POS, CUE, {
    prior: (o, q, it) => argmax(o, (x) => (ans[x] || 0) - (x === it.answer ? 1 : 0)),
    consensus: (o, q, it) => argmax(o, (x) => (opt[x] || 0) - (one[it.story + '|' + it.word].options.indexOf(x) >= 0 ? 1 : 0))
  });
  const rows = [];
  for (const k in R) { const s = score(items, R[k]); rows.push(k + ' ' + s.toFixed(3)); assert.ok(s <= chance + 0.1, k + ' ' + s.toFixed(3)); }
  console.log('  [shortcuts] check words: ' + rows.join(', '));
});

test('scene questions: the most common anchor person / place and the slot stay near chance', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 750, T0, { stage: 5, meet: true });
  const pl = SP.pool(s, C, now).filter((q) => q.src === 'scene');
  const freq = { 'scene-person': {}, 'scene-place': {} };
  pl.forEach((q) => { freq[q.type][q.answer] = (freq[q.type][q.answer] || 0) + 1; });
  for (const type of ['scene-person', 'scene-place']) {
    const items = pl.filter((q) => q.type === type).map((q, i) => SP.build(q, C, M.rng.make('sq' + i), now, freq));
    assert.ok(items.length >= (type === 'scene-person' ? 600 : 300), type + ' ' + items.length);
    const most = score(items, (o, q, it) => argmax(it.optionIds, (x) => freq[type][x] || 0));
    assert.ok(most <= chance + 0.06, type + ' most common ' + most.toFixed(3));
    for (const k in POS) { const v = score(items, POS[k]); assert.ok(Math.abs(v - chance) < 0.04, type + ' ' + k + ' ' + v.toFixed(3)); }
  }
});

test('memory responder: a question once answered never counts as first-ask again, so remembering answers cannot lift the probe', () => {
  const s = know(blank(), 250, T0, { stage: 2, meet: true });
  C.stories.slice(0, 6).forEach((st, i) => S.noteRead(s, st, { seen: 9, done: true }, T0 + i * DAY));
  const now = T0 + 20 * DAY, pl = SP.pool(s, C, now).slice(0, 100);
  pl.forEach((q, i) => { SP.noteAnswer(s, Object.assign({ options: [1, 2, 3, 4] }, q), { correct: true, at: now + i }, now, 0); });
  pl.forEach((q) => assert.equal(SP.firstAskable(s, q), false));
  // a responder that remembers every answer it was shown scores 1.0 on repeats, and none of those rows is first-ask
  pl.forEach((q, i) => SP.noteAnswer(s, Object.assign({ options: [1, 2, 3, 4] }, q), { correct: true, at: now + DAY + i }, now + DAY, 0));
  const r = SP.firstAsk(s);
  assert.equal(r.n, pl.length, 'only the first answers are first-ask');
  assert.equal(r.repeat.n, pl.length);
});

// Review I12: the place of a word's first scene must not be guessable from the word. Independent predictors, written
// here without the sparks code and fitted on the content's anchor scenes with the word itself left out, pick among the
// options the app builds for every scene-place question a player who met all 1,500 words could get; each stays within
// chance + 0.10. Naive Bayes on gloss words + part of speech (+ semantic set), the set's place prior, the overall place
// frequency, and nearest neighbours on shared gloss words.
test('scene-place: independent place predictors stay within chance + 0.10 (review I12)', () => {
  const sent = {}; C.sents.forEach((x) => { sent[x.id] = x; });
  const anchor = {}; C.words.forEach((w) => { const x = sent[(w.sents || [])[0]]; if (x && x.place) anchor[w.id] = x.place; });
  const STOPW = new Set(['the', 'and', 'for', 'with', 'one', 'not', 'are', 'was', 'that', 'this']);
  const toks = (w) => Array.from(new Set(((w.gloss || []).join(' ').toLowerCase().match(/[a-z]{3,}/g) || []).filter((t) => !STOPW.has(t))));
  function nb(useSet) {
    const pc = {}, fc = {}, feats = {};
    C.words.forEach((w) => { const p = anchor[w.id]; if (!p) return; const f = toks(w).map((t) => 'g:' + t).concat(['p:' + w.pos]).concat(useSet ? ['s:' + w.set] : []); feats[w.id] = f; pc[p] = (pc[p] || 0) + 1; f.forEach((x) => { fc[x] = fc[x] || {}; fc[x][p] = (fc[x][p] || 0) + 1; }); });
    return (w, p) => { const own = anchor[w.id] === p ? 1 : 0, n = (pc[p] || 0) - own; let v = Math.log(n + 1); for (const x of feats[w.id]) v += Math.log((((fc[x] || {})[p] || 0) - own + 1) / (n + 2)); return v; };
  }
  const setc = {}, gc = {};
  C.words.forEach((w) => { const p = anchor[w.id]; if (!p) return; setc[w.set] = setc[w.set] || {}; setc[w.set][p] = (setc[w.set][p] || 0) + 1; gc[p] = (gc[p] || 0) + 1; });
  const tk = {}; C.words.forEach((w) => { tk[w.id] = toks(w); });
  const predictors = {
    'NB gloss+pos': nb(false), 'NB gloss+pos+set': nb(true),
    'set prior': (w, p) => ((setc[w.set] || {})[p] || 0) - (anchor[w.id] === p ? 1 : 0),
    'place frequency': (w, p) => (gc[p] || 0) - (anchor[w.id] === p ? 1 : 0),
    'kNN gloss (k=5)': (w, p) => { const mine = new Set(tk[w.id]); return C.words.filter((x) => x.id !== w.id && anchor[x.id]).map((x) => [x, tk[x.id].filter((t) => mine.has(t)).length + (x.set === w.set ? 0.5 : 0)]).sort((a, b) => b[1] - a[1] || (a[0].id < b[0].id ? -1 : 1)).slice(0, 5).filter((x) => anchor[x[0].id] === p).length; }
  };
  const now = T0 + 30 * DAY, st = know(blank(), C.words.length, T0, { stage: 5, meet: true });
  const qs = SP.pool(st, C, now).filter((q) => q.type === 'scene-place');
  const built = qs.map((q, i) => SP.build(q, C, M.rng.make('i12-' + i), now, {}));
  assert.ok(qs.length >= 0.35 * Object.keys(anchor).length, 'scene-place questions stay plentiful: ' + qs.length);
  const rows = [];
  for (const name in predictors) {
    const f = predictors[name];
    let hit = 0;
    qs.forEach((q, i) => { const t = built[i], v = t.optionIds.map((p) => f(q.word, p)), m = Math.max.apply(null, v), tied = v.filter((x) => x === m).length; if (v[t.answerIdx] === m) hit += 1 / tied; });
    const acc = hit / qs.length;
    rows.push(name + ' ' + acc.toFixed(3));
    assert.ok(acc <= chance + 0.1, name + ' ' + acc.toFixed(3));
  }
  console.log('  [shortcuts] scene-place (' + qs.length + ' questions from ' + Object.keys(anchor).length + ' words): ' + rows.join(', '));
});

test('scene-place: for every option set the answer is equally likely under the engine\'s own place model', () => {
  const now = T0 + 30 * DAY, st = know(blank(), 400, T0, { stage: 5, meet: true });
  const qs = SP.pool(st, C, now).filter((q) => q.type === 'scene-place').slice(0, 60);
  const tri = (a) => { const o = []; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) for (let k = j + 1; k < a.length; k++) o.push([a[i], a[j], a[k]]); return o; };
  for (const q of qs) {
    const d = SP.placeDist(C, q.word.id), places = Object.keys(d), opts = SP.placeOptions(C, q.word.id, q.answer, q.qid);
    assert.ok(opts && opts[0] === q.answer && new Set(opts).size === 4);
    const e3 = (ex) => tri(places.filter((p) => p !== ex)).reduce((s, t) => s + d[t[0]] * d[t[1]] * d[t[2]], 0), max = Math.max.apply(null, places.map(e3));
    // P(answer = o and these options) = P(o) × e3(¬o)/max × prod(others)/e3(¬o): the same for each o
    const v = opts.map((o) => d[o] * (e3(o) / max) * opts.filter((x) => x !== o).reduce((s, x) => s * d[x], 1) / e3(o));
    v.forEach((x) => assert.ok(v[0] > 0 && Math.abs(x - v[0]) <= 1e-9 * v[0], 'equal joint probabilities ' + v));
  }
});

// Held-out responder (written after the others passed): for scene-place, guess the place where the word shows up most in
// its other sentences (a "topical place" heuristic). The anchor scene is chosen apart from those, so it must not help.
test('held-out: topical-place responder on scene-place questions', () => {
  const now = T0 + 30 * DAY, s = know(blank(), 750, T0, { stage: 5, meet: true });
  const sent = {}; C.sents.forEach((x) => { sent[x.id] = x; });
  const pl = SP.pool(s, C, now).filter((q) => q.type === 'scene-place');
  const freq = { 'scene-place': {} }; pl.forEach((q) => { freq['scene-place'][q.answer] = (freq['scene-place'][q.answer] || 0) + 1; });
  const items = pl.map((q, i) => Object.assign(SP.build(q, C, M.rng.make('h' + i), now, freq), { w: q.word }));
  const v = score(items, (o, q, it) => { const c = {}; (it.w.sents || []).slice(1).forEach((id) => { const x = sent[id]; if (x) c[x.place] = (c[x.place] || 0) + 1; }); return argmax(it.optionIds, (x) => c[x] || 0); });
  assert.ok(v <= chance + 0.06, 'topical place ' + v.toFixed(3));
});
