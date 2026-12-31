// Word for word inside a session (src/engine/plan.js, CONTRACTS-6 §5): the step of a player who follows it, split into a part
// that opens the session and one that closes it, in one piece when it is the only district or the share is short, and in
// Free play. A fixture stands in for the Japanese district; the lines are the real ones.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'tests/sim/fixture.js', 'tests/sim/rehearsal-player.js']) load(f);
const again = { 'src/core/util.js': 1, 'src/core/rng.js': 1, 'src/engine/fsrs.js': 1, 'src/engine/actr.js': 1, 'src/engine/teach.js': 1, 'src/content/words.js': 1, 'src/content/sents.js': 1, 'src/content/stories.js': 1 };
M.wfwPlayer.FILES.filter((f) => !again[f]).forEach((f) => load(f)); readJSON('src/manifest.d/packs21.json').content.forEach((f) => load(f));
const MIN = 60000, DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0), W = M.wfw;
const JA = M.fixture.content({ words: 150, seed: 5 });
Object.keys(M.content).filter((k) => /^wfw/.test(k)).forEach((k) => { JA[k] = M.content[k]; }); M.content = JA;
const save = (tracks, minutes) => ({ created: T0 - 30 * DAY, items: {}, profile: { id: 'p', stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: minutes || 15 },
  tracks: tracks.reduce((o, t) => { o[t] = { id: t, added: T0 - 30 * DAY, active: true, upd: 1 }; return o; }, { ja: { id: 'ja', added: T0 - 30 * DAY, active: tracks.indexOf('ja') >= 0, upd: 0 } }) }, log: [], sessions: [], game: {} });
const players = new Map();
// Plays a whole session. o: mode, minutes, pick, part, slow(t) → extra ms for a trial of another district
function play(st, now, o) {
  o = o || {};
  if (!players.has(st)) players.set(st, M.wfwPlayer.make({ state: st, seed: 'd' }));
  const pl = players.get(st), plan = M.plan.create(st, JA, now, M.rng.make('d/' + now), { mode: o.mode || 'guided', minutes: o.minutes || 15, pick: o.pick, part: o.part }), out = [];
  let a = 0;
  for (let n = 0; n < 400; n++) {
    const t = plan.next(now + a, a); if (!t) break;
    let d = 9000;
    if (t.ex === 'wfw-quick') t.out = { share: 1, total: 6, exact: 6 }; else if (t.seg === 'wfw') d = pl.act(t, now + a) * 1000; else if (o.slow) d += o.slow(t, a) || 0;
    t._at = a; t._d = d; const res = { id: t.id, key: t.key, correct: t.seg === 'wfw' ? !!(t.out && (t.out.right || t.fmt === 'study')) : true, at: now + a + d, rtMs: 1500 };
    plan.record(res, {}); a += d + 700; out.push(t);
  }
  out.ms = a; out.plan = plan; out.sum = plan.summary(); st.sessions.push({ id: plan.id, start: now, end: now + a, n: out.length });
  out.wfw = out.filter((t) => t.seg === 'wfw'); return out;
}
const steps = (tr) => tr.plan._debug.steps.map((s) => (s.kind === 'core' ? 'core:' + s.part : s.id + (s.split ? ':' + s.split : ''))), parts = (tr) => tr.map((t) => (t.seg === 'wfw' ? 'w' : '-')).join('').replace(/(.)\1+/g, '$1');

