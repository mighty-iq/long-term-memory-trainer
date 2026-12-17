// v2.0 readouts (PLAN-v2 §8; CONTRACTS-5 §3): the statistics (contrast, logitShift), M.measure per district with
// stubbed district rows (w3's measureData shape), Japanese rows from a log and Word keeper records, the hold-out per
// source and its game event, the district-aware headline, baselines.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/meters-stats.js', 'src/engine/meters-log.js', 'src/engine/probes.js', 'src/engine/measure.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 2, 2, 18, 0, 0), ST = M.metersStats, MS = M.measure;
const rngOf = (s) => M.rng.make(s);

test('contrast: proportions read up for a large gap, wait below three a side, flat for many equal checks', () => {
  const up = ST.contrast([1, 1, 1, 1, 1, 1, 0, 1, 1, 1], [0, 0, 1, 0, 0, 0, 0, 1]);
  assert.equal(up.read, 'up'); assert.ok(up.diff > 0.5 && up.lo > 0);
  const few = ST.contrast([1, 1], [0, 0, 0]);
  assert.equal(few.read, 'unclear'); assert.equal(few.diff, null); assert.equal(few.etaT, 1);
  const r = rngOf('flat'), a = [], b = [];
  for (let i = 0; i < 400; i++) { a.push(r.next() < 0.6 ? 1 : 0); b.push(r.next() < 0.6 ? 1 : 0); }
  const fl = ST.contrast(a, b);
  assert.ok(fl.read === 'flat' || fl.read === 'unclear'); assert.ok(Math.abs(fl.diff) < 0.12);
});

test('contrast: shares use a Welch difference with a prior spread', () => {
  const c = ST.contrast([0.9, 0.8, 1, 0.85, 0.95], [0.3, 0.2, 0.5, 0.4]);
  assert.equal(c.read, 'up'); assert.ok(c.df > 2 && c.df < 60);
  const d = ST.contrast([0.5, 0.6, 0.4], [0.5, 0.55, 0.45]);
  assert.notEqual(d.read, 'up');
});

// sessions of checks from a person whose logit shifts by `shift` after day `at`
function sessions(seed, n, shift, at, per) {
  const r = rngOf(seed), out = [];
  for (let d = 0; d < n; d++) {
    const obs = [];
    for (let i = 0; i < (per || 30); i++) {
      const k = i % 3 === 0 ? 'a:first' : i % 3 === 1 ? 'b:rev' : 'c:week', base = k === 'a:first' ? 0.4 : k === 'b:rev' ? 1.6 : -0.8;
      const p = 1 / (1 + Math.exp(-(base + (d >= at ? shift : 0))));
      obs.push({ y: r.next() < p ? 1 : 0, k, x: k === 'a:first' ? { 'a:lg': Math.log(1 + (i % 4)) } : undefined });
    }
    out.push({ obs });
  }
  return out;
}

test('logitShift: building before kB + kC sessions, then a reading with a base rate and an interval', () => {
  const b = ST.logitShift(sessions('b', 10, 0, 99));
  assert.equal(b.building, true); assert.equal(b.sessionsToClear, 6);
  const r = ST.logitShift(sessions('r', 30, 0, 99));
  assert.equal(r.building, false); assert.ok(r.p0 > 0.3 && r.p0 < 0.8); assert.ok(r.lo < r.diff && r.diff < r.hi);
  assert.equal(r.nBase, 10); assert.equal(r.nCur, 10);
});

test('logitShift: a large late gain reads up; no change does not', () => {
  const up = ST.logitShift(sessions('u', 36, 1.2, 14), { z: 2.33 });
  assert.equal(up.read, 'up', JSON.stringify({ diff: up.diff, lo: up.lo }));
  let ups = 0;
  for (let s = 0; s < 20; s++) if (ST.logitShift(sessions('n' + s, 36, 0, 99), { z: 2.33 }).read === 'up') ups++;
  assert.ok(ups <= 2, 'false ups ' + ups);
});

