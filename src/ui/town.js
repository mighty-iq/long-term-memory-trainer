// Home's survey plan (half-1 placeholder for the town of PLAN §9): one parcel per item met, filled once secured,
// a vermilion foundation mark once organic; contour lines for the depth of what is kept; the tide line below.
// Drawn from the derived totals only — nothing here is stored.
(function (M) { 'use strict';
  var W = 360, H = 200, CX = 180, CY = 96, MAXP = 120;

  function blockSlots() {
    var out = [];
    for (var y = 18; y <= 142; y += 26) for (var x = 14; x <= 312; x += 46) {
      var bx = x + 17, by = y + 6;
      if (Math.abs(by - CY) < 16 || Math.abs(bx - CX) < 26) continue; // keep the two streets clear
      out.push({ x: x, y: y, d: Math.hypot((bx - CX) * 0.8, by - CY) });
    }
    return out.sort(function (a, b) { return a.d - b.d; });
  }
  var SLOTS = null;

  // town(totals, { title }) -> <svg>
  function town(t, o) {
    o = o || {};
    t = t || {};
    var sv = M.ui.svg;
    if (!SLOTS) SLOTS = blockSlots();
    var met = Math.max(0, t.met | 0), sec = Math.min(met, Math.max(0, t.secured | 0)), org = Math.min(sec || met, Math.max(0, t.organic | 0));
    var per = Math.max(1, Math.ceil(met / MAXP));
    var root = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'town', role: 'img',
      'aria-label': o.title || ('Survey plan of your memory town: ' + met + ' items met, ' + sec + ' secured, ' + org + ' organic') });
    var grid = sv('g', { class: 't-grid' });
    for (var gx = 60; gx < W; gx += 60) grid.appendChild(sv('path', { d: 'M' + gx + ' 0V' + H }));
    for (var gy = 60; gy < H; gy += 60) grid.appendChild(sv('path', { d: 'M0 ' + gy + 'H' + W }));
    root.appendChild(grid);
    var labels = sv('g', { class: 't-lab' });
    'ABCDEF'.split('').forEach(function (L, i) { labels.appendChild(sv('text', { x: i * 60 + 30, y: 10, 'text-anchor': 'middle' }, L)); });
    [1, 2, 3].forEach(function (n, i) { labels.appendChild(sv('text', { x: 4, y: i * 60 + 34 }, String(n))); });
    root.appendChild(labels);
    // contour lines: one more ring for each doubling of secured items (lines only, sepia)
    var rings = met ? Math.min(5, 1 + Math.floor(Math.log2(1 + sec))) : 0;
    var cg = sv('g', { class: 't-contour' });
    for (var r = 0; r < rings; r++) {
      var rx = 40 + r * 26, ry = 22 + r * 14;
      cg.appendChild(sv('path', { d: 'M' + (CX - rx) + ' ' + CY + 'C' + (CX - rx) + ' ' + (CY - ry * 1.3) + ' ' + (CX + rx * 0.9) + ' ' + (CY - ry * 1.4) + ' ' + (CX + rx) + ' ' + (CY - ry * 0.2) +
        'S' + (CX + rx * 0.4) + ' ' + (CY + ry * 1.2) + ' ' + (CX - rx * 0.2) + ' ' + (CY + ry) + 'S' + (CX - rx) + ' ' + (CY + ry * 0.5) + ' ' + (CX - rx) + ' ' + CY + 'Z' }));
    }
    root.appendChild(cg);
    // tide line (forgetting) along the bottom
    root.appendChild(sv('path', { class: 't-tide', d: 'M0 172C40 164 70 178 112 170C150 162 196 178 240 168C280 160 320 174 360 166V200H0Z' }));
    var road = 'M8 ' + CY + 'H352M' + CX + ' 14V160';
    root.appendChild(sv('path', { class: 't-road-edge', d: road }));
    root.appendChild(sv('path', { class: 't-road', d: road }));
    // parcels
    var pg = sv('g', { class: 't-parcels' });
    var nP = Math.ceil(met / per), nOrg = Math.ceil(org / per), nSec = Math.ceil(sec / per);
    for (var i = 0; i < nP; i++) {
      var slot = SLOTS[Math.floor(i / 10)];
      if (!slot) break;
      var k = i % 10, px = slot.x + (k % 5) * 7, py = slot.y + Math.floor(k / 5) * 8;
      var cls = i < nOrg ? 'p-org' : i < nSec ? 'p-sec' : 'p-met';
      pg.appendChild(sv('rect', { x: px, y: py, width: 6, height: 6, class: cls }));
      if (cls === 'p-org') pg.appendChild(sv('path', { class: 'p-found', d: 'M' + (px - 0.5) + ' ' + (py + 7.5) + 'h7' }));
    }
    root.appendChild(pg);
    // north arrow and scale bar
    root.appendChild(sv('g', { class: 't-north' }, sv('path', { d: 'M340 32L346 18L352 32L346 28Z' }), sv('text', { x: 346, y: 44, 'text-anchor': 'middle' }, 'N')));
    root.appendChild(sv('g', { class: 't-scale' }, sv('path', { d: 'M14 190H74M14 186V194M44 188V192M74 186V194' }), sv('text', { x: 80, y: 193 }, '7 days')));
    if (per > 1) root.appendChild(sv('text', { class: 't-note', x: 352, y: 193, 'text-anchor': 'end' }, '1 parcel = ' + per + ' items'));
    if (!met) {
      root.appendChild(sv('rect', { class: 't-empty-bg', x: CX - 118, y: CY - 41, width: 236, height: 22, rx: 3 }));
      root.appendChild(sv('text', { class: 't-empty', x: CX, y: CY - 26, 'text-anchor': 'middle' }, o.empty || 'Your town starts with your first session'));
    }
    return root;
  }
  M.ui = M.ui || {};
  M.ui.town = town;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
