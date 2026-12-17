// Poolable export and pooling (PLAN §8; R3 5c): no name unless typed, no dates / time zone / locale / user agent unless
// switched on, no Moments text, no typed answers; a random install ID that is not the profile id; merge recovers known
// group numbers from synthetic players; parse takes files, arrays and several pasted exports.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/actr.js', 'src/engine/organic.js', 'src/engine/glyphs.js', 'src/engine/lures.js', 'src/engine/probe-tasks.js', 'src/engine/probes.js', 'src/engine/probe-seg.js', 'src/engine/meters-log.js', 'src/engine/meters-stats.js', 'src/engine/meters.js', 'src/engine/pool.js']) load(f);
for (const c of ['meta', 'kana', 'words', 'probe']) load('src/content/' + c + '.js');
const DAY = 86400000, T0 = Date.UTC(2026, 2, 2, 18);
function player(id, o) {
  o = o || {};
  const st = { profile: { id, nickname: o.nick || '', stage: 1, placement: { v: 2, kana: true }, settings: { minutes: 15, retention: 0.85, mode: 'guided' } }, sessions: [], probes: {}, items: {}, log: [], game: {} };
  for (let d = 0; d < 3; d++) st.sessions.push({ id: 's' + d, start: T0 + d * DAY, end: T0 + d * DAY + 6e5, activeMs: 6e5, n: 40, correct: 30, newN: 8 });
  st.game['moment:a'] = { id: 'a', text: 'met Ken at the station', at: T0, held: 0, reps: [], chk: [T0 + 22 * DAY, 4], upd: T0 };
  // N2 run with typed answers
  const r = M.probes.begin(st, 'n2', T0 + DAY, 0, { ph: 'base', k: 0 }, M.content);
  r.parts.main = { st: T0 + DAY, done: T0 + DAY + 1e5, sc: { shown: 36 } };
  r.parts.t1 = { done: T0 + 2 * DAY, recall: { n: 12, ok: 8, acc: 0.667 }, recog: { n: 12, ok: 10, acc: 0.833, corr: 0.778 }, trR: [[0, 1, -1, 3000, 'secret typed text']], delayH: 24 };
  return st;
}
test('the export carries no name, dates, time zone, locale, user agent, Moments text or typed answers unless switched on', () => {
  const st = player('profile-xyz-123');
  const rec = M.pool.record(st, { now: T0 + 5 * DAY, tz: -120, envLocale: 'de-DE', envUa: 'Mozilla/5.0 Test' });
  const txt = JSON.stringify(rec);
  assert.equal(rec.schema, 'machi-pool'); assert.equal(rec.v, M.pool.V);
  assert.ok(rec.id && rec.id !== 'profile-xyz-123' && txt.indexOf('profile-xyz-123') < 0, 'install id is not the profile id');
  assert.ok(!('nick' in rec));
  for (const bad of ['2026-03', 'de-DE', 'Mozilla', '-120', 'station', 'secret typed text', String(T0)]) assert.ok(txt.indexOf(bad) < 0, 'leaks ' + bad);
  assert.equal(rec.days, 5);
  assert.equal(rec.probes[0].day, 1);
  assert.equal(rec.moments ? rec.moments.notes == null || typeof rec.moments.notes === 'number' : true, true);
});
test('switched on: dates, time zone, locale and device go in; a typed nickname goes in', () => {
  const st = player('p2', { nick: '  Tanuki  ' });
  const rec = M.pool.record(st, { now: T0 + 5 * DAY, tz: -120, dates: true, withTz: true, locale: true, ua: true, envLocale: 'de-DE', envUa: 'Mozilla/5.0 Test' });
  assert.equal(rec.nick, 'Tanuki'); assert.equal(rec.firstDate, '2026-03-02'); assert.equal(rec.tzOffsetMin, -120); assert.equal(rec.locale, 'de-DE'); assert.ok(rec.ua.indexOf('Mozilla') === 0);
});
test('parse: one export, an array, or several pasted after one another; junk is skipped', () => {
  const a = M.pool.record(player('a'), { now: T0 + 5 * DAY }), b = M.pool.record(player('b'), { now: T0 + 5 * DAY });
  assert.equal(M.pool.parse(JSON.stringify(a)).length, 1);
  assert.equal(M.pool.parse(JSON.stringify([a, b])).length, 2);
  assert.equal(M.pool.parse('my export:\n' + JSON.stringify(a) + '\n\nand {not json} ' + JSON.stringify(b)).length, 2);
  assert.equal(M.pool.parse('{"schema":"other"}').length, 0);
});
test('merge recovers between- and within-person SDs, retest r, practice and burst change from synthetic players', () => {
  const recs = [], rng = M.rng.make('pool');
  const g = () => { let u = 0; for (let i = 0; i < 12; i++) u += rng.next(); return u - 6; };
  for (let i = 0; i < 400; i++) {
    const trait = 0.3 + 0.1 * g(), runs = [];
    const mk = (n, ph, k, v) => ({ p: 'm2', n, ph, k, form: { h: 'x' }, day: n * 3, exp: { main: 3 }, parts: { main: { done: 1, sc: { ldi: v } } }, void: 0 });
    runs.push(mk(1, 'runin', 0, trait - 0.08 + 0.05 * g()));
    runs.push(mk(2, 'base', 0, trait + 0.05 * g()));
    runs.push(mk(3, 'base', 0, trait + 0.02 + 0.05 * g()));
    runs.push(mk(4, 'burst', 1, trait + 0.06 + 0.05 * g()));
    runs.push(mk(5, 'burst', 1, trait + 0.06 + 0.05 * g()));
    recs.push({ schema: 'machi-pool', v: 1, id: 'id' + i, days: 40, made: 40, probes: runs, n1: [], meters: { near: { read: 'up' } } });
  }
  recs.push(recs[0]); // a duplicate counts once
  const P = M.pool.merge(recs), x = P.parts.m2;
  assert.equal(P.n, 400); assert.equal(x.n, 400);
  assert.ok(Math.abs(x.sdWithin - 0.05) < 0.008, 'within ' + x.sdWithin);
  assert.ok(Math.abs(x.sdBetween - Math.sqrt(0.01 + 0.0025 / 2)) < 0.012, 'between ' + x.sdBetween);
  assert.ok(x.r12 > 0.7 && x.r12 < 0.9, 'r12 ' + x.r12);
  assert.ok(Math.abs(x.change[1].mean - 0.05) < 0.01, 'burst change ' + x.change[1].mean);
  assert.ok(Math.abs(x.pe - 0.02) < 0.01, 'practice b1→b2 ' + x.pe);
  assert.ok(x.practice[0] < x.practice[1], 'run-in lower than baseline');
  assert.equal(P.reads.near.up, 400);
  const N = M.pool.norms(P, 10);
  assert.ok(N.parts.m2 && Math.abs(N.parts.m2.s - x.sdWithin) < 1e-9 && N.parts.m2.smc > 0);
});
test('adopted norms change a meter part: the prior SD and practice effect come from the pool', () => {
  const st = player('n');
  st.probes.norms = { parts: { m2: { s: 0.2, pe: 0.1, smc: 1 } }, upd: 1 };
  // two baseline runs and one finished burst of M2
  [['base', 0, 2, 0.3], ['base', 0, 3, 0.32], ['burst', 1, 30, 0.45], ['burst', 1, 31, 0.47]].forEach(([ph, k, d, v], i) => {
    st.probes['m2:' + (i + 1)] = { p: 'm2', n: i + 1, ph, k, form: { seed: 'x' }, day: M.util.dayIndex(T0, 0) + d, at: T0 + d * DAY, exp: {}, parts: { main: { st: 1, done: T0 + d * DAY, sc: { ldi: v } } }, done: 1, void: 0, upd: 1 };
  });
  const m = M.meters.compute(st, T0 + 32 * DAY, 0), p = m.parts.m2;
  assert.ok(Math.abs(p.diff - (0.155 * (30.5 - 2.5) / (30.5 - 2.5) - 0.1)) < 0.05, 'practice effect subtracted ' + p.diff);
  delete st.probes.norms;
  const p2 = M.meters.compute(st, T0 + 32 * DAY, 0).parts.m2;
  assert.ok(p2.diff > p.diff + 0.05);
});

