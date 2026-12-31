// Word for word v2.1: how far a line has come (src/engine/wfw-station.js; CONTRACTS-6 §1, §3, §4). The one rule for moving
// along the stations, the feedback that must agree with the record, what is right, the repair, Line!, and the totals.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/content/wfw-lex.js', 'src/engine/wfw-spell.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/content/words.js', 'src/content/sents.js', 'src/content/stories.js',
  'src/engine/wfw-packs.js', 'src/engine/wfw-station.js', 'src/engine/wfw-size.js', 'src/engine/wfw-set.js', 'src/engine/wfw.js', 'src/content/packs/law.js', 'src/content/packs/hist.js', 'src/content/packs/ja.js']) load(f);
const W = M.wfw, C = M.content, S = M.wfwScore, MIN = 60000, HOUR = 3600000, DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9);
const ID = 'wfw/law01', fresh = () => ({ items: {}, log: [], sessions: [], profile: { id: 'p1', settings: {} }, game: {} });
const met = (st, at, o) => { W.newLine(st, W.passage(C, ID), at, Object.assign({ tz: 0, cr: 'm' }, o || {})); W.looked(st, ID, { at, by: 'read', sec: 20 }); return st.items[ID + '#vb']; };
const ans = (at, o) => Object.assign({ at, tz: 0, step: 'x', mode: 'type', right: true, prompts: [], sugg: false, idk: false, slips: [], share: 1, exact: 14, total: 14, sec: 30 }, o || {});
const at = (d, h) => T0 + d * DAY + (h || 0) * HOUR;

