// F2's map grid (PLAN §8: spatial-location memory): a 5×5 town grid. Study: the objects sit in their cells for 5 s of
// unpaused time; filler: three odd/even numbers with the map hidden; recall: each object in turn, tap the cell it was in.
// run(t, host, setCur, o) — o.practice shows where each object really was after the taps (tutorial only).
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  function run(t, host, setCur, o) {
    o = o || {};
    var h = M.ui.h, el = host.el, mp = t.map, cols = t.cols, rows = t.rows, r = [], fill = [], phase = 'study', k = 0, wait = null;
    var tk = D().ticker(function (ms) { if (bar) bar.style.setProperty('--p', String(Math.min(1, ms / t.studyMs))); if (wait && ms >= wait.until) { var f = wait.fn; wait = null; f(); } }, 50), ck = D().clock(tk);
    var label = h('p.label.pb-prog', o.practice ? 'Practice map' : 'Map ' + (t.mapIdx + 1) + ' of ' + t.maps);
    var grid = h('div.pb-map', { role: 'grid', 'aria-label': 'Town map, ' + cols + ' by ' + rows + ' blocks', style: { '--cols': String(cols), '--rows': String(rows) } });
    var cells = [];
    for (var i = 0; i < cols * rows; i++) {
      (function (c) {
        var b = M.ui.button('', function (ev) { tapCell(c, ev); }, { cls: 'pb-cell', aria: 'Block ' + (Math.floor(c / cols) + 1) + ', ' + (c % cols + 1), data: { c: c } });
        b.disabled = true; cells.push(b); grid.appendChild(b);
      })(i);
    }
    var top = h('div.ex-top', label, grid), side = h('div.pb-mapside'), bar = null;
    el.appendChild(top); el.appendChild(side);
    function study() {
      mp.cells.forEach(function (c, j) { cells[c].appendChild(D().object(mp.objs[j], { bare: true, cls: 'pb-mini', label: 'object ' + (j + 1) })); });
      bar = h('span.pb-bar-fill');
      side.appendChild(h('p.pb-q', 'Step 1 of 3 · Remember where each object is.'));
      side.appendChild(h('div.pb-bar', { role: 'progressbar', 'aria-label': 'Time to look' }, bar));
      setCur({ step: 'f2-map', phase: 'study', cells: mp.cells.slice() });
      wait = { until: t.studyMs, fn: filler };
    }
    function filler() {
      phase = 'fill'; bar = null;
      cells.forEach(function (b) { M.ui.clear(b); });
      grid.classList.add('is-hidden');
      var j = 0;
      M.ui.clear(side);
      var num = h('p.pb-num.num'), row = h('div.pb-sd');
      var fq = h('p.pb-q', 'Step 2 of 3'); side.appendChild(fq); side.appendChild(h('p.pb-fnote.label', 'Just to keep your mind busy: this part does not count.')); side.appendChild(num); side.appendChild(row);
      var bs = [['Odd', 1], ['Even', 0]].map(function (x) { var b = D().btn(x[0], function (ev) { pick(x[1], ev); }, 'pb-sd-b', { i: x[1] }); row.appendChild(b); return b; });
      var off = D().keys({ 1: function (e) { pick(1, e); }, 2: function (e) { pick(0, e); } });
      function show() { fq.textContent = 'Step 2 of 3 · Odd or even? Number ' + (j + 1) + ' of ' + mp.fill.length; num.textContent = String(mp.fill[j]); setCur({ step: 'f2-map', phase: 'fill', ans: mp.fill[j] % 2 }); ck.stamp(num); }
      function pick(v, ev) {
        fill.push([v === mp.fill[j] % 2 ? 1 : 0, ck.rt(ev)]); j++;
        if (j >= mp.fill.length) { off(); recall(); } else show();
      }
      bs[0].focus && M.exu.focusSoon(bs[0]);
      show();
    }
    var askBox = null, qask = null;
    function recall() {
      phase = 'recall';
      grid.classList.remove('is-hidden');
      M.ui.clear(side);
      askBox = h('div.pb-ask');
      qask = h('p.pb-q'); side.appendChild(qask);
      side.appendChild(askBox);
      cells.forEach(function (b) { b.disabled = false; });
      ask();
    }
    function ask() {
      if (k >= mp.ask.length) return end();
      var j = mp.ask[k];
      qask.textContent = 'Step 3 of 3 · Where was this one? Tap its block (' + (k + 1) + ' of ' + mp.ask.length + '). These taps are what count.';
      M.ui.clear(askBox); askBox.appendChild(D().object(mp.objs[j], { cls: 'pb-askobj' }));
      setCur({ step: 'f2-map', phase: 'recall', obj: j, cell: mp.cells[j] });
      ck.stamp(askBox);
    }
    function tapCell(c, ev) {
      if (phase !== 'recall' || wait) return;
      var j = mp.ask[k];
      r.push([j, c, ck.rt(ev)]); k++;
      var pin = h('span.pb-pin', { 'aria-hidden': 'true' }); cells[c].appendChild(pin);
      setCur(null);
      wait = { until: tk.ms() + 250, fn: function () { if (pin.parentNode) pin.parentNode.removeChild(pin); ask(); } };
    }
    function end() {
      cells.forEach(function (b) { b.disabled = true; });
      if (o.practice) {
        mp.cells.forEach(function (c, j) { cells[c].appendChild(D().object(mp.objs[j], { bare: true, cls: 'pb-mini' })); });
        var ok = r.filter(function (x) { return mp.cells[x[0]] === x[1]; }).length;
        tk.stop(); setCur(null);
        o.onEnd(ok, r.length);
        return;
      }
      tk.stop(); setCur(null);
      D().finish(t, host, { r: r, fill: fill });
    }
    study();
  }
  M.pbMap = { run: run };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
