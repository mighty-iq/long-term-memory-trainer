// Invented glyphs for the probes (PLAN §8: M1 invented-script associations, F1's same/different ongoing task). A glyph is a
// small connected figure on a 3×3 lattice: 3–5 unit edges (at least one straight across or down and one diagonal), its
// lattice points drawn as dots and exactly one of them as a ring. Ring-and-dot nodes keep every glyph unlike any real script
// by construction; a blacklist removes skeletons that read as letters, digits or kana even so. Distance = edges that differ
// plus 1 when the ring sits elsewhere; sets keep a minimum distance and never hold two glyphs that are rotations or mirror
// images of each other. Pure: randomness comes in as a seeded rng (M.rng).
(function (M) { 'use strict';
  // lattice points 0..8 (row-major), unit edges between neighbours (with diagonals)
  const P = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) P.push([c, r]);
  const EDGES = [];
  for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) {
    const dx = Math.abs(P[a][0] - P[b][0]), dy = Math.abs(P[a][1] - P[b][1]);
    if (dx <= 1 && dy <= 1) EDGES.push([a, b]);
  }
  const KIND = EDGES.map(([a, b]) => (P[a][1] === P[b][1] ? 'h' : P[a][0] === P[b][0] ? 'v' : 'd'));
  const EIDX = {}; EDGES.forEach(([a, b], i) => { EIDX[a + '-' + b] = i; EIDX[b + '-' + a] = i; });
  const params = { minEdges: 3, maxEdges: 5, minDist: 3, tries: 400 };

  // the 8 symmetries of the square as point maps
  const SYM = [];
  const tf = [(x, y) => [x, y], (x, y) => [2 - y, x], (x, y) => [2 - x, 2 - y], (x, y) => [y, 2 - x],
    (x, y) => [2 - x, y], (x, y) => [x, 2 - y], (x, y) => [y, x], (x, y) => [2 - y, 2 - x]];
  for (const f of tf) SYM.push(P.map(([x, y]) => { const q = f(x, y); return q[1] * 3 + q[0]; }));

  const key = (g) => g.e.slice().sort((a, b) => a - b).join('.') + '|' + g.r;
  function mapG(g, s) { return { e: g.e.map((i) => EIDX[s[EDGES[i][0]] + '-' + s[EDGES[i][1]]]).sort((a, b) => a - b), r: s[g.r] }; }
  function canon(g) { let best = null; for (const s of SYM) { const k = key(mapG(g, s)); if (best == null || k < best) best = k; } return best; }
  const skel = (e) => canon({ e, r: 0 }).split('|')[0]; // edges only, up to symmetry

  // letter-, digit- and kana-like skeletons (up to symmetry), written as point paths on the lattice
  const SHAPES = [
    [[0, 1, 2], [2, 4, 6]],          // 7 / フ-like
    [[0, 1, 2], [2, 4], [4, 7]],     // 7 with a tail
    [[0, 3, 6], [0, 4], [4, 8]],     // N-like (left side and the diagonal)
    [[6, 3, 0], [0, 4, 8], [8, 5, 2]],
    [[6, 4, 2], [0, 4], [4, 7]],     // Y-like
    [[0, 4, 8], [2, 4], [4, 7]],     // y / ソ-like
    [[0, 3, 6], [3, 4], [4, 2], [4, 8]], // K-like
    [[0, 3, 6], [3, 1], [3, 7]],     // k-like
    [[6, 4, 2], [2, 5, 8]],          // 4 / ン-like
    [[1, 4, 7], [3, 4, 5], [4, 6]],  // ナ / 大-like
    [[1, 4, 7], [3, 4, 5], [4, 8]],
    [[0, 1, 2], [2, 4, 6], [4, 8]],  // ス-like
    [[0, 1, 2], [2, 4, 6], [6, 7]],  // Z-like with short base
    [[3, 4, 5], [1, 4, 6]],          // ナ-like
    [[0, 4, 8], [2, 4, 6], [3, 4]],  // メ / 乂 variants
    [[1, 3], [1, 5], [3, 4, 5]],     // A-like
    [[6, 3, 1, 5, 8], [3, 4, 5]],    // A
    [[0, 3, 6], [6, 4, 2], [2, 5, 8]], // M / W
    [[1, 4, 7], [4, 6], [4, 8]],     // 人 / 不-like
    [[0, 3, 6, 7, 8], [0, 4]]        // ム / L with a stroke
  ];
  const BLACK = new Set();
  for (const sh of SHAPES) {
    const e = [];
    for (const path of sh) for (let i = 0; i + 1 < path.length; i++) { const j = EIDX[path[i] + '-' + path[i + 1]]; if (j != null && e.indexOf(j) < 0) e.push(j); }
    BLACK.add(skel(e));
  }

  function points(e) { const s = new Set(); for (const i of e) { s.add(EDGES[i][0]); s.add(EDGES[i][1]); } return Array.from(s).sort((a, b) => a - b); }
  function connected(e) {
    if (!e.length) return false;
    const pts = points(e), seen = new Set([pts[0]]), stack = [pts[0]];
    while (stack.length) { const p = stack.pop(); for (const i of e) { const [a, b] = EDGES[i]; const q = a === p ? b : b === p ? a : null; if (q != null && !seen.has(q)) { seen.add(q); stack.push(q); } } }
    return seen.size === pts.length;
  }
  // valid: connected, 3–5 edges, mixed directions, ring on one of its points, not letter-like
  function ok(g) {
    if (!g || !Array.isArray(g.e) || g.e.length < params.minEdges || g.e.length > params.maxEdges) return false;
    if (new Set(g.e).size !== g.e.length || !connected(g.e)) return false;
    const k = new Set(g.e.map((i) => KIND[i]));
    if (!k.has('d') || !(k.has('h') || k.has('v'))) return false;
    if (points(g.e).indexOf(g.r) < 0) return false;
    return !BLACK.has(skel(g.e));
  }
  // Grow a random connected edge set from a random edge.
  function make(rng, o) {
    o = o || {};
    for (let t = 0; t < params.tries; t++) {
      const n = o.edges || (params.minEdges + rng.int(params.maxEdges - params.minEdges + 1));
      const e = [rng.int(EDGES.length)];
      for (let guard = 0; e.length < n && guard < 60; guard++) {
        const pts = points(e), adj = [];
        EDGES.forEach(([a, b], i) => { if (e.indexOf(i) < 0 && (pts.indexOf(a) >= 0 || pts.indexOf(b) >= 0)) adj.push(i); });
        if (!adj.length) break;
        e.push(adj[rng.int(adj.length)]);
      }
      const pts = points(e);
      const g = { e: e.sort((a, b) => a - b), r: pts[rng.int(pts.length)] };
      if (ok(g)) return g;
    }
    throw new Error('glyphs.make: no valid glyph');
  }
  function dist(a, b) {
    const A = new Set(a.e), B = new Set(b.e);
    let d = 0;
    for (const x of A) if (!B.has(x)) d++;
    for (const x of B) if (!A.has(x)) d++;
    return d + (a.r === b.r ? 0 : 1);
  }
  // smallest distance between a and any rotation or mirror image of b
  function symDist(a, b) { let best = Infinity; for (const s of SYM) best = Math.min(best, dist(a, mapG(b, s))); return best; }
  // n glyphs with pairwise distance ≥ minDist (also under symmetry ≥ 2) and none within minDist of `avoid`
  function set(rng, n, o) {
    o = o || {};
    const min = o.minDist || params.minDist, avoid = o.avoid || [], out = [];
    for (let t = 0; out.length < n && t < n * params.tries; t++) {
      const g = make(rng, o);
      if (out.concat(avoid).every((x) => dist(g, x) >= min && symDist(g, x) >= 2)) out.push(g);
    }
    if (out.length < n) throw new Error('glyphs.set: could not draw ' + n + ' distinct glyphs');
    return out;
  }
  // A valid variant at edge distance k (moves one edge per step; the ring stays if it can).
  function variant(g, rng, k) {
    for (let t = 0; t < params.tries; t++) {
      let e = g.e.slice();
      for (let s = 0; s < k; s++) {
        const drop = rng.int(e.length), free = [];
        EDGES.forEach((_, i) => { if (e.indexOf(i) < 0) free.push(i); });
        e = e.filter((_, i) => i !== drop).concat([free[rng.int(free.length)]]).sort((a, b) => a - b);
      }
      const pts = points(e), v = { e, r: pts.indexOf(g.r) >= 0 ? g.r : pts[rng.int(pts.length)] };
      if (ok(v) && dist(v, g) >= k && dist(v, g) <= k * 2 + 1 && key(v) !== key(g)) return v;
    }
    return null;
  }
  // Drawing data in a 0–100 box: lines [[x1,y1,x2,y2]], nodes [[x,y,ring]].
  const XY = (p) => [22 + 28 * P[p][0], 22 + 28 * P[p][1]];
  function lines(g) { return g.e.map((i) => XY(EDGES[i][0]).concat(XY(EDGES[i][1]))); }
  function nodes(g) { return points(g.e).map((p) => XY(p).concat([p === g.r ? 1 : 0])); }
  function parse(k) { const [e, r] = String(k).split('|'); return { e: e ? e.split('.').map(Number) : [], r: Number(r) }; }

  M.glyphs = { params, EDGES, KIND, POINTS: P, SYM, BLACK, key, canon, skel, parse, ok, connected, points, make, dist, symDist, set, variant, lines, nodes };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
