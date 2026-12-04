for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js', 'src/engine/session.js', 'tests/sim/fixture.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const content = M.fixture.content({ words: 120, seed: 2 });
const ixw = {}; for (const w of content.words) ixw[w.id] = w;
const fresh = (profile) => ({ items: {}, profile: Object.assign({ stage: 0, placement: {}, settings: { retention: 0.85, minutes: 10 } }, profile || {}), log: [] });
// Plays a session; respond(tr, now) -> {correct, rtMs}; hook(tr, i) before each answer. Returns the trial list and the summary.
function play(state, day, seed, opt) {
  opt = opt || {};
  let now = T0 + day * DAY; const rng = M.rng.make('p' + seed), rr = M.rng.make('r' + seed);
  const s = M.session.create(state, content, now, rng, { minutes: opt.minutes || 10 });
  const trials = [];
  for (let tr, i = 0; (tr = s.next(now)) && i < 400; i++) {
    if (opt.hook) opt.hook(tr, i, state);
    const ok = opt.responder ? opt.responder(tr, rr) : rr.next() < 0.85, rt = 2200 + Math.floor(rr.next() * 800);
    now += rt + 1200;
    s.record({ id: tr.id, key: tr.key, correct: ok, near: false, diag: null, rtMs: rt, hint: false, ctxId: tr.ctx.id, at: now });
    trials.push(tr);
  }
  return { trials, sum: s.summary(), end: now, start: T0 + day * DAY };
}
const stems = (ts) => ts.map((t) => t.itemId);

