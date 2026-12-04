// Moments: held-out assignment (exactly one in each block of three), replay schedule, checks that pair held-out with
// replayed moments, counts without text, the export filter, and when the note is offered.
load('tests/unit/organic-helpers.js');
const { DAY, T0, blank, ctx, drive } = M.orgT, MO = M.moments;

test('held out: exactly one per block of three, about a third overall, position varies by install', () => {
  const pos = {};
  for (let p = 0; p < 200; p++) {
    const s = blank('inst' + p);
    for (let i = 0; i < 12; i++) MO.add(s, 'moment ' + i, T0 + i * DAY, 0);
    const l = MO.list(s);
    for (let b = 0; b < 4; b++) {
      const blk = l.slice(b * 3, b * 3 + 3);
      assert.equal(blk.filter((m) => m.held).length, 1);
      const k = blk.findIndex((m) => m.held); pos[k] = (pos[k] || 0) + 1;
    }
  }
  [0, 1, 2].forEach((k) => assert.ok(pos[k] > 200 && pos[k] < 340, JSON.stringify(pos)));
});

test('notes: one line, trimmed, at most one a day; held-out notes are never scheduled', () => {
  const s = blank('x');
  const m = MO.add(s, '  電車で  友だちに 会った \n  ', T0, 0);
  assert.equal(m.text, '電車で 友だちに 会った');
  assert.equal(MO.add(s, '   ', T0, 0), null);
  assert.equal(MO.add(s, 'x'.repeat(500), T0 + DAY, 0).text.length, MO.params.maxLen);
  assert.ok(MO.today(s, T0 + 3600000, 0));
  assert.equal(MO.wantNote(s, T0 + 3600000, 0), false);
  MO.list(s).forEach((x) => assert.equal(x.next == null, !!x.held));
});

test('replays on expanding gaps (1, 3, 7, 14, 28, 49 days), at most three a session, recall rated before the note', () => {
  const s = blank('rp');
  for (let i = 0; i < 6; i++) MO.add(s, 'note ' + i, T0 + i * 3600000, 0);
  const rep = MO.list(s).filter((m) => !m.held);
  let now = T0 + 1.2 * DAY;
  let seg = MO.createReplay(ctx(s, now, 'r1'));
  const ts = drive(seg, now, () => ({ out: { rate: 2 } }));
  assert.equal(ts.length, Math.min(3, rep.length));
  ts.forEach((t) => { assert.equal(t.step, 'replay'); assert.ok(t.when.when && t.when.part && !('cue' in t)); assert.ok(!('text' in t), 'the trial never carries the text'); });
  const m = MO.list(s).find((x) => x.id === ts[0].mid);
  assert.equal(m.reps.length, 1); assert.ok(Math.abs(m.next - (m.reps[0][0] + 3 * DAY)) < 1000);
  // walk one moment through all its gaps
  const one = MO.list(s).find((x) => !x.held && !x.reps.length);
  let at = one.at;
  for (let k = 0; k < MO.params.gaps.length; k++) { at += MO.params.gaps[k] * DAY; MO.noteReplay(s, one.id, 3, at); }
  assert.equal(one.next, null); assert.equal(one.reps.length, 6);
  assert.ok(!MO.dueReplays(s, at + 100 * DAY).some((x) => x.id === one.id));
  assert.ok(MO.list(s).filter((x) => x.held).every((x) => !(x.reps || []).length));
});

test('checks: from 21 days a held-out moment is paired with a replayed one of similar age; rated once each', () => {
  const s = blank('ck');
  for (let i = 0; i < 9; i++) MO.add(s, 'n' + i, T0 + i * DAY, 0);
  MO.list(s).filter((m) => !m.held).forEach((m) => { MO.noteReplay(s, m.id, 2, m.at + DAY); MO.noteReplay(s, m.id, 2, m.at + 4 * DAY); });
  assert.equal(MO.duePair(s, T0 + 15 * DAY), null);
  const now = T0 + 25 * DAY, pair = MO.duePair(s, now);
  assert.ok(pair); assert.equal(pair[0].held, 1); assert.equal(pair[1].held, 0);
  const seg = MO.createReplay(ctx(s, now, 'c'));
  const ts = drive(seg, now, (t) => ({ out: { rate: t.step === 'check' ? (MO.list(s).find((m) => m.id === t.mid).held ? 1 : 3) : 2 } }));
  const ck = ts.filter((t) => t.step === 'check');
  assert.equal(ck.length, 2);
  const c = MO.counts(s, now, 0);
  assert.equal(c.checks.held.n, 1); assert.equal(c.checks.rep.n, 1); assert.equal(c.checks.held.mean, 1); assert.equal(c.checks.rep.mean, 3);
});

