// Wayfinding map (review P4): over routes of every level, each turn arrow sits beside the street the route takes after
// its turn and covers no sign plate, no goal plate, no start dot and no other arrow (on the street, two long signs at
// neighbouring corners left it no room); and no plate covers another (long neighbours are narrowed to fit).
for (const f of ['src/core/util.js', 'src/core/rng.js', 'src/engine/wayfind.js', 'src/ex/wayfind/map.js']) load(f);
load('src/content/signs.js');
// a stand-in for M.ui.svg: elements as plain records
const el = (tag, attrs) => ({ tag, attrs: Object.assign({}, attrs), kids: [], appendChild(c) { this.kids.push(c); return c; }, insertBefore(c) { this.kids.unshift(c); return c; } });
M.ui = Object.assign(M.ui || {}, { svg: el });
const all = (n, out) => { out = out || []; out.push(n); for (const k of n.kids || []) all(k, out); return out; };
const W = M.wayfind, R = (s) => M.rng.make(String(s));
const SPECS = []; for (const t of W.DIMS.turns.steps) for (const e of W.DIMS.extra.steps) for (const d of W.DIMS.distract.steps) SPECS.push({ turns: t, extra: e, distract: d });
const hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.01 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.01;

test('turn arrows beside their street, clear of every sign, the goal, the start and each other', () => {
  const C = M.wfMap.C, bad = []; let routes = 0, arrows = 0, squeezed = 0;
  SPECS.forEach((spec, si) => {
    for (let k = 0; k < 4; k++) {
      const r = W.route(R('map/' + si + '/' + k), spec, M.content);
      if (!r) continue;
      routes++;
      const nodes = all(M.wfMap.draw(r, { route: true, goal: true }));
      const cls = (n, c) => (n.attrs.class || '').split(' ').indexOf(c) >= 0;
      // plates with half their outline (0.5 wide) around them
      const plates = nodes.filter((n) => n.tag === 'rect' && (cls(n, 'wf-plate') || cls(n, 'wf-goalplate')))
        .map((n) => ({ l: n.attrs.x - 0.25, t: n.attrs.y - 0.25, r: n.attrs.x + n.attrs.width + 0.25, b: n.attrs.y + n.attrs.height + 0.25 }));
      const lines = nodes.filter((n) => n.tag === 'line' && cls(n, 'wf-turn'));
      const turns = r.decisions.filter((d) => d.kind === 'turn');
      if (lines.length !== turns.length) bad.push('arrows ' + lines.length + ' for ' + turns.length + ' turns');
      const boxes = lines.map((n, i) => {
        // the head (4.5 map units) reaches 1.8 past the line's end and 2.25 to each side
        const a = n.attrs, ux = Math.sign(a.x2 - a.x1), uy = Math.sign(a.y2 - a.y1), tx = a.x2 + 1.8 * ux, ty = a.y2 + 1.8 * uy;
        // beside its own street: the street from the turn corner to the next corner, 7 away, within that block
        const d = turns[i], nx = r.path[d.i + 1], mx = (a.x1 + tx) / 2, my = (a.y1 + ty) / 2;
        const off = ux ? Math.abs(my - C(d.y)) : Math.abs(mx - C(d.x)), mid = ux ? Math.abs(mx - (C(d.x) + C(nx[0])) / 2) : Math.abs(my - (C(d.y) + C(nx[1])) / 2);
        if (Math.abs(off - 7) > 1e-9 || mid > 1e-9) bad.push('arrow ' + i + ' not beside its street (' + off + ', ' + mid + ')');
        return { l: Math.min(a.x1, tx) - (uy ? 2.25 : 0), r: Math.max(a.x1, tx) + (uy ? 2.25 : 0), t: Math.min(a.y1, ty) - (ux ? 2.25 : 0), b: Math.max(a.y1, ty) + (ux ? 2.25 : 0) };
      });
      arrows += boxes.length;
      // no plate covers another (long signs one block apart are narrowed to fit), text narrowed with its plate
      for (let i = 0; i < plates.length; i++) for (let j = i + 1; j < plates.length; j++) if (hit(plates[i], plates[j])) bad.push('two plates touch ' + JSON.stringify([plates[i], plates[j]]));
      squeezed += nodes.filter((n) => n.tag === 'text' && n.attrs.lengthAdjust === 'spacingAndGlyphs').length;
      boxes.forEach((b, i) => {
        const ph = plates.find((p) => hit(b, p)); if (ph) bad.push('arrow over a plate ' + JSON.stringify(b) + ' ' + JSON.stringify(ph));
        for (let j = i + 1; j < boxes.length; j++) if (hit(b, boxes[j])) bad.push('two arrows touch');
        const st = nodes.find((n) => cls(n, 'wf-start'));
        if (st && hit(b, { l: st.attrs.cx - st.attrs.r, r: st.attrs.cx + st.attrs.r, t: st.attrs.cy - st.attrs.r, b: st.attrs.cy + st.attrs.r })) bad.push('arrow over the start');
      });
    }
  });
  assert.ok(routes > 100 && arrows > 200, routes + ' routes, ' + arrows + ' arrows');
  assert.ok(squeezed > 0, 'some neighbouring plates were narrowed (' + squeezed + ')');
  assert.deepEqual(bad.slice(0, 5), []);
});
