// Flow engine: pools only from secure items, rounds (3 untimed, blocked, mixed with 60-80% switches), independent solvers, shortcut responders, the clock.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/facets.js', 'src/engine/match.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/plan.js', 'src/engine/flow.js']) load(f);
for (const f of ['meta', 'kana', 'words', 'kanji', 'sents', 'world', 'pseudo', 'audio-index', 'forms', 'grammar']) load('src/content/' + f + '.js');
const C = M.content, F = M.flow;
const rec = (S, reps) => ({ fsrs: { S: S || 6, D: 5, last: 0, reps: reps || 4, lapses: 0 } });
function state(o) {
  o = o || {}; const st = { items: {}, profile: {}, log: [] };
  C.kana.forEach((k) => { if (k.kind !== 'small') st.items[k.id + '#kana'] = rec(5); });
  C.words.slice(0, o.words || 200).forEach((w) => { st.items[w.id + '#mean'] = rec(8); });
  return st;
}
const wById = {}; C.words.forEach((w) => { wById[w.id] = w; }); const sById = {}; C.sents.forEach((s) => { sById[s.id] = s; });

test('pools need secure items: a fresh player has none; secure kana, words and sentences open the three domains', () => {
  assert.deepEqual(F.available({ items: {}, profile: {} }, C), []);
  const young = state(); Object.keys(young.items).forEach((k) => { young.items[k].fsrs.S = 1; });
  assert.deepEqual(F.available(young, C), []);
  const st = state(); assert.deepEqual(F.available(st, C), ['kana', 'form']); // particles open with three families of taught particles
  assert.deepEqual(F.available(laterState(), C), ['kana', 'form', 'particle']);
  const half = state(); C.kana.forEach((k) => { delete half.items[k.id + '#kana']; });
  assert.ok(F.available(half, C).indexOf('kana') < 0);
});
test('forms open with their grammar point once grammar records exist; fallback set before that', () => {
  const st = state(); assert.equal(F.formOpen(st, 'masu'), true); assert.equal(F.formOpen(st, 'teiru'), false);
  st.items['g:29#form'] = rec(3); st.items['g:09#form'] = rec(3);
  assert.equal(F.formOpen(st, 'teiru'), true); assert.equal(F.formOpen(st, 'tai'), false); assert.equal(F.formOpen(st, 'masu'), true); assert.equal(F.formOpen(st, 'nai'), false);
});

test('siblingSeq: blocked run of one sibling, then 2-4 siblings with 60-80% switches overall (many seeds)', () => {
  let sw = 0, n = 0, ks = {};
  for (let i = 0; i < 2000; i++) {
    const { seq, mix } = F.siblingSeq(M.rng.make('sq' + i), ['a', 'b', 'c', 'd', 'e'], 5, 11);
    assert.ok(seq.slice(0, 5).every((x) => x === seq[0])); assert.ok(mix.length >= 2 && mix.length <= 4); ks[mix.length] = 1;
    assert.ok(seq.slice(5).every((x) => mix.indexOf(x) >= 0));
    for (let j = 5; j < seq.length; j++) { n++; if (seq[j] !== (j === 5 ? seq[0] : seq[j - 1])) sw++; }
  }
  assert.ok(sw / n > 0.55 && sw / n < 0.85, 'switch share ' + sw / n); assert.deepEqual(Object.keys(ks).sort(), ['2', '3', '4']);
});