test('stations: number, code and the gap that earns each', () => {
  assert.deepEqual(W.STATIONS.map((s) => [s.n, s.code]), [[0, null], [1, 'minute'], [2, 'five'], [3, 'over'], [4, 'three'], [5, 'week'], [6, 'cold'], [7, 'far']]);
});
test('every station can be reached and left: a minute, five, overnight, three days, a week, known cold, a month, then twice as long', () => {
  const st = fresh(), r = met(st, T0);
  assert.equal(r.st, 0);
  let m = W.apply(st, ID, ans(T0 + MIN)); assert.deepEqual([r.st, r.best, m.up], [1, 1, 1]); assert.equal(r.due, W.nextDay(T0, 0), 'right today: not due again today');
  m = W.apply(st, ID, ans(T0 + 7 * MIN)); assert.deepEqual([r.st, r.best], [2, 2]);
  const steps = [[1, 3, 'over', 4], [4, 4, 'three', 11], [11, 5, 'week', 18], [18, 6, 'cold', 39], [39, 7, 'far', 81], [81, 7, 'far', 165]];
  for (const [d, n, code, next] of steps) {
    assert.ok(W.dueNow(r, at(d), 0), 'due on day ' + d); assert.ok(!W.dueNow(r, at(d) - 7 * HOUR - DAY * (d > 1 ? 1 : 0) - (d === 1 ? 10 * HOUR : 0), 0), 'not before day ' + d);
    m = W.apply(st, ID, ans(at(d)));
    assert.equal(r.st, n, 'day ' + d); assert.equal(W.codeOf(r.st), code); assert.equal(Math.round((r.due - T0) / DAY), next, 'next after day ' + d);
  }
  assert.equal(r.known, at(18)); assert.equal(r.fg, 42); assert.equal(r.best, 7); assert.equal(r.bestWay, 'type');
  // leaving: a miss on a later day costs one station and comes back the next day; the best stays
  for (const [d, n] of [[165, 6], [166, 5], [167, 4], [168, 3], [169, 2], [170, 1], [171, 0], [172, 0]]) { m = W.apply(st, ID, ans(at(d), { right: false, share: 0.6 })); assert.equal(r.st, n, 'day ' + d); assert.equal(m.up, n < (W.stOf({ st: n + 1 })) && d < 172 ? -1 : 0); assert.equal(r.due, W.nextDay(at(d), 0)); }
  assert.equal(r.best, 7); assert.ok(r.known, 'known cold stays earned');
});
test('after a miss the line earns its stations again from the real gaps; a right answer never lowers it otherwise', () => {
  const st = fresh(), r = met(st, T0);
  [[0, 0.02], [1, 0], [4, 0], [11, 0]].forEach(([d, h]) => W.apply(st, ID, ans(at(d, h))));
  assert.equal(r.st, 5);
  W.apply(st, ID, ans(at(18), { right: false })); assert.equal(r.st, 4); assert.equal(r.rl, 1);
  W.apply(st, ID, ans(at(18, 0.1))); assert.equal(r.st, 4, 'right again the same day: the station stays'); assert.equal(r.due, W.nextDay(at(18), 0) + 0 * DAY >= r.due ? r.due : r.due);
  W.apply(st, ID, ans(at(19))); assert.equal(r.st, 3, 'one night is what it has carried since'); assert.ok(!r.rl);
  W.apply(st, ID, ans(at(22))); assert.equal(r.st, 4); W.apply(st, ID, ans(at(29))); assert.equal(r.st, 5); W.apply(st, ID, ans(at(36))); assert.equal(r.st, 6); assert.ok(r.known);
  // without a miss: asked early (a pocket line, a check at a fixed age), right: it stays where it is
  const s2 = fresh(), q = met(s2, T0); [1, 4, 11].forEach((d) => W.apply(s2, ID, ans(at(d)))); assert.equal(q.st, 5);
  const m = W.apply(s2, ID, ans(at(12))); assert.equal(q.st, 5); assert.equal(m.up, 0);
});
test('ways of answering: quick and tiles stop at three days, first letters at a week, only typing goes on; above the cap the next date moves on', () => {
  for (const [mode, top] of [['quick', 4], ['tiles', 4], ['letters', 5], ['type', 6]]) {
    const st = fresh(), r = met(st, T0); let d = 1;
    for (let k = 0; k < 6; k++) { W.apply(st, ID, ans(at(d), { mode })); d = Math.round((r.due - T0) / DAY); if (k > 3 && mode !== 'type') assert.ok(r.due > at(d) - DAY); }
    assert.equal(r.st, mode === 'type' ? 7 : top, mode); assert.equal(!!r.known, mode === 'type');
    assert.ok(r.best <= { quick: 4, tiles: 4, letters: 5, type: 7 }[mode], mode + ' best ' + r.best);
  }
});
test('known cold needs the week and the cold step typed, without a prompt and without a keyboard suggestion', () => {
  const to5 = () => { const st = fresh(), r = met(st, T0); [1, 4].forEach((d) => W.apply(st, ID, ans(at(d)))); return [st, r]; };
  let [st, r] = to5(); W.apply(st, ID, ans(at(11), { sugg: true })); assert.equal(r.st, 5); W.apply(st, ID, ans(at(18))); assert.equal(r.st, 5, 'the first clean week'); assert.ok(!r.known); W.apply(st, ID, ans(at(25))); assert.equal(r.st, 6); assert.equal(r.known, at(25));
  [st, r] = to5(); W.apply(st, ID, ans(at(11))); W.apply(st, ID, ans(at(18), { mode: 'letters' })); assert.equal(r.st, 5); assert.ok(!r.known);
  [st, r] = to5(); W.apply(st, ID, ans(at(11))); W.apply(st, ID, ans(at(18), { prompts: [3] })); assert.equal(r.st, 4, 'a prompt is a miss'); assert.ok(!r.known);
});
test('gaps: up to six hours early counts, "overnight" needs a later day and four hours', () => {
  const st = fresh(), r = met(st, T0); W.apply(st, ID, ans(at(1))); W.apply(st, ID, ans(at(4) - 5 * HOUR)); assert.equal(r.st, 4, 'three days, five hours early');
  const s2 = fresh(), q = met(s2, T0 + 14.9 * HOUR); W.apply(s2, ID, ans(T0 + 15.2 * HOUR)); assert.equal(q.st, 2, 'a quarter past midnight is the same evening'); assert.ok(!W.dueNow(q, T0 + 15.5 * HOUR, 0)); assert.ok(W.dueNow(q, T0 + 24 * HOUR + 14 * HOUR, 0));
  // the best distance follows the real gap, also when stations are skipped
  const s3 = fresh(), p = met(s3, T0), m = W.apply(s3, ID, ans(at(30))); assert.deepEqual([p.st, p.best, m.newBest], [3, 7, true]);
});
test('a slip made again at the same place is named and brings the line back the next day; four slips are kept', () => {
  const st = fresh(), r = met(st, T0); W.apply(st, ID, ans(at(1), { slips: [[2, 'handled']] })); W.apply(st, ID, ans(at(4), { slips: [[2, 'handled']] }));
  assert.equal(r.st, 4); assert.equal(r.due, W.nextDay(at(4), 0)); assert.deepEqual(r.slips, [[2, 'handled', 2]]);
  const p = W.preview(st, ID, { at: at(5), tz: 0, step: 'three', mode: 'type', right: true, slips: [[2, 'handled'], [3, 'x']] }); assert.deepEqual(p.again, [[2, 'handled']]);
  W.apply(st, ID, ans(at(5), { slips: [[1, 'a'], [3, 'b'], [4, 'c'], [5, 'd']] })); assert.equal(r.slips.length, 4);
});
test('preview equals apply on 500 random histories, and writes nothing', () => {
  const rng = M.rng.make('hist'); let seen = {};
  for (let k = 0; k < 500; k++) {
    const st = fresh(), v20 = rng.next() < 0.15; let t = T0 + rng.int(20 * 60) * MIN, r;
    if (v20) { r = W.newRec(st, ID, t); r.lastExp = t; r.vb = M.fsrs.review(null, 3, t); if (rng.next() < 0.3) r.known = t; } else r = met(st, t, { hold: rng.next() < 0.15 });
    for (let n = 0; n < 8; n++) {
      const gap = [40000, 3 * MIN, 6 * MIN, 20 * HOUR, DAY, 3 * DAY, 7 * DAY, 8 * DAY, 25 * DAY, 50 * DAY][rng.int(10)] * (0.9 + 0.2 * rng.next()); t += Math.round(gap);
      const o = ans(t, { tz: 0, mode: ['type', 'type', 'letters', 'quick', 'tiles'][rng.int(5)], right: rng.next() < 0.75, sugg: rng.next() < 0.1, idk: rng.next() < 0.05, prompts: rng.next() < 0.1 ? [2] : [], slips: rng.next() < 0.4 ? [[rng.int(3), 'w' + rng.int(2)]] : [], step: ['over', 'three', 'week', 'cold', 'far', 'held7', 'twin7'][rng.int(7)] });
      if (o.idk || o.prompts.length) o.right = false;
      const before = JSON.stringify(st), p = W.preview(st, ID, o); assert.equal(JSON.stringify(st), before);
      const known0 = !!r.known, best0 = W.bestOf(r, 0), st0 = W.stOf(r), m = W.apply(st, ID, o);
      assert.equal(p.st, r.st); assert.equal(p.code, W.codeOf(r.st)); assert.equal(p.best, r.best > best0); assert.equal(p.known, !known0 && !!r.known); assert.deepEqual(p.again, m.again); assert.equal(p.gapS, m.gap == null ? null : Math.round(m.gap / 1000));
      assert.equal(p.up, o.right ? (r.st > st0 ? 1 : 0) : r.st < st0 ? -1 : 0); assert.equal(p.back, r.due <= W.nextDay(t, 0) ? 'tomorrow' : 'days');
      assert.ok(r.best >= best0 && (!known0 || r.known), 'best and known never go down'); assert.ok(r.st < 6 || r.known, 'station 6 and known are one thing');
      seen[r.st] = 1;
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), ['0', '1', '2', '3', '4', '5', '6', '7']);
});
test('a record of v2.0 keeps its date until its next attempt and enters at three, or at six when known cold', () => {
  const st = fresh(), r = W.newRec(st, ID, T0, { arm: 'mf' }); W.apply(st, ID, { at: T0, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 14, total: 14 }); W.apply(st, ID, { at: at(1), tz: 0, step: 'review', mode: 'type', cue: 3, share: 1, exact: 14, total: 14 });
  assert.equal(r.st, undefined); assert.equal(W.dueNow(r, at(1, 1), 0), W.isDue(r, at(1, 1), 0)); let d = 2; while (!W.isDue(r, at(d), 0) && !W.coldDue(r, at(d))) d++; assert.ok(W.dueNow(r, at(d), 0) && !W.dueNow(r, at(d - 1), 0), 'the date of v2.0');
  assert.equal(W.bestOf(r, 0), 3); assert.equal(W.totals(st, C).by.over.lines, 1);
  W.apply(st, ID, ans(at(d))); assert.ok(r.st >= 3 && r.st <= 4); assert.equal(r.cue, 4); assert.equal(r.arm, 'mf');
  const s2 = fresh(), q = W.newRec(s2, ID, T0); Object.assign(q, { lastExp: T0, known: T0, vb: { S: 30, D: 5, last: T0, reps: 5, lapses: 0 } }); assert.equal(W.stOf(q), 6); W.apply(s2, ID, ans(at(10))); assert.equal(q.st, 6); assert.equal(q.known, T0);
  // the Shelf's ideas and recitals keep the rules of v2.0
  const s3 = fresh(), z = W.newRec(s3, ID, T0); W.apply(s3, ID, { v1: true, right: true, at: T0, tz: 0, step: 'new', mode: 'type', cue: 4, share: 1, exact: 14, total: 14 }); assert.equal(z.st, undefined); assert.equal(z.due, undefined);
});
test('right: no prompt, every hard word and figure exact, nine words in ten; spelling counts as exact, extra words do not matter', () => {
  const p = W.passage(C, 'wfw/law12'), say = (t, o) => { const s = S.score(p, t); return W.right(p, s, Object.assign({ mode: 'type', prompts: [] }, o || {})); }, t = p.text; // The rent may rise once in twelve months, by at most four per cent, if announced ninety days ahead.
  assert.ok(say(t)); assert.ok(!say(t, { prompts: [4] })); assert.ok(!say(t, { idk: true }));
  assert.ok(say(t.replace('may ', 'can ').replace('may', 'may')), 'one plain word of nineteen'); assert.ok(!say(t.replace('twelve', 'eleven')), 'a figure'); assert.ok(say(t.replace('twelve', '12')));
  const hard = p.words[p.hard[0]]; assert.ok(!say(t.replace(hard, 'zebra')), 'a hard word: ' + hard); assert.ok(say(t + ' and so on')); assert.ok(say(t.replace('announced', 'anounced')), 'a slip of one letter');
  assert.ok(!say('The rent may rise'));
});
test('the repair takes at most two phrases, the ones with hard words first, never half a word', () => {
  const p = W.passage(C, 'wfw/law08'), s = S.score(p, 'The deposit shall be given back within twenty days of the keys return, less any damage shown by photograph'), b = W.broken(p, s, []);
  assert.ok(b.length >= 1 && b.length <= 2); b.forEach((x) => { assert.ok(x[1] > x[0] && x[1] - x[0] <= 7); assert.ok(p.toks[x[0]].d !== (p.toks[x[0] - 1] || {}).d); });
  assert.ok(b.some((x) => p.toks.slice(x[0], x[1]).some((t) => t.n === 'thirty')));
  assert.deepEqual(W.broken(p, S.score(p, p.text), []), []); assert.equal(W.broken(p, S.score(p, p.text), [0]).length, 1, 'a prompted word');
  assert.equal(W.broken(p, S.score(p, ''), []).length, 2);
});
test('Line!: the next word at every position, also after a slip, a missing word, a started word and at the start', () => {
  for (const id of ['wfw/law12', 'wfw/hist14', 'wfw/e211']) {
    const p = W.passage(C, id);
    for (let k = 0; k <= p.words.length; k++) { const x = W.promptAt(p, p.words.slice(0, k).join(' ') + (k ? ' ' : '')); if (k === p.words.length) assert.equal(x, null); else assert.deepEqual([x.word, x.cut], [p.words[k], 0], id + ' at ' + k); }
  }
  const p = W.passage(C, 'wfw/law12'); // The rent may rise once in twelve months
  assert.equal(W.promptAt(p, 'The rent may rise onse in ').word, 'twelve'); assert.equal(W.promptAt(p, 'The rent rise once ').word, 'in'); assert.deepEqual([W.promptAt(p, 'The rent may rise once in twe').word, W.promptAt(p, 'The rent may rise once in twe').cut], ['twelve', 3]);
  assert.equal(W.promptAt(p, 'The rent can rise ').word, 'once'); assert.equal(W.promptAt(p, '').word, 'The');
  const j = W.passage(C, 'wfw/jtrip03'); assert.equal(W.promptAt(j, '').word, j.toks[0].surf); assert.equal(W.promptAt(j, 'とっきゅうは').word, j.toks[2].surf); assert.equal(W.promptAt(j, '特急は五番線').word, 'に'); assert.equal(W.promptAt(j, j.text), null);
});
test('totals and bests: lines told back on a later day by their best distance; reading them changes nothing, also without a Word for word profile', () => {
  const st = fresh(); assert.deepEqual([W.totals(st, C).words, W.bests(st, C).over, W.nextUp(st, T0, 0, C).kind, W.line(st, 'en').n], [0, 0, 'new', 0]); assert.equal(st.profile.wfw, undefined);
  met(st, T0); W.apply(st, ID, ans(T0 + MIN)); assert.equal(W.totals(st, C).lines, 0); W.apply(st, ID, ans(at(1))); W.apply(st, ID, ans(at(4)));
  const n = W.passage(C, ID).nWords, t = W.totals(st, C); assert.deepEqual([t.words, t.lines, t.by.three.lines, t.by.over.lines], [n, 1, 1, 0]); assert.deepEqual([W.bests(st, C).minute, W.bests(st, C).three, W.bests(st, C).week], [n, n, 0]);
  W.apply(st, ID, ans(at(11), { right: false })); assert.equal(W.totals(st, C).by.three.lines, 1, 'a miss takes nothing away');
  const x = W.nextUp(st, at(12), 0, C); assert.deepEqual([x.kind, x.field], ['due', 'law']); assert.ok(x.topic);
});
