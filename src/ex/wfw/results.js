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
    return T().resNext(n.kind, n.topic ? (n.field ? M.exWfwStrip.fieldName(n.field) + ', ' : '') + n.topic : null);
  }
  var SHOWN = 8; // lines listed at once; the rest one tap away
  function trips(h, last) {
    var S = M.exWfwStrip, box = h('div.wf-trips');
    // the farthest come first
    var list = last.trips.map(function (x, i) { return { x: x, i: i, st: code(x.station) }; }).sort(function (a, b) { return b.st - a.st || a.i - b.i; });
    function row(o) {
      var x = o.x, best = x.best === true && o.st >= 3; // on its first day every distance is a line's best
      return h('li', S.icon(x.field, 18), h('span.wf-trip-t', x.topic || S.fieldName(x.field)), h('span.wf-trip-w', T().words(x.words)),
        h('b.wf-trip-d' + (best ? '.is-best' : ''), best ? h('span', { role: 'img', 'aria-label': T().resBest }, '★ ') : null, o.st ? T().stationWords(o.st) : x.right == null ? T().resRead : T().resBack));
    }
    box.appendChild(S.strip(list.map(function (o) { return { pid: o.x.pid, field: o.x.field, topic: o.x.topic, lit: M.exWfwFeedback.litOf(o.st), now: 0 }; })).el);
    box.appendChild(h('ul.wf-triplist', { 'aria-label': T().resLines }, list.slice(0, SHOWN).map(row)));
    if (list.length > SHOWN) box.appendChild(h('details.wf-more', h('summary', T().resMore(list.length - SHOWN)), h('ul.wf-triplist', list.slice(SHOWN).map(row))));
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
      var row = h('div.wf-follow', { data: { act: 'wfw-follow-offer' } }, h('p', h('b', T().followAsk), T().followWhat));
      row.appendChild(M.ui.button(T().follow, function () {
        try { T2.setFollow(st, 'wfw', true, Date.now()); M.store.save('district-follow'); } catch (e) { if (M.errors) M.errors.add('wfw.follow', e.message); }
        M.ui.clear(row); row.appendChild(h('p', { role: 'status' }, T().followed));
      }, { cls: 'primary', data: { act: 'wfw-follow' } }));
      box.appendChild(row);
    }
    sheet.appendChild(box);
  }
  function register() { var R = M.app && M.app.results; if (!R || !R.extras || R._wfw) return; R.extras.push(add); R._wfw = true; }
  register();
  M.exWfwResults = { add: add, nextWords: nextWords };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
