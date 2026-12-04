// Ear engine: identify trials solved independently from the pair data, shortcut responders near chance, adaptation with stated reasons, segment flow.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/plan.js', 'src/engine/ear.js']) load(f);
for (const f of ['audio-index', 'ear']) load('src/content/' + f + '.js');
const C = M.content, E = M.ear, has = (k) => !!C.audioIndex[k];
const pairById = {}; C.ear.forEach((e) => { pairById[e.id] = e; });
const label = (type, m) => (type === 'pitch' ? m.en : m.kana);

test('identify: independent solver over 10,000 seeds (heard member by the clip key, other member is the foil)', () => {
  let n = 0;
  for (let i = 0; i < 10000; i++) {
    const rng = M.rng.make('ea' + i), ep = E.prof({ profile: {} }); ep.level = i % 4;
    const by = E.pairs(C, has, 1), t = E.identify(rng, ep, by, has, { type: E.TYPES[i % 4] });
    assert.ok(t, 'trial ' + i); const e = pairById[t.pairId];
    const heard = [e.a, e.b].find((m) => m.audio === t.audio), other = heard === e.a ? e.b : e.a;
    assert.ok(heard); assert.equal(t.options.length, 2); assert.notEqual(t.options[0], t.options[1]);
    assert.equal(t.options[t.answerIdx], label(e.type, heard)); assert.equal(t.options[1 - t.answerIdx], label(e.type, other));
    assert.ok(has(t.key), 'clip exists ' + t.key); if (e.type === 'pitch') assert.equal(t.rate, 1);
    n++;
  }
  assert.equal(n, 10000);
});
test('shortcut responders sit near chance: always slot 0, always the longer label, always the member played first in the data', () => {
  const hit = { slot: 0, long: 0, first: 0 }; const N = 8000;
  for (let i = 0; i < N; i++) {
    const rng = M.rng.make('sh' + i), ep = E.prof({ profile: {} }), by = E.pairs(C, has, 1);
    const t = E.identify(rng, ep, by, has, { type: i % 3 ? E.TYPES[i % 3] : 'long' });
    if (t.answerIdx === 0) hit.slot++;
    if (t.type !== 'pitch') { const L = t.options[0].length === t.options[1].length ? 0 : (t.options[0].length > t.options[1].length ? 0 : 1); if (t.options[0].length !== t.options[1].length && t.answerIdx === L) hit.long++; }
    if (t.plays === 'a') hit.first++;
  }
  assert.ok(Math.abs(hit.slot / N - 0.5) < 0.03, 'slot ' + hit.slot / N);
  assert.ok(Math.abs(hit.first / N - 0.5) < 0.03, 'first ' + hit.first / N);
});
test('longer-label cue is not a shortcut: long and sokuon members of a pair differ in length, so test both orientations occur', () => {
  let longer = 0, tot = 0;
  for (let i = 0; i < 4000; i++) {
    const rng = M.rng.make('lg' + i), ep = E.prof({ profile: {} }), by = E.pairs(C, has, 1), t = E.identify(rng, ep, by, has, { type: 'long' });
    if (t.options[0].length === t.options[1].length) continue; tot++;
    const ans = t.options[t.answerIdx].length, oth = t.options[1 - t.answerIdx].length; if (ans > oth) longer++;
  }
  assert.ok(tot > 1000 && Math.abs(longer / tot - 0.5) < 0.05, 'answer is the longer label ' + longer / tot);
});
test('types open in order: long first, then small っ, ん, pitch as answers accumulate', () => {
  const ep = E.prof({ profile: {} }), by = E.pairs(C, has, 1);
  assert.deepEqual(E.openTypes(ep, by), ['long']);
  ep.types.long = { n: 7, win: [] }; assert.deepEqual(E.openTypes(ep, by), ['long', 'sokuon']);
  ep.types.sokuon = { n: 6, win: [] }; assert.deepEqual(E.openTypes(ep, by), ['long', 'sokuon', 'n']);
  ep.types.n = { n: 8, win: [] }; assert.deepEqual(E.openTypes(ep, by), ['long', 'sokuon', 'n', 'pitch']);
});
test('the weakest contrast is picked most often', () => {
  const ep = E.prof({ profile: {} }); ep.types.long = { n: 20, win: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }; ep.types.sokuon = { n: 20, win: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0] };
  const c = { long: 0, sokuon: 0 }; for (let i = 0; i < 4000; i++) c[E.pickType(M.rng.make('pk' + i), ep, ['long', 'sokuon'])]++;
  assert.ok(c.sokuon > 2 * c.long, JSON.stringify(c));
});
test('adapt: level rises above 85% and falls below 65%, each with a stated reason; a window must fill first', () => {
  const ep = E.prof({ profile: {} }); let ev = null;
  for (let i = 0; i < 9; i++) assert.equal(E.adapt(ep, 'long', true), null);
  ev = E.adapt(ep, 'long', true); assert.ok(ev && ev.dir === 1 && ep.level === 1 && /above 85%/.test(ev.reason));
  for (let i = 0; i < 10; i++) ev = E.adapt(ep, 'long', i % 2 === 0) || ev;
  assert.equal(ep.level, 0); assert.ok(/below 65%/.test(ep.ev[ep.ev.length - 1].reason));
  assert.equal(E.adapt({ level: 0, win: new Array(9).fill(0), types: {}, n: 0, ev: [], say: { n: 0, ok: 0 }, seen: {} }, 'long', false), null); // floor: nothing below 0
});
test('level 0 plays slow clips only; fast is never used for pitch', () => {
  const by = E.pairs(C, has, 1); let slow = 0;
  for (let i = 0; i < 1000; i++) { const ep = E.prof({ profile: {} }); ep.level = 0; const t = E.identify(M.rng.make('v' + i), ep, by, has, { type: 'long' }); if (t.variant === 'slow') slow++; assert.ok(['slow', 'norm'].indexOf(t.variant) >= 0); }
  assert.ok(slow > 900);
  for (let i = 0; i < 1000; i++) { const ep = E.prof({ profile: {} }); ep.level = 3; const t = E.identify(M.rng.make('p' + i), ep, by, has, { type: 'pitch' }); assert.notEqual(t.variant, 'fast'); }
});
test('segment: registered, trials tagged, a say step follows a miss, a pair appears at most twice, summary lines', () => {
  assert.ok(M.plan.segments.ear);
  const st = { items: {}, profile: {}, log: [] }, seg = M.plan.segments.ear.create({ state: st, content: C, rng: M.rng.make('seg'), has, known: { words: 0 } }, 120000);
  const seen = {}; let t, n = 0, miss = true, sawSay = false;
  while ((t = seg.next(0, 0)) && n < 60) {
    t.id = 'e' + (++n);
    if (t.ea === 'say') { sawSay = true; assert.ok(t.skipFeedback); seg.record({ id: t.id, correct: true }); continue; }
    seen[t.pairId] = (seen[t.pairId] || 0) + 1; assert.ok(seen[t.pairId] <= 2);
    seg.record({ id: t.id, correct: !miss }); miss = false;
    if (n === 1) { const nx = seg.next(0, 0); assert.equal(nx.ea, 'say'); nx.id = 'e' + (++n); seg.record({ id: nx.id, correct: false }); }
  }
  assert.ok(sawSay || n > 0); assert.ok(n >= 8);
  const s = seg.summary(); assert.ok(s.n > 0 && s.lines.length >= 1);
});
test('ineligible when the contrast clips are missing; ineligible in a fixed (Cup) scope', () => {
  const ctx = { state: { items: {}, profile: {} }, content: C, has: () => false, known: { words: 0 } };
  assert.equal(M.plan.segments.ear.eligible(ctx), 0);
  assert.equal(M.plan.segments.ear.eligible(Object.assign({}, ctx, { has }) ), 1);
  assert.equal(M.plan.segments.ear.eligible(Object.assign({}, ctx, { has, fixed: true })), 0);
});
