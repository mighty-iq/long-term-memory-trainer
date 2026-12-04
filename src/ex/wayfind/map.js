// Wayfinding map drawing: the 6×6 town as SVG (streets, blocks, corner signs in Japanese with their readings on
// request), the route with its turns (learn), the walker's arrow and the path walked so far (walk). The walk map can
// turn so the walker always faces up (track-up); sign labels stay upright. No animation.
(function (M) { 'use strict';
  var C = function (i) { return 10 + 16 * i; };
  var ROT = [0, -90, 180, 90]; // facing N, E, S, W → rotate the map so that heading points up
  function signById(id) { var s = (M.content.signs || []).filter(function (x) { return x.id === id; })[0]; return s || null; }
  // draw(route, o): o = { route: bool (draw the path), walked: [[x,y]...], at: [x,y], dir, trackUp, goal: bool, hl: [x,y] }
  function draw(r, o) {
    o = o || {};
    var s = M.ui.svg, N = r.n, rot = o.trackUp ? ROT[o.dir || 0] : 0;
    var svg = s('svg', { viewBox: '0 0 100 100', class: 'wf-map', role: 'img', 'aria-label': o.label || 'Town map' });
    var g = s('g', { transform: 'rotate(' + rot + ' 50 50)' });
    svg.appendChild(g);
    for (var by = 0; by < N - 1; by++) for (var bx = 0; bx < N - 1; bx++) g.appendChild(s('rect', { x: C(bx) + 1.6, y: C(by) + 1.6, width: 12.8, height: 12.8, rx: 1.5, class: 'wf-block' }));
    for (var i = 0; i < N; i++) { g.appendChild(s('line', { x1: C(0), y1: C(i), x2: C(N - 1), y2: C(i), class: 'wf-street' })); g.appendChild(s('line', { x1: C(i), y1: C(0), x2: C(i), y2: C(N - 1), class: 'wf-street' })); }
    var pts = function (arr) { return arr.map(function (p) { return C(p[0]) + ',' + C(p[1]); }).join(' '); };
    if (o.route) g.appendChild(s('polyline', { points: pts(r.path), class: 'wf-route' }));
    if (o.walked && o.walked.length > 1) g.appendChild(s('polyline', { points: pts(o.walked), class: 'wf-walked' }));
    var defs = s('defs'), mk = s('marker', { id: 'wfa', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' });
    mk.appendChild(s('path', { d: 'M0 0 L10 5 L0 10 z', class: 'wf-arrowhead' })); defs.appendChild(mk); svg.insertBefore(defs, g);
    // signs (upright whatever the rotation)
    Object.keys(r.signs).forEach(function (k) {
      var xy = k.split(',').map(Number), sg = signById(r.signs[k]); if (!sg) return;
      var hl = o.hl && o.hl[0] === xy[0] && o.hl[1] === xy[1];
      var lab = s('g', { transform: 'rotate(' + (-rot) + ' ' + C(xy[0]) + ' ' + C(xy[1]) + ')', class: 'wf-sign' + (hl ? ' is-hl' : '') });
      var w = 3.9 * Array.from(sg.jp).length + 2.4;
      lab.appendChild(s('rect', { x: C(xy[0]) - w / 2, y: C(xy[1]) - 3.6, width: w, height: 7.2, rx: 1.4, class: 'wf-plate' }));
      var tx = s('text', { x: C(xy[0]), y: C(xy[1]) + 1.45, class: 'wf-jp', 'text-anchor': 'middle', lang: 'ja' }); tx.textContent = sg.jp; lab.appendChild(tx);
      g.appendChild(lab);
    });
    // turn arrows sit on the street between two plates, never on top of a sign: each starts past its own corner's plate
    // and ends before the next corner's plate (a short arrow in the middle when the plates leave little room)
    var half = function (x, y, horiz) { var sg = signById(r.signs[x + ',' + y]); return sg ? (horiz ? (3.9 * Array.from(sg.jp).length + 2.4) / 2 : 3.6) + 1.2 : 0; };
    if (o.route) r.decisions.forEach(function (d) {
      if (d.kind !== 'turn') return;
      var nx = r.path[d.i + 1], dx = C(nx[0]) - C(d.x), dy = C(nx[1]) - C(d.y), L = Math.sqrt(dx * dx + dy * dy) || 1, horiz = Math.abs(dx) > Math.abs(dy);
      var a0 = half(d.x, d.y, horiz), a1 = L - half(nx[0], nx[1], horiz);
      if (a1 - a0 < 4) { var mid = (a0 + a1) / 2; a0 = mid - 2; a1 = mid + 2; }
      g.appendChild(s('line', { x1: C(d.x) + dx / L * a0, y1: C(d.y) + dy / L * a0, x2: C(d.x) + dx / L * a1, y2: C(d.y) + dy / L * a1, class: 'wf-turn', 'marker-end': 'url(#wfa)' }));
    });
    if (o.goal) {
      var e = r.end, gs = signById(r.goal);
      var gl = s('g', { transform: 'rotate(' + (-rot) + ' ' + C(e[0]) + ' ' + C(e[1]) + ')', class: 'wf-goal' });
      var w2 = 3.9 * Array.from(gs ? gs.jp : '★').length + 6;
      gl.appendChild(s('rect', { x: C(e[0]) - w2 / 2, y: C(e[1]) - 4, width: w2, height: 8, rx: 1.6, class: 'wf-goalplate' }));
      var t2 = s('text', { x: C(e[0]), y: C(e[1]) + 1.6, class: 'wf-jp wf-goaltext', 'text-anchor': 'middle', lang: 'ja' }); t2.textContent = '⚑' + (gs ? gs.jp : ''); gl.appendChild(t2);
      g.appendChild(gl);
    }
    if (o.start !== false) { var st = r.start; g.appendChild(s('circle', { cx: C(st[0]), cy: C(st[1]), r: 2.6, class: 'wf-start' })); }
    if (o.at) {
      var a = o.at, d = o.dir || 0, ang = [0, 90, 180, 270][d];
      g.appendChild(s('path', { d: 'M0 -4.6 L3.6 3.4 L0 1.6 L-3.6 3.4 Z', transform: 'translate(' + C(a[0]) + ' ' + C(a[1]) + ') rotate(' + ang + ')', class: 'wf-me' }));
    }
    return svg;
  }
  // The corner you stand at, seen from the street you came along: three streets (left, ahead, right), the sign of the
  // corner in the middle, your arrow at the bottom. No map: the walk is from memory.
  function corner(signId, o) {
    o = o || {};
    var s = M.ui.svg, sg = signById(signId), svg = s('svg', { viewBox: '0 0 100 100', class: 'wf-map wf-corner', role: 'img', 'aria-label': 'The corner you stand at' + (sg ? ': ' + sg.en : '') });
    svg.appendChild(s('rect', { x: 0, y: 0, width: 100, height: 100, class: 'wf-block' }));
    svg.appendChild(s('rect', { x: 40, y: 0, width: 20, height: 100, class: 'wf-road' }));
    svg.appendChild(s('rect', { x: 0, y: 40, width: 100, height: 20, class: 'wf-road' }));
    if (o.trail) svg.appendChild(s('line', { x1: 50, y1: 100, x2: 50, y2: 62, class: 'wf-walked' }));
    var w = 9 * Array.from(sg ? sg.jp : '').length + 8;
    svg.appendChild(s('rect', { x: 50 - w / 2, y: 21, width: w, height: 14, rx: 2.5, class: 'wf-plate wf-plate-big' }));
    var tx = s('text', { x: 50, y: 31.6, class: 'wf-jp wf-jp-big', 'text-anchor': 'middle', lang: 'ja' }); tx.textContent = sg ? sg.jp : ''; svg.appendChild(tx);
    svg.appendChild(s('path', { d: 'M50 64 L57 80 L50 76 L43 80 Z', class: 'wf-me' }));
    var lab = function (x, y, t) { var e = s('text', { x: x, y: y, class: 'wf-dirlab', 'text-anchor': 'middle' }); e.textContent = t; svg.appendChild(e); };
    lab(12, 53, '←'); lab(50, 10, '↑'); lab(88, 53, '→');
    return svg;
  }
  M.wfMap = { draw: draw, corner: corner, signById: signById, C: C };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
