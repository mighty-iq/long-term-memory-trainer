// The town on Home's survey sheet (PLAN §9, §12), drawn from M.town.build: a 5-column grid of district blocks between
// streets, grid references on the frame, a north arrow and a scale of floors in days. Each building is a parcel seen
// from above with a front face whose height counts floors (stability: one floor at a day, one more per doubling);
// a vermilion foundation line once it has taken root; a tide-cyan dot with a count when items are ready for a deep
// recall; dashed parcels are planned but not met yet. Surveyed districts get sepia contour lines. Districts are buttons
// (onDistrict). Nothing moves. Falls back to the half-1 parcel plan when the town engine is absent.
(function (M) { 'use strict';
  var W = 360, COLS = 5, CELL_W = 63, CELL_H = 58, GAP = 7, X0 = 12, Y0 = 16;

  function cellOf(i) { return { x: X0 + (i % COLS) * (CELL_W + GAP), y: Y0 + Math.floor(i / COLS) * (CELL_H + GAP) }; }
  function drawBuildings(sv, g, d, c) {
    var n = d.buildings.length; if (!n) return;
    var areaW = CELL_W - 8, areaH = CELL_H - 20;
    var cols = Math.max(1, Math.ceil(Math.sqrt(n * 2.2))), rows = Math.ceil(n / cols);
    var fw = Math.min(11, (areaW - (cols - 1) * 2) / cols), rowH = areaH / rows, fh = Math.max(2, Math.min(4, rowH * 0.25)), unit = Math.max(0.9, Math.min(3, (rowH - fh - 1.5) / 7));
    d.buildings.forEach(function (b, i) {
      var bx = c.x + 4 + (i % cols) * (fw + 2), base = c.y + 17 + (Math.floor(i / cols) + 1) * rowH - 1;
      var top = base - fh;
      if (!b.met) { g.appendChild(sv('rect', { x: bx, y: top, width: fw, height: fh, class: 'b-plan' })); return; }
      // planometric: the roof is the footprint raised by h; the front face joins its lower edge to the ground line
      var h = b.floors * unit, part = b.met < b.total;
      g.appendChild(sv('rect', { x: bx, y: base - h, width: fw, height: h, class: 'b-face' + (part ? ' b-part' : '') }));
      g.appendChild(sv('rect', { x: bx, y: top - h, width: fw, height: fh, class: 'b-roof' }));
      if (b.rooted) g.appendChild(sv('path', { d: 'M' + (bx - 0.6) + ' ' + (base + 0.9) + 'h' + (fw + 1.2), class: 'b-found' }));
      if (b.ready) g.appendChild(sv('circle', { cx: bx + fw - 0.6, cy: top - h - 0.6, r: 1.6, class: 'b-ready' }));
    });
  }

  // town(model, { onDistrict(d), title }) -> <svg>; model = M.town.build(...) or the half-1 totals.
  function town(model, o) {
    o = o || {};
    var sv = M.ui.svg;
    if (!model || !model.districts) return legacy(model || {}, o);
    var ds = model.districts, rowsN = Math.ceil(ds.length / COLS), H = Y0 + rowsN * (CELL_H + GAP) + 26;
    var t = model.totals || {};
    var root = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'town', role: 'group',
      'aria-label': o.title || ('Survey plan of your memory town: ' + t.met + ' items met in ' + t.surveyed + ' surveyed districts, ' + t.rooted + ' buildings rooted') });
    // frame grid and references
    var grid = sv('g', { class: 't-grid' });
    for (var gx = X0 - 4 + CELL_W + GAP; gx < W - 8; gx += CELL_W + GAP) grid.appendChild(sv('path', { d: 'M' + (gx - GAP / 2 + 4) + ' ' + (Y0 - 6) + 'V' + (H - 22) }));
    root.appendChild(grid);
    var labels = sv('g', { class: 't-lab' });
    for (var ci = 0; ci < COLS; ci++) labels.appendChild(sv('text', { x: X0 + ci * (CELL_W + GAP) + CELL_W / 2, y: 9, 'text-anchor': 'middle' }, 'ABCDE'[ci]));
    for (var ri = 0; ri < rowsN; ri++) labels.appendChild(sv('text', { x: 3, y: Y0 + ri * (CELL_H + GAP) + CELL_H / 2 + 3 }, String(ri + 1)));
    root.appendChild(labels);
    ds.forEach(function (d, i) {
      var c = cellOf(i);
      var g = sv('g', { class: 'district' + (d.surveyed ? ' d-surveyed' : ' d-planned') + (d.rooted ? ' d-rooted' : ''), 'data-district': d.id, tabindex: '0', role: 'button',
        'aria-label': d.name + ': ' + (d.surveyed ? d.met + ' of ' + d.total + ' items met' : 'not surveyed yet') });
      if (d.surveyed) {
        g.appendChild(sv('rect', { x: c.x - 3, y: c.y - 3, width: CELL_W + 6, height: CELL_H + 6, rx: 6, class: 'd-contour' }));
        g.appendChild(sv('rect', { x: c.x - 1, y: c.y - 1, width: CELL_W + 2, height: CELL_H + 2, rx: 4, class: 'd-contour d-contour-2' }));
      }
      g.appendChild(sv('rect', { x: c.x, y: c.y, width: CELL_W, height: CELL_H, rx: 2, class: 'd-block' }));
      g.appendChild(sv('text', { x: c.x + 3, y: c.y + 10, class: 'd-name' }, d.name.length > 11 ? d.name.slice(0, 10) + '…' : d.name));
      drawBuildings(sv, g, d, c);
      if (o.onDistrict) {
        g.addEventListener('click', function () { o.onDistrict(d); });
        g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); o.onDistrict(d); } });
      }
      root.appendChild(g);
    });
    // tide line (forgetting) at the bottom, its level the share of met items ready for a deep recall; north; scale
    var share = t.met ? Math.min(1, t.ready / t.met) : 0, tideY = H - 14 - share * 6;
    root.appendChild(sv('path', { class: 't-tide', d: 'M0 ' + (tideY + 2) + 'C60 ' + (tideY - 2) + ' 100 ' + (tideY + 4) + ' 180 ' + tideY + 'S300 ' + (tideY - 2) + ' 360 ' + (tideY + 2) + 'V' + H + 'H0Z' }));
    root.appendChild(sv('g', { class: 't-north' }, sv('path', { d: 'M346 ' + (H - 22) + 'L350 ' + (H - 31) + 'L354 ' + (H - 22) + 'L350 ' + (H - 24) + 'Z' }), sv('text', { x: 350, y: H - 13, 'text-anchor': 'middle' }, 'N')));
    root.appendChild(sv('g', { class: 't-scale' }, sv('text', { x: 14, y: H - 5 }, 'floors at 1 · 3 · 7 · 15 · 31 · 63 days of stability')));
    if (!t.met) {
      root.appendChild(sv('rect', { class: 't-empty-bg', x: W / 2 - 118, y: Y0 + CELL_H - 8, width: 236, height: 22, rx: 3 }));
      root.appendChild(sv('text', { class: 't-empty', x: W / 2, y: Y0 + CELL_H + 7, 'text-anchor': 'middle' }, o.empty || 'Your town starts with your first session'));
    }
    return root;
  }

  // Half-1 plan from totals only (used when the town engine is not loaded).
  function legacy(t, o) {
    var sv = M.ui.svg, met = Math.max(0, t.met | 0);
    var root = sv('svg', { viewBox: '0 0 360 120', class: 'town', role: 'img', 'aria-label': o.title || ('Survey plan of your memory town: ' + met + ' items met') });
    root.appendChild(sv('text', { class: 't-empty', x: 180, y: 64, 'text-anchor': 'middle' }, met ? met + ' items met' : (o.empty || 'Your town starts with your first session')));
    return root;
  }
  M.ui = M.ui || {};
  M.ui.town = town;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
