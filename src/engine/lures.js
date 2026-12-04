// Our own procedural object images for the similar-lure probe (PLAN §8 M2) and the map-grid probe (F2). An object is a
// descriptor of 12 features (body silhouette, pattern, colour, cap, base, handles, outline, trim, aspect, pattern count,
// tilt, a small invented glyph as its mark); shapes(desc) turns it into drawing primitives the UI maps to SVG. Distance is a
// weighted count of differing features (coarse 3, medium 2, fine 1); a lure at similarity level 1–5 differs from its base by
// 1, 2, 3–4, 5–6 or 7–8, and a new object differs from every earlier one by 11 or more, so old / similar / new always has
// exactly one right answer. Colour is never the only change below level 4 and always comes with a shape change.
// m2Template(seed) is an M2 run's structure: the same composition (types, levels, lags) in every form, arranged per seed.
// Pure: randomness comes in as a seeded rng.
(function (M) { 'use strict';
  const FEAT = [
    { k: 'b', n: 6, w: 3 }, { k: 'pt', n: 4, w: 3 }, { k: 'h', n: 10, w: 3 },
    { k: 'c', n: 4, w: 2 }, { k: 's', n: 4, w: 2 }, { k: 'hd', n: 3, w: 2 }, { k: 'o', n: 3, w: 2 }, { k: 'e', n: 3, w: 2 },
    { k: 'a', n: 5, w: 1 }, { k: 'pn', n: 3, w: 1 }, { k: 'tl', n: 3, w: 1 }, { k: 'm', n: 0, w: 1 }
  ];
  const W = {}; FEAT.forEach((f) => { W[f.k] = f.w; });
  const params = { bands: [[1, 1], [2, 2], [3, 4], [5, 6], [7, 8]], newMin: 11, tries: 2000 };
  const HUE = [[12, 48], [38, 62], [52, 48], [95, 62], [140, 48], [175, 62], [200, 48], [225, 62], [265, 48], [320, 62]];

  function make(rng) {
    const d = {};
    for (const f of FEAT) d[f.k] = f.k === 'm' ? M.glyphs.key(M.glyphs.make(rng, { edges: 3 })) : rng.int(f.n);
    return d;
  }
  const key = (d) => FEAT.map((f) => d[f.k]).join(',');
  function dist(a, b) { let s = 0; for (const f of FEAT) if (a[f.k] !== b[f.k]) s += f.w; return s; }
  function level(dd) { for (let i = 0; i < params.bands.length; i++) if (dd >= params.bands[i][0] && dd <= params.bands[i][1]) return i + 1; return 0; }

  // A lure of `base` at similarity level 1 (closest) … 5: change a set of features whose weights land in the band.
  function lure(base, lv, rng) {
    const [lo, hi] = params.bands[lv - 1];
    for (let t = 0; t < params.tries; t++) {
      const order = rng.shuffle(FEAT.map((f) => f.k));
      const pick = []; let sum = 0;
      for (const k of order) { if (sum >= lo) break; if (sum + W[k] <= hi) { pick.push(k); sum += W[k]; } }
      if (sum < lo || sum > hi) continue;
      if (pick.indexOf('h') >= 0 && (lv < 4 || !pick.some((k) => k === 'b' || k === 'pt' || W[k] === 2))) continue; // colour never alone
      const d = Object.assign({}, base);
      for (const k of pick) {
        const f = FEAT.find((x) => x.k === k);
        if (k === 'm') { const v = M.glyphs.variant(M.glyphs.parse(base.m), rng, 1); if (!v) { d.m = null; break; } d.m = M.glyphs.key(v); }
        else d[k] = (base[k] + 1 + rng.int(f.n - 1)) % f.n;
      }
      if (d.m && dist(d, base) >= lo && dist(d, base) <= hi) return d;
    }
    throw new Error('lures.lure: no lure at level ' + lv);
  }
  // A new object at distance ≥ newMin from every object in `seen`.
  function fresh(rng, seen, min) {
    min = min || params.newMin;
    for (let t = 0; t < params.tries; t++) { const d = make(rng); if (seen.every((x) => dist(d, x) >= min)) return d; }
    throw new Error('lures.fresh: space exhausted');
  }

  // ---- drawing primitives (0–100 box, centre 50,52) ----
  const r1 = (x) => Math.round(x * 10) / 10;
  function outline(d) {
    const hw = [22, 25, 28, 31, 34][d.a], hh = [33, 31, 29, 27, 25][d.a], cx = 50, cy = 52, pts = [];
    for (let i = 0; i < 40; i++) {
      const th = (i / 40) * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th);
      const se = (n) => [Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)];
      let x, y;
      if (d.b === 0) [x, y] = se(2);
      else if (d.b === 1) [x, y] = se(4.5);
      else if (d.b === 2) { [x, y] = se(3); x *= 0.72 + 0.28 * (y + 1) / 2 * 1.4; }                 // bell: wide at the bottom
      else if (d.b === 3) { const k = Math.floor(((th + Math.PI / 6) % (2 * Math.PI)) / (Math.PI / 3)), a0 = k * Math.PI / 3 - Math.PI / 6, a1 = a0 + Math.PI / 3, f = ((th + Math.PI / 6) % (Math.PI / 3)) / (Math.PI / 3);
        x = Math.cos(a0) * (1 - f) + Math.cos(a1) * f; y = Math.sin(a0) * (1 - f) + Math.sin(a1) * f; } // hexagon
      else if (d.b === 4) { [x, y] = se(2); x *= 1 - 0.55 * Math.pow(Math.max(0, -y), 2.2); }       // onion: pinched top
      else { [x, y] = se(2.6); x *= 0.78 + 0.22 * Math.cos(Math.PI * y); }                         // vase: narrow waist
      pts.push([cx + hw * x, cy + hh * y]);
    }
    return { d: 'M' + pts.map((p) => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z', hw, hh, top: cy - hh, bot: cy + hh };
  }
  const el = (t, a) => ({ t, a });
  function shapes(d) {
    const o = outline(d), [hue, L] = HUE[d.h], fill = 'hsl(' + hue + ',55%,' + L + '%)', ink = '#24201c', pat = L > 55 ? 'rgba(36,32,28,.55)' : 'rgba(255,255,255,.75)';
    const back = [], pattern = [], front = [];
    const n = 2 + d.pn, sw = 2.2;
    // handles behind the body
    if (d.hd === 1) back.push(el('path', { d: 'M38 ' + r1(o.top + 2) + 'C38 ' + r1(o.top - 16) + ' 62 ' + r1(o.top - 16) + ' 62 ' + r1(o.top + 2), fill: 'none', stroke: ink, 'stroke-width': '3' }));
    if (d.hd === 2) [-1, 1].forEach((sg) => back.push(el('ellipse', { cx: r1(50 + sg * (o.hw + 4)), cy: '46', rx: '6', ry: '9', fill: 'none', stroke: ink, 'stroke-width': '3' })));
    // pattern (clipped to the body)
    const x0 = 50 - o.hw, x1 = 50 + o.hw, y0 = o.top, y1 = o.bot, H = y1 - y0, Wd = x1 - x0;
    if (d.pt === 0) for (let i = 0; i < n; i++) { const y = y0 + H * (i + 1) / (n + 1); pattern.push(el('rect', { x: r1(x0), y: r1(y - 2.6), width: r1(Wd), height: '5.2', fill: pat })); }
    if (d.pt === 1) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) pattern.push(el('circle', { cx: r1(x0 + Wd * (j + 0.5) / n), cy: r1(y0 + H * (i + 0.5) / n), r: '2.6', fill: pat }));
    if (d.pt === 2) { let p = ''; for (let i = 0; i <= n * 2; i++) p += (i ? 'L' : 'M') + r1(x0 + Wd * i / (n * 2)) + ' ' + r1(i % 2 ? 44 : 60); pattern.push(el('path', { d: p, fill: 'none', stroke: pat, 'stroke-width': '4' })); }
    if (d.pt === 3) for (let i = 0; i < n; i++) { const x = x0 + Wd * (i + 1) / (n + 1); pattern.push(el('rect', { x: r1(x - 2.4), y: r1(y0), width: '4.8', height: r1(H), fill: pat })); }
    // outline: solid, double, dashed
    const ol = { fill: 'none', stroke: ink, 'stroke-width': String(sw) };
    if (d.o === 2) ol['stroke-dasharray'] = '5 3';
    front.push(el('path', Object.assign({ d: o.d }, ol)));
    if (d.o === 1) front.push(el('path', { d: o.d, fill: 'none', stroke: ink, 'stroke-width': '1.2', transform: 'translate(50 52) scale(0.86) translate(-50 -52)' }));
    // cap
    if (d.c === 1) front.push(el('rect', { x: '40', y: r1(o.top - 6), width: '20', height: '6', fill: ink }));
    if (d.c === 2) front.push(el('path', { d: 'M39 ' + r1(o.top + 1) + 'A11 9 0 0 1 61 ' + r1(o.top + 1) + 'Z', fill: ink }));
    if (d.c === 3) front.push(el('path', { d: 'M43 ' + r1(o.top + 1) + 'L50 ' + r1(o.top - 11) + 'L57 ' + r1(o.top + 1) + 'Z', fill: ink }));
    // base
    if (d.s === 1) front.push(el('path', { d: 'M41 ' + r1(o.bot - 1) + 'L37 ' + r1(o.bot + 7) + 'L63 ' + r1(o.bot + 7) + 'L59 ' + r1(o.bot - 1) + 'Z', fill: ink }));
    if (d.s === 2) front.push(el('ellipse', { cx: '50', cy: r1(o.bot + 4), rx: '13', ry: '3.6', fill: 'none', stroke: ink, 'stroke-width': '2.6' }));
    if (d.s === 3) [-1, 1].forEach((sg) => front.push(el('line', { x1: r1(50 + sg * 8), y1: r1(o.bot - 2), x2: r1(50 + sg * 13), y2: r1(o.bot + 9), stroke: ink, 'stroke-width': '3', 'stroke-linecap': 'round' })));
    // trim along the lower edge: beads or fringe
    if (d.e === 1) for (let i = 0; i < 5; i++) front.push(el('circle', { cx: r1(50 - o.hw * 0.6 + o.hw * 0.3 * i), cy: r1(o.bot - 6), r: '2.2', fill: ink }));
    if (d.e === 2) for (let i = 0; i < 6; i++) { const x = 50 - o.hw * 0.62 + o.hw * 0.248 * i; front.push(el('line', { x1: r1(x), y1: r1(o.bot - 10), x2: r1(x), y2: r1(o.bot - 3), stroke: ink, 'stroke-width': '1.8' })); }
    // mark: a small invented glyph on a light plate in the middle
    front.push(el('circle', { cx: '50', cy: '50', r: '10.5', fill: 'rgba(255,255,255,.88)', stroke: ink, 'stroke-width': '1' }));
    const g = M.glyphs.parse(d.m), tf = (x, y) => [r1(50 + (x - 50) * 0.2), r1(50 + (y - 50) * 0.2)];
    for (const ln of M.glyphs.lines(g)) { const a = tf(ln[0], ln[1]), b = tf(ln[2], ln[3]); front.push(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: ink, 'stroke-width': '1.6', 'stroke-linecap': 'round' })); }
    for (const nd of M.glyphs.nodes(g)) { const a = tf(nd[0], nd[1]); front.push(el('circle', { cx: a[0], cy: a[1], r: nd[2] ? '1.6' : '1', fill: nd[2] ? '#fff' : ink, stroke: ink, 'stroke-width': nd[2] ? '0.9' : '0' })); }
    return { rot: [-8, 0, 8][d.tl], body: o.d, fill, back, pattern, front };
  }
  const sig = (d) => JSON.stringify(shapes(d));

  // ---- the M2 structure: 30 bases (new), each followed once by a repeat (10) or a lure (20: 4 per level), lags 4/9/17 ----
  // Every form has exactly this composition (types, levels, lags); the arrangement comes from the form's seed, so no
  // sequence repeats across runs (nothing to learn but the images). Checked by tests/unit/measure-lures.test.js.
  const TPL = { n: 60, lags: [4, 9, 17], reps: { 4: 3, 9: 4, 17: 3 }, lurePerLevel: { 4: 1, 9: 2, 17: 1 } }; // lags all ≡ 0 mod 4 cannot tile 60 slots
  function m2Template(seed) {
    const rng = M.rng.make('machi/m2/' + (seed == null ? 'v1' : seed)), N = TPL.n;
    const left = {}; let pairs = 0;
    for (const lag of TPL.lags) { left[lag] = TPL.reps[lag] + 5 * TPL.lurePerLevel[lag]; pairs += left[lag]; }
    if (pairs * 2 !== N) throw new Error('lures.m2Template: counts do not fill the run');
    // depth-first search over positions: each empty position starts a pair with one of the lags still left
    const lagAt = new Array(N).fill(0), taken = new Array(N).fill(false);
    let steps = 0;
    function dfs(i) {
      while (i < N && taken[i]) i++;
      if (i >= N) return true;
      if (++steps > 200000) return false;
      for (const lag of rng.shuffle(TPL.lags)) {
        if (!left[lag] || i + lag >= N || taken[i + lag]) continue;
        left[lag]--; taken[i] = taken[i + lag] = true; lagAt[i] = lag;
        if (dfs(i + 1)) return true;
        left[lag]++; taken[i] = taken[i + lag] = false; lagAt[i] = 0;
      }
      return false;
    }
    if (!dfs(0)) throw new Error('lures.m2Template: no template');
    // types per lag: repeats and lures by level, shuffled over that lag's pairs
    const kinds = {};
    for (const lag of TPL.lags) { const k = []; for (let r = 0; r < TPL.reps[lag]; r++) k.push({ type: 'old' }); for (let lv = 1; lv <= 5; lv++) for (let r = 0; r < TPL.lurePerLevel[lag]; r++) k.push({ type: 'lure', lv }); kinds[lag] = rng.shuffle(k); }
    const slots = new Array(N).fill(null); let b = 0;
    for (let i = 0; i < N; i++) {
      if (!lagAt[i]) continue;
      const f = kinds[lagAt[i]].pop();
      slots[i] = { type: 'new', base: b, lag: lagAt[i] };
      slots[i + lagAt[i]] = Object.assign({ base: b, lag: lagAt[i] }, f);
      b++;
    }
    return slots;
  }
  // One M2 form: a structure and its images from `rng` → [{ i, type:'new'|'old'|'lure', lv, lag, base, d }]
  function m2Form(rng) {
    const tpl = m2Template(rng.int(1e9)), bases = [], seen = [], out = [];
    tpl.forEach((s, i) => {
      let d;
      if (s.type === 'new') { d = fresh(rng, seen); bases[s.base] = d; }
      else if (s.type === 'old') d = Object.assign({}, bases[s.base]);
      else {
        // a lure keeps the new-object distance from every other earlier object (it is similar to its base only)
        for (let t = 0; t < 400; t++) { d = lure(bases[s.base], s.lv, rng); if (seen.every((x) => x === bases[s.base] || dist(d, x) >= params.newMin)) break; d = null; }
        if (!d) throw new Error('lures.m2Form: crowded lure');
      }
      seen.push(d);
      out.push({ i, type: s.type, lv: s.lv || 0, lag: s.lag, base: s.base, d });
    });
    return out;
  }
  // n objects far apart (F2's map objects)
  function distinct(rng, n, min) { const out = []; for (let i = 0; i < n; i++) out.push(fresh(rng, out, min || params.newMin)); return out; }

  M.lures = { FEAT, W, HUE, params, make, key, dist, level, lure, fresh, distinct, shapes, sig, m2Template, m2Form, TPL };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
