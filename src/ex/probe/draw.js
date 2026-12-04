// Drawing and timing helpers for the probe screens (and Wayfinding's map objects): invented glyphs and lure objects as
// SVG, a pause-aware ticker for fixed-exposure cards, onset stamps per item, and the answer hand-off (trial.out, then
// host.done once, never with feedback). Nothing decorative moves; nothing is saved while an item is on screen.
(function (M) { 'use strict';
  var uid = 0;
  function svgEl(tag, a) { return M.ui.svg(tag, a); }
  // an invented glyph (M.glyphs key) in a 0–100 box
  function glyph(key, o) {
    o = o || {};
    var g = M.glyphs.parse(key), s = svgEl('svg', { viewBox: '0 0 100 100', class: 'pb-glyph' + (o.cls ? ' ' + o.cls : ''), role: 'img', 'aria-label': o.label || 'an invented sign' });
    M.glyphs.lines(g).forEach(function (l) { s.appendChild(svgEl('line', { x1: l[0], y1: l[1], x2: l[2], y2: l[3], class: 'pb-g-line' })); });
    M.glyphs.nodes(g).forEach(function (n) { s.appendChild(svgEl('circle', { cx: n[0], cy: n[1], r: n[2] ? 7.5 : 5, class: n[2] ? 'pb-g-ring' : 'pb-g-dot' })); });
    return s;
  }
  // a lure object (M.lures descriptor) on its own paper tile
  function object(d, o) {
    o = o || {};
    var sh = M.lures.shapes(d), id = 'pbclip' + (++uid);
    var s = svgEl('svg', { viewBox: '0 0 100 100', class: 'pb-obj' + (o.cls ? ' ' + o.cls : ''), role: 'img', 'aria-label': o.label || 'an object' });
    var defs = svgEl('defs'), cp = svgEl('clipPath', { id: id });
    cp.appendChild(svgEl('path', { d: sh.body })); defs.appendChild(cp); s.appendChild(defs);
    if (!o.bare) s.appendChild(svgEl('rect', { x: 0, y: 0, width: 100, height: 100, rx: 8, class: 'pb-obj-bg' }));
    var g = svgEl('g', { transform: 'rotate(' + sh.rot + ' 50 52)' });
    var add = function (par, x) { par.appendChild(svgEl(x.t, x.a)); };
    sh.back.forEach(function (x) { add(g, x); });
    g.appendChild(svgEl('path', { d: sh.body, fill: sh.fill }));
    var pg = svgEl('g', { 'clip-path': 'url(#' + id + ')' }); sh.pattern.forEach(function (x) { add(pg, x); }); g.appendChild(pg);
    sh.front.forEach(function (x) { add(g, x); });
    s.appendChild(g);
    return s;
  }
  // Is the session paused or the page hidden?
  function paused() { var R = M.app && M.app.runner && M.app.runner._R ? M.app.runner._R() : null; return !!(R && R.paused) || (typeof document !== 'undefined' && document.hidden); }
  // A ticker that counts only unpaused visible time; fn(ms) each tick; stop() ends it. pauses counts pause episodes.
  function ticker(fn, every) {
    var acc = 0, last = performance.now(), was = false, st = { pauses: 0, stop: null, ms: function () { return acc; } };
    var id = setInterval(function () {
      var t = performance.now(), p = paused();
      if (p && !was) st.pauses++;
      if (!p && !was) acc += t - last;
      was = p; last = t;
      fn(acc, st);
    }, every || 100);
    st.stop = function () { clearInterval(id); };
    return st;
  }
  // Per-item onset: stamp(el) → item clock { rt(ev) → ms|null } (null after a late frame or a pause during the item)
  function clock(tk) {
    var t0 = null, late = false, p0 = tk ? tk.pauses : 0, req = null;
    return {
      stamp: function (el) { if (req) req.cancel(); t0 = null; late = false; p0 = tk ? tk.pauses : 0; req = M.ui.onset(el, function (t, info) { t0 = t; late = !!info.late; }); },
      rt: function (ev) {
        if (t0 == null || late || (tk && tk.pauses !== p0) || paused()) return null;
        var t = (ev && ev.timeStamp) || performance.now(), r = Math.round(t - t0);
        return r >= 0 && r < 600000 ? r : null;
      },
      since: function () { return t0 == null ? null : performance.now() - t0; }
    };
  }
  // Finish a probe block: the answers go on the trial, then host.done once (no feedback).
  function finish(t, host, out, ev) { if (host.isDone && host.isDone()) return; t.out = out || {}; host.done({ correct: true, skipFeedback: true, ev: ev || null, rtMs: null }); }
  // A row of buttons with fixed slots; keys 1..n pick when no field has focus.
  function keys(map) {
    function on(ev) { if (M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey || (M.ui.dialog && M.ui.dialog.count())) return; var f = map[ev.key]; if (f) { ev.preventDefault(); f(ev); } }
    document.addEventListener('keydown', on);
    return function () { document.removeEventListener('keydown', on); };
  }
  function btn(label, fn, cls, data) { var b = M.ui.button(label, fn, { cls: cls || '', data: data || null }); b.addEventListener('pointerdown', function () { b.classList.add('is-down'); }); return b; }
  M.pbDraw = { glyph: glyph, object: object, paused: paused, ticker: ticker, clock: clock, finish: finish, keys: keys, btn: btn };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
