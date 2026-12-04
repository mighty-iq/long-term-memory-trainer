// M.plan.create: steps and their order per mode, budgets, routing of record(), one id counter, segment logs, inline defs.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const content = M.fixture.content({ words: 200, seed: 4 });
const fresh = (settings) => ({ items: {}, profile: { stage: 1, placement: { kana: true }, settings: Object.assign({ retention: 0.85, minutes: 10 }, settings || {}) }, log: [], sessions: [], game: {} });
function clear() { for (const k in M.plan.segments) delete M.plan.segments[k]; for (const k in M.plan.inlines) delete M.plan.inlines[k]; }
// A fake segment: issues trials until its budget is used (or endAfter trials), records what it gets.
function fake(id, role, o) {
  o = o || {};
  const calls = { created: 0, records: [], budgets: [], ctx: null, trials: 0 };
  M.plan.register(id, Object.assign({ role, title: 'T-' + id, blurb: 'fake ' + id, ex: ['demo'], modes: o.modes || { guided: 1, stories: 1, calm: 1, free: 1 },
    minMs: o.minMs || 30000, maxMs: o.maxMs || 150000, grace: o.grace || 0, eligible: o.eligible || (() => 1),
    create(ctx, budget) {
      calls.created++; calls.ctx = ctx; calls.budgets.push(budget);
      let k = 0;
      return {
        next(nowMs, ms) { if ((o.endAfter != null && k >= o.endAfter) || (!o.ignoreBudget && ms >= budget)) return null; if (o.throwAt === k) throw new Error('boom'); k++; calls.trials++; return { ex: 'demo', fmt: o.fmt || 'choice2', key: id + ':' + k, answer: 'a', skipFeedback: !!o.ns }; },
        record(res) { calls.records.push(res); return { event: o.event || null }; },
        summary() { return { title: 'S-' + id, lines: ['did ' + k], n: k, correct: k }; }
      };
    } }, o.def || {}));
  return calls;
}
// Plays a plan: each trial takes 2-4 s of active time; returns trials and summary.
function play(state, day, seed, opts, respond) {
  let now = T0 + day * DAY; const start = now;
  const rng = M.rng.make('p' + seed), rr = M.rng.make('r' + seed);
  const p = M.plan.create(state, content, now, rng, Object.assign({ minutes: 10 }, opts || {}));
  const trials = [];
  for (let tr, i = 0; (tr = p.next(now, now - start)) && i < 800; i++) {
    const rt = 1500 + Math.floor(rr.next() * 1500);
    now += rt + 1000;
    const ok = respond ? respond(tr, rr) : rr.next() < 0.85;
    p.record({ id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: rt, hint: false, ctxId: tr.ctx ? tr.ctx.id : null, at: now, cueTap: tr.cueBtn && rr.next() < 0.5 ? true : undefined });
    trials.push(tr);
  }
  const sum = p.summary();
  state.sessions.push({ id: sum.id, start, end: now, activeMs: now - start, n: trials.length, correct: 0, newN: sum.newN });
  return { p, trials, sum, ms: now - start };
}
// Grows a state over a few days of plain core sessions so modules become eligible (>= 20 known, >= 1 session).
function grown(days) {
  const keep = Object.assign({}, M.plan.segments), keepI = Object.assign({}, M.plan.inlines); clear();
  const st = fresh(); for (let d = 0; d < (days || 3); d++) play(st, d, 500 + d);
  Object.assign(M.plan.segments, keep); Object.assign(M.plan.inlines, keepI);
  return st;
}