// v2 (CONTRACTS-5 §4): districts and release labels on rows, transfer tags for the new exercises, readouts as numbers,
// the Shelf's hold-out as counts under a one-way id, never any text; version-1 exports still import and pool.
test('v2: rows carry their district and a release label, new exercises their bet, and no text leaves', () => {
  load('src/engine/fsrs.js'); load('src/engine/measure.js');
  M.track = { followed: (s) => (s.profile.tracks ? Object.keys(s.profile.tracks).filter((k) => s.profile.tracks[k].active) : ['ja']), rowOf: (k) => (/#vb$/.test(k) || k.indexOf('wfw/') === 0 ? 'wfw' : k.indexOf('mat/') === 0 ? 'mat' : 'ja') };
  const st = player('p-v2');
  st.profile.tracks = { ja: { id: 'ja', added: T0, active: true }, wfw: { id: 'wfw', added: T0 + DAY, active: true }, mat: { id: 'mat', added: T0 + 2 * DAY, active: true } };
  st.mat = { docs: { 'doc-secret-title': { id: 'doc-secret-title', title: 'My private notes' } } };
  st.sessions[1].rel = '2.0.0';
  st.log.push({ id: 'a-1', key: 'wfw/l03#vb', ex: 'wfw', fmt: null, correct: true, ns: 1, x: { sh: 100 }, at: T0 + DAY + 1000 });
  st.log.push({ id: 'a-2', key: 'mat/doc-secret-title.i1#cz', ex: 'shelf', fac: 'or', fmt: 'or', correct: true, at: T0 + DAY + 2000 });
  st.log.push({ id: 'a-3', key: 's:00010#vb', ex: 'wfw-spot', fmt: 'choice4', correct: false, at: T0 + DAY + 3000 });
  M.shelf = { measureData: () => ({ track: 'mat', items: [{ id: 'mat/doc-secret-title.i1', doc: 'doc-secret-title', held: true, firstMet: T0, checks: [{ at: T0 + 7 * DAY, day: 7, ok: 0, form: 'cz', cueFree: true }] }, { id: 'mat/doc-secret-title.i2', doc: 'doc-secret-title', held: false, firstMet: T0, checks: [{ at: T0 + 7 * DAY, day: 7, ok: 1, form: 'cz', cueFree: true }] }], firsts: [], reviews: [] }) };
  st.items['wfw/l03#vb'] = { first: T0 + DAY, arm: 'mf' }; st.items['wfw/l04#vb'] = { first: T0 + DAY, arm: 'pl', armForced: 1 };
  M.wfw = { measureData: () => ({ track: 'wfw', items: [], firsts: [{ id: 'wfw/l03', track: 'wfw', firstMet: T0 + DAY, at: T0 + 2 * DAY, ok: 1, form: 'type', cueFree: true }], reviews: [] }) };
  const rec = M.pool.record(st, { now: T0 + 9 * DAY, appVersion: '2.0.0' }), txt = JSON.stringify(rec);
  assert.deepEqual(rec.wfwArms.map((r) => [r.arm, r.forced, r.first]), [['mf', 0, 1], ['pl', 1, null]]);
  assert.ok(txt.indexOf('wfw/l03') < 0, 'no passage ids');
  const g2 = M.pool.merge([rec]); assert.deepEqual([g2.arms.mf.n, g2.arms.mf.ok, g2.arms.pl.n], [1, 1, 0]);
  assert.equal(rec.release, '2.0.0');
  assert.deepEqual(rec.sessions[1].trk, ['mat', 'wfw']); assert.equal(rec.sessions[1].rel, '2.0.0'); assert.equal(rec.sessions[0].rel, null);
  const ex = Object.values(rec.exercises);
  assert.ok(ex.some((x) => x.trk === 'wfw' && x.ex === 'wfw' && /sentence repetition/.test(x.tag)));
  assert.ok(ex.some((x) => x.trk === 'wfw' && x.ex === 'wfw-spot' && /near-misses/.test(x.tag)));
  assert.ok(ex.some((x) => x.trk === 'mat' && x.ex === 'shelf:or' && /worked examples/.test(x.tag)));
  for (const k of Object.keys(M.pool.TAG)) assert.ok(typeof M.pool.TAG[k] === 'string' && M.pool.TAG[k].length > 3);
  assert.ok(rec.districts && rec.districts.mat && rec.districts['*']); assert.equal(rec.tracks.length, 3);
  assert.equal(rec.holdout.length, 1); assert.deepEqual(rec.holdout[0].d7, { t: [1, 1], h: [0, 1] });
  for (const bad of ['doc-secret-title', 'My private notes', 'secret typed text']) assert.ok(txt.indexOf(bad) < 0, 'leaks ' + bad);
  assert.ok(rec.probes.every((p) => typeof p.trk === 'string'));
});
test('v2: version-1 exports still import and pool next to version-2 ones', () => {
  const v2 = M.pool.record(player('n-v2'), { now: T0 + 5 * DAY }), v1 = JSON.parse(JSON.stringify(M.pool.record(player('n-v1'), { now: T0 + 5 * DAY })));
  v1.v = 1; delete v1.districts; delete v1.tracks; delete v1.release; v1.exercises = { recall: { n: 10, ok: 7, tag: 'decontextualised retrieval' } };
  assert.equal(M.pool.parse(JSON.stringify([v1, v2])).length, 2);
  const g = M.pool.merge([v1, v2]);
  assert.equal(g.n, 2); assert.deepEqual(g.versions, { 1: 1, 2: 1 });
  assert.equal(M.pool.valid(Object.assign({}, v2, { v: M.pool.V + 1 })), false);
});

test('C5/C11: hold-out source ids are salted per install (same text, two players, two ids; not the plain hash); a resting district exports as off', () => {
  load('src/engine/fsrs.js'); load('src/engine/measure.js');
  M.track = { followed: (s) => (s.profile.tracks ? Object.keys(s.profile.tracks).filter((k) => s.profile.tracks[k].active === true) : ['ja']), rowOf: (k) => (k.indexOf('mat/') === 0 ? 'mat' : 'ja') };
  const mk = (pid) => {
    const st = player(pid);
    st.profile.tracks = { ja: { id: 'ja', added: T0, active: true }, mat: { id: 'mat', added: T0, active: true }, wfw: { id: 'wfw', added: T0, active: 0 } };
    st.mat = { docs: { d123abc: { id: 'd123abc' } } };
    return st;
  };
  M.shelf = { measureData: () => ({ track: 'mat', items: [{ id: 'mat/d123abc.i1', doc: 'd123abc', held: true, firstMet: T0, checks: [{ at: T0 + 7 * DAY, day: 7, ok: 1, form: 'cz', cueFree: true }] }], firsts: [], reviews: [] }) };
  M.wfw = { measureData: () => ({ track: 'wfw', items: [], firsts: [], reviews: [] }) };
  const a = M.pool.record(mk('pa'), { now: T0 + 9 * DAY }), b = M.pool.record(mk('pb'), { now: T0 + 9 * DAY });
  assert.equal(a.holdout.length, 1); assert.notEqual(a.holdout[0].src, b.holdout[0].src);
  const plain = ('00000000' + (M.util.hash('pool|d123abc') >>> 0).toString(16)).slice(-8);
  assert.ok(a.holdout[0].src.indexOf(plain) !== 0, 'not the unsalted hash of the document id');
  assert.equal(a.tracks.find((t) => t.trk === 'wfw').on, 0);
});
