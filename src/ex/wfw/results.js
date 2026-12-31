// Word for word on the results sheet: the string of the round with its lanterns lit, each line with the distance it came
// back from, bests marked, and one sentence on what comes next (M.wfwRound.last, CONTRACTS-6 §5). A round without a string
// (Quick lines, or after a reload) shows its own lines. A round from the first-run door offers to follow the district.
(function (M) { 'use strict';
  function T() { return M.exWfwCopy; }
  var CODE = { minute: 1, five: 2, over: 3, three: 4, week: 5, cold: 6, far: 7 };
  function code(x) { return typeof x === 'number' ? x : CODE[x] || 0; }
  function nextWords(st) {
    var n = null; try { n = M.wfw.nextUp(st, Date.now(), new Date().getTimezoneOffset()); } catch (e) { n = null; }
    if (!n) return null;
    var about = n.topic ? (n.field ? M.exWfwStrip.fieldName(n.field) + ', ' : '') + n.topic : null;
    if (n.kind === 'open') return 'What comes next: the line you took along' + (about ? ' (' + about + ')' : '') + ' opens your next rehearsal.';
    if (n.kind === 'due') return 'What comes next: ' + (about ? '“' + about + '” comes back first.' : 'the lines of the last days come back.');
    if (n.kind === 'new') return 'What comes next: today’s lines come back from tomorrow, and there are new ones to take in.';
    return 'What comes next: your lines rest and come back from tomorrow.';
  }
  function trips(h, last) {
    var S = M.exWfwStrip, box = h('div.wf-trips');
    var str = S.strip(last.trips.map(function (x) { return { pid: x.pid, field: x.field, topic: x.topic, lit: M.exWfwFeedback.litOf(code(x.station)), now: 0 }; }));
    box.appendChild(str.el);
    box.appendChild(h('ul.wf-triplist', { 'aria-label': T().resLines }, last.trips.map(function (x) {
      return h('li', S.icon(x.field, 18), h('span.wf-trip-t', x.topic || S.fieldName(x.field)), h('span.wf-trip-w', T().words(x.words)), h('b.wf-trip-d', T().stationWords(x.station)), x.best && x.best === true ? h('span.wf-trip-b', '★ ' + T().resBest) : null);
    })));
    return box;
  }
  function add(sheet, r) {
    var seg = (r && r.segs || []).filter(function (x) { return x.id === 'wfw'; })[0];
    if (!seg || !(seg.lines && seg.lines.length)) return;
    var h = M.ui.h, st = M.store && M.store.state, last = null, eng = (r.run && r.run.eng) || [];
    try { last = M.wfwRound && M.wfwRound.last ? M.wfwRound.last() : null; } catch (e) { last = null; }
    if (last && !(eng.indexOf(last.sid) >= 0 && last.trips && last.trips.length)) last = null;
    var box = h('div.wf-res', { data: { res: 'wfw' } }, h('h2.res-sub', seg.title || T().title), last ? trips(h, last) : null,
      h('ul.res-events', seg.lines.map(function (l) { return h('li', l); })));
    var nx = st && r.mode !== 'cup' ? nextWords(st) : null;
    if (nx) box.appendChild(h('p.muted.wf-nextup', nx));
    // a round from the first-run door: one tap keeps the lines coming back in every session (the district is followed)
    var T2 = M.track;
    if (st && T2 && T2.follows && T2.setFollow && T2.get && T2.get('wfw') && !T2.follows(st, 'wfw')) {
      var row = h('div.wf-follow', { data: { act: 'wfw-follow-offer' } }, h('p', h('b', 'Keep these lines coming back? '), 'Follow Word for word and it gets a few minutes of every session. You can rest it any time in You › Districts.'));
      row.appendChild(M.ui.button('Follow Word for word', function () {
        try { T2.setFollow(st, 'wfw', true, Date.now()); M.store.save('district-follow'); } catch (e) { if (M.errors) M.errors.add('wfw.follow', e.message); }
        M.ui.clear(row); row.appendChild(h('p', { role: 'status' }, '✓ Following Word for word. Your lines come back from tomorrow.'));
      }, { cls: 'primary', data: { act: 'wfw-follow' } }));
      box.appendChild(row);
    }
    sheet.appendChild(box);
  }
  function register() { var R = M.app && M.app.results; if (!R || !R.extras || R._wfw) return; R.extras.push(add); R._wfw = true; }
  register();
  M.exWfwResults = { add: add, nextWords: nextWords };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
