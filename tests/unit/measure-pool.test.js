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
  assert.equal(rec.schema, 'machi-pool'); assert.equal(rec.v, 1);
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
