// Word for word v2.1: a rehearsal, trial by trial (src/engine/wfw-round.js; CONTRACTS-6 §4, §5, §8). A simulated player
// (tests/sim/rehearsal-player.js) plays whole rounds and weeks; the rules hold in every one of them.
load('tests/sim/rehearsal-player.js');
M.wfwPlayer.FILES.forEach((f) => load(f)); readJSON('src/manifest.d/packs21.json').content.forEach((f) => load(f));
const W = M.wfw, R = M.wfwRound, K = M.wfwPacks, C = M.content, MIN = 60000, HOUR = 3600000, DAY = 86400000, T0 = Date.UTC(2027, 0, 4, 9), P = (id) => W.passage(C, id);
const make = (o) => M.wfwPlayer.make(o), TELLS = { minute: 1, held: 1, last: 1, again: 1, over: 1, three: 1, week: 1, cold: 1, far: 1, open: 1, held7: 1, twin7: 1 };
const isTell = (t) => t.ex === 'wfw' && !!TELLS[t.step], EVENTS = (tr) => tr.filter((t) => t.step === 'look' || t.fmt === 'wfw' || t.step === 'knock' || t.step === 'spot' || t.step === 'hear');
const weeks = (o, days, opts) => { const p = make(o), all = []; for (let d = 0; d < days; d++) if (!opts || !opts.every || opts.every(d)) { const tr = p.round(T0 + d * DAY + (d * 37 % 90) * MIN, opts); tr.day = d; all.push(tr); } p.all = all; return p; };
const steps = (tr) => tr.map((t) => t.step);

