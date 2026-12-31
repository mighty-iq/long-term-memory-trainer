// Overheard lines (exercise wfw-over; src/engine/wfw-over.js and the rehearsal, wfw-round.js): a moment to listen after the
// last call once a few lines are met and only with clips, at most one every few days; days later an unannounced ask, scored
// once; never in the first round or a welcome-back round; measurement rows; the pool shares no practice line. Counts come
// from the content and the params.
load('tests/sim/rehearsal-player.js');
M.wfwPlayer.FILES.forEach((f) => load(f)); readJSON('src/manifest.d/packs21.json').content.forEach((f) => load(f));
const W = M.wfw, OV = M.wfwOver, C = M.content, DAY = 86400000, MIN = 60000;
const T0 = Date.UTC(2027, 0, 4, 9, 0, 0);
function withClips(fn) {
  const ix = W.index(C), lines = {};
  ix.lines.concat(ix.over, ...ix.pieces.map((p) => p.lines)).forEach((p) => { lines[p.local] = ['v2']; });
  C.wfwAudio = { voices: { f: ['v2'], m: ['v9'] }, lines };
  try { return fn(); } finally { delete C.wfwAudio; }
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

test('moments and asks: heard after the last call once lines are met, asked once days later, scored once', () => withClips(() => {
  let heardAll = 0, askedAll = 0;
  for (const seed of ['ov1', 'ov2']) {
    const p = M.wfwPlayer.make({ seed, id: seed }), st = p.st, heardOn = {}, askedOn = {};
    for (let d = 0; d < 40; d++) {
      const tr = p.round(T0 + d * DAY + (d * 37 % 90) * MIN);
      tr.forEach((t, i) => {
        if (t.ex !== 'wfw-over') return;
        assert.ok(i >= 1, 'never the first step of a round');
        if (t.step === 'hear') { heardOn[t.pid] = d; assert.ok(/^en:o\d+$/.test(t.audio), t.audio); assert.ok(!tr.slice(i).some((x) => x.step === 'last' || x.step === 'look'), 'after the last call'); }
        if (t.step === 'ask') { assert.ok(!(t.pid in askedOn), 'asked once'); askedOn[t.pid] = d; assert.equal(t.force, 'type'); }
      });
      if (d === 0) assert.ok(!tr.some((t) => t.ex === 'wfw-over'), 'not in the very first round');
    }
    const o = OV.store(W.prof(st)), heard = Object.keys(o.h), asked = Object.keys(o.a); heardAll += heard.length; askedAll += asked.length;
    const days = Object.keys(heardOn).map((id) => heardOn[id]).sort((a, b) => a - b); for (let i = 1; i < days.length; i++) assert.ok(days[i] - days[i - 1] >= OV.params.everyDays - 1, 'one moment every few days');
    asked.forEach((id) => { const gap = (o.a[id][0] - o.h[id]) / DAY; assert.ok(gap >= OV.params.askMinDays && gap <= OV.params.askMaxDays + 1, id + ' asked after ' + gap + ' days'); assert.equal(o.a[id][1], 50); });
    if (asked.length) assert.equal(OV.asked(W.prof(st), asked[0], T0 + 40 * DAY, 1), false, 'a second ask changes nothing');
    const md = W.measureData(st, T0 + 40 * DAY, { content: C }); assert.equal(md.over.length, heard.length); md.over.filter((r) => r.asked).forEach((r) => { assert.equal(r.ok, 0.5); assert.ok(r.gap >= OV.params.askMinDays); });
    assert.ok(!Object.keys(st.items).some((k) => /wfw\/o\d+/.test(k)), 'no record, no schedule');
  }
  assert.ok(heardAll >= 6 && askedAll >= 4, 'heard ' + heardAll + ', asked ' + askedAll);
}));

test('no clips, no moments; never in a welcome-back round', () => {
  const p = M.wfwPlayer.make({ seed: 'ov3' }); for (let d = 0; d < 12; d++) p.round(T0 + d * DAY);
  assert.equal(Object.keys(OV.store(W.prof(p.st)).h).length, 0, 'without clips nothing is heard');
  withClips(() => { const q = M.wfwPlayer.make({ seed: 'ov4' }); for (let d = 0; d < 6; d++) q.round(T0 + d * DAY); const tr = q.round(T0 + 30 * DAY, { away: 24 }); assert.ok(/Welcome back/.test(tr[0].note.label)); assert.ok(!tr.some((t) => t.ex === 'wfw-over')); });
});

test('only the first ask says that it was heard in passing; a line without a clip is never heard', () => {
  load('src/ex/wfw/parts.js'); load('src/ex/wfw/copy.js');
  const T = M.exWfwCopy, first = { exact: 3, total: 6, share: 0.5 };
  assert.ok(/without/.test(T.overReact(first, false, true).text), 'first ask');
  assert.ok(!/without/.test(T.overReact(first, false, false).text) && !/without/.test(T.overReact(null, true, false).text), 'later asks');
  assert.ok(/surprise/i.test(T.overAsk({ first: true, frame: {}, ago: 3 })) && !/surprise/i.test(T.overAsk({ first: false, frame: {}, ago: 3 })));
  load('src/audio/wfw-index.js'); // the English clips' index (the packs themselves are not needed here)
  const ix = W.index(C), e116 = ix.lines.find((p) => p.local === 'e116'), e101 = ix.lines.find((p) => p.local === 'e101');
  assert.deepEqual([M.wfwRound.clipOf(e116), M.wfwRound.clipOf(e101)], [null, 'en:e101']); assert.equal(W.enAudio(e116), null); assert.equal(W.enAudio(e101).home, 'en:e101');
  // hearing round: e116 comes to be read, the others by ear
  const st = { items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} }, p = M.wfwPlayer.make({ state: st, seed: 'e116' }); p.round(T0); ix.lines.forEach((l) => { if (l.local !== 'e116' && !st.items[l.id + '#vb']) { W.newLine(st, l, T0, { tz: 0 }); st.items[l.id + '#vb'].out = 'knew'; } });
  W.setFields(st, 'en', ['town'], T0 + 1); let seen = null; for (let d = 1; d < 4 && !seen; d++) seen = p.round(T0 + d * DAY, { part: 'hear' }).find((t) => t.pid === e116.id && t.step === 'look') || null;
  if (seen) { assert.equal(seen.by, 'read'); assert.equal(seen.audio, null); } delete C.wfwAudio;
});
