// The Shelf takes its turn in every session mode (PLAN-v2 §2): a followed Shelf gets a district step in Guided, Stories,
// Calm and Free play sessions, and Calm keeps to the gentler forms, without memory checks or writing prompts.
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js',
  'src/engine/match.js', 'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js',
  'src/engine/trials.js', 'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'src/engine/shelf-forms.js', 'src/engine/shelf.js', 'src/content/starter-shelf.js']) load(f);
const S = M.shelf, F = M.shelfForms, DAY = 86400000, T0 = Date.UTC(2026, 11, 1, 18);
M.content = M.content || {};
function save() {
  const st = { created: T0 - 30 * DAY, items: {}, log: [], sessions: [], game: {}, mat: { docs: {} },
    profile: { stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 10 }, tracks: { ja: { id: 'ja', added: T0 - 30 * DAY, active: false, upd: 0 }, mat: { id: 'mat', added: T0 - 20 * DAY, active: true, upd: 1 } } } };
  for (const st0 of M.starterShelf.slice(0, 2)) { const d = F.fromStarter(st0); S.add(st, d, T0 - 10 * DAY); S.put(d); }
  return st;
}

test('the Shelf registers every session mode', () => {
  const d = M.plan.segments.shelf;
  for (const m of ['guided', 'stories', 'calm', 'free']) assert.ok(d.modes[m] > 0, m);
});

test('a followed Shelf takes a turn in Guided, Stories and Calm sessions', () => {
  for (const mode of ['guided', 'stories', 'calm']) {
    const st = save(), p = M.plan.create(st, M.content, T0, M.rng.make('m/' + mode), { mode, minutes: 10, tz: 0 });
    const steps = p._debug.steps.map((x) => x.id);
    assert.ok(steps.indexOf('shelf') >= 0, mode + ': ' + steps.join(','));
    const t = p.next(T0, 0);
    assert.ok(t && (t.ex === 'shelf' || t.ex === 'shelf-first'), mode + ': a Shelf trial first (' + (t && t.ex) + ')');
  }
});

test('Calm: no memory checks, no writing prompts, the gentler forms', () => {
  const st = save(), docs = S.cache.docs;
  // a part read a week ago, its ideas practised: memory checks would be due in any other mode
  for (const id of Object.keys(st.mat.docs)) {
    const d = docs[id];
    d.ideas.forEach((it) => { st.items[S.key(id, it)] = S.newRec(T0 - 8 * DAY, S.heldNow(st, d, it) ? { held: 1 } : { fsrs: M.fsrs.review(null, 3, T0 - 8 * DAY), succ: [[T0 - 8 * DAY, 0, 'cz', 3000, 0], [T0 - 6 * DAY, 2, 'rg', 3000, 0]] }); });
  }
  const mk = (mode) => S.createSegment({ state: st, now: T0, tz: 0, rng: M.rng.make('c'), retention: 0.85, shelfDocs: docs, mode }, 600000);
  assert.ok(mk('guided')._debug.probes.length > 0, 'memory checks due outside Calm');
  const c = mk('calm');
  assert.equal(c._debug.probes.length, 0, 'none in Calm');
  const LV = F.LEVEL, seen = [];
  for (let k = 0; k < 40; k++) {
    const t = c.next(T0 + k * 1000, k * 1000);
    if (!t) break;
    t.id = 'c' + k;
    assert.ok(t.step !== 'ask' && t.step !== 'bridge' && !t.probe, 'no writing prompt or check: ' + t.step);
    if (t.ex === 'shelf' && t.form) seen.push(LV[t.form]);
    c.record({ id: t.id, at: T0 + k * 1000, correct: true, rtMs: 3000 });
  }
  assert.ok(seen.length >= 3);
  const mean = seen.reduce((a, b) => a + b, 0) / seen.length;
  assert.ok(mean <= 1.6, 'mostly recognition and cued forms in Calm: mean level ' + mean.toFixed(2));
});
