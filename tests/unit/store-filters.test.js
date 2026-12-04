// Export filters (CONTRACTS-2 §6): private text leaves the device only in backups, only with the player's switch on.
for (const f of ['src/core/save.js', 'src/core/store-schema.js']) load(f);
const SC = M.storeSchema;
function sample(sw) {
  const s = SC.blank(1, 'id1', '0.1.0');
  s.profile.settings.momentsInBackup = !!sw;
  s.moments = [{ id: 'm1', day: 3, text: 'saw a heron' }];
  s.game['moment:m2'] = { day: 4, text: 'rain on the bridge', upd: 5 };
  s.game['meet:w:0001'] = { g: 1, upd: 2 };
  return s;
}
test('backup without the switch: Moments text stripped, counts and other game entries kept', () => {
  const o = M.save.applyFilters(SC.exportable(sample(false)), 'backup');
  assert.equal(o.moments.length, 1); assert.ok(!('text' in o.moments[0])); assert.equal(o.moments[0].day, 3);
  assert.ok(!('text' in o.game['moment:m2'])); assert.equal(o.game['moment:m2'].day, 4);
  assert.equal(o.game['meet:w:0001'].g, 1);
});
test('backup with the switch on keeps the text; a pool export never does', () => {
  const b = M.save.applyFilters(SC.exportable(sample(true)), 'backup');
  assert.equal(b.moments[0].text, 'saw a heron'); assert.equal(b.game['moment:m2'].text, 'rain on the bridge');
  const p = M.save.applyFilters(SC.exportable(sample(true)), 'pool');
  assert.ok(!('text' in p.moments[0])); assert.ok(!('text' in p.game['moment:m2']));
});
test('added filters run in order, may replace the copy, and a failing one does not stop the others', () => {
  const seen = [];
  const a = M.save.addFilter((o, kind) => { seen.push('a:' + kind); delete o.flags; });
  const b = M.save.addFilter(() => { throw new Error('bad filter'); });
  const c = M.save.addFilter((o) => Object.assign({}, o, { tagged: 1 }));
  const o = M.save.applyFilters(SC.exportable(sample(false)), 'pool');
  assert.deepEqual(seen, ['a:pool']); assert.ok(!('flags' in o)); assert.equal(o.tagged, 1);
  [a, b, c].forEach((fn) => M.save.filters.splice(M.save.filters.indexOf(fn), 1));
});
test('exportable drops per-tab runs and keeps everything else', () => {
  const s = sample(false); s.runs = { r1: { id: 'r1' } }; s.by = 'tab';
  const o = SC.exportable(s);
  assert.ok(!('runs' in o) && !('by' in o)); assert.equal(o.moments[0].text, 'saw a heron');
});
