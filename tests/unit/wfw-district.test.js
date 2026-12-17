for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/core/store-schema.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/facets.js', 'src/engine/organic.js', 'src/engine/match.js',
  'src/engine/ladder.js', 'src/engine/intake.js', 'src/engine/elo.js', 'src/engine/contexts.js', 'src/engine/teach.js', 'src/engine/options.js', 'src/engine/trials.js',
  'src/engine/session.js', 'src/engine/plan.js', 'src/engine/track.js', 'tests/sim/fixture.js',
  'src/content/wfw-lex.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/engine/wfw.js', 'src/engine/wfw-quick.js', 'src/engine/wfw-seg.js']) load(f);
const DAY = 86400000, T0 = Date.UTC(2026, 0, 5, 18, 0, 0);
const JA = M.fixture.content({ words: 150, seed: 5 });
JA.wfw = M.content.wfw; M.content = JA;
test('a guided session of a player who follows Word for word has a wfw district step that deals passages', () => {
  const st = { created: T0 - 30 * DAY, items: {}, profile: { id: 'p', stage: 1, placement: { kana: true }, settings: { retention: 0.85, minutes: 15 },
    tracks: { ja: { id: 'ja', added: T0 - 30 * DAY, active: true, upd: 0 }, wfw: { id: 'wfw', added: T0 - DAY, active: true, upd: 1 } } }, log: [], sessions: [], game: {} };
  const pl = M.plan.create(st, JA, T0, M.rng.make('d'), { mode: 'guided', minutes: 15 });
  const steps = pl._debug.steps.map((s) => s.kind + ':' + s.id + ':' + s.role);
  assert.ok(steps.some((s) => s === 'seg:wfw:district'), steps.join(' '));
  let n = 0, wfw = 0;
  for (let a = 0; a < 15 * 60000 && n < 200; a += 20000) { const t = pl.next(T0 + a, a); if (!t) break; n++; if (t.seg === 'wfw') { wfw++; if (t.ex === 'wfw') { const p = M.wfw.passage(JA, t.pid); t.out = { mode: 'type', cue: t.cue, first: { share: 1, exact: p.toks.length, total: p.toks.length, extra: 0 } }; } }
    pl.record({ id: t.id, key: t.key, correct: true, at: T0 + a + 1000, rtMs: 1500, x: { sh: 100 } }, {}); }
  assert.ok(wfw >= 2, 'wfw trials ' + wfw + ' of ' + n);
  const rows = st.log.filter((e) => e.seg === 'wfw');
  assert.ok(rows.length >= 2 && rows.every((e) => e.x && e.x.sh === 100), 'log rows carry x');
  // a Japanese-only save never gets the step
  const st2 = JSON.parse(JSON.stringify(st)); delete st2.profile.tracks.wfw; st2.items = {}; st2.log = [];
  const pl2 = M.plan.create(st2, JA, T0, M.rng.make('d'), { mode: 'guided', minutes: 15 });
  assert.ok(!pl2._debug.steps.some((s) => s.id === 'wfw'));
});