function laterState() { const st = state(); C.grammar.forEach((g) => { st.items[g.id + '#form'] = rec(5); }); return st; }
function genRounds(domain, n, st) {
  const out = []; st = st || (domain === 'particle' ? laterState() : state());
  for (let i = 0; i < n; i++) { const r = F.round(M.rng.make(domain + i), st, C, domain); if (r) out.push(r); }
  return out;
}
test('kana rounds: exactly one option has the shown kana\'s sound, options differ in sound, only secure kana, phases in order', () => {
  const rs = genRounds('kana', 1500), kById = {}; C.kana.forEach((k) => { kById[k.id] = k; });
  assert.ok(rs.length > 1400);
  for (const r of rs) {
    assert.deepEqual(r.trials.map((t) => t.phase).filter((p, i, a) => a.indexOf(p) === i), ['warm', 'block', 'mix']);
    assert.equal(r.trials.filter((t) => t.phase === 'warm').length, 3);
    for (const t of r.trials) {
      const k = kById[t.itemId], hits = t.optionIds.filter((id) => kById[id].audio === k.audio);
      assert.equal(hits.length, 1); assert.equal(t.options[t.answerIdx], k.romaji); assert.equal(new Set(t.options).size, 4);
      assert.equal(t.optionIds[t.answerIdx], t.itemId);
    }
  }
});
test('form rounds: the right option is the content form of that verb or adjective; the three foils are other forms of the same word; the label names a function, never an ending', () => {
  const rs = genRounds('form', 1500); assert.ok(rs.length > 1400);
  let n = 0;
  for (const r of rs) for (const t of r.trials) {
    n++; const f = C.forms[t.itemId], w = wById[t.itemId];
    const rights = t.options.filter((o) => o === f[t.cue.form].kana); assert.equal(rights.length, 1); assert.equal(t.options[t.answerIdx], f[t.cue.form].kana);
    t.options.forEach((o) => assert.ok(Object.keys(f).some((k) => f[k].kana === o), 'foil is a form of the same word')); assert.ok(!/[〜ぁ-ん]/.test(F.FORM_NAME[t.cue.form]), 'the label names a function, never an ending'); assert.equal(new Set(t.options).size, 4);
    assert.equal(F.posClass(w), F.posClass(wById[r.trials[0].itemId]));
    assert.ok(F.FORM_NAME[t.cue.form]);
  }
  assert.ok(n > 20000);
});
test('particle rounds: the answer is the sentence\'s own tagged particle; foils never conflict with it or each other; one sentence once per round', () => {
  const rs = genRounds('particle', 1500); assert.ok(rs.length > 1300);
  for (const r of rs) {
    const seen = new Set();
    for (const t of r.trials) {
      const s = sById[t.sent], part = s.parts[t.blank]; assert.equal(part.t, t.answer); assert.ok(part.g);
      assert.equal(t.options.filter((o) => o === part.t).length, 1); assert.equal(t.options[t.answerIdx], part.t); assert.equal(new Set(t.options).size, 4);
      t.options.forEach((a) => t.options.forEach((b) => { if (a !== b) assert.ok((F.CONFLICT[a] || []).indexOf(b) < 0, a + ' with ' + b); }));
      (part.alt || []).forEach((a) => assert.ok(t.options.indexOf(a) < 0, 'alt ' + a + ' offered as a wrong option'));
      assert.ok(!seen.has(t.sent)); seen.add(t.sent);
    }
  }
});
test('shortcut responders per domain: middle slot, most frequent past answer, longest option, "most similar to the others" stay near chance', () => {
  for (const d of ['kana', 'form', 'particle']) {
    const rs = genRounds(d, 700), r = { slot: 0, freq: 0, longest: 0, central: 0, n: 0, slots: [0, 0, 0, 0] };
    const lev = M.match.lev;
    for (const rd of rs) {
      const past = {};
      for (const t of rd.trials) {
        r.n++; r.slots[t.answerIdx]++;
        if (t.answerIdx === 1) r.slot++;                                            // always the second button
        const c = t.options.map((o) => past[o] || 0), mx = Math.max.apply(null, c);
        if (mx > 0) { const best = c.map((x, i) => (x === mx ? i : -1)).filter((i) => i >= 0); r.freq += best.includes(t.answerIdx) ? 1 / best.length : 0; r.fn = (r.fn || 0) + 1; }
        past[t.options[t.answerIdx]] = (past[t.options[t.answerIdx]] || 0) + 1;
        const len = t.options.map((o) => Array.from(o).length), ml = Math.max.apply(null, len), cl = len.map((x, i) => (x === ml ? i : -1)).filter((i) => i >= 0);
        r.longest += cl.includes(t.answerIdx) ? 1 / cl.length : 0;
        const dist = t.options.map((o, i) => t.options.reduce((a, p, j) => a + (i === j ? 0 : lev(o, p)), 0)), md = Math.min.apply(null, dist), cd = dist.map((x, i) => (x === md ? i : -1)).filter((i) => i >= 0);
        r.central += cd.includes(t.answerIdx) ? 1 / cd.length : 0;
      }
    }
    const f = (x) => x / r.n;
    assert.ok(Math.abs(f(r.slot) - 0.25) < 0.04, d + ' slot ' + f(r.slot));
    assert.ok(Math.abs((r.freq + 0.25 * (r.n - r.fn)) / r.n - 0.25) < 0.03, d + ' frequency responder overall ' + (r.freq + 0.25 * (r.n - r.fn)) / r.n);
    assert.ok(Math.abs(f(r.longest) - 0.25) < 0.1, d + ' longest ' + f(r.longest));
    assert.ok(f(r.central) < 0.4, d + ' central ' + f(r.central));
    r.slots.forEach((x) => assert.ok(Math.abs(x / r.n - 0.25) < 0.04, d + ' slots ' + r.slots));
  }
});

