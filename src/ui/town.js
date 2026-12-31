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

  // v2: one small building for a quarter on Today's street: the hall with its six newest lines, or the workshop with three
  // books (newest first), drawn in the street's own scale
  function miniQuarter(g, x, base, q, fresh, k) {
    var w = HW, hg = sv('g', { class: 'hs hs-q q-' + q.id, 'data-b': 'q:' + q.id }), H;
    if (q.id === 'wfw') {
      H = PAD + 3 * ROW + 7;
      var y = base - H;
      hg.appendChild(sv('path', { d: 'M' + (x - 2) + ' ' + y + 'L' + (x + w / 2) + ' ' + (y - 6) + 'L' + (x + w + 2) + ' ' + y + 'Z', class: 'hs-roof' }));
      hg.appendChild(sv('rect', { x: x, y: y, width: w, height: H, rx: 1, class: 'hs-wall' }));
      var ls = q.lines.slice(-6);
      for (var i = 0; i < 6; i++) {
        var ln = ls[i] || null, c = !ln ? 'u' : ln.lit ? 'o' : 'm', isNew = ln && ln.lit && fresh && fresh[ln.id];
        var r = sv('rect', { x: x + PAD + (i % 2) * (WW + GAP), y: y + PAD + Math.floor(i / 2) * ROW, width: WW, height: WW + 1, rx: 2, class: 'w w-' + c + (isNew ? ' w-new' : '') });
        if (isNew) r.style.setProperty('--i', String(k.n++));
        hg.appendChild(r);
      }
      hg.appendChild(sv('rect', { x: x + w / 2 - 2, y: base - 6, width: 4, height: 6, rx: 2, class: 'hs-door' }));
    } else {
      H = PAD + 3 * ROW + 7;
      var y2 = base - H, tw = w / 2;
      hg.appendChild(sv('path', { d: 'M' + x + ' ' + y2 + 'L' + x + ' ' + (y2 - 5) + 'L' + (x + tw) + ' ' + y2 + 'L' + (x + tw) + ' ' + (y2 - 5) + 'L' + (x + w) + ' ' + y2 + 'Z', class: 'hs-roof' }));
      hg.appendChild(sv('rect', { x: x, y: y2, width: w, height: H, rx: 1, class: 'hs-wall' }));
      hg.appendChild(sv('rect', { x: x + 2, y: y2 + 3, width: w - 4, height: 12, rx: 1, class: 'wk-win' }));
      q.books.slice(-3).forEach(function (b, j) {
        var bx = x + 3.5 + j * 4.2, by = y2 + 5, bh = 9, fh = Math.round(bh * Math.max(0, Math.min(1, b.fill)) * 10) / 10;
        hg.appendChild(sv('rect', { x: bx, y: by, width: 3.2, height: bh, rx: 0.5, class: 'bk-spine' }));
        if (fh > 0) hg.appendChild(sv('rect', { x: bx, y: by + bh - fh, width: 3.2, height: fh, rx: 0.5, class: 'bk-fill' }));
      });
      hg.appendChild(sv('circle', { cx: x + w - 3, cy: y2 + 18, r: 1.6, class: 'wk-lamp' + (q.lit ? ' is-lit' : '') }));
      hg.appendChild(sv('rect', { x: x + w / 2 - 2, y: base - 6, width: 4, height: 6, rx: 1, class: 'hs-door' }));
    }
    g.appendChild(hg);
  }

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
    // v2: a small hall and a small workshop at the end of the street for the districts the player follows
    var qs = o.noQuarters ? { wfw: null, mat: null } : quartersNow(o), qmini = [];
    if (qs.wfw && qs.wfw.on) qmini.push(qs.wfw);
    if (qs.mat && qs.mat.on) qmini.push(qs.mat);
    if (qmini.length) root.setAttribute('aria-label', label(model) + '; ' + qmini.map(qAria).join('; '));
    var max = Math.floor((MW - 12) / (HW + 6)) - qmini.length, fresh = freshSet(o), lit = function (p) { return ((p.b.win || '').match(/o/g) || []).length; };
    var bright = all.filter(function (p) { return lit(p) > 0 || (p.b.ids || []).some(function (id) { return fresh[id]; }); })
      .sort(function (p, q) { return lit(q) - lit(p) || q.last - p.last; }).slice(0, Math.ceil(max / 2));
    var pick = bright.concat(all.filter(function (p) { return bright.indexOf(p) < 0; }).sort(function (p, q) { return q.last - p.last; })).slice(0, max)
      .sort(function (p, q) { return p.ord - q.ord; });
    var g = sv('g', { class: 'street' }), k = { n: 0 };
    root.appendChild(sv('rect', { x: 0, y: base, width: MW, height: H - base, class: 'ground' }));
    var x0 = (MW - (pick.length + qmini.length) * (HW + 6) + 6) / 2;
    if (!pick.length && qmini.length) {
      qmini.forEach(function (q, i) { miniQuarter(g, x0 + i * (HW + 6), base, q, fresh, k); });
      root.appendChild(g);
    } else if (!pick.length) {
      for (var i = 0; i < 5; i++) house(g, 34 + i * 36, base, { id: 'plan' + i, total: 6, met: 0, win: '......' }, lk.roof, null, k);
      root.appendChild(g);
      root.appendChild(sv('text', { x: MW / 2, y: 30, 'text-anchor': 'middle', class: 'town-empty' }, o.empty || 'Your town grows as you learn'));
    } else {
      pick.forEach(function (p, i) { house(g, x0 + i * (HW + 6), base, p.b, lk.roof, fresh, k); });
      qmini.forEach(function (q, i) { miniQuarter(g, x0 + (pick.length + i) * (HW + 6), base, q, fresh, k); });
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
    // v2: Japanese resting shows quietly too (its windows stay as they are)
    var jaRest = !!(M.town && M.town.followState && M.store && !M.town.followState(M.store.state, 'ja').on);
    // fix round 1 (fp2-wfw): a player who has not started Japanese sees their own quarters, and Japanese only as a quarter
    // that can open (Town's line under the map), never a town of empty Japanese streets
    var qEls = quarterEls(o), jaShown = jaStarted(M.store && M.store.state) || !qEls.length;
    if (!jaShown) qEls.forEach(function (q) { wrap.appendChild(q); });
    (jaShown && model ? model.districts : []).forEach(function (d) {
      var perRow = Math.floor((W - 16) / (HW + 4)), rows = [], cur = [];
      d.buildings.forEach(function (b) { cur.push(b); if (cur.length === perRow) { rows.push(cur); cur = []; } });
      if (cur.length) rows.push(cur);
      var rowH = rows.map(function (r) { return Math.max.apply(null, r.map(function (b) { return houseH(b) + 10; })); });
      var H = 20 + rowH.reduce(function (a, b) { return a + b + 6; }, 0);
      var name = d.name + (d.jp ? ' ' : '');
      var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'town town-district' + (d.surveyed ? '' : ' d-new') + (jaRest ? ' q-rest' : ''), role: o.onDistrict ? 'button' : 'img', tabindex: o.onDistrict ? '0' : null,
        'data-district': d.id, 'aria-label': d.name + ': ' + (jaRest ? 'resting, ' : '') + (d.surveyed ? (d.lit || 0) + ' windows lit, ' + d.met + ' of ' + d.total + ' met' : 'not visited yet') });
      s.appendChild(sv('rect', { x: 0, y: 0, width: W, height: H, class: 'd-bg' }));
      var t = sv('text', { x: 8, y: 13, class: 'd-name' }, name);
      if (d.jp) t.appendChild(sv('tspan', { class: 'd-jp', lang: 'ja' }, d.jp));
      s.appendChild(t);
      s.appendChild(sv('text', { x: W - 8, y: 13, 'text-anchor': 'end', class: 'd-count' }, (jaRest ? 'resting · ' : '') + (d.surveyed ? (d.lit || 0) + ' lit · ' + d.met + '/' + d.total : 'not visited yet')));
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
    // v2: the other districts' quarters after the Japanese town
    if (jaShown) qEls.forEach(function (q) { wrap.appendChild(q); });
    if (!model && wrap.childNodes.length <= 1) wrap.appendChild(h('p.muted', o.empty || 'Your town grows as you learn.'));
    if (el) { M.ui.clear(el); el.appendChild(wrap); }
    return wrap;
  }

  // ---------- v2.0: the quarters of the other districts (CONTRACTS-5 §4 g2) ----------
  // The Recital Hall (Word for word): a hall whose tall windows are the lines met, lit once a line is known cold; a banner
  // by the door for each Piece, gold once known by heart. The Workshop (the Shelf): a lamplit workshop of paper and brass,
  // one book per source on its shelves, its spine filling with brass as the ideas come back by themselves, a clasp once
  // bound. A resting district shows quietly (walls a little dimmer, every light it earned stays lit, "resting" in words).
  function docsNow() { try { return M.shelf && M.shelf.docsFor ? M.shelf.docsFor(M.store.state) || {} : {}; } catch (e) { return {}; } }
  function quartersNow(o) {
    if (o && o.quarters) return o.quarters;
    if (!M.town || !M.town.quarters || !M.store) return { wfw: null, mat: null };
    try { return M.town.quarters(M.store.state, M.content || {}, (o && o.now) || Date.now(), { docs: docsNow() }); } catch (e) { if (M.errors) M.errors.add('town.quarters', e.message); return { wfw: null, mat: null }; }
  }
  var QNAME = { wfw: 'Recital Hall', mat: 'The Workshop' };
  function qLabel(q) {
    if (q.id === 'wfw') return q.met ? q.lit + ' known cold \u00b7 ' + q.met + (q.met === 1 ? ' line' : ' lines') : 'no lines yet';
    var b = q.books.length;
    return b ? b + (b === 1 ? ' book' : ' books') + ' \u00b7 ' + q.lit + (q.lit === 1 ? ' idea comes back by itself' : ' ideas come back by themselves') : 'no books yet';
  }
  function qAria(q) { return QNAME[q.id] + ': ' + (q.rest ? 'resting, ' : '') + qLabel(q); }
  function qShell(q, H, o) {
    var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'town town-district town-quarter q-' + q.id + (q.rest ? ' q-rest' : ''), role: o.onDistrict ? 'button' : 'img', tabindex: o.onDistrict ? '0' : null,
      'data-district': 'q:' + q.id, 'aria-label': qAria(q) });
    s.appendChild(sv('rect', { x: 0, y: 0, width: W, height: H, class: 'd-bg' }));
    s.appendChild(sv('text', { x: 8, y: 13, class: 'd-name' }, QNAME[q.id]));
    s.appendChild(sv('text', { x: W - 8, y: 13, 'text-anchor': 'end', class: 'd-count' }, (q.rest ? 'resting \u00b7 ' : '') + qLabel(q)));
    if (o.onDistrict) {
      var d = { id: 'q:' + q.id, quarter: q, name: QNAME[q.id] };
      s.addEventListener('click', function () { o.onDistrict(d); });
      s.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); o.onDistrict(d); } });
    }
    return s;
  }
  // the Recital Hall: rows of tall windows (one per line met; the rest of the row waits as empty frames), a pediment, a
  // door with the Pieces' banners beside it
  // (v2.1: twelve fields hold more lines than the hall has windows: then every lit one keeps its place, with the newest
  // of the others, in the order they were met)
  function hallLines(l, max) {
    if (l.length <= max) return l;
    var keep = l.filter(function (x) { return x.lit; }).slice(-max), rest = l.filter(function (x) { return !x.lit; });
    keep = keep.concat(max > keep.length ? rest.slice(-(max - keep.length)) : []);
    return l.filter(function (x) { return keep.indexOf(x) >= 0; });
  }
  function hall(q, o) {
    o = o || {};
    var L = 30, R = W - 30, per = 18, step = (R - L - 20) / per, all = hallLines(q.lines, per * 12), n = all.length, rows = Math.max(2, Math.min(12, Math.ceil(n / per)));
    var top = 42, bodyH = 12 + rows * 15 + 30, H = top + bodyH + 12, base = top + bodyH, empty = !n;
    var s = qShell(q, H, o), g = sv('g', { class: 'street' + (empty ? ' hs-plan' : '') });
    g.appendChild(sv('path', { d: 'M' + (L - 8) + ' ' + top + 'L' + W / 2 + ' ' + (top - 20) + 'L' + (R + 8) + ' ' + top + 'Z', class: 'hs-roof' }));
    g.appendChild(sv('circle', { cx: W / 2, cy: top - 8, r: 4, class: 'hl-rose' + (q.lit ? ' is-lit' : '') }));
    g.appendChild(sv('rect', { x: L, y: top, width: R - L, height: bodyH, rx: 1, class: 'hs-wall' }));
    g.appendChild(sv('rect', { x: L - 4, y: top, width: R - L + 8, height: 3, class: 'hl-frieze' }));
    [L + 2, R - 7].forEach(function (x) { g.appendChild(sv('rect', { x: x, y: top + 3, width: 5, height: bodyH - 3, class: 'hl-col' })); });
    var fresh = freshSet(o), k = { n: 0 };
    for (var i = 0; i < rows * per; i++) {
      var ln = all[i] || null, wx = L + 10 + (i % per) * step + (step - 7) / 2, wy = top + 10 + Math.floor(i / per) * 15;
      var c = !ln ? 'u' : ln.lit ? 'o' : 'm', isNew = ln && ln.lit && fresh[ln.id];
      var r = sv('rect', { x: wx.toFixed(1), y: wy, width: 7, height: 11, rx: 3.4, class: 'w w-' + c + (isNew ? ' w-new' : '') });
      if (isNew) r.style.setProperty('--i', String(k.n++));
      g.appendChild(r);
    }
    // the door and the steps
    g.appendChild(sv('rect', { x: W / 2 - 10, y: base - 22, width: 20, height: 22, rx: 8, class: 'hs-door' }));
    g.appendChild(sv('rect', { x: W / 2 - 18, y: base, width: 36, height: 3, class: 'hl-step' }));
    // banners: the Pieces, alternating left and right of the door (up to 10)
    q.pieces.slice(0, 10).forEach(function (p, j) {
      var side = j % 2 ? 1 : -1, x = W / 2 + side * (28 + Math.floor(j / 2) * 16) - 4.5, y = base - 26;
      g.appendChild(sv('path', { d: 'M' + x + ' ' + y + 'h9v18l-4.5-3.5l-4.5 3.5Z', class: 'bn' + (p.done ? ' bn-done' : '') }));
    });
    s.appendChild(sv('rect', { x: 0, y: base, width: W, height: 2, class: 'ground-line' }));
    s.appendChild(g);
    if (empty) s.appendChild(sv('text', { x: W / 2, y: top + 30, 'text-anchor': 'middle', class: 'town-empty' }, 'Your first line opens the hall'));
    return s;
  }
  // the Workshop: a sawtooth roof, a lamplit shop window with a shelf of books (a spine per text, filling with brass),
  // paper and a brass lamp inside, the door with its own lamp
  var glowN = 0;
  function workshop(q, o) {
    o = o || {};
    var L = 34, R = W - 34, WL = L + 12, WR = R - 46, bw = 13, bstep = 17, per = Math.floor((WR - WL - 44) / bstep), nb = q.books.length;
    var rows = Math.max(1, Math.min(4, Math.ceil(nb / per))), rowH = 42;
    var top = 42, winH = 18 + rows * rowH, bodyH = winH + 26, H = top + bodyH + 12, base = top + bodyH, empty = !nb;
    var s = qShell(q, H, o), g = sv('g', { class: 'street' + (empty ? ' hs-plan' : '') }), gid = 'wkglow' + (++glowN);
    var defs = sv('defs'), grad = sv('radialGradient', { id: gid, cx: '0.5', cy: '0.15', r: '0.9' });
    grad.appendChild(sv('stop', { offset: '0', class: 'wk-glow-in' })); grad.appendChild(sv('stop', { offset: '1', class: 'wk-glow-out' }));
    defs.appendChild(grad); s.appendChild(defs);
    // sawtooth roof: three teeth
    var tw = (R - L) / 3, d = 'M' + L + ' ' + top;
    for (var t = 0; t < 3; t++) d += 'L' + (L + t * tw) + ' ' + (top - 15) + 'L' + (L + (t + 1) * tw) + ' ' + top;
    g.appendChild(sv('path', { d: d + 'Z', class: 'hs-roof' }));
    g.appendChild(sv('rect', { x: L, y: top, width: R - L, height: bodyH, rx: 1, class: 'hs-wall' }));
    // the shop window, lit from inside
    var wy = top + 9;
    g.appendChild(sv('rect', { x: WL, y: wy, width: WR - WL, height: winH, rx: 2, class: 'wk-glass', fill: 'url(#' + gid + ')' }));
    g.appendChild(sv('path', { d: 'M' + ((WL + WR) / 2) + ' ' + wy + 'V' + (wy + 7), class: 'wk-chain' }));
    g.appendChild(sv('circle', { cx: (WL + WR) / 2, cy: wy + 10, r: 3.6, class: 'wk-lamp' + (q.lit ? ' is-lit' : '') }));
    for (var sh = 0; sh < rows; sh++) {
      var sy = wy + 18 + (sh + 1) * rowH - 4;
      g.appendChild(sv('rect', { x: WL + 4, y: sy, width: WR - WL - 8, height: 2.2, class: 'wk-shelf' }));
    }
    q.books.slice(0, rows * per).forEach(function (b, i) {
      var bx = WL + 10 + (i % per) * bstep, sy = wy + 18 + (Math.floor(i / per) + 1) * rowH - 4, bh = 30 - (i * 7 % 3) * 2, by = sy - bh;
      var fh = Math.round(bh * Math.max(0, Math.min(1, b.fill)) * 10) / 10;
      var bg = sv('g', { class: 'bk' + (b.bound ? ' bk-bound' : '') + (b.rest ? ' bk-rest' : ''), 'data-book': b.id });
      bg.appendChild(sv('rect', { x: bx, y: by, width: bw, height: bh, rx: 1.2, class: 'bk-spine' }));
      if (fh > 0) bg.appendChild(sv('rect', { x: bx, y: by + bh - fh, width: bw, height: fh, rx: 1.2, class: 'bk-fill' }));
      if (b.bound) bg.appendChild(sv('rect', { x: bx - 0.6, y: by + 5, width: bw + 1.2, height: 3, class: 'bk-clasp' }));
      g.appendChild(bg);
    });
    // paper stacked at the end of the bottom shelf
    var py = wy + 18 + rows * rowH - 4, px = WR - 34;
    [0, 3, 6].forEach(function (dy, j) { g.appendChild(sv('rect', { x: px + (j % 2), y: py - 3 - dy, width: 24, height: 2.4, rx: 0.4, class: 'wk-paper' })); });
    // the door with a brass lamp beside it
    var dx = WR + 16;
    g.appendChild(sv('rect', { x: dx, y: base - 24, width: 17, height: 24, rx: 1.5, class: 'hs-door' }));
    g.appendChild(sv('circle', { cx: dx + 23, cy: base - 18, r: 2.4, class: 'wk-lamp' + (q.lit ? ' is-lit' : '') }));
    s.appendChild(sv('rect', { x: 0, y: base, width: W, height: 2, class: 'ground-line' }));
    s.appendChild(g);
    if (empty) s.appendChild(sv('text', { x: (WL + WR) / 2, y: wy + 34, 'text-anchor': 'middle', class: 'town-empty' }, 'Add a text to open the workshop'));
    return s;
  }
  // has the player started Japanese? (follows it and has met something there; a fresh save follows it without having)
  function jaStarted(state) {
    if (!state) return true;
    if (M.track && M.track.follows && !M.track.follows(state, 'ja') && !(M.track.block && M.track.block(state, 'ja'))) return false;
    var items = state.items || {};
    for (var k in items) if (!M.track || !M.track.rowOf || M.track.rowOf(k) === 'ja') return true;
    return false;
  }
  // the quarters the player follows or rests, in district order
  function quarterEls(o) {
    var qs = quartersNow(o), out = [];
    if (qs.wfw && (qs.wfw.on || qs.wfw.rest)) out.push(hall(qs.wfw, o));
    if (qs.mat && (qs.mat.on || qs.mat.rest)) out.push(workshop(qs.mat, o));
    return out;
  }

  // v1 call: M.ui.town(model, { onDistrict, title }) → the whole town for that model.
  function town(model, o) { return full(null, Object.assign({}, o || {}, { model: model && model.districts ? model : null })); }
  town.mini = mini; town.full = full; town.house = house; town.HW = HW; town.hall = hall; town.hallLines = hallLines; town.workshop = workshop; town.quarters = quartersNow; town.docs = docsNow; town.jaStarted = jaStarted;
  M.ui = M.ui || {};
  M.ui.town = town;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