test('no segments registered: the plan is the core alone, ends in time, close last, ids <sid>-<n> in order', () => {
  clear();
  const st = fresh(), r = play(st, 0, 1);
  assert.ok(r.trials.length > 30, 'trials ' + r.trials.length);
  const sid = r.p.id; r.trials.forEach((t, i) => { assert.equal(t.id, sid + '-' + (i + 1)); assert.equal(t.seg, 'core'); });
  assert.ok(r.ms <= 10 * 60000 + 15000, 'ran ' + r.ms);
  const ph = r.trials.map((t) => t.phase), fc = ph.indexOf('close');
  if (fc >= 0) assert.ok(ph.slice(fc).every((x) => x === 'close' || x === 'review'), ph.slice(fc).join(','));
  assert.deepEqual(r.sum.steps.filter((s) => s.indexOf('core:') === 0).slice(0, 2), ['core:main', 'core:close']);
});
test('deterministic for a fixed seed', () => {
  clear(); fake('m1', 'module');
  const a = play(grown(), 5, 7), b = play(grown(), 5, 7);
  const sig = (r) => JSON.stringify(r.trials.map((t) => [t.id, t.key, t.seg, t.phase]));
  assert.equal(sig(a), sig(b));
});
test('module share: none in the first session or before 20 known items; 0.20 → 0.50 with words known', () => {
  const S = M.plan.moduleShare;
  assert.equal(S({ kana: 50, words: 100, grammar: 0 }, 0), 0);
  assert.equal(S({ kana: 10, words: 5, grammar: 0 }, 3), 0);
  assert.ok(Math.abs(S({ kana: 46, words: 100, grammar: 0 }, 2) - 0.20) < 1e-9);
  assert.ok(Math.abs(S({ kana: 46, words: 575, grammar: 0 }, 2) - 0.35) < 1e-9);
  assert.ok(Math.abs(S({ kana: 46, words: 1400, grammar: 0 }, 9) - 0.50) < 1e-9);
});
test('guided: opener → core main → module → core close → closers, each issuer gets its own results', () => {
  clear();
  const op = fake('op1', 'opener'), mo = fake('mo1', 'module'), cl = fake('cl1', 'closer', { endAfter: 2 });
  const st = grown();
  const r = play(st, 4, 11);
  const seq = []; for (const t of r.trials) if (seq[seq.length - 1] !== t.seg + ':' + t.phase) seq.push(t.seg + ':' + t.phase);
  const iOp = seq.indexOf('op1:opener'), iMo = seq.indexOf('mo1:module'), iCl = seq.indexOf('cl1:closer');
  const coreMain = seq.findIndex((s) => s.indexOf('core:') === 0), lastCoreClose = seq.lastIndexOf('core:close');
  assert.ok(iOp === 0, seq.join(' '));
  assert.ok(coreMain > iOp && iMo > coreMain, seq.join(' '));
  assert.ok(lastCoreClose < 0 || (lastCoreClose > iMo && iCl > lastCoreClose), seq.join(' '));
  assert.equal(op.records.length, op.trials); assert.equal(mo.records.length, mo.trials); assert.equal(cl.records.length, 2);
  assert.ok(mo.records.every((x) => /^.+-\d+$/.test(x.id)));
  const segLog = st.log.filter((e) => e.seg === 'mo1');
  assert.equal(segLog.length, mo.trials);
  assert.ok(segLog.every((e) => e.phase === 'module' && e.ex === 'demo' && typeof e.at === 'number' && 'rtMs' in e && e.key));
  const s = r.sum.segs.find((x) => x.id === 'mo1');
  assert.ok(s && s.title === 'S-mo1' && s.lines[0].indexOf('did') === 0 && s.n === mo.trials);
  assert.equal(r.sum.nAll, r.sum.n + op.trials + mo.trials + cl.records.length);
  const ids = r.trials.map((t) => t.id); assert.equal(new Set(ids).size, ids.length);
  assert.ok(r.ms <= 10 * 60000 + 60000, 'ran ' + r.ms);
});
test('module budget follows the share; slack from an early end passes on; hard stop at budget + grace', () => {
  clear();
  const mo = fake('mo2', 'module', { ignoreBudget: true, grace: 20000, maxMs: 600000, minMs: 30000 });
  const st = grown();
  const r = play(st, 4, 12);
  const b = mo.budgets[0];
  const used = r.trials.filter((t) => t.seg === 'mo2').length;
  assert.ok(b >= 0.2 * 10 * 60000 - 1, 'budget ' + b);
  assert.ok(used * 2000 <= b + 20000 + 5000, 'trials ' + used + ' for budget ' + b);
});
test('module choice: weight × eligible, never an ineligible one; learning progress prefers a moving module', () => {
  clear();
  fake('dead', 'module', { eligible: () => 0 }); const a = fake('alive', 'module');
  const st = grown(); play(st, 4, 13);
  assert.equal(M.plan.segments.dead && st.log.filter((e) => e.seg === 'dead').length, 0);
  assert.ok(a.created >= 1);
  const hist = { by: { up: [{ n: 10, ok: 3 }, { n: 10, ok: 4 }, { n: 10, ok: 8 }, { n: 10, ok: 9 }], flat: [{ n: 10, ok: 8 }, { n: 10, ok: 8 }, { n: 10, ok: 8 }, { n: 10, ok: 8 }] }, last: {} };
  assert.ok(M.plan.lpOf(hist, 'up') > 0.4 && M.plan.lpOf(hist, 'flat') === 0 && M.plan.lpOf(hist, 'new') === M.plan.params.lpNovel);
});
test('stories: two module slots and halved intake', () => {
  clear();
  const story = fake('story', 'module', { modes: { stories: 3, guided: 1 } });
  const st = grown(4);
  const g = play(JSON.parse(JSON.stringify(st)), 6, 14, { mode: 'guided' });
  const s = play(st, 6, 14, { mode: 'stories' });
  assert.equal(story.created, 1 + 2);
  assert.ok(s.sum.quota <= Math.ceil(g.sum.quota / 2) + 1, 'quota ' + s.sum.quota + ' vs ' + g.sum.quota);
});
test('calm: the main segment replaces the core; closers follow; no probe', () => {
  clear();
  const drift = fake('drift', 'main', { modes: { calm: 1 }, maxMs: 30 * 60000 }), note = fake('note', 'closer', { modes: { calm: 1 }, endAfter: 1 });
  M.probes = { due: () => 'probe-x' }; fake('probe-x', 'opener', { modes: { guided: 1, calm: 1 } });
  const r = play(grown(), 5, 15, { mode: 'calm' });
  delete M.probes;
  assert.ok(r.trials.length > 0 && r.trials.every((t) => t.seg !== 'core' && t.seg !== 'probe-x'));
  assert.equal(r.trials[r.trials.length - 1].seg, 'note');
  assert.ok(drift.trials > 10);
  assert.equal(r.trials[0].phase, 'main');
});
test('a due probe opens a guided session; probes stay out of the opener list otherwise', () => {
  clear();
  const pr = fake('probe-n2', 'opener', { modes: { guided: 1 } });
  play(grown(), 5, 16);
  assert.equal(pr.created, 0);
  M.probes = { due: () => 'probe-n2' };
  const r = play(grown(), 5, 16);
  delete M.probes;
  assert.equal(pr.created, 1); assert.equal(r.trials[0].seg, 'probe-n2');
});
test('free play: only the picked segment; "review" is the core without new items; list() shows titles and blurbs', () => {
  clear();
  fake('twins', 'module', { modes: { free: 1, guided: 1 } }); fake('hidden', 'module', { modes: { guided: 1 } });
  const r = play(grown(), 5, 17, { mode: 'free', pick: 'twins' });
  assert.ok(r.trials.length > 0 && r.trials.every((t) => t.seg === 'twins'));
  const rv = play(grown(), 5, 17, { mode: 'free', pick: 'review' });
  assert.ok(rv.trials.every((t) => t.seg === 'core' && t.fmt !== 'study'));
  const L = M.plan.list('free');
  assert.deepEqual(L.map((x) => x.id), ['twins']); assert.equal(L[0].title, 'T-twins'); assert.equal(L[0].blurb, 'fake twins');
});
test('listFor: Free play marks segments whose eligible() says not now (ok false) instead of starting an empty session', () => {
  clear();
  fake('open', 'module', { modes: { free: 1 } }); fake('shut', 'module', { modes: { free: 1 }, eligible: () => 0 });
  const L = M.plan.listFor(grown(), content, T0, 0, 'free');
  assert.deepEqual(L.map((x) => [x.id, x.ok]), [['open', true], ['shut', false]]);
});
test('exam: only the fixed set comes back, every item after a gap of ~20% of the days left, at retention >= 0.95', () => {
  clear();
  const st = grown(4);
  const ids = Object.keys(st.items).filter((k) => /#mean$/.test(k)).slice(0, 12).map((k) => k.split('#')[0]);
  const today = M.util.dayIndex(T0 + 10 * DAY, 0);
  st.game.exam = { day: today + 20, ids, upd: 1 };
  const r = play(st, 10, 18, { mode: 'exam' });
  assert.equal(r.p.mode, 'exam');
  const set = new Set(ids);
  assert.ok(r.trials.every((t) => t.seg === 'core' && (t.fmt === 'study' || set.has(t.itemId))), 'outside the set');
  assert.ok(r.trials.every((t) => t.fmt !== 'study'), 'no new items: the whole set is met');
  const eo = M.plan.examOpts(st, T0 + 10 * DAY, 0);
  assert.equal(eo.relearn.gapDays, 4); assert.equal(eo.retention, 0.95);
  st.game.exam.day = today - 1;
  assert.equal(M.plan.create(st, content, T0 + 10 * DAY, M.rng.make('x'), { mode: 'exam' }).mode, 'guided');
});
test('inline defs: prepare once, insert rationed, decorate core trials, record sees every core result; cueActive', () => {
  clear();
  const seen = { prep: 0, ins: 0, dec: 0, rec: 0, own: 0 };
  M.plan.inline('cuesx', { modes: { guided: 1 },
    prepare(ctx) { seen.prep++; return { left: 2, ctx }; },
    insert(st, info) { if (st.left > 0 && info.n >= 5 && info.n % 7 === 0) { st.left--; seen.ins++; return { ex: 'demo', fmt: 'choice2', key: 'cue:' + st.left, answer: 'x' }; } return null; },
    decorate(tr) { seen.dec++; tr.cueBtn = true; tr.cue = { id: 'c1' }; },
    record(res, tr) { if (tr.seg === 'cuesx') seen.own++; else seen.rec++; },
    active() { return true; } });
  const st = grown(); const r = play(st, 5, 19);
  assert.equal(seen.prep, 1); assert.equal(seen.ins, 2); assert.equal(seen.own, 2);
  const core = r.trials.filter((t) => t.seg === 'core').length;
  assert.equal(seen.dec, core); assert.equal(seen.rec, core);
  assert.ok(r.p.cueActive());
  assert.equal(st.log.filter((e) => e.seg === 'cuesx').length, 2);
  assert.ok(st.log.some((e) => e.cueTap === 1), 'cueTap logged');
});
test('a failing segment never ends the session; errors are reported in the summary', () => {
  clear();
  fake('bad', 'module', { throwAt: 1 });
  const r = play(grown(), 5, 20);
  assert.ok(r.trials.filter((t) => t.seg === 'bad').length === 1);
  assert.ok(r.trials.filter((t) => t.seg === 'core').length > 20);
  assert.ok(r.sum.errors.some((e) => e.indexOf('bad.next') === 0));
});
test('cup: fixed parts with ctx.fixed, logs marked fixed, no core and no item records', () => {
  clear();
  const tw = fake('twins', 'module', { endAfter: 4 }), fw = fake('cup-words', 'module', { endAfter: 3 });
  const st = fresh(), before = JSON.stringify(st.items);
  const r = play(st, 0, 21, { mode: 'cup', cup: { seed: 'w1', tier: 2, week: '2026-W02', parts: [{ id: 'twins', ms: 60000 }, { id: 'cup-words', ms: 60000 }] } });
  assert.equal(r.trials.length, 7); assert.ok(r.trials.every((t) => t.seg !== 'core'));
  assert.equal(tw.ctx.fixed.seed, 'w1'); assert.equal(tw.ctx.fixed.tier, 2); assert.equal(fw.ctx.fixed.part.id, 'cup-words');
  assert.equal(JSON.stringify(st.items), before);
  assert.ok(st.log.every((e) => e.fixed === 1));
});
test('non-scored steps: study logged correct, skipFeedback logged ns and left out of tallies', () => {
  clear();
  fake('reader', 'module', { ns: true, endAfter: 3 });
  const st = grown(); const r = play(st, 5, 22);
  const e = st.log.filter((x) => x.seg === 'reader');
  assert.equal(e.length, 3); assert.ok(e.every((x) => x.ns === 1));
  assert.equal(r.sum.nAll, r.sum.n);
});
test('the log stays capped at 2,000 with segment entries', () => {
  clear(); fake('m', 'module');
  const st = grown(); st.log = st.log.concat(Array.from({ length: 2100 }, (_, i) => ({ id: 'old-' + i, at: 1, key: 'x' })));
  play(st, 5, 23);
  assert.ok(st.log.length <= 2000);
});
test('context-transfer marks: nov only on items past their first distinct contexts', () => {
  clear();
  const st = fresh();
  for (let d = 0; d < 12; d++) play(st, d, 600 + d);
  const withNov = st.log.filter((e) => e.nov != null);
  assert.ok(withNov.length > 20, 'nov entries ' + withNov.length);
  assert.ok(withNov.some((e) => e.nov === 1) && withNov.some((e) => e.nov === 0));
  const share = withNov.filter((e) => e.nov === 1).length / withNov.length;
  assert.ok(share > 0.03 && share < 0.6, 'never-seen share ' + share.toFixed(2));
});
test('code review P1: a segment whose create, prepare or insert throws is reported (summary errors and the error log), never thrown', () => {
  clear();
  const logged = []; M.errors = { add: (kind, msg) => logged.push(kind + ' ' + msg) };
  M.plan.register('boom', { role: 'module', title: 'Boom', modes: { guided: 9 }, minMs: 1000, maxMs: 60000, create() { throw new Error('bad content'); } });
  M.plan.inline('boomIn', { modes: { guided: 1 }, prepare() { return {}; }, insert() { throw new Error('insert broke'); } });
  const st = grown(3), p = M.plan.create(st, content, T0 + 3 * DAY, M.rng.make('p1'), { mode: 'guided', minutes: 10 });
  let now = T0 + 3 * DAY, n = 0;
  for (let t; (t = p.next(now, now - T0 - 3 * DAY)) && n < 400; n++) { now += 2500; p.record({ id: t.id, key: t.key, correct: true, near: false, rtMs: 1000, hint: false, ctxId: t.ctx ? t.ctx.id : 'x', at: now }); }
  const s = p.summary();
  assert.ok(n > 10, 'the session ran on');
  assert.ok(s.errors.some((e) => /boom\.create: bad content/.test(e)), s.errors.join(' / '));
  assert.ok(s.errors.some((e) => /boomIn\.insert: insert broke/.test(e)));
  assert.ok(logged.some((e) => /^plan boom\.create/.test(e)) && logged.some((e) => /^plan boomIn\.insert/.test(e)), logged.join(' / '));
  assert.ok(s.errors.length <= 20 && s.errorsReported === true);
  delete M.plan.segments.boom; delete M.plan.inlines.boomIn; delete M.errors;
});
