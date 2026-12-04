// Probe blocks, part B: M2 (old / similar / new objects), F1 (same / different signs; then the same task while watching
// for one sign, tapped on the session bar's ◇ button; then which sign it was) and F2 (objects on a map grid, a short
// odd/even filler, then each object's cell). One runner trial per block; answers go back at the end.
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  var B = M.pbBlocks = M.pbBlocks || {};
  function setCur(o) { B._cur = o; }
  function prog(label) { return M.ui.h('p.label.pb-prog.num', label); }
  var ISI = 300;

  // M2: one object at a time, self-paced; a 300 ms blank between objects
  B['m2-run'] = function (t, host) {
    var h = M.ui.h, el = host.el, k = 0, r = [], busy = true, wait = null;
    var tk = D().ticker(function (ms) { if (wait && ms >= wait.until) { var f = wait.fn; wait = null; f(); } }, 30), ck = D().clock(tk);
    var pg = prog(''), stim = h('div.pb-card.pb-objbox'), top = h('div.ex-top', pg, stim);
    var labels = [['Old', 'seen exactly'], ['Similar', 'like one before'], ['New', 'not seen']];
    var row = h('div.pb-osn', { role: 'group', 'aria-label': 'Old, similar or new' });
    var bs = labels.map(function (l, i) { var b = D().btn(h('span', h('b', l[0]), h('span.pb-sub', l[1])), function (ev) { pick(i, ev); }, 'pb-osn-b', { i: i }); row.appendChild(b); return b; });
    el.appendChild(top); el.appendChild(row);
    var off = D().keys({ 1: function (e) { pick(0, e); }, 2: function (e) { pick(1, e); }, 3: function (e) { pick(2, e); } });
    function lock(v) { busy = v; bs.forEach(function (b) { b.disabled = v; }); }
    function show() {
      if (k >= t.objs.length) { off(); tk.stop(); setCur(null); D().finish(t, host, { r: r }); return; }
      pg.textContent = (k + 1) + ' of ' + t.objs.length;
      M.ui.clear(stim); stim.appendChild(D().object(t.objs[k]));
      lock(false); setCur({ step: 'm2-run', k: k, ans: t.ans[k] });
      ck.stamp(stim);
    }
    function pick(i, ev) {
      if (busy) return;
      lock(true); r.push([k, i, ck.rt(ev)]); k++;
      M.ui.clear(stim); setCur(null);
      wait = { until: tk.ms() + ISI, fn: show };
    }
    show();
  };

  // F1: pairs of signs, same or different; in the watched block the ◇ button on the session bar takes the taps
  function pairs(t, host, watched) {
    var h = M.ui.h, el = host.el, k = 0, r = [], taps = [], busy = true, wait = null;
    var tk = D().ticker(function (ms) { if (wait && ms >= wait.until) { var f = wait.fn; wait = null; f(); } }, 30), ck = D().clock(tk);
    var pg = prog(''), box = h('div.pb-card.pb-pair'), top = h('div.ex-top', pg, box);
    var row = h('div.pb-sd', { role: 'group', 'aria-label': 'Same or different' });
    var bs = [['Same', 0], ['Different', 1]].map(function (x) { var b = D().btn(x[0], function (ev) { pick(x[1], ev); }, 'pb-sd-b', { i: x[1] }); row.appendChild(b); return b; });
    el.appendChild(top); el.appendChild(row);
    if (watched) el.appendChild(h('p.label.pb-note', 'Watching for your sign: tap ◇ at the top when it shows up.'));
    var cueBtn = watched ? document.querySelector('.cue-btn') : null;
    function onTap(ev) { if (!cueBtn || !(ev.target === cueBtn || cueBtn.contains(ev.target))) return; var s = ck.since(); taps.push([Math.min(k, t.pairs.length - 1), s == null ? null : Math.round(s)]); }
    if (watched) document.addEventListener('click', onTap, true);
    var keyMap = { 1: function (e) { pick(0, e); }, 2: function (e) { pick(1, e); }, f: function (e) { pick(0, e); }, j: function (e) { pick(1, e); } };
    if (watched) keyMap.c = function () { if (cueBtn && !cueBtn.hidden) cueBtn.click(); };
    var off = D().keys(keyMap);
    function lock(v) { busy = v; bs.forEach(function (b) { b.disabled = v; }); }
    function show() {
      if (k >= t.pairs.length) {
        off(); tk.stop(); if (watched) document.removeEventListener('click', onTap, true);
        setCur(null); D().finish(t, host, watched ? { r: r, taps: taps } : { r: r }); return;
      }
      var p = t.pairs[k];
      pg.textContent = 'Pair ' + (k + 1) + ' of ' + t.pairs.length;
      M.ui.clear(box); box.appendChild(D().glyph(p.a, { cls: 'pb-g-pair' })); box.appendChild(D().glyph(p.b, { cls: 'pb-g-pair' }));
      if (cueBtn) { cueBtn.classList.remove('is-tapped'); cueBtn.setAttribute('aria-pressed', 'false'); }
      lock(false); setCur({ step: t.step, k: k, ans: p.same ? 0 : 1, cue: !!p.cue });
      ck.stamp(box);
    }
    function pick(i, ev) {
      if (busy) return;
      lock(true); r.push([k, i, ck.rt(ev)]); k++;
      M.ui.clear(box); setCur(null);
      wait = { until: tk.ms() + ISI, fn: show };
    }
    show();
  }
  B['f1-base'] = function (t, host) { pairs(t, host, false); };
  B['f1-pm'] = function (t, host) { pairs(t, host, true); };
  B['f1-cue'] = function (t, host) {
    var h = M.ui.h, el = host.el;
    el.appendChild(h('div.ex-top', h('p.label.pb-tag', 'A second task'), h('h2.pb-title', 'Watch for this sign'),
      h('div.pb-card.pb-sign', D().glyph(t.cue, { cls: 'pb-g-big', label: 'the sign to watch for' })),
      h('p.pb-inst', 'Keep matching pairs. When this sign is in a pair, tap ◇ at the top of the screen, then answer Same or Different as usual.')));
    var go = D().btn('Got it', function (ev) { D().finish(t, host, {}, ev); }, 'primary big', { act: 'go' });
    el.appendChild(h('div.pb-go', go)); M.exu.focusSoon(go);
  };
  B['f1-retro'] = function (t, host) {
    var h = M.ui.h, el = host.el, ck = D().clock(null);
    var top = h('div.ex-top', h('p.label.pb-tag', 'One last question'), h('p.pb-q', 'Which sign were you watching for?'));
    var grid = h('div.pb-gopts', { role: 'group', 'aria-label': 'Signs' });
    t.options.forEach(function (g, i) { grid.appendChild(D().btn(D().glyph(g, { cls: 'pb-g-opt' }), function (ev) { off(); D().finish(t, host, { chosen: i, rt: ck.rt(ev) }, ev); }, 'pb-gopt', { i: i })); });
    var off = D().keys({ 1: function (e) { grid.children[0].click(); }, 2: function () { grid.children[1].click(); }, 3: function () { grid.children[2].click(); }, 4: function () { grid.children[3].click(); } });
    el.appendChild(top); el.appendChild(grid);
    setCur({ step: 'f1-retro', answerIdx: t.answerIdx });
    ck.stamp(grid);
  };

  // F2: study the map (5 s of unpaused time), three odd/even numbers, then tap each object's cell
  B['f2-map'] = function (t, host) { M.pbMap.run(t, host, setCur); };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