test('a guided session of a player of two districts: Word for word opens it and closes it, with the rest in between; one row in the summary', () => {
  const st = save(['ja', 'wfw']); let two = 0, gaps = [];
  for (let d = 0; d < 9; d++) {
    const tr = play(st, T0 + d * DAY); assert.equal(tr.sum.errors.length, 0, tr.sum.errors.join()); const s = steps(tr); assert.equal(s[0], 'wfw:a', s.join(' ')); assert.equal(s.filter((x) => d || x !== 'core:tail').pop(), 'wfw:b', s.join(' ')); assert.ok(s.indexOf('core:main') > 0); assert.ok(tr.ms > 13.5 * MIN, 'the session is used: ' + Math.round(tr.ms / 1000));
    const rows = tr.sum.segs.filter((x) => x.id === 'wfw'); assert.equal(rows.length, 1); assert.ok(rows[0].lines.length >= 1 && rows[0].n >= 2); assert.ok(Math.abs(rows[0].ms - tr.wfw.reduce((x, t) => x + t._d + 700, 0)) < 12000, 'both parts in one row');
    assert.ok(tr.ms <= 17 * MIN + 30000, 'length ' + Math.round(tr.ms / 1000));
    if (d === 0) { assert.equal(parts(tr), 'w-', 'the first rehearsal is one piece'); assert.equal(tr.wfw.filter((t) => t.step === 'last').length, 2); continue; }
    if (parts(tr) === 'w-w') two++; const b = tr.slice(tr.map((t) => t.seg).lastIndexOf('core') + 1); assert.ok(b.every((t) => t.seg === 'wfw' && t.step !== 'look' && t.step !== 'cards'), 'the end: ' + b.map((t) => t.step).join());
    b.filter((t) => t.step === 'last').forEach((t) => gaps.push(t.gap));
  }
  assert.ok(two >= 7, 'opened and closed ' + two); assert.ok(gaps.length >= 8 && Math.min.apply(null, gaps) >= 180, 'the gap of the last call ' + gaps.join());
  const rows = st.log.filter((e) => e.seg === 'wfw' && e.x && e.x.gp !== undefined); assert.ok(rows.length > 30 && rows.every((e) => e.x.st && e.x.md && typeof e.x.sh === 'number' && e.key), 'log rows carry x');
  // a player of Japanese alone never gets the step
  const only = save(['ja']); assert.ok(!steps(play(only, T0)).some((s) => /^wfw/.test(s))); assert.equal(only.profile.wfw, undefined);
});
test('a memory check comes first, then the first part', () => {
  const old = M.probes; M.probes = Object.assign({}, old, { due: () => 'probe-zz' });
  M.plan.register('probe-zz', { role: 'opener', title: 'check', modes: { guided: 1 }, minMs: 20000, maxMs: 40000, eligible: () => 1, create: () => { let k = 0; return { next: () => (k++ < 2 ? { ex: 'probe-zz', fmt: 'study', key: null } : null), record: () => null, summary: () => ({ title: 'check', lines: [], n: 0, correct: 0 }) }; } });
  try { const st = save(['ja', 'wfw']); play(st, T0); const s = steps(play(st, T0 + DAY)); assert.deepEqual(s.slice(0, 2), ['probe-zz', 'wfw:a'], s.join(' ')); assert.equal(s[s.length - 1], 'wfw:b'); } finally { delete M.plan.segments['probe-zz']; if (old) M.probes = old; else delete M.probes; }
});
test('the middle of the session runs over: the last call is not skipped, and it has the long gap', () => {
  const st = save(['ja', 'wfw']); for (let d = 0; d < 4; d++) play(st, T0 + d * DAY);
  let seen = 0; for (let d = 4; d < 9; d++) { const tr = play(st, T0 + d * DAY, { slow: (t, a) => (a > 9 * MIN ? 45000 : 12000) }), looks = tr.wfw.filter((t) => t.step === 'look').length, last = tr.wfw.filter((t) => t.step === 'last'); if (looks) { seen++; assert.ok(last.length >= 1, 'day ' + d + ': ' + tr.wfw.map((t) => t.step).join()); assert.ok(last.every((t) => t.gap >= 240)); } assert.ok(tr.ms <= 15 * MIN + M.plan.params.hardGraceMs + 60000, 'length ' + Math.round(tr.ms / 1000)); assert.equal(tr[tr.length - 1].seg, 'wfw'); }
  assert.ok(seen >= 3);
});
test('the only district: one piece of up to fifteen minutes; a short share: one step at the end', () => {
  const st = save(['wfw'], 20); play(st, T0, { minutes: 20 }); const tr = play(st, T0 + DAY, { minutes: 20 }); assert.deepEqual(steps(tr), ['wfw']); assert.ok(tr.plan._debug.steps[0].plan <= 15 * MIN);
  let most = 0; for (let d = 2; d < 14; d++) most = Math.max(most, play(st, T0 + d * DAY, { minutes: 20 }).ms); assert.ok(most > 10 * MIN && most < 17 * MIN, 'longest ' + Math.round(most / 1000));
  const s5 = save(['ja', 'wfw'], 6); play(s5, T0, { minutes: 6 }); const x = steps(play(s5, T0 + DAY, { minutes: 6 })); assert.equal(x[x.length - 1], 'wfw', x.join(' ')); assert.ok(x.indexOf('wfw:a') < 0);
});
test('Free play: a rehearsal, the long one, by ear, Quick lines; the first rehearsal is not cut by a short budget', () => {
  const st = save(['ja', 'wfw']), one = play(st, T0, { mode: 'free', pick: 'wfw', minutes: 2 }); assert.deepEqual(one.wfw.map((t) => t.step), ['look', 'look', 'minute', 'minute', 'look', 'last', 'last', 'minute', 'pocket', 'setup']); assert.ok(one.ms > 2 * MIN && one.ms < 5.5 * MIN);
  let long = 0; for (let d = 1; d < 12; d++) long = Math.max(long, play(st, T0 + d * DAY, { mode: 'free', pick: 'wfw', part: 'long', minutes: 14 }).ms); assert.ok(long > 9 * MIN && long <= 15.2 * MIN, 'long ' + Math.round(long / 1000));
  const h = play(st, T0 + 13 * DAY, { mode: 'free', pick: 'wfw', part: 'hear', minutes: 8 }); assert.ok(h.wfw.filter((t) => t.fmt === 'wfw' && t.ex === 'wfw').every((t) => t.ask === 'type')); assert.ok(h.ms < 9.2 * MIN);
  const q = play(st, T0 + 14 * DAY, { mode: 'free', pick: 'wfw', part: 'quick', minutes: 5 }); assert.ok(q.length > 10 && q.every((t) => t.ex === 'wfw-quick'));
});