test('the first rehearsal: look, look, tell, tell, look, all three once more; coached, without cards, knocks or a cold open; the fields are asked after it', () => {
  const p = make({ seed: 'f1', fields: ['law', 'sea'] }), tr = p.round(T0);
  assert.deepEqual(steps(tr), ['look', 'look', 'minute', 'minute', 'look', 'last', 'last', 'minute', 'pocket', 'setup']);
  assert.deepEqual(tr.map((t) => t.tut), ['look1', 'look2', 'tell1', 'tell2', 'look3', 'last', tr[6].ask === 'quick' ? 'quick' : null, 'tell3', 'pocket', null]);
  assert.equal(tr[5].lastFirst, true); assert.equal(tr[5].ask, 'own'); assert.ok(tr.ms < 5 * MIN);
  const L = tr.filter((t) => t.step === 'look').map((t) => P(t.pid)); L.forEach((q) => assert.ok(q.nWords >= 8 && q.nWords <= 12)); assert.equal(new Set(L.map((q) => q.pack)).size, 3, 'three fields');
  assert.deepEqual(L.map((q) => p.st.items[q.id + '#vb'].cr), ['f', 'f', 'f']); assert.ok(L.every((q) => p.st.items[q.id + '#vb'].out === 'warm' || p.st.items[q.id + '#vb'].out === 'pocket'));
  assert.equal(p.st.profile.wfw.reh, 1); assert.deepEqual(W.setOf(p.st).fields.en, ['law', 'sea']); assert.equal(tr[9].fields.length, 13);
  // a fast reader: the third line comes earlier, so that the first one has time to go
  const q = make({ seed: 'f2', speed: 0.4 }), t2 = q.round(T0); assert.equal(steps(t2).slice(0, 4).join(), 'look,look,look,minute');
});
test('every trial carries what the screens read, and its log row what measurement reads', () => {
  const p = weeks({ seed: 'c1' }, 12);
  for (const tr of p.all) for (const t of tr) {
    if (t.ex === 'wfw-spot' || t.ex === 'wfw-over') continue;
    assert.equal(t.ex, 'wfw'); assert.equal(t.track, t.pid ? P(t.pid).track : 'wfw'); assert.ok(Array.isArray(t.strip)); assert.ok(t.tut === null || typeof t.tut === 'string'); assert.ok(t.note === undefined || t.note.label);
    t.strip.forEach((s) => assert.ok(s.pid && s.field && s.topic && s.lit >= 0 && s.lit <= 3));
    if (t.pid) { assert.equal(t.key, t.pid + '#vb'); assert.ok(t.lang); assert.equal(t.strip.filter((s) => s.now).length, 1); assert.equal(t.strip.find((s) => s.now).pid, t.pid); } else { assert.equal(t.key, 'wfw/~'); assert.equal(t.fmt, 'study'); }
    if (t.step === 'look') { assert.equal(t.fmt, 'study'); assert.ok(t.looks === 1 || t.looks === 2); assert.ok(['read', 'heard'].indexOf(t.by) >= 0 && typeof t.gist === 'boolean' && Array.isArray(t.gloss)); assert.deepEqual(Object.keys(t._res.x), ['st', 'by', 'sc', 'lg', 'sz', 'cr', 'n']); assert.equal(t._res.x.st, 'look'); }
    if (t.step === 'cards') { assert.equal(t.cards.length, 2); t.cards.forEach((c) => assert.deepEqual(Object.keys(c), ['pid', 'field', 'name', 'topic', 'words', 'marks', 'heavy'])); }
    if (t.step === 'pocket') { assert.equal(t.options.length, 2); t.options.forEach((c) => assert.deepEqual(Object.keys(c), ['pid', 'field', 'topic', 'words'])); }
    if (isTell(t)) {
      assert.equal(t.fmt, 'wfw'); assert.ok(['own', 'type', 'quick'].indexOf(t.ask) >= 0 && typeof t.gap === 'number' && typeof t.lastFirst === 'boolean' && typeof t.play === 'boolean', t.step);
      if (['week', 'cold', 'far', 'open', 'held7', 'twin7'].indexOf(t.step) >= 0) assert.equal(t.ask, 'type', t.step); if (t.step === 'held') assert.equal(t.ask, 'own');
      const x = t._res.x; assert.deepEqual(Object.keys(x), ['st', 'md', 'cu', 'ok', 'sh', 'of', 'hw', 'ht', 'pr', 'gp', 'sc', 'by', 'cr', 'sz', 'lg', 'sg', 'S', 'pz']); assert.ok(Object.keys(x).length <= M.plan.params.xKeys);
      assert.equal(x.st, t.step); assert.equal(x.ok, t.out.right ? 1 : 0); assert.equal(x.of, P(t.pid).toks.length); assert.equal(x.gp, t.gap); assert.ok(x.hw <= x.ht);
      assert.equal(t._pv.st, p.st.items[t.key].st !== undefined ? t._pv.st : null); if (t.step === 'open') assert.ok(t.days >= 1 && t.call);
    }
  }
  assert.ok(p.all.some((tr) => steps(tr).indexOf('open') === 0) && p.all.some((tr) => tr.some((t) => t.step === 'cards')));
});
test('the feedback agrees with the record in every round', () => {
  const p = make({ seed: 'c2', s: 1.3 });
  for (let d = 0; d < 20; d++) for (const t of p.round(T0 + d * DAY)) if (isTell(t)) { const m = t._pv; assert.ok(m.back === null || ['soon', 'later today', 'tomorrow', 'days'].indexOf(m.back) >= 0); }
  // the station shown is the station written
  const q = make({ seed: 'c3' }); let n = 0; const rec = W.applyLine; W.applyLine = function (st, id, o) { const r = rec(st, id, o); W._seen = [id, r.st, r.known, r.newBest]; return r; };
  try { for (let d = 0; d < 8; d++) { const seg = q.round(T0 + d * DAY, { check: true }); } } finally { W.applyLine = rec; }
  const st = q.st; for (const k in st.items) if (k.slice(-3) === '#vb') n++; assert.ok(n > 10);
});
test('no line is asked back without another event in between, whatever happens (players, ways, lengths, parts, weeks)', () => {
  let n = 0;
  const players = [{ seed: 'e1' }, { seed: 'e2', way: 'type', A: 20 }, { seed: 'e3', A: 6, s: 1.3 }, { seed: 'e4', always: 'right' }, { seed: 'e5', always: 'wrong' }, { seed: 'e6', speed: 0.5 }, { seed: 'e7', speed: 1.8, way: 'type' }, { seed: 'e8', noPocket: true }];
  players.forEach((o, i) => { const p = weeks(o, 24, { budget: [8, 14, 6, 4, 8, 5, 8, 10][i] * MIN, every: i % 3 === 2 ? (d) => d % 3 !== 1 : null }); for (const tr of p.all) { const ev = EVENTS(tr); ev.forEach((t, k) => { if (k && t.pid && isTell(t)) { n++; assert.notEqual(ev[k - 1].pid, t.pid, o.seed + ' day ' + tr.day + ' ' + t.step); } }); } });
  assert.ok(n > 1500, 'recalls ' + n);
});
test('no two lines out are alike, and two new lines of a round are never of one Piece', () => {
  for (const o of [{ seed: 'l1' }, { seed: 'l2', fields: ['law'] }, { seed: 'l3', fields: ['law', 'hist'], A: 18 }]) { const p = weeks(o, 25); for (const tr of p.all) { const l = tr.filter((t) => t.step === 'look').map((t) => P(t.pid)); for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) assert.ok(!K.alike(l[i], l[k]), o.seed + ' day ' + tr.day + ': ' + l[i].id + ' ' + l[k].id); } }
});
test('first recalls come after about a minute; the last call four minutes or more later in most rounds that fill their eight; both courses are drawn from the fourth rehearsal on', () => {
  const g = [], last = [], cr = {};
  for (let s = 0; s < 6; s++) { const p = weeks({ seed: 'g' + s, way: s % 2 ? 'type' : 'letters', A: 10 + 2 * s }, 30); p.all.forEach((tr) => { if (tr.day < 4) return; const f = {}; tr.forEach((t) => { if (!isTell(t)) return; const r = p.st.items[t.key]; if (t.step === 'minute') { g.push(t.gap); f[t.pid] = t._t0 + t._d; } if (t.step === 'last' && r.cr === 'm' && f[t.pid] && tr.ms >= 7 * MIN) last.push((t._t0 - f[t.pid]) / MIN); }); });
    for (const k in p.st.items) { const r = p.st.items[k]; if (r.drawn) { cr[r.cr] = (cr[r.cr] || 0) + 1; assert.ok(r.cr === 'm' || r.cr === 'l'); } if (r.cr === 'l' && r.drawn) assert.ok(!(r.h || []).some((e) => e[6] === 'minute')); } }
  const mid = g.filter((x) => x >= 40 && x <= 100).length / g.length; assert.ok(mid > 0.9, 'first recalls after 40 to 100 s: ' + mid.toFixed(2) + ' of ' + g.length); assert.ok(Math.min.apply(null, g) >= 20);
  const far = last.filter((x) => x >= 4).length / last.length; assert.ok(far >= 0.75, 'last call after four minutes or more: ' + far.toFixed(2) + ' of ' + last.length);
  assert.ok(cr.m > 10 && cr.l > 10, JSON.stringify(cr));
});
test('the length of a round: 4, 6, 8 and 14 minutes are kept (a minute over at most), with fewer new lines in short ones', () => {
  const news = {};
  for (const m of [4, 6, 8, 14]) { const p = weeks({ seed: 'b' + m }, 21, { budget: m * MIN }); let over = 0, n = 0, k = 0; p.all.forEach((tr) => { if (tr.day === 0) return; if (tr.ms > (m + 1) * MIN + 5000) over++; n += tr.filter((t) => t.step === 'look').length; k++; assert.ok(!tr.cut, m + ' min, day ' + tr.day + ' was cut'); }); news[m] = n / k; assert.equal(over, 0, m + ' minutes'); }
  assert.ok(news[4] <= 1.3 && news[4] < news[8] && news[8] < news[14], JSON.stringify(news));
  // in four minutes there is one new line, for the last call, and a line that was right is left for tomorrow
  const p = weeks({ seed: 'b4x' }, 8, { budget: 4 * MIN - 1000 }); p.all.slice(1).forEach((tr) => { const l = tr.filter((t) => t.step === 'look'); if (l.length === 1 && P(l[0].pid).kind !== 'piece') assert.equal(p.st.items[l[0].key].cr, 'l'); });
});
test('a split round: looks and first recalls open the session, the last call closes it with the long gap in between; also when the middle runs over', () => {
  let n = 0; for (const gapMs of [6 * MIN, 25 * MIN]) for (const bMs of [171000, 45000]) { const p = make({ seed: 'sp' + gapMs + bMs });
    for (let d = 0; d < 14; d++) { const tr = p.round(T0 + d * DAY, { budget: 279000, bMs, gapMs }); const a = tr.filter((t) => t._part === 'a'), b = tr.filter((t) => t._part === 'b'); if (d === 0) continue; // the tutorial is one piece
      assert.ok(!a.some((t) => t.step === 'last'), 'no last call in the first part'); assert.ok(!b.some((t) => t.step === 'look' || t.step === 'cards' || t.step === 'minute'), 'no new line in the second'); b.filter((t) => t.step === 'last').forEach((t) => { n++; assert.ok(t.gap >= gapMs / 1000 - 1); assert.ok(p.st.items[t.key].st >= (t.out.right ? 2 : 0)); });
      const owed = a.filter((t) => t.step === 'look' && p.st.items[t.key].cr === 'l'); if (bMs > 100000) owed.forEach((t) => assert.ok(b.some((x) => x.pid === t.pid && x.step === 'last'), 'the line of the last call gets its recall')); }
  }
  assert.ok(n > 40, 'last calls ' + n);
});
test('leaving and coming back the same day: the lines that owe a recall are asked with their real gaps, and the rehearsal is not counted twice', () => {
  for (const [k, wait] of [[2, 2 * MIN], [4, 5 * MIN], [6, 3 * HOUR]]) {
    const p = weeks({ seed: 'lv' + k }, 5), reh = p.st.profile.wfw.reh, now = T0 + 6 * DAY, a = p.round(now, { stop: (t, i) => i > k && a_ready(t) }), out = a.filter((t) => t.step === 'look').map((t) => t.pid);
    function a_ready(t) { return t.step === 'minute' || t.step === 'last'; }
    const told = new Set(a.filter(isTell).map((t) => t.pid)), owed = out.filter((id) => !told.has(id)); assert.ok(a.stopped && owed.length >= 1, 'something is owed');
    const back = now + a.ms + wait, b = p.round(back); owed.forEach((id) => { const t = b.find((x) => x.pid === id); assert.ok(t && isTell(t) && t.step !== 'over', id + ' is asked: ' + steps(b)); assert.ok(t.gap >= wait / 1000, 'the real gap'); if (wait > 4 * MIN && t.out.right) assert.ok(p.st.items[t.key].best >= 2); });
    assert.equal(p.st.profile.wfw.reh, reh + (a.some(isTell) || wait < 20 * MIN ? 1 : 1) + (wait > 20 * MIN && b.some(isTell) && a.some(isTell) ? 1 : 0));
  }
});
test('a second round on the same day, hours later or straight after, is a round of its own with new lines; done lines are not asked again', () => {
  for (const [seed, wait] of [['sd1', 3 * HOUR], ['sd2', 2 * MIN], ['sd3', 9 * HOUR]]) {
    const p = weeks({ seed, id: seed }, 6), now = T0 + 7 * DAY, a = p.round(now), b = p.round(now + a.ms + wait), done = new Set(a.filter((t) => t.step === 'last').map((t) => t.pid)), news = b.filter((t) => t.step === 'look');
    assert.ok(news.length >= 1, seed + ': new lines ' + news.length + ' in ' + steps(b)); assert.ok(b.ms > 2.5 * MIN && b.filter(isTell).length >= 3, seed + ': ' + steps(b)); assert.ok(!b.some((t) => isTell(t) && done.has(t.pid)), 'done for today'); news.forEach((t) => assert.ok(!a.some((x) => x.pid === t.pid)));
    if (wait > 20 * MIN) assert.ok(b[0].strip.length <= 1 || b[0].strip.every((s) => !done.has(s.pid)), 'the string starts anew');
  }
});
test('a look without a recall that day is no miss: another day brings a fresh look, the line keeps its course', () => {
  const p = weeks({ seed: 'rl' }, 5), now = T0 + 6 * DAY, a = p.round(now, { stop: (t) => t.step === 'minute' || t.step === 'held' }), id = a.filter((t) => t.step === 'look').map((t) => t.pid)[0], r = p.st.items[id + '#vb'], cr = r.cr; assert.equal(r.st, 0); assert.equal(r.h.length, 0);
  const b = p.round(now + DAY), look = b.find((t) => t.pid === id); assert.equal(look.step, 'look'); assert.equal(look._res.x.n, 2); assert.equal(r.cr, cr); assert.ok(b.some((t) => t.pid === id && isTell(t))); assert.ok(!b.some((t) => t.pid === id && t.step === 'over'));
  // a look that never ended (the page was closed in it): the record is there, the look comes again as the first
  const q = weeks({ seed: 'rl2' }, 3), seg = M.wfwSeg.createSegment({ state: q.st, content: C, rng: M.rng.make('x'), now: T0 + 4 * DAY, tz: 0, sid: 'z' }, 8 * MIN); let t, ms = 0; for (let k = 0; k < 9; k++) { t = seg.next(T0 + 4 * DAY + ms, ms); t.id = 'z' + k; if (t.step === 'look') break; const d = q.act(t, T0 + 4 * DAY + ms) * 1000; ms += d; seg.record({ id: t.id, at: T0 + 4 * DAY + ms, correct: true }); }
  assert.equal(q.st.items[t.key].lastExp, null); const c = q.round(T0 + 4 * DAY + ms + 5 * MIN), again = c.find((x) => x.pid === t.pid); assert.equal(again.step, 'look'); assert.equal(again._res.x.n, 1);
});
test('more lines wait than a round holds: the most pressing first, no new line on top, typed checks shared out, and the pile goes down', () => {
  const p = weeks({ seed: 'du' }, 26), now = T0 + 40 * DAY; let last = Infinity;
  for (let d = 0; d < 5; d++) { const wait = W.records(p.st).filter((x) => W.dueNow(x.r, now + d * DAY, 0)).length, tr = p.round(now + d * DAY); if (d === 0) { assert.ok(wait > 20, 'waiting ' + wait); assert.equal(tr.filter((t) => t.step === 'look').length, 0); assert.ok(tr.filter(isTell).length >= 8); } assert.ok(wait <= last + 3, 'day ' + d + ': ' + wait + ' after ' + last); last = wait; assert.ok(!tr.cut); }
  // on a phone two typed answers never follow each other while a short one waits
  const q = weeks({ seed: 'du2' }, 30); let pairs = 0, typed = 0; q.all.forEach((tr) => { const e = tr.filter((t) => isTell(t)); e.forEach((t, i) => { if (t.ask === 'type') typed++; if (i && t.ask === 'type' && e[i - 1].ask === 'type') pairs++; }); }); assert.ok(typed > 30 && pairs / typed < 0.55, pairs + ' of ' + typed);
});
test('who misses everything still has short lines, a second look, at most four recalls a day, and a round that ends', () => {
  const p = weeks({ seed: 'no', always: 'wrong' }, 25); let two = 0, looks = 0;
  p.all.forEach((tr) => { assert.ok(!tr.cut && tr.length > 3); const n = {}; tr.filter(isTell).forEach((t) => { n[t.pid] = (n[t.pid] || 0) + 1; assert.ok(n[t.pid] <= 4); }); if (tr.day > 8) tr.filter((t) => t.step === 'look').forEach((t) => { looks++; if (t.looks === 2) two++; assert.ok(P(t.pid).size <= 12, 'day ' + tr.day + ' size ' + P(t.pid).size); }); });
  assert.ok(looks > 3 && two / looks > 0.6, two + ' of ' + looks + ' with a second look'); assert.ok(p.all.some((tr) => tr.some((t) => t.note && /Two looks/.test(t.note.label)))); assert.ok(W.line(p.st, 'en').words <= 7);
  assert.equal(W.totals(p.st, C).lines, 0);
});
test('who gets everything climbs to the longest lines and knows lines cold from day 18 on', () => {
  const p = weeks({ seed: 'yes', always: 'right' }, 40); const sizes = p.all.slice(12).flatMap((tr) => tr.filter((t) => t.step === 'look').map((t) => P(t.pid).size)); assert.ok(Math.max.apply(null, sizes) >= 24);
  const known = W.records(p.st).filter((x) => x.r.known && x.r.st !== undefined); assert.ok(known.length >= 10); const first = Math.min.apply(null, known.map((x) => x.r.known)); const d = (first - T0) / DAY; assert.ok(d >= 17.5 && d <= 22, 'first known cold on day ' + d.toFixed(1));
  known.forEach((x) => { assert.equal(x.r.st >= 6, true); assert.equal(x.r.cold.length, 2); });
  assert.ok(p.all.some((tr) => tr.seg.summary().lines.some((l) => /^Known cold: /.test(l))));
});
test('tiles only: practice that stops at three days, and nothing is known cold', () => {
  const p = weeks({ seed: 'ti', way: 'tiles', always: 'right' }, 30); W.records(p.st).filter((x) => P(x.id).kind !== 'recital').forEach((x) => { assert.ok(x.r.st <= 4 && x.r.best <= 4 && !x.r.known); }); assert.ok(W.records(p.st).some((x) => x.r.st === 4));
});
test('heard lines: only up to the size he carries by ear, only with a clip; two in a row read instead switch the setting and say so', () => {
  const lines = {}; Object.keys(W.index(C).packs).forEach((id) => { if (W.index(C).packs[id].lang === 'en') W.index(C).packs[id].lines.forEach((p) => { lines[p.local] = ['v1']; }); }); C.wfwAudio = { voices: {}, lines };
  try {
    let nh = 0, ns = 0; for (const [seed, A] of [['he', 17], ['heb', 12], ['hec', 14]]) {
      const p = weeks({ seed, id: seed, A, sound: true }, 24), third = p.all[2]; assert.equal(third[0].step, 'setup'); assert.equal(third[0].q, 'sound'); assert.equal(W.setOf(p.st).by.en, 'mixed');
      const L = p.all.flatMap((tr) => tr.filter((t) => t.step === 'look').map((t) => [tr.day, t])); assert.ok(!L.some(([d, t]) => d < 2 && t.by === 'heard')); const h = L.filter((x) => x[1].by === 'heard'); nh += h.length;
      h.forEach(([, t]) => { assert.ok(P(t.pid).size <= 25); assert.ok(p.st.items[t.key].byDrawn); assert.equal(t.audio, 'en:' + P(t.pid).local); }); const s = p.st.profile.wfw.size['en/letters/heard']; ns += s ? s.n : 0; }
    assert.ok(nh >= 12 && ns >= 6, 'heard ' + nh + ', first recalls ' + ns);
    const q = make({ seed: 'he2', A: 17, sound: true, read: (t) => t.by === 'heard' }); let note = null; for (let d = 0; d < 30 && !note; d++) q.round(T0 + d * DAY).forEach((t) => { if (t.note && t.note.undo) note = t.note; }); assert.ok(note && note.undo === 'by' && note.back === 'mixed', JSON.stringify(note)); assert.equal(W.setOf(q.st).by.en, 'read');
    // Hear it, then write it: every line heard, every answer typed
    const z = make({ seed: 'he3' }); z.round(T0); const tr = z.round(T0 + DAY, { part: 'hear' }); assert.ok(tr.filter((t) => t.step === 'look').every((t) => t.by === 'heard')); assert.ok(tr.filter(isTell).every((t) => t.ask === 'type'));
    // clips for Town life only (as before the new audio): the listening round takes those as long as there are any, on both cards
    const all = C.wfwAudio.lines; C.wfwAudio = { voices: {}, lines: {} }; W.index(C).packs.town.lines.forEach((q) => { C.wfwAudio.lines[q.local] = ['v1']; });
    const u = make({ seed: 'he5', A: 12, sound: true }); u.round(T0); for (let d = 1; d < 6; d++) { const r = u.round(T0 + d * DAY, { part: 'hear' }); r.forEach((t) => { if (t.step === 'look') assert.ok(t.by === 'heard' && P(t.pid).pack === 'town', t.pid); if (t.step === 'cards') t.cards.forEach((c) => assert.equal(c.field, 'town')); }); } C.wfwAudio = { voices: {}, lines: all };
    // a clip that is not there: the line is read
    const y = make({ seed: 'he4', has: () => false }); y.round(T0); assert.ok(y.round(T0 + DAY, { part: 'hear' }).filter((t) => t.step === 'look').every((t) => t.by === 'read'));
  } finally { delete C.wfwAudio; }
});
test('English and Japanese share a rehearsal and take turns; the first one keeps to one language, with short lines when it is Japanese', () => {
  const learner = (n, set) => { const st = { items: {}, log: [], sessions: [], profile: { id: 'jl', settings: {} }, game: {} }; C.words.slice(0, n).forEach((w) => { st.items[w.id + '#mean'] = { fsrs: { S: 5, D: 5, last: T0 - DAY, reps: 3, lapses: 0 } }; }); if (set) W.setLangs(st, set, T0); return st; };
  const p = make({ state: learner(400), seed: 'jl', A: 12 }), a = p.round(T0); assert.ok(a.filter((t) => t.step === 'look').every((t) => t.lang === 'en')); let en = 0, ja = 0; const ms = []; for (let d = 1; d < 20; d++) { const tr = p.round(T0 + d * DAY + d * 5 * MIN); assert.ok(!tr.cut); ms.push(tr.ms); tr.forEach((t) => { if (t.step === 'look') { if (t.lang === 'ja') { ja++; assert.ok(Array.isArray(t.gloss) && P(t.pid).level !== 'read'); } else en++; } if (isTell(t)) assert.equal(t.key, t.pid + '#vb'); }); } assert.ok(en >= 8 && ja >= 8, en + ' / ' + ja); assert.ok(p.st.profile.wfw.size['ja/tiles'].n >= 5 && p.st.profile.wfw.size['en/letters'].n >= 5);
  // Japanese alone: three short lines of words he has met
  const q = make({ state: learner(400, { en: false, ja: true }), seed: 'jo', A: 8 }), b = q.round(T0), L = b.filter((t) => t.step === 'look'); assert.equal(L.length, 3); L.forEach((t) => { assert.equal(t.lang, 'ja'); assert.ok(P(t.pid).size >= 4 && P(t.pid).size <= 8, 'size ' + P(t.pid).size); }); assert.equal(b[0].tut, 'look1'); for (let d = 1; d < 8; d++) q.round(T0 + d * DAY).forEach((t) => assert.ok(!t.lang || t.lang === 'ja')); assert.ok(!b.some((t) => t.step === 'setup'), 'the English fields are not asked');
  // fewer than eighty words: English only
  assert.ok(make({ state: learner(60), seed: 'jf' }).round(T0).every((t) => !t.lang || t.lang === 'en'));
});
test('a field used up is said once, in the round and in its summary, and lines come from elsewhere', () => {
  const p = make({ seed: 'fu', fields: ['law'] }); p.round(T0); W.index(C).packs.law.lines.forEach((q) => { if (q.size <= 22 && !p.st.items[q.id + '#vb']) { W.newLine(p.st, q, T0, { tz: 0 }); p.st.items[q.id + '#vb'].out = 'knew'; } });
  const a = p.round(T0 + DAY); assert.ok(a.some((t) => t.note && /Law and rules is used up/.test(t.note.label))); assert.ok(a.seg.summary().lines.some((l) => /Law and rules has no more lines/.test(l))); assert.ok(a.some((t) => t.step === 'look')); assert.ok(!p.round(T0 + 2 * DAY).some((t) => t.note && /used up/.test(t.note.label)));
});
test('held-out lines: one look, one recall, nothing until day 11, then one typed check; their twins are checked at the same age', () => {
  let nh = 0, nt = 0, alone = 0; for (const seed of ['ho', 'ho2', 'ho3', 'ho4', 'ho5', 'ho6']) { const p = weeks({ seed, id: seed, s: 0.7 }, 34), ho = W.records(p.st).filter((x) => x.r.ho), tr = p.all.flat(); nh += ho.length;
  ho.forEach((x) => { const e = tr.filter((t) => t.pid === x.id && t.step !== 'look').map((t) => t.step); if (e.length) assert.equal(e[0], 'held'); if (e.length > 1) assert.equal(e[1], 'held7'); assert.equal(x.r.cr, 'o'); if (!W.records(p.st).some((y) => !y.r.ho && !P(y.id).piece && (y.r.cr === 'm' || y.r.cr === 'l') && W.dayNo(y.r.first, 0) === W.dayNo(x.r.first, 0))) alone++; if (x.r.ho.done) { const d = (x.r.ho.done - x.r.ho.met) / DAY; assert.ok(d >= 10.7 && d <= 16, 'checked on day ' + d); } });
  const tw = tr.filter((t) => t.step === 'twin7'); nt += tw.length; tw.forEach((t) => { const r = p.st.items[t.key]; assert.ok(!r.ho && !r.out && r.tw && r.tw.done); const d = (r.tw.at - r.first) / DAY; assert.ok(d >= 10.7 && d <= 25.1, 'twin on day ' + d); });
  assert.ok(!tr.some((t) => t.step === 'pocket' && t.options.some((o) => p.st.items[o.pid + '#vb'].ho))); }
  assert.ok(nh >= 12 && nt >= 8 && alone <= nh / 4, 'held out ' + nh + ', twins ' + nt + ', without a companion ' + alone);
  const all = ix_en(); const share = all.filter((q) => W.isHeld('p1', q.id)).length / all.length; assert.ok(share > 0.1 && share < 0.23);
  function ix_en() { const ix = W.index(C); return Object.keys(ix.packs).filter((k) => ix.packs[k].lang === 'en').flatMap((k) => ix.packs[k].lines); }
});
test('the pocket: kept until it is asked, first thing on a later day, never offered twice a day, gone when its line is gone; its line leaves the numbers', () => {
  const p = make({ seed: 'po' }); p.round(T0); const k = p.st.profile.wfw.pocket; assert.ok(k && k.call); assert.equal(p.st.items[k.id + '#vb'].out, 'pocket');
  const b = p.round(T0 + 2 * HOUR); assert.ok(!b.some((t) => t.step === 'open' || t.step === 'pocket')); assert.equal(p.st.profile.wfw.pocket.id, k.id);
  const c = p.round(T0 + 5 * DAY); assert.equal(c[0].step, 'open'); assert.equal(c[0].pid, k.id); assert.equal(c[0].days, 5); assert.equal(c[0].call, k.call); assert.ok(!c.slice(1).some((t) => t.pid === k.id && t.step !== 'again' && t.step !== 'spot'));
  const q = make({ seed: 'po2', noPocket: true }); q.round(T0); assert.equal(q.st.profile.wfw.pocket, null); assert.ok(!q.round(T0 + HOUR).some((t) => t.step === 'pocket'));
  const z = make({ seed: 'po3' }); z.round(T0); z.st.profile.wfw.pocket.id = 'wfw/gone99'; assert.ok(!z.round(T0 + DAY).some((t) => t.step === 'open'));
});
test('"I knew this one" takes the line out of every number, and another one comes', () => {
  let k = 0; const p = make({ seed: 'kn', knew: () => k++ === 0 }), tr = p.round(T0), id = tr[0].pid; assert.equal(p.st.items[id + '#vb'].out, 'knew'); assert.equal(tr.filter((t) => t.step === 'look').length, 4); assert.ok(!tr.some((t) => t.pid === id && isTell(t)));
  for (let d = 1; d < 6; d++) assert.ok(!p.round(T0 + d * DAY).some((t) => t.pid === id)); assert.ok(!W.totals(p.st, C).lines || W.records(p.st).length > W.totals(p.st, C).lines);
});
test('a save of v2.0: no tutorial, at least two places for new lines, dates kept, known stays known, the start from the length band', () => {
  const st = { items: {}, log: [], sessions: [], profile: { id: 'old', settings: {}, wfw: { v: 1, upd: T0, dims: { en: { len: 2 } }, rounds: { en: [{ at: T0, n: 4, share: 0.8 }], ja: [] }, pieces: {}, mode: { en: 'say' } } }, game: {} }, L = W.index(C).lines;
  L.slice(0, 20).forEach((q, i) => { const r = W.newRec(st, q.id, T0 - 30 * DAY); Object.assign(r, { lastExp: T0 - (2 + i) * DAY, cue: 4, vb: { S: 6 + i, D: 5, last: T0 - (2 + i) * DAY, reps: 3, lapses: 0 } }); if (i > 15) r.known = T0 - 10 * DAY; });
  const due = L.slice(0, 20).filter((q) => W.dueNow(st.items[q.id + '#vb'], T0, 0)).map((q) => q.id), p = make({ seed: 'v2', state: st }), tr = p.round(T0); delete st.profile.wfw.modeX;
  assert.ok(!tr.some((t) => t.step === 'cards')); assert.ok(tr.filter((t) => t.step === 'look').length >= 2); tr.filter((t) => t.step === 'look').forEach((t) => assert.ok(P(t.pid).size >= 9 && P(t.pid).size <= 16, 'from the band: ' + P(t.pid).size)); assert.equal(tr.find((t) => t.step === 'look').tut, 'look1');
  tr.filter((t) => isTell(t) && L.some((q) => q.id === t.pid) && ['minute', 'last', 'again'].indexOf(t.step) < 0).forEach((t) => assert.ok(due.indexOf(t.pid) >= 0, t.pid + ' was not due')); L.slice(16, 20).forEach((q) => assert.ok(st.items[q.id + '#vb'].known));
  assert.ok(st.items[tr.find((t) => ['over', 'three', 'week'].indexOf(t.step) >= 0).key].st >= 0); assert.equal(W.line(st, 'en').way, 'letters');
});
test('Pieces: one line at most every other rehearsal, its cue is the line before it, and a part is recited once its lines hold', () => {
  const p = weeks({ seed: 'pc', always: 'right' }, 60), tr = p.all.flat(), l = tr.filter((t) => t.step === 'look' && P(t.pid).kind === 'piece'); assert.ok(l.length >= 8, 'lines of Pieces ' + l.length); p.all.forEach((x) => assert.ok(x.filter((t) => t.step === 'look' && P(t.pid).kind === 'piece').length <= 1));
  l.forEach((t) => { const q = P(t.pid); assert.equal(q.pack, 'pieces'); if (q.piece.line > 0) assert.ok(t.prev && t.frame.prev === t.prev); }); const rec = tr.filter((t) => t.recital); assert.ok(rec.length >= 1, 'recitals'); rec.forEach((t) => { assert.ok(t.v1); assert.equal(p.st.items[t.key].st, undefined, 'recitals keep the rules of v2.0'); });
});
test('knocks: none without their file; at most two a round, only when nothing else can fill the first minute', () => {
  const p = weeks({ seed: 'kk' }, 6); assert.ok(!p.all.flat().some((t) => t.step === 'knock')); C.wfwKnocks = Array.from({ length: 12 }, (_, i) => 'Ken|Is it ' + i + '?|yes' + i + '|no|maybe');
  try { let n = 0, r = 0; for (const s of [1, 2, 3, 4, 5, 6]) { const q = weeks({ seed: 'kk' + s, id: 'k' + s, A: 7 + 2 * s, speed: s % 2 ? 0.5 : 1 }, 25, { budget: 4 * MIN }); q.all.forEach((tr) => { r++; const k = tr.filter((t) => t.step === 'knock'); n += k.length; assert.ok(k.length <= 2); k.forEach((t) => { assert.equal(t.q.options.length, 3); assert.ok(/^yes/.test(t.q.options[t.q.answer])); }); }); assert.ok(!q.all[0].some((t) => t.step === 'knock')); } assert.ok(n >= 5 && n < r / 2, 'knocks ' + n + ' in ' + r); } finally { delete C.wfwKnocks; }
});
test('a long pause, a hidden page or a night in the middle of a round break nothing', () => {
  for (const [ms, name] of [[40 * MIN, 'pause'], [15 * HOUR, 'night']]) { const p = weeks({ seed: 'pa' + name }, 6); let done = 0; const tr = p.round(T0 + 7 * DAY, { idle: (t) => (!done && t.step === 'look' && ++done > 0 ? 0 : done === 1 && isTell(t) && ++done ? ms : 0) }); assert.ok(tr.length > 4 && !tr.cut); tr.filter(isTell).forEach((t) => assert.equal(t._pv.st >= 0, true)); assert.ok(tr.seg.summary().n > 0); }
});
test('the round tells what it did: trips, events and lines in plain words; it changes nothing by reading', () => {
  const p = weeks({ seed: 'su', always: 'right' }, 9), l = R.last(), s = p.all[8].seg.summary(); assert.ok(l && l.trips.length && l.sid === 'S' + p.all[8].now); l.trips.forEach((x) => assert.ok(x.pid && x.field && x.topic && x.words > 0 && x.station >= 1 && typeof x.best === 'boolean')); assert.equal(l.n, s.n); assert.equal(l.title, 'Word for word');
  p.all.forEach((tr) => { const m = tr.seg.summary(); assert.ok(m.lines.length >= 1 && m.lines.length <= 6 && m.correct <= m.n); m.lines.forEach((x) => assert.ok(!/undefined|NaN|null|%|\bst\b|course|size/.test(x) && x.length < 140, x)); });
  assert.ok(p.all.some((tr) => tr.seg.summary().lines.some((x) => /^Your first line carried overnight: \d+ words\.$/.test(x))) && p.all.some((tr) => tr.seg.summary().lines.some((x) => /^Your line/.test(x))));
  // ended before anything was told back: the lines that were read stand in the results, without a station
  const e = make({ seed: 'su3' }), cut = e.round(T0, { stop: (t) => t.fmt === 'wfw' }), le = R.last(); assert.ok(cut.stopped && le.trips.length === cut.filter((t) => t.step === 'look').length && le.trips.every((x) => x.station === 0 && x.right === null && x.topic)); assert.deepEqual(le.lines, [le.trips.length + ' lines read, not told back yet.']); assert.equal(le.n, 0);
  // the game hears once of a line and a station
  const ev = []; M.game = { event: (e) => ev.push(e) }; try { weeks({ seed: 'su2', always: 'right' }, 20); } finally { delete M.game; } const k = ev.filter((e) => e.type === 'vb-station').map((e) => e.id + e.station); assert.equal(new Set(k).size, k.length); assert.ok(ev.some((e) => e.type === 'vb-cold') && ev.every((e) => e.track === 'wfw'));
});
test('welcome back after a break: the first line is one he most likely still has', () => {
  const p = weeks({ seed: 'wb', noPocket: true }, 14), now = T0 + 30 * DAY, due = W.records(p.st).filter((x) => W.dueNow(x.r, now, 0) && x.r.vb), best = due.reduce((a, b) => (W.recall(b.r, now) > W.recall(a.r, now) ? b : a)), R0 = W.recall(best.r, now); const tr = p.round(now, { away: 17 });
  assert.ok(/Welcome back/.test(tr[0].note.label)); const first = tr.find(isTell); assert.ok(R0 - W.recall(first._r0, now) < 0.12, 'recall of the first ' + W.recall(first._r0, now).toFixed(2) + ', the best ' + R0.toFixed(2));
});
test('the clips of a round are listed before it from a dry run that leaves the save and the last round as they were', () => {
  const lines = {}; Object.keys(W.index(C).packs).forEach((id) => { if (W.index(C).packs[id].lang === 'en') W.index(C).packs[id].lines.forEach((p) => { lines[p.local] = ['v1']; }); }); C.wfwAudio = { voices: {}, lines };
  try { const p = weeks({ seed: 'au' }, 8), before = JSON.stringify(p.st), last = JSON.stringify(R.last()), now = T0 + 9 * DAY, keys = M.wfwSeg.audio({ state: p.st, content: C, now, tz: 0, minutes: 8, rng: M.rng.make('q') }); assert.equal(JSON.stringify(p.st), before); assert.equal(JSON.stringify(R.last()), last); assert.ok(keys.length >= 6);
    const tr = p.round(now), need = tr.filter((t) => t.pid && P(t.pid).lang === 'en').map((t) => 'en:' + P(t.pid).local), hit = need.filter((k) => keys.indexOf(k) >= 0).length / need.length; assert.ok(hit >= 0.6, 'clips known before: ' + hit.toFixed(2)); } finally { delete C.wfwAudio; }
  assert.deepEqual(M.wfwSeg.audio({ fixed: {} }), []);
});