test('clock: none below 85% over the last 8 answers, then the player\'s own median times the multiplier; tighter after a good window, looser after a bad one', () => {
  const ds = { n: 0, win: [], rts: [], mult: 2, rounds: 0, upd: 0 };
  assert.equal(F.deadline(ds, [1200, 1300, 1400]), null);
  for (let i = 0; i < 8; i++) F.note(ds, i % 2 === 0, 1500, false, 1);
  assert.equal(F.deadline(ds, []), null);                                 // 50%
  const d2 = { n: 0, win: [], rts: [], mult: 2, rounds: 0, upd: 0 }; for (let i = 0; i < 8; i++) F.note(d2, true, 1000 + i * 100, false, 1);
  assert.equal(F.deadline(d2, []), 2700);                                  // median of 1000..1700 is 1350, x 2
});

function runSeg(st, seed, ok, rt) {
  const seg = M.plan.segments.flow.create({ state: st, content: C, rng: M.rng.make(seed), mode: 'guided' }, 120000), out = [];
  for (let i = 0, t; (t = seg.next(0, i)) && i < 60; i++) { t.id = 'f-' + i; out.push(t); seg.record({ id: t.id, correct: ok(t, i), rtMs: rt(t, i), at: 1000 + i }); }
  return { seg, out };
}
test('segment: 3 untimed warm-ups, the clock only after a full window at 85%+, never while accuracy is low; domain with fewest rounds first', () => {
  assert.ok(M.plan.segments.flow && M.plan.segments.flow.eligible({ state: state(), content: C }) === 1 && M.plan.segments.flow.eligible({ state: { items: {}, profile: {} }, content: C }) === 0);
  const good = runSeg(state(), 'g1', () => true, () => 1200);
  assert.ok(good.out.length >= 8 + 3); good.out.slice(0, 3).forEach((t) => assert.equal(t.deadline, null));
  const timed = good.out.filter((t) => t.deadline); assert.ok(timed.length > 0 && timed.every((t) => t.deadline === 2400 || t.deadline > 900)); assert.equal(good.out[8].deadline == null, false);
  const bad = runSeg(state(), 'g2', (t, i) => i % 2 === 0, () => 1200); assert.ok(bad.out.every((t) => !t.deadline));
  assert.ok(/no clock: accuracy comes first/.test(bad.seg.summary().lines[0]));
  const st = state(), a = runSeg(st, 'g3', () => true, () => 1000), b = runSeg(st, 'g4', () => true, () => 1000);
  assert.notEqual(a.seg._domain, b.seg._domain); assert.equal(st.profile.flow.d[a.seg._domain].rounds, 1);
  assert.ok(good.seg.summary().lines.some((l) => /inside the clock/.test(l)));
});
test('segment: a good timed window tightens the clock and says why; a poor one loosens it', () => {
  const st = state(); let ev = [];
  for (let r = 0; r < 4; r++) { const g = runSeg(st, 'tt' + r, () => true, () => 1000); ev = ev.concat(g.seg.summary().lines.filter((l) => /^Changed/.test(l))); }
  assert.ok(ev.some((l) => /tighter clock/.test(l)), JSON.stringify(ev));
  const ds = { n: 8, win: [1, 1, 0, 0, 1, 0, 0, 0], rts: [1000], mult: 1.5, rounds: 1, upd: 0 }; const e = M.flow.note(ds, false, 1000, true, 1); ds.n = 15;
  const e2 = M.flow.note(ds, false, 1000, true, 1); assert.ok(e2 && e2.dir === -1 && ds.mult > 1.5);
});
