// Lantern Town (v1.1; CONTRACTS-3 §5–§6; R7 §5.1): evening in the player's memory town, drawn from M.town.build. Every
// item is a window: lit when it comes back by itself now, an ember glow when it came back by itself before (never dark
// again), a dark pane once met, an empty frame before. Houses are the town's buildings (ten items each, in teaching
// order) on the streets of their districts; finished quests string lanterns over the street; a house whose items nearly
// all come back by themselves gets a lantern at its door. The town look (lantern colour, sky, roofs) comes from the
// player's unlocked choice (M.game.look). Nothing moves except newly lit windows, which glow in one by one at a block
// wrap or the finale (none with reduced motion).
//   M.ui.town.mini(el, o)  — the neighbourhood on Today: the most recently active houses.
//   M.ui.town.full(el, o)  — every district on the Town tab (o.onDistrict(d) makes districts buttons).
//   M.ui.town(model, o)    — the whole town for a given model (v1 call, kept).
// o.fresh: item ids whose windows light up now (animated); o.model: a prebuilt model; o.now.
(function (M) { 'use strict';
  var W = 360, PAD = 3, WW = 5, GAP = 3, HW = PAD * 2 + WW * 2 + GAP, ROW = WW + GAP;

  function sv() { return M.ui.svg.apply(null, arguments); }
  function lookOf(level) { try { return M.game ? M.game.look(M.store.state, level) : null; } catch (e) { return null; } }
  function levelNow() { try { return M.game ? M.game.totals(M.store.state).level : 1; } catch (e) { return 1; } }
  function modelNow(now) {
    if (!M.town || !M.content || !M.content.words) return null;
    try { return M.town.build(M.store.state, M.content, now || Date.now(), { retention: M.store.settings().retention }); } catch (e) { if (M.errors) M.errors.add('town', e.message); return null; }
  }
  function houseH(b) { return PAD + Math.ceil(Math.max(1, b.total) / 2) * ROW + 7; }
  // One house with its base at (x, base). Returns its height including the roof.
  function house(g, x, base, b, roof, fresh, k) {
    var n = Math.max(1, b.total), rows = Math.ceil(n / 2), H = houseH(b), y = base - H, planned = !b.met && !/[oe]/.test(b.win || '');
    var hg = sv('g', { class: 'hs' + (planned ? ' hs-plan' : '') + (b.rooted ? ' hs-root' : ''), 'data-b': b.id });
    hg.appendChild(sv('rect', { x: x, y: y, width: HW, height: H, rx: 1, class: 'hs-wall' }));
    var rt = roofShape(x, y, roof);
    if (rt) hg.appendChild(sv('path', { d: rt, class: 'hs-roof' }));
    var win = b.win || '';
    for (var i = 0; i < rows * 2 && i < n; i++) {
      var c = win.charAt(i) || '.', wx = x + PAD + (i % 2) * (WW + GAP), wy = y + PAD + Math.floor(i / 2) * ROW;
      var isNew = fresh && b.ids && fresh[b.ids[i]] && c === 'o';
      var r = sv('rect', { x: wx, y: wy, width: WW, height: WW, rx: 0.6, class: 'w w-' + (c === '.' ? 'u' : c) + (isNew ? ' w-new' : '') });
      if (isNew) { r.style.setProperty('--i', String(k.n++)); }
      hg.appendChild(r);
    }
    if (!planned) hg.appendChild(sv('rect', { x: x + HW / 2 - 2, y: base - 6, width: 4, height: 6, rx: 1, class: 'hs-door' }));
    if (b.rooted) { hg.appendChild(sv('circle', { cx: x + HW / 2 + 4.5, cy: base - 6.5, r: 1.6, class: 'hs-lamp' })); }
    g.appendChild(hg);
    return H + (roof === 'tower' ? 9 : roof === 'gable' ? 6 : 3);
  }
  function roofShape(x, y, roof) {
    if (roof === 'gable') return 'M' + (x - 1.5) + ' ' + y + 'L' + (x + HW / 2) + ' ' + (y - 6) + 'L' + (x + HW + 1.5) + ' ' + y + 'Z';
    if (roof === 'tile') return 'M' + (x - 2) + ' ' + (y + 0.5) + 'L' + (x + 2) + ' ' + (y - 3.5) + 'H' + (x + HW - 2) + 'L' + (x + HW + 2) + ' ' + (y + 0.5) + 'Z';
    if (roof === 'tower') return 'M' + (x + 4) + ' ' + y + 'V' + (y - 6) + 'L' + (x + HW / 2) + ' ' + (y - 9) + 'L' + (x + HW - 4) + ' ' + (y - 6) + 'V' + y + 'Z';
    return 'M' + (x - 1) + ' ' + (y - 2.5) + 'H' + (x + HW + 1) + 'V' + y + 'H' + (x - 1) + 'Z';
  }
  function sky(root, H, kind, seed, w) {
    var W = w || 360, g = sv('g', { class: 'sky sky-' + kind });
    g.appendChild(sv('rect', { x: 0, y: 0, width: W, height: H, class: 'sky-bg' }));
    if (kind === 'dawn') g.appendChild(sv('rect', { x: 0, y: H * 0.55, width: W, height: H * 0.45, class: 'sky-dawn' }));
    if (kind === 'moon') g.appendChild(sv('circle', { cx: W - 46, cy: 26, r: 13, class: 'sky-moon' }));
    if (kind === 'stars' || kind === 'snow') {
      var s = seed || 7;
      for (var i = 0; i < (kind === 'snow' ? 38 : 26); i++) {
        s = (s * 9301 + 49297) % 233280;
        var x = (s / 233280) * W; s = (s * 9301 + 49297) % 233280;
        var y = (s / 233280) * H * (kind === 'snow' ? 0.95 : 0.6);
        g.appendChild(sv('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: kind === 'snow' ? 1.1 : (i % 5 === 0 ? 1.1 : 0.7), class: kind === 'snow' ? 'sky-flake' : 'sky-star' }));
      }
    }
    root.appendChild(g);
  }
  // A string of lanterns across the street: one per finished quest (up to 14).
  function lanterns(root, y, n, w) {
    var W = w || 360;
    n = Math.min(14, n | 0);
    if (!n) return;
    var g = sv('g', { class: 'st-lanterns' }), step = (W - 40) / 14;
    g.appendChild(sv('path', { d: 'M8 ' + y + 'Q' + W / 2 + ' ' + (y + 10) + ' ' + (W - 8) + ' ' + y, class: 'st-wire' }));
    for (var i = 0; i < n; i++) {
      var x = 20 + i * step + step / 2, t = (x - W / 2) / (W / 2), yy = y + 10 * (1 - t * t) * 0.5 + 3;
      g.appendChild(sv('rect', { x: (x - 2.2).toFixed(1), y: yy.toFixed(1), width: 4.4, height: 6, rx: 2, class: 'st-lantern' }));
    }
    root.appendChild(g);
  }
  function freshSet(o) { var f = {}; (o && o.fresh || []).forEach(function (id) { f[id] = 1; }); return f; }
  function label(model) {
    var t = (model && model.totals) || {};
    return 'Your memory town: ' + (t.lit || 0) + ' windows lit by words and kana that come back by themselves, ' + (t.met || 0) + ' met so far';
  }
  function questsDone() { try { return M.game ? M.game.quests.doneCount(M.store.state) : 0; } catch (e) { return 0; } }

  // ---------- the neighbourhood (Today): the houses with the most lit windows and the most recently visited ----------
  function mini(el, o) {
    o = o || {};
    var model = o.model || modelNow(o.now), level = o.level || levelNow(), lk = lookOf(level) || { lantern: 'amber', sky: 'plain', roof: 'flat' };
    var MW = 240, H = 96, base = H - 10, root = sv('svg', { viewBox: '0 0 ' + MW + ' ' + H, class: 'town town-mini lt lt-' + lk.lantern, role: 'img', 'aria-label': label(model) });
    sky(root, H, lk.sky, 11, MW);
    lanterns(root, 7, questsDone(), MW);
    var items = (M.store && M.store.state && M.store.state.items) || {}, all = [];
    ((model && model.districts) || []).forEach(function (d, di) {
      d.buildings.forEach(function (b, bi) {
        if (!b.met && !/[oe]/.test(b.win || '')) return;
        var last = 0;
        (b.ids || []).forEach(function (id) { var r = items[id + (id.indexOf('k:') === 0 ? '#kana' : '#mean')]; if (r && r.seen > last) last = r.seen; });
        all.push({ b: b, ord: di * 1000 + bi, last: last });
      });
    });
    var max = Math.floor((MW - 12) / (HW + 6)), fresh = freshSet(o), lit = function (p) { return ((p.b.win || '').match(/o/g) || []).length; };
    var bright = all.filter(function (p) { return lit(p) > 0 || (p.b.ids || []).some(function (id) { return fresh[id]; }); })
      .sort(function (p, q) { return lit(q) - lit(p) || q.last - p.last; }).slice(0, Math.ceil(max / 2));
    var pick = bright.concat(all.filter(function (p) { return bright.indexOf(p) < 0; }).sort(function (p, q) { return q.last - p.last; })).slice(0, max)
      .sort(function (p, q) { return p.ord - q.ord; });
    var g = sv('g', { class: 'street' }), k = { n: 0 };
    root.appendChild(sv('rect', { x: 0, y: base, width: MW, height: H - base, class: 'ground' }));
    var x0 = (MW - pick.length * (HW + 6) + 6) / 2;
    if (!pick.length) {
      for (var i = 0; i < 5; i++) house(g, 34 + i * 36, base, { id: 'plan' + i, total: 6, met: 0, win: '......' }, lk.roof, null, k);
      root.appendChild(g);
      root.appendChild(sv('text', { x: MW / 2, y: 30, 'text-anchor': 'middle', class: 'town-empty' }, o.empty || 'Your town grows as you learn'));
    } else {
      pick.forEach(function (p, i) { house(g, x0 + i * (HW + 6), base, p.b, lk.roof, fresh, k); });
      root.appendChild(g);
    }
    if (el) { M.ui.clear(el); el.appendChild(root); }
    return root;
  }

  // ---------- the whole town (Town tab) ----------
  function full(el, o) {
    o = o || {};
    var model = o.model || modelNow(o.now), level = o.level || levelNow(), lk = lookOf(level) || { lantern: 'amber', sky: 'plain', roof: 'flat' };
    var h = M.ui.h, wrap = h('div.town-full.lt.lt-' + lk.lantern, { role: 'group', 'aria-label': label(model) });
    var top = sv('svg', { viewBox: '0 0 ' + W + ' 54', class: 'town town-sky', 'aria-hidden': 'true' });
    sky(top, 54, lk.sky, 5); lanterns(top, 8, questsDone());
    wrap.appendChild(top);
    var fresh = freshSet(o), k = { n: 0 };
    ((model && model.districts) || []).forEach(function (d) {
      var perRow = Math.floor((W - 16) / (HW + 4)), rows = [], cur = [];
      d.buildings.forEach(function (b) { cur.push(b); if (cur.length === perRow) { rows.push(cur); cur = []; } });
      if (cur.length) rows.push(cur);
      var rowH = rows.map(function (r) { return Math.max.apply(null, r.map(function (b) { return houseH(b) + 10; })); });
      var H = 20 + rowH.reduce(function (a, b) { return a + b + 6; }, 0);
      var name = d.name + (d.jp ? ' ' : '');
      var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'town town-district' + (d.surveyed ? '' : ' d-new'), role: o.onDistrict ? 'button' : 'img', tabindex: o.onDistrict ? '0' : null,
        'data-district': d.id, 'aria-label': d.name + ': ' + (d.surveyed ? (d.lit || 0) + ' windows lit, ' + d.met + ' of ' + d.total + ' met' : 'not visited yet') });
      s.appendChild(sv('rect', { x: 0, y: 0, width: W, height: H, class: 'd-bg' }));
      var t = sv('text', { x: 8, y: 13, class: 'd-name' }, name);
      if (d.jp) t.appendChild(sv('tspan', { class: 'd-jp', lang: 'ja' }, d.jp));
      s.appendChild(t);
      s.appendChild(sv('text', { x: W - 8, y: 13, 'text-anchor': 'end', class: 'd-count' }, d.surveyed ? (d.lit || 0) + ' lit · ' + d.met + '/' + d.total : 'not visited yet'));
      var g = sv('g', { class: 'street' }), y = 20;
      rows.forEach(function (r, ri) {
        var base = y + rowH[ri];
        s.appendChild(sv('rect', { x: 0, y: base, width: W, height: 2, class: 'ground-line' }));
        r.forEach(function (b, i) { house(g, 8 + i * (HW + 4), base, b, lk.roof, fresh, k); });
        y = base + 6;
      });
      s.appendChild(g);
      if (o.onDistrict) {
        s.addEventListener('click', function () { o.onDistrict(d); });
        s.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); o.onDistrict(d); } });
      }
      wrap.appendChild(s);
    });
    if (!model) wrap.appendChild(h('p.muted', o.empty || 'Your town grows as you learn.'));
    if (el) { M.ui.clear(el); el.appendChild(wrap); }
    return wrap;
  }

  // v1 call: M.ui.town(model, { onDistrict, title }) → the whole town for that model.
  function town(model, o) { return full(null, Object.assign({}, o || {}, { model: model && model.districts ? model : null })); }
  town.mini = mini; town.full = full; town.house = house; town.HW = HW;
  M.ui = M.ui || {};
  M.ui.town = town;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