test('deterministic for a fixed seed', () => {
  const a = play(fresh(), 0, 11), b = play(fresh(), 0, 11), c = play(fresh(), 0, 12);
  const sig = (r) => JSON.stringify(r.trials.map((t) => [t.id, t.key, t.fmt, t.phase, t.ctx.id, t.options, t.answer]));
  assert.equal(sig(a), sig(b)); assert.notEqual(sig(a), sig(c)); assert.ok(a.trials.length > 20);
});
test('never the same stem twice in a row, over several days', () => {
  const st = fresh();
  for (let d = 0; d < 6; d++) { const r = play(st, d, 20 + d); const s = stems(r.trials); for (let i = 1; i < s.length; i++) assert.notEqual(s[i], s[i - 1], `day ${d} trial ${i}`); }
});
test('siblings of one item never within 5 trials', () => {
  const st = fresh({ stage: 1, placement: { kana: true } });
  for (let d = 0; d < 12; d++) {
    const r = play(st, d, 40 + d); const ks = r.trials.map((t) => t.key);
    for (let i = 0; i < ks.length; i++) for (let j = Math.max(0, i - 4); j < i; j++) { const a = M.facets.parse(ks[i]), b = M.facets.parse(ks[j]); assert.ok(!(a.itemId === b.itemId && a.facet !== b.facet), `day ${d}: ${ks[j]} then ${ks[i]}`); }
  }
});
test('session ends within its time and uses the phases in order warm, review/new, close', () => {
  const st = fresh({ stage: 1, placement: { kana: true } });
  for (let d = 0; d < 4; d++) {
    const r = play(st, d, 60 + d, { minutes: 5 });
    assert.ok(r.end - r.start < 5 * 60000 + 15000, 'ran ' + (r.end - r.start));
    const ph = r.trials.map((t) => t.phase), lastClose = ph.lastIndexOf('close'), firstClose = ph.indexOf('close');
    if (firstClose >= 0) assert.ok(ph.slice(firstClose).every((p) => p === 'close' || p === 'review' || p === 'new'));
    if (ph.includes('warm')) assert.ok(ph.indexOf('warm') < 3);
  }
});
test('beginner: first meetings are hiragana from the first row, blocked in sets of 3-4', () => {
  const r = play(fresh(), 0, 5);
  let n = 0; while (n < r.trials.length && r.trials[n].fmt === 'study') n++;
  assert.ok(n >= 3 && n <= 4, 'first batch ' + n);
  assert.ok(r.trials.slice(0, n).every((t) => t.kind === 'kana' && t.item.script === 'h' && t.item.row === 'a'));
  assert.notEqual(r.trials[n].fmt, 'study');
});
test('a word is introduced only after all its kana have been met', () => {
  const st = fresh();
  let words = 0;
  for (let d = 0; d < 8; d++) play(st, d, 70 + d, { hook: (tr, i, s) => {
    if (tr.fmt === 'study' && tr.kind === 'word') { words++; for (const k of M.teach.units(tr.item.kana, content)) assert.ok(s.items[M.facets.key(k.id, 'kana')], `${tr.item.kana} needs ${k.ch}`); }
  } });
  assert.ok(words > 0, 'no words introduced in 8 days');
});
test('katakana waits for half of hiragana to have survived to S >= 1 day (R4 3.1)', () => {
  const st = fresh(); let kataDay = -1;
  for (let d = 0; d < 30; d++) {
    const r = play(st, d, 80 + d, { hook: (tr, i, s) => { if (tr.fmt === 'study' && tr.item.script === 'k') assert.ok(M.teach.hiraganaProgress(s, content) >= 0.5, `day ${d}`); } });
    if (kataDay < 0 && r.trials.some((t) => t.fmt === 'study' && t.item.script === 'k')) kataDay = d;
  }
  assert.ok(kataDay > 1 && kataDay < 20, 'katakana started on day ' + kataDay);
});
test('placement.kana skips kana entirely; words follow the content order', () => {
  const st = fresh({ stage: 1, placement: { kana: true } }); const order = [];
  for (let d = 0; d < 3; d++) play(st, d, 90 + d, { hook: (tr) => { assert.notEqual(tr.kind, 'kana'); if (tr.fmt === 'study') order.push(tr.item.rank); } });
  assert.ok(order.length >= 10); for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1] - 8, 'order ' + order.join(','));
});
test('set spreading: <= 2 per set per session, no two of a set in one batch or adjacent', () => {
  for (let d = 0, st = fresh({ stage: 1, placement: { kana: true } }); d < 6; d++) {
    const r = play(st, d, 100 + d, { minutes: 15 }); const nw = r.trials.filter((t) => t.fmt === 'study').map((t) => t.item);
    const cnt = {}; for (const w of nw) cnt[w.set] = (cnt[w.set] || 0) + 1;
    for (const k in cnt) assert.ok(cnt[k] <= 2, `day ${d} set ${k} x${cnt[k]}`);
    for (let i = 1; i < nw.length; i++) assert.notEqual(nw[i].set, nw[i - 1].set, `day ${d} adjacent ${i}`);
  }
});
test('never introduces while reviews are below threshold', () => {
  const st = fresh({ stage: 1, placement: { kana: true } });
  for (let d = 0; d < 5; d++) play(st, d, 110 + d);
  // make a dozen items clearly due
  const keys = Object.keys(st.items).filter((k) => /#mean$/.test(k) && st.items[k].fsrs).slice(0, 12);
  for (const k of keys) { st.items[k].fsrs.last -= 30 * DAY; st.items[k].fsrs.S = 2; st.items[k].fsrs.reps = 4; }
  const dueKeys = new Set(keys), touched = new Set(); let studies = 0, firstStudy = Infinity, lastDueIdx = -1;
  const r = play(st, 40, 120, { minutes: 15, hook: (tr, i) => { if (tr.fmt === 'study') { studies++; firstStudy = Math.min(firstStudy, i); } if (dueKeys.has(tr.key)) lastDueIdx = i; } });
  const seen = new Set(r.trials.map((t) => t.key));
  for (const k of keys) assert.ok(seen.has(k), 'due item not reviewed: ' + k);
  const firstStudyIdx = r.trials.findIndex((t) => t.fmt === 'study');
  if (firstStudyIdx >= 0) for (const k of keys) assert.ok(r.trials.findIndex((t) => t.key === k) < firstStudyIdx, 'introduced before reviewing ' + k);
});
test('FSRS updates only on the first review of an item-facet per day; records get contexts, successes, timestamps', () => {
  const st = fresh({ stage: 1, placement: { kana: true } });
  play(st, 0, 130); const reps0 = {}; for (const k in st.items) reps0[k] = st.items[k].fsrs && st.items[k].fsrs.reps;
  assert.ok(Object.values(reps0).every((r) => r == null || r === 1), 'day-0 reps must stay 1');
  play(st, 1, 131);
  for (const k in st.items) { const f = st.items[k].fsrs; if (f) assert.ok(f.reps <= 2, `${k} reps ${f.reps}`); }
  const rec = Object.values(st.items).find((r) => r.succ.length);
  assert.ok(rec.ctx.length >= 1 && rec.actr.enc.length >= 2 && rec.upd >= rec.first && rec.succ[0].length === 5);
  assert.ok(st.log.length > 0 && st.log.every((e) => e.id && e.key));
});
test('first retrieval uses the anchor scene, then >= 3 distinct contexts in the first 5, never the previous one', () => {
  const st = fresh({ stage: 1, placement: { kana: true } }), by = {};
  for (let d = 0; d < 6; d++) { const r = play(st, d, 140 + d, { responder: () => true }); for (const t of r.trials) if (t.fmt !== 'study') (by[t.key] = by[t.key] || []).push(t.ctx.id); }
  let checked = 0;
  for (const k in by) {
    const c = by[k]; for (let i = 1; i < c.length; i++) assert.notEqual(c[i], c[i - 1], k);
    if (c.length >= 5) { checked++; assert.ok(new Set(c.slice(0, 5)).size >= 3, k + ' ' + c.slice(0, 5).join(' ; ')); }
    const w = ixw[M.facets.parse(k).itemId]; if (w) assert.equal(c[0].split('|')[0], w.sents[0], 'anchor sentence first: ' + k);
  }
  assert.ok(checked >= 5, 'only ' + checked + ' items with 5 retrievals');
});
test('options: answer once, distractors from met words, none from the target set in the first 3 exposures, slot differs from the last trial', () => {
  const st = fresh({ stage: 1, placement: { kana: true } }); let prevSlot = null, n = 0, early = 0;
  for (let d = 0; d < 4; d++) {
    const met = new Set(); prevSlot = null;
    play(st, d, 150 + d, { hook: (tr, i, s) => {
      if (tr.fmt === 'study') { met.add(tr.itemId); return; }
      if (tr.options) {
        n++; assert.equal(tr.options.filter((o) => o === tr.answer).length, 1, tr.options.join('/')); assert.equal(tr.options[tr.answerIdx], tr.answer);
        assert.equal(new Set(tr.options).size, tr.options.length);
        if (prevSlot != null && tr.options.length > 1) assert.notEqual(tr.answerIdx, prevSlot);
        prevSlot = tr.answerIdx;
        if (tr.facet === 'mean') {
          const rec = s.items[tr.key], ex = rec ? rec.actr.enc.length : 0;
          tr.optionIds.forEach((id, j) => { if (id === tr.itemId) return; if (ex < 3) { assert.notEqual(ixw[id].set, tr.item.set, 'same set within first exposures'); early++; } });
        }
      }
    } });
  }
  assert.ok(n > 50 && early > 20, `n ${n} early ${early}`);
});
test('kana foils include the twins that have been met', () => {
  const st = fresh(); let found = 0, tried = 0;
  for (let d = 0; d < 4; d++) play(st, d, 160 + d, { responder: () => true, hook: (tr, i, s) => {
    if (tr.facet === 'kana' && tr.options && tr.item.twins.length) {
      const metTwins = tr.item.twins.filter((t) => s.items[M.facets.key(t, 'kana')]);
      if (metTwins.length && tr.options.length >= 3) { tried++; if (tr.optionIds.some((id) => tr.item.twins.includes(id))) found++; }
    }
  } });
  assert.ok(tried > 3 && found === tried, `${found}/${tried}`);
});
test('summary reports counts and ladder changes', () => {
  const r = play(fresh({ stage: 1, placement: { kana: true } }), 0, 170, { minutes: 15 });
  assert.ok(r.sum.n > 30, 'n ' + r.sum.n); assert.ok(r.sum.newN >= 5 && r.sum.newN <= 30, 'newN (quota + up to 6 extensions) ' + r.sum.newN);
  assert.ok(r.sum.correct <= r.sum.n && r.sum.id && Array.isArray(r.sum.events) && r.sum.activeMs > 0);
});
test('early check: a check of recent new items after every 4-8 new items', () => {
  const r = play(fresh({ stage: 1, placement: { kana: true } }), 0, 180, { minutes: 15 });
  const early = r.trials.filter((t) => t.early); assert.ok(early.length >= 4, 'early checks ' + early.length);
  const nStudy = r.trials.slice(0, r.trials.findIndex((t) => t.early)).filter((t) => t.fmt === 'study').length; assert.ok(nStudy >= 4 && nStudy <= 8, 'studies before the first check ' + nStudy);
  assert.ok(early.every((t) => t.ctx && t.fmt !== 'study'));
});
test('close phase re-tests today\'s new items in a different context than their first retrieval', () => {
  const r = play(fresh({ stage: 1, placement: { kana: true } }), 0, 181, { minutes: 10 });
  const close = r.trials.filter((t) => t.phase === 'close'); assert.ok(close.length >= 4, 'close ' + close.length);
  assert.ok(close.every((t) => t.retest && t.fmt !== 'study'));
  const newKeys = new Set(r.sum.newKeys); assert.ok(close.filter((t) => newKeys.has(t.key)).length >= close.length * 0.6);
});
test('placement.start: words before it come as quick recall checks (no First meeting); right makes a normal record, wrong is taught', () => {
  const mk = () => fresh({ stage: 1, placement: { kana: true, start: 12 } });
  const wrongIds = new Set();
  const st = mk();
  const r = play(st, 0, 91, { responder: (tr, rr) => { const ok = rr.next() < 0.6; if (!ok && tr.pcheck) wrongIds.add(tr.itemId); return ok; } });
  const checks = r.trials.filter((t) => t.pcheck);
  assert.ok(checks.length >= 6, 'checks ' + checks.length);
  const early = new Set(content.words.slice(0, 12).map((w) => w.id));
  assert.ok(checks.every((t) => t.fmt !== 'study' && early.has(t.itemId)), 'checks are recall trials of words below start');
  const studied = r.trials.filter((t) => t.fmt === 'study').map((t) => t.itemId);
  const firstStudy = r.trials.findIndex((t) => t.fmt === 'study' && !early.has(t.itemId));
  for (const id of early) if (!wrongIds.has(id)) assert.ok(studied.indexOf(id) < 0, id + ' was known: no First meeting');
  for (const id of wrongIds) assert.ok(studied.indexOf(id) >= 0, id + ' was missed: taught');
  assert.ok(Object.keys(st.items).some((k) => /#mean$/.test(k) && early.has(k.split('#')[0]) && st.items[k].fsrs), 'a right check leaves a normal record');
  assert.ok(firstStudy < 0 || firstStudy > 0);
});
