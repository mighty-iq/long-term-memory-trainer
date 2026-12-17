// Overheard lines (exercise wfw-over; src/engine/wfw-over.js and the 'wfw' segment): a moment to listen between two steps
// once a few lines are met and only with clips, at most one every few days; days later an unannounced ask, scored once;
// never in the first round or a welcome-back round; measurement rows; the pool shares no practice line. Counts come from
// the content and the params.
load('src/core/util.js');
load('src/core/rng.js');
load('src/engine/fsrs.js');
load('src/engine/plan.js');
load('src/content/wfw-lex.js');
load('src/engine/wfw-score.js');
load('src/content/wfw-lines.js');
load('src/content/words.js');
load('src/content/sents.js');
load('src/content/stories.js');
load('src/engine/wfw.js');
load('src/engine/wfw-quick.js');
load('src/engine/wfw-over.js');
load('src/engine/wfw-seg.js');
const W = M.wfw, SEG = M.wfwSeg, OV = M.wfwOver, C = M.content, DAY = 86400000;
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
function withClips(fn) {
  const ix = W.index(C), lines = {};
  ix.lines.concat(ix.over, ...ix.pieces.map((p) => p.lines)).forEach((p) => { lines[p.local] = ['v2']; });
  C.wfwAudio = { voices: { f: ['v2'], m: ['v9'] }, lines };
  try { return fn(); } finally { delete C.wfwAudio; }
}
function play(st, now, share, ctx) {
  const seg = SEG.createSegment(Object.assign({ state: st, content: C, rng: M.rng.make('o/' + now), now, tz: 0 }, ctx || {}), 300000);
  const out = [];
  let ms = 0, k = 0;
  for (let g = 0; g < 80; g++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 'o' + now + '-' + (++k);
    if (t.ex === 'wfw') { const n = (t.passage || W.passage(C, t.pid)).toks.length; t.out = { mode: t.force || 'type', cue: t.cue, first: { share: 1, exact: n, total: n, extra: 0 }, hints: 0, ctx: t.frame.listener }; }
    if (t.ex === 'wfw-over' && t.step === 'hear') t.out = { heard: true };
    if (t.ex === 'wfw-over' && t.step === 'ask') t.out = { first: { share, exact: Math.round(share * t.passage.toks.length), total: t.passage.toks.length, extra: 0, mk: 1, mo: 2 } };
    seg.record({ id: t.id, at: now + ms + 1000, correct: true });
    out.push(t);
    ms += 30000;
  }
  out.seg = seg;
  return out;
}

test('pool: every overheard line parses, has a speaker, a place and a topic, and repeats no practice line', () => {
  const ix = W.index(C);
  assert.equal(ix.over.length, C.wfw.over.length);
  const practice = new Set(ix.lines.concat(...ix.pieces.map((p) => p.lines)).map((p) => p.text));
  ix.over.forEach((p) => {
    assert.ok(p.who && C.wfw.cast[p.who] && p.place && C.wfw.places[p.place] && p.cue, p.id);
    assert.ok(p.units.length >= 2 && p.nWords >= 5 && p.nWords <= 12, p.id);
    assert.ok(!practice.has(p.text), p.id);
    assert.ok(!ix.lines.some((q) => q.id === p.id), 'never dealt as a practice line');
  });
});

test('moments and asks: heard in passing once lines are met, asked once days later, scored once', () => withClips(() => {
  const st = fresh(), heardOn = {}, askedOn = {};
  for (let d = 0; d < 30; d++) {
    const tr = play(st, T0 + d * DAY, 0.5);
    tr.forEach((t, i) => {
      if (t.ex !== 'wfw-over') return;
      assert.ok(i >= 1, 'never the first step of a round');
      if (t.step === 'hear') { heardOn[t.pid] = d; assert.ok(/^en:o\d+$/.test(t.audio), t.audio); }
      if (t.step === 'ask') { askedOn[t.pid] = d; assert.ok(!(t.pid in askedOn) || askedOn[t.pid] === d); assert.equal(t.force, 'type'); }
    });
    if (d === 0) assert.ok(!tr.some((t) => t.ex === 'wfw-over'), 'not in the very first round');
  }
  const o = OV.store(W.prof(st)), heard = Object.keys(o.h), asked = Object.keys(o.a);
  assert.ok(heard.length >= 3, 'some lines heard: ' + heard.length);
  assert.ok(asked.length >= 2, 'some asked: ' + asked.length);
  const days = Object.keys(heardOn).map((id) => heardOn[id]).sort((a, b) => a - b);
  for (let i = 1; i < days.length; i++) assert.ok(days[i] - days[i - 1] >= OV.params.everyDays, 'one moment every few days');
  asked.forEach((id) => {
    const gap = (o.a[id][0] - o.h[id]) / DAY;
    assert.ok(gap >= OV.params.askMinDays && gap <= OV.params.askMaxDays + 1, id + ' asked after ' + gap + ' days');
    assert.equal(o.a[id][1], 50);
  });
  assert.equal(OV.asked(W.prof(st), asked[0], T0 + 40 * DAY, 1), false, 'a second ask changes nothing');
  // measurement rows
  const md = W.measureData(st, T0 + 40 * DAY, { content: C });
  assert.equal(md.over.length, heard.length);
  md.over.filter((r) => r.asked).forEach((r) => { assert.equal(r.ok, 0.5); assert.ok(r.gap >= OV.params.askMinDays); });
  // no Word for word record or schedule for overheard lines
  assert.ok(!Object.keys(st.items).some((k) => /wfw\/o\d+/.test(k)));
}));

test('no clips, no moments; never in a welcome-back round', () => {
  const st = fresh();
  for (let d = 0; d < 12; d++) play(st, T0 + d * DAY, 1);
  assert.equal(Object.keys(OV.store(W.prof(st)).h).length, 0, 'without clips nothing is heard');
  withClips(() => {
    const st2 = fresh();
    for (let d = 0; d < 6; d++) play(st2, T0 + d * DAY, 1);
    const tr = play(st2, T0 + 30 * DAY, 1, { away: 24 });
    assert.ok(tr.seg.welcome && !tr.some((t) => t.ex === 'wfw-over'));
  });
});