test('counts carry numbers only; the export filter strips the text unless the backup switch is on, and always for pools', () => {
  const s = blank('pv');
  MO.add(s, 'secret one', T0, 0); MO.add(s, 'secret two', T0 + DAY, 0);
  const c = MO.counts(s, T0 + 2 * DAY, 0);
  assert.ok(!JSON.stringify(c).includes('secret'));
  assert.equal(c.notes, 2);
  const copy = (on) => { const o = JSON.parse(JSON.stringify(s)); o.profile.settings.momentsInBackup = on; return o; };
  assert.ok(!JSON.stringify(MO.filter(copy(false), 'backup')).includes('secret'));
  assert.ok(JSON.stringify(MO.filter(copy(true), 'backup')).includes('secret'));
  assert.ok(!JSON.stringify(MO.filter(copy(true), 'pool')).includes('secret'));
  const f = MO.filter(copy(false), 'backup'), k = Object.keys(f.game).find((x) => x.indexOf('moment:') === 0);
  assert.ok(f.game[k].at && 'held' in f.game[k], 'the rest of the record stays');
});

test('note offer: not when today has one; after a skip not again that day; several skips back off', () => {
  const s = blank('of'), d = (n) => T0 + n * DAY;
  assert.equal(MO.wantNote(s, d(0), 0), true);
  MO.noteSkip(s, d(0));
  assert.equal(MO.wantNote(s, d(0) + 3600000, 0), false);
  assert.equal(MO.wantNote(s, d(1), 0), true);
  MO.noteSkip(s, d(1)); // two skips in a row: wait two days
  assert.equal(MO.wantNote(s, d(2), 0), false); assert.equal(MO.wantNote(s, d(3), 0), true);
  MO.noteSkip(s, d(3)); // three: four days
  assert.equal(MO.wantNote(s, d(6), 0), false); assert.equal(MO.wantNote(s, d(7), 0), true);
  MO.add(s, 'back', d(3) + 3600000, 0);
  assert.equal(MO.wantNote(s, d(4), 0), true, 'a note resets the back-off');
  // the closer: a skip records nothing private
  const seg = MO.createNote(ctx(s, d(5), 'n'));
  const ts = drive(seg, d(5), () => ({ out: { text: '' } }));
  assert.equal(ts.length, 1); assert.equal(MO.list(s).length, 1);
  const seg2 = MO.createNote(ctx(s, d(6), 'n2'));
  drive(seg2, d(6), () => ({ out: { text: '公園で 雨' } }));
  assert.equal(MO.list(s).length, 2);
});

test('registration: closer and opener in Guided, Stories-first and Calm; never in the Weekly Cup', () => {
  const n = M.plan.segments['moment-note'], r = M.plan.segments['moment-replay'];
  assert.equal(n.role, 'closer'); assert.equal(r.role, 'opener');
  ['guided', 'stories', 'calm'].forEach((m) => { assert.ok(n.modes[m] > 0); assert.ok(r.modes[m] > 0); });
  assert.equal(n.eligible(ctx(blank(), T0, 'x', { fixed: { seed: 1 } })), 0);
  assert.equal(n.eligible(ctx(blank(), T0, 'x')), 0, 'not in the very first session');
  assert.equal(n.eligible(ctx(M.orgT.sessions(blank(), 1, T0 - DAY), T0, 'x')), 1);
  assert.equal(MO.createNote(ctx(blank(), T0, 'x', { fixed: { seed: 1 } })), null);
});

test('removing a note leaves a tombstone so a merge cannot bring the text back', () => {
  const s = blank('rm');
  const m = MO.add(s, 'to delete', T0, 0);
  MO.remove(s, m.id, T0 + 5);
  assert.equal(MO.list(s).length, 0);
  assert.ok(!JSON.stringify(s.game).includes('to delete'));
  const k = 'moment:' + m.id;
  assert.equal(s.game[k].del, 1); assert.ok(s.game[k].upd > m.at);
});