test('logitShift: the projected wait is finite for a player with checks, and shorter with more checks a day', () => {
  const few = ST.logitShift(sessions('p1', 20, 0, 99, 8)), many = ST.logitShift(sessions('p2', 20, 0, 99, 60));
  const tf = ST.projectShift(few, few.n, Object.assign({}, ST.shiftParams, { target: 0.45 })), tm = ST.projectShift(many, many.n, Object.assign({}, ST.shiftParams, { target: 0.45 }));
  assert.ok(tm != null && (tf == null || tm < tf), JSON.stringify({ tf, tm }));
});

// a state following Japanese, Word for word and the Shelf, with stubbed district rows
function stubbed(o) {
  o = o || {};
  const state = { profile: { id: 'p1', tracks: { ja: { id: 'ja', added: T0, active: true }, wfw: { id: 'wfw', added: T0, active: true }, mat: { id: 'mat', added: T0, active: true } } }, items: {}, log: [], probes: {}, sessions: [], mat: { docs: { d1: { id: 'd1' }, d2: { id: 'd2' } } } };
  M.track = { followed: (s) => Object.keys(s.profile.tracks).filter((k) => s.profile.tracks[k].active), rowOf: (k) => (k.indexOf('wfw/') === 0 || /#vb$/.test(k) ? 'wfw' : k.indexOf('mat/') === 0 ? 'mat' : 'ja') };
  const items = (track, nT, nH, pT, pH, doc) => {
    const r = rngOf(track + nT + nH), out = [];
    for (let i = 0; i < nT; i++) out.push({ id: track + '/t' + i, track, doc: doc && doc(i), held: false, kind: track === 'wfw' ? 'twin' : undefined, firstMet: T0 + i * DAY, checks: [{ at: T0 + (i + 8) * DAY, day: 7, ok: track === 'wfw' ? Math.min(1, pT + 0.1 * r.next()) : (r.next() < pT ? 1 : 0), form: 'cz', cueFree: true }] });
    for (let i = 0; i < nH; i++) out.push({ id: track + '/h' + i, track, doc: doc && doc(i), held: true, firstMet: T0 + i * DAY, checks: o.noHeldChecks ? [] : [{ at: T0 + (i + 7) * DAY, day: 7, ok: track === 'wfw' ? Math.max(0, pH + 0.1 * r.next()) : (r.next() < pH ? 1 : 0), form: track === 'wfw' ? 'type' : 'cz', cueFree: true }].concat(track === 'mat' ? [{ at: T0 + (i + 28) * DAY, day: 28, ok: 0, form: 'cz', cueFree: true }] : []) });
    return out;
  };
  const firsts = (track) => { const r = rngOf('f' + track), a = []; for (let d = 1; d < 30; d++) for (let i = 0; i < 3; i++) a.push({ id: track + '/f' + d + i, track, firstMet: T0 + (d - 1) * DAY, at: T0 + d * DAY + i * 60000, ok: r.next() < 0.6 ? 1 : 0, form: 'cz', cueFree: true, d: 1 }); return a; };
  const reviews = (track) => { const r = rngOf('r' + track), a = []; for (let d = 1; d < 30; d++) for (let i = 0; i < 6; i++) a.push({ id: track + '/r' + i, track, at: T0 + d * DAY + i * 90000, gap: 2, S: 4, ok: r.next() < 0.8 ? 1 : 0, form: 'cz', cueFree: true }); return a; };
  M.wfw = { measureData: () => ({ track: 'wfw', items: items('wfw', o.nT == null ? 8 : o.nT, o.nH == null ? 6 : o.nH, 0.85, 0.3), firsts: firsts('wfw'), reviews: reviews('wfw') }) };
  M.shelf = { measureData: () => ({ track: 'mat', items: items('mat', 10, 10, 0.9, 0.2, (i) => (i < 5 ? 'd1' : 'd2')), firsts: firsts('mat'), reviews: reviews('mat') }) };
  return state;
}

test('district: kept reads up with a training benefit; keeping reads from the pooled checks; "*" pools districts', () => {
  const st = stubbed(), now = T0 + 40 * DAY;
  const w = MS.district(st, 'wfw', now);
  assert.equal(w.kept.status, 'ready'); assert.equal(w.kept.read, 'up', w.kept.text); assert.ok(/Trained \d+%, set aside \d+%/.test(w.kept.text));
  assert.equal(w.keeping.status, 'ready'); assert.ok(typeof w.keeping.bound === 'number'); assert.ok(/points/.test(w.keeping.text));
  const m = MS.district(st, 'mat', now);
  assert.equal(m.kept.read, 'up'); assert.ok(/After 28 days: set aside 0 of 10\./.test(m.kept.text), m.kept.text);
  const all = MS.district(st, '*', now);
  assert.equal(all.kept, null); assert.equal(all.keeping.status, 'ready'); assert.ok(all.keeping.n >= w.keeping.n);
});

test('district: kept waits with the checks so far and when the next set-aside check comes', () => {
  const st = stubbed({ nT: 2, nH: 3, noHeldChecks: true }), now = T0 + 5 * DAY;
  const k = MS.district(st, 'wfw', now).kept;
  assert.equal(k.status, 'waiting'); assert.equal(k.eta, 2); assert.ok(/next check comes in about 2 days/.test(k.text), k.text);
});

test('district: no rows means status none with a plain line; a failing measureData is reported, not thrown', () => {
  const st = stubbed();
  M.wfw = { measureData: () => { throw new Error('boom'); } };
  const errs = []; M.errors = { add: (w, m) => errs.push(w + ':' + m) };
  const w = MS.district(st, 'wfw', T0 + 3 * DAY);
  assert.equal(w.kept.status, 'none'); assert.equal(w.keeping.status, 'none'); assert.ok(errs.some((e) => /measure\.wfw:boom/.test(e)));
  delete M.errors;
});

test('Japanese rows: first answers on a later day, trained words at 6–14 days, the Word keeper at a day and a week', () => {
  const st = { profile: { id: 'pj' }, items: {}, log: [], probes: {}, sessions: [{ start: T0 }] };
  M.track = { followed: () => ['ja'], rowOf: () => 'ja' };
  for (let i = 0; i < 6; i++) {
    const key = 'w:000' + i + '#mean', t = T0 + i * 60000;
    st.items[key] = { first: t };
    st.log.push({ id: 's1-' + i, key, fmt: 'study', correct: true, at: t });
    st.log.push({ id: 's1-x' + i, key, fmt: 'type', correct: true, at: t + 30000 }); // same day: not a first answer on a later day
    st.log.push({ id: 's2-' + i, key, fmt: i % 2 ? 'type' : 'choice4', correct: i !== 3, at: t + DAY + 3600000 });
    st.log.push({ id: 's3-' + i, key, fmt: 'type', correct: i % 3 !== 0, at: t + 8 * DAY });
  }
  st.probes['n2:1'] = { p: 'n2', n: 1, ph: 'base', parts: { main: { done: T0 + 2 * DAY }, t1: { done: T0 + 3 * DAY, trR: [[0, 1, -1, 900], [1, 0, -1, 900]] }, t7: { done: T0 + 9 * DAY, trR: [[0, 1, -1, 900], [1, 0, -1, 900], [2, 0, -1, 900]] } } };
  const d = MS.jaData(st, T0 + 20 * DAY, 0);
  assert.equal(d.firsts.length, 6); assert.deepEqual(d.firsts.map((x) => x.form), ['c4', 't', 'c4', 't', 'c4', 't']);
  assert.equal(d.kept.length, 6); assert.equal(d.held.length, 3); assert.equal(d.weeks.filter((x) => x.k === 'day').length, 2);
  const k = MS.keptOf(st, 'ja', T0 + 20 * DAY, 0, d);
  assert.equal(k.status, 'ready'); assert.equal(k.n.held, 3);
});

test('holdout per source and the holdout-ready event once', () => {
  const st = stubbed(), now = T0 + 45 * DAY, evs = [];
  M.game = { event: (e) => evs.push(e) };
  const h = MS.holdout(st, 'd1', now);
  assert.deepEqual(h.d7.h[1], 5); assert.deepEqual(h.d7.t[1], 5); assert.equal(h.ready7, true); assert.equal(h.ready28, false);
  assert.equal(h.d7.held, h.d7.h); assert.equal(h.d7.trained, h.d7.t); assert.equal(h[7], h.d7);
  const first = MS.events(st, now);
  assert.ok(first.some((e) => e.track === 'mat' && e.id === 'd1' && e.d === 7)); assert.ok(evs.some((e) => e.type === 'holdout-ready' && e.id === 'd1' && e.docId === 'd1'));
  assert.deepEqual(MS.events(st, now), []);
  delete M.game;
});

test('headline: none for a Japanese-only session; per district for a session with other districts', () => {
  const st = { profile: { id: 'ph' }, items: { 'w:0001#mean': { first: T0 - 2 * DAY }, 'wfw/l1#vb': { first: T0 - 3 * DAY }, 'mat/d1.i1#cz': { first: T0 - 4 * DAY }, 'mat/d1.i2#cz': { first: T0 } }, log: [], probes: {} };
  M.track = { followed: () => ['ja', 'wfw', 'mat'], rowOf: (k) => (/#vb$/.test(k) ? 'wfw' : k.indexOf('mat/') === 0 ? 'mat' : 'ja') };
  st.log.push({ id: 'S-1', key: 'w:0001#mean', fmt: 'type', correct: true, at: T0 + 1000 });
  assert.equal(MS.headline(st, T0 + 5000, { id: 'S', start: T0 }), null);
  st.log.push({ id: 'S-2', key: 'wfw/l1#vb', ex: 'wfw', fmt: null, correct: true, ns: 1, x: { sh: 100, st: 'review' }, at: T0 + 2000 });
  st.log.push({ id: 'S-3', key: 'mat/d1.i1#cz', ex: 'shelf', fmt: 'cz', correct: false, at: T0 + 3000 });
  st.log.push({ id: 'S-4', key: 'mat/d1.i2#cz', ex: 'shelf', fmt: 'study', correct: true, at: T0 + 4000 });
  const h = MS.headline(st, T0 + 5000, { id: 'S', start: T0 });
  assert.equal(h.text, 'From earlier days: 2 of 3 came back today');
  assert.deepEqual(h.parts.map((p) => p.track), ['ja', 'wfw', 'mat']);
  assert.ok(/1 of 1 lines from earlier days told back exactly/.test(h.parts[1].text)); assert.ok(/1 new/.test(h.parts[2].text));
});

test('baseline: a district is pending until its own checks have two baseline runs', () => {
  const st = { profile: { id: 'pb' }, probes: {}, sessions: [] };
  assert.deepEqual(MS.baseline(st, 'wfw'), { done: false, runs: 0, need: 2, probes: ['wr', 'sp'] });
  for (const p of ['wr', 'sp']) for (let n = 1; n <= 2; n++) st.probes[p + ':' + n] = { p, n, ph: 'base', parts: { main: { done: T0 + n * DAY } } };
  assert.equal(MS.baseline(st, 'wfw').done, true); assert.equal(MS.baseline(st, 'mat').done, true);
});

test('Japanese kept waits for the Word keeper: the next week check is the projected time', () => {
  const st = { profile: { id: 'pk' }, items: {}, log: [], probes: {}, sessions: [{ start: T0 - DAY }] };
  M.track = { followed: () => ['ja'], rowOf: () => 'ja' };
  st.probes['n2:1'] = { p: 'n2', n: 1, ph: 'runin', parts: { main: { done: T0 }, t1: { done: T0 + DAY, trR: [[0, 1, -1, 900]] } } };
  const k = MS.district(st, 'ja', T0 + 2 * DAY).kept;
  assert.equal(k.status, 'waiting'); assert.equal(k.eta, 4); assert.ok(/in about 4 days/.test(k.text), k.text);
});

test('Overheard lines join "keeping new things" as checks of things heard once; their rows stay out of the headline', () => {
  const st = stubbed(), now = T0 + 40 * DAY, base = M.wfw.measureData;
  const without = MS.district(st, 'wfw', now).keeping.n;
  M.wfw.measureData = (s, n, o) => Object.assign(base(s, n, o), { over: [{ id: 'wfw/o001', track: 'wfw', heard: T0 + DAY, asked: T0 + 5 * DAY, gap: 4, ok: 0.5 }, { id: 'wfw/o002', track: 'wfw', heard: T0 + 2 * DAY, asked: null, gap: null, ok: null }] });
  const d = MS.extData(st, 'wfw', now, 0);
  assert.equal(d.over.length, 1); assert.ok(MS.obsOf(d, 'wfw').some((o) => o.k === 'wfw:over'));
  assert.ok(MS.district(st, 'wfw', now).keeping.n >= without);
  st.items = { 'wfw/l1#vb': { first: T0 - 3 * DAY } };
  st.log = [{ id: 'S-1', key: 'wfw/o001', ex: 'wfw-over', fmt: 'study', correct: true, at: T0 + 1000 }, { id: 'S-2', key: 'wfw/l1#vb', ex: 'wfw', correct: true, ns: 1, x: { sh: 100 }, at: T0 + 2000 }];
  const h = MS.headline(st, T0 + 5000, { id: 'S', start: T0 });
  assert.equal(h.text, 'From earlier days: 1 of 1 came back today'); assert.equal(h.parts.length, 1);
});

test('S1/S2: an "I don\u2019t know" check counts as a miss; Word for word\u2019s trained arm is its twins, never cue-selected cold checks', () => {
  const st = stubbed(), now = T0 + 40 * DAY;
  const held = (i, ok, extra) => Object.assign({ id: 'wfw/h' + i, track: 'wfw', held: true, firstMet: T0 + i * DAY, checks: [Object.assign({ at: T0 + (i + 7) * DAY, day: 7, ok, form: 'type', cueFree: true }, extra || {})] });
  const twin = (i, ok) => ({ id: 'wfw/t' + i, track: 'wfw', held: false, kind: 'twin', firstMet: T0 + i * DAY, checks: [{ at: T0 + (i + 7) * DAY, day: 7, ok, form: 'type', cueFree: true }] });
  const cold = (i) => ({ id: 'wfw/c' + i, track: 'wfw', held: false, kind: 'line', firstMet: T0 + i * DAY, checks: [{ at: T0 + (i + 9) * DAY, day: 7, ok: 1, form: 'type', cueFree: true }] });
  M.wfw = { measureData: () => ({ track: 'wfw', firsts: [], reviews: [], items: [held(0, 0.9), held(1, 0.8), held(2, 0, { cueFree: false, idk: true }), held(3, 0, { cueFree: false, idk: true }), held(4, 0.5, { cueFree: false })]
    .concat([twin(0, 0.6), twin(1, 0.7), twin(2, 0.5)], [cold(5), cold(6), cold(7), cold(8)]) }) };
  const d = MS.extData(st, 'wfw', now, 0);
  assert.equal(d.held.length, 4, 'two idk misses kept, the hinted check left out');
  assert.deepEqual(d.held.map((x) => x.ok), [0.9, 0.8, 0, 0]);
  assert.equal(d.kept.length, 3, 'only the twins are the trained arm');
  const k = MS.district(st, 'wfw', now).kept;
  assert.equal(k.n.trained, 3); assert.equal(k.n.held, 4);
  // no twins yet: the card waits instead of reading cold checks
  M.wfw = { measureData: () => ({ track: 'wfw', firsts: [], reviews: [], items: [held(0, 0.2), held(1, 0.3), held(2, 0.1), cold(5), cold(6), cold(7)] }) };
  assert.equal(MS.district(st, 'wfw', now).kept.status, 'waiting');
});

test('S5: the meaning-first experiment reads once each arm has 20 outcomes, by the exact test; forced and held passages stay out', () => {
  const st = stubbed(), now = T0 + 40 * DAY, firsts = [];
  st.items = {};
  const add = (i, arm, ok, o) => { const id = 'wfw/x' + i; st.items[id + '#vb'] = Object.assign({ first: T0 + i * 3600000, arm }, o || {}); firsts.push({ id, track: 'wfw', firstMet: T0, at: T0 + DAY + i * 60000, ok, form: 'type', cueFree: true }); };
  for (let i = 0; i < 12; i++) add(i, i % 2 ? 'mf' : 'pl', 1);
  M.wfw = { measureData: () => ({ track: 'wfw', items: [], firsts: firsts.slice(), reviews: [] }) };
  let x = MS.experiment(st, now, 0);
  assert.equal(x.ready, false); assert.ok(/not enough yet \(6 and 6 lines/.test(x.text), x.text);
  for (let i = 12; i < 52; i++) add(i, i % 2 ? 'mf' : 'pl', i % 2 ? 1 : (i % 4 === 0 ? 1 : 0));
  add(60, 'mf', 1, { armForced: 1 }); add(61, 'pl', 0, { ho: { met: T0 } });
  x = MS.experiment(st, now, 0);
  assert.equal(x.ready, true); assert.equal(x.n.mf, 26); assert.equal(x.n.pl, 26);
  assert.equal(x.winner, 'mf', x.text); assert.ok(x.p < 0.05); assert.ok(/meaning first works better for you so far/.test(x.text));
  assert.equal(x.rows.length, 54); assert.ok(x.rows.every((r) => !('id' in r)));
  assert.ok(Math.abs(MS.fisher(5, 20, 15, 20) - 0.0018) < 0.002);
  assert.ok(MS.district(st, 'wfw', now).experiment);
});

test('fp2-shelf 4: the headline counts new things by the finale\u2019s rule (records first met since the start, one per item)', () => {
  const st = { profile: { id: 'pm' }, items: {}, log: [], probes: {} };
  M.track = { followed: () => ['ja', 'mat'], rowOf: (k) => (k.indexOf('mat/') === 0 ? 'mat' : 'ja') };
  for (let i = 0; i < 8; i++) st.items['mat/d1.i' + i + '#cz'] = { first: T0 + 1000 + i }; // eight ideas met in the reading
  st.items['w:0005#mean'] = { first: T0 + 50 }; st.items['w:0005#form'] = { first: T0 + 60 }; // one word, two facets: one thing
  st.items['w:0006#mean'] = { first: T0 - DAY };
  st.log.push({ id: 'S-1', key: 'mat/d1.i0#cz', ex: 'shelf', fmt: 'study', correct: true, at: T0 + 2000 });
  st.log.push({ id: 'S-2', key: 'mat/d1.i1#cz', ex: 'shelf', fmt: 'cz', correct: true, at: T0 + 3000 });
  const h = MS.headline(st, T0 + 9000, { id: 'S', start: T0 });
  assert.equal(h.met, 9); assert.equal(h.text, '9 new things met. Tomorrow shows what stayed');
  assert.deepEqual(MS.metSince(st, T0), { total: 9, by: { mat: 8, ja: 1 } });
  assert.ok(/8 new/.test(h.parts.find((p) => p.track === 'mat').text));
});

test('fp2-ret: a thing answered before the session counts as from an earlier day even without a first-meeting time', () => {
  const st = { profile: { id: 'pr' }, items: { 'w:0007#mean': {}, 'wfw/l2#vb': { first: T0 - 5 * DAY } }, log: [], probes: {} };
  M.track = { followed: () => ['ja', 'wfw'], rowOf: (k) => (/#vb$/.test(k) ? 'wfw' : 'ja') };
  st.log.push({ id: 'old-1', key: 'w:0007#mean', fmt: 'type', correct: true, at: T0 - 3 * DAY });
  st.log.push({ id: 'S-1', key: 'w:0007#mean', fmt: 'type', correct: true, at: T0 + 1000 });
  st.log.push({ id: 'S-2', key: 'wfw/l2#vb', ex: 'wfw', correct: true, ns: 1, x: { sh: 100 }, at: T0 + 2000 });
  assert.equal(MS.headline(st, T0 + 5000, { id: 'S', start: T0 }).text, 'From earlier days: 2 of 2 came back today');
});
