// Word for word v2.1: a rehearsal, trial by trial (src/engine/wfw-round.js; CONTRACTS-6 §4, §5). Every trial carries the
// fields the screens read; no line is asked back without another event in between.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/plan.js', 'src/content/wfw-lex.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/content/words.js', 'src/content/sents.js', 'src/content/stories.js',
  'src/engine/wfw-spell.js', 'src/engine/wfw-packs.js', 'src/engine/wfw-station.js', 'src/engine/wfw-size.js', 'src/engine/wfw-plateau.js', 'src/engine/wfw-set.js', 'src/engine/wfw-pick.js', 'src/engine/wfw-round.js', 'src/engine/wfw.js', 'src/engine/wfw-quick.js', 'src/engine/wfw-over.js', 'src/engine/wfw-seg.js',
  'src/content/packs/law.js', 'src/content/packs/sea.js', 'src/content/packs/hist.js', 'src/content/packs/wild.js', 'src/content/packs/odd.js', 'src/content/packs/pieces.js', 'src/content/packs/ja.js']) load(f);
const W = M.wfw, C = M.content, DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9);
const fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
function play(st, now, opts) {
  opts = opts || {};
  const seg = M.wfwSeg.createSegment({ state: st, content: C, rng: M.rng.make('r' + now), now, tz: 0, sid: 'S' + now, wfwPart: opts.part }, opts.budget || 480000), out = [];
  let ms = 0;
  for (let k = 1; k < 80; k++) {
    const t = seg.next(now + ms, ms);
    if (!t) break;
    t.id = 'r' + now + '-' + k;
    const p = t.pid ? W.passage(C, t.pid) : null;
    if (t.step === 'look') t.out = { ms: 9000, looks: t.looks, by: t.by, again: 0, knew: false, toRead: false };
    else if (t.ex === 'wfw-spot') t.out = {};
    else if (t.step === 'cards') t.out = { pick: t.cards[0].pid, auto: false };
    else if (t.step === 'pocket') t.out = { pid: t.options[0].pid, call: 'every' };
    else if (t.step === 'setup') t.out = t.q === 'fields' ? { fields: ['law', 'sea'] } : { sound: false };
    else if (t.step === 'knock') t.out = { ok: true };
    else { const mode = t.ask === 'own' ? 'letters' : t.ask, s = M.wfwScore.score(p, p.text, { lang: p.lang }); t.out = { mode, first: s, right: W.right(p, s, { mode, prompts: [] }), hard: { ok: p.hard.length, of: p.hard.length }, prompts: [], slips: [], idk: false, sugg: false, ms: 20000, pause: 2 }; }
    ms += t.step === 'look' ? 24000 : p ? 25000 : 9000;
    const res = { id: t.id, at: now + ms, correct: true };
    seg.record(res); t._res = res; out.push(t);
  }
  out.seg = seg;
  return out;
}

test('the first rehearsal: three looks, three first recalls, all three again, with the tutorial codes; the fields are asked after it', () => {
  const st = fresh(), tr = play(st, T0), steps = tr.map((t) => t.step);
  assert.deepEqual(steps.filter((s) => s === 'look').length, 3);
  assert.deepEqual(tr.map((t) => t.tut).filter(Boolean).filter((x) => /look|tell/.test(x)), ['look1', 'look2', 'tell1', 'tell2', 'look3', 'tell3']);
  assert.ok(!steps.some((s) => s === 'cards' || s === 'knock' || s === 'open'));
  assert.equal(steps[steps.length - 1], 'setup');
  assert.equal(st.profile.wfw.reh, 1);
  assert.deepEqual(st.profile.wfw.set.fields.en, ['law', 'sea']);
});
test('every trial carries what the screens read', () => {
  const st = fresh();
  for (let d = 0; d < 4; d++) for (const t of play(st, T0 + d * DAY)) {
    if (t.ex === 'wfw-spot' || t.ex === 'wfw-over') continue;
    assert.equal(t.ex, 'wfw'); assert.ok(Array.isArray(t.strip)); assert.ok(t.tut === null || typeof t.tut === 'string');
    if (t.pid) {
      assert.equal(t.key, t.pid + '#vb'); assert.ok(t.lang); assert.equal(t.strip.filter((x) => x.now).length, 1);
      const p = W.passage(C, t.pid);
      assert.ok(p.pack && p.topic && Array.isArray(p.hard) && Array.isArray(p.hardToks) && p.size >= p.nWords && p.marks >= 1 && p.marks <= 4);
    } else assert.equal(t.key, 'wfw/~');
    if (t.step === 'look') { assert.equal(t.fmt, 'study'); assert.ok(t.looks >= 1); assert.equal(t._res.x.st, 'look'); }
    if (t.fmt === 'wfw') {
      assert.ok(['own', 'type', 'quick'].indexOf(t.ask) >= 0 && typeof t.gap === 'number', t.step);
      assert.deepEqual(Object.keys(t._res.x), ['st', 'md', 'cu', 'ok', 'sh', 'of', 'hw', 'ht', 'pr', 'gp', 'sc', 'by', 'cr', 'sz', 'lg', 'sg', 'S', 'pz']);
    }
  }
});
test('no line is asked back right after it was shown', () => {
  const st = fresh();
  for (let d = 0; d < 6; d++) { const tr = play(st, T0 + d * DAY); tr.forEach((t, i) => { if (i && t.pid) assert.notEqual(tr[i - 1].pid, t.pid); }); }
});
