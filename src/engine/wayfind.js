// Wayfinding (PLAN §3, the one space-led exercise; R0: exploration effects are small and short-lived, so this is a
// bet, measured by the M2 and F2 probes, never claimed). A small town is a 6×6 grid of street corners; Japanese signs
// (M.content.signs, places and facilities) stand at some corners. Learn a route by its signs — the route drawn on the
// map with its turns — then walk it from memory, seeing only the corner you stand at (its sign, your heading up): at
// each signed corner on the way choose left, straight or right.
// Decisions sit only at inner corners (all three ways open, so the map's edge gives nothing away): every turn and,
// for half as many, a sign the route passes straight; other signs off the route are distractors. Adaptive, one
// dimension at a time: turns, extra length, distractor signs, delay before the walk (state.game.wayfind). A route
// generator with its own checks; tests/unit/measure-wayfind.test.js solves every route independently. Pure.
(function (M) { 'use strict';
  const N = 6, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N, E, S, W (screen: y grows downward)
  const DIMS = {
    turns: { steps: [2, 3, 4, 5], text: 'more turns' },
    extra: { steps: [0, 1, 2], text: 'a longer route' }, // the 6×6 town fits every combination quickly (test)
    distract: { steps: [3, 5, 7, 9], text: 'more signs off the route' },
    delay: { steps: [0, 10, 20, 30], text: 'a longer wait before you walk' }
  };
  const ORDER = ['turns', 'distract', 'extra', 'delay'];
  const params = { up: 0.8, down: 0.5, studyBase: 4000, studyPer: 2500, minKnown: 20, tries: 40000, pool: 300 };
  const key = (x, y) => x + ',' + y;
  const inner = (x, y) => x > 0 && y > 0 && x < N - 1 && y < N - 1;
  const rel = (d0, d1) => (d1 === d0 ? 'S' : d1 === (d0 + 1) % 4 ? 'R' : d1 === (d0 + 3) % 4 ? 'L' : 'B');
  // landmark signs: places and facilities short enough to label a corner on a phone (≤ 4 characters)
  function landmarks(content) { return ((content && content.signs) || []).filter((s) => (s.kind === 'place' || s.kind === 'facility') && Array.from(s.jp).length <= 4); }
  // a route: self-avoiding, `turns` turns, all at inner corners, plus `extra` straight moves; passes = straight decisions
  function route(rng, spec, content) {
    const T = spec.turns, E = spec.extra || 0, signs = landmarks(content);
    // segments: T + 1 straight runs of ≥ 1 block (total 2T + 1 + E moves); left or right at each turn; rejected when it
    // leaves the town, crosses itself or turns at an outer corner
    const L = 2 * T + 1 + E;
    for (let t = 0; t < params.tries; t++) {
      const seg = new Array(T + 1).fill(1);
      for (let k = 0; k < L - (T + 1); k++) seg[rng.int(T + 1)]++;
      let x = rng.int(N), y = rng.int(N), d = rng.int(4);
      const path = [[x, y]], dirs = [], seen = new Set([key(x, y)]);
      let ok = true;
      for (let g = 0; g <= T && ok; g++) {
        if (g > 0) { if (!inner(x, y)) { ok = false; break; } d = (d + (rng.int(2) ? 1 : 3)) % 4; }
        for (let k = 0; k < seg[g]; k++) {
          x += DIRS[d][0]; y += DIRS[d][1];
          if (x < 0 || y < 0 || x >= N || y >= N || seen.has(key(x, y))) { ok = false; break; }
          path.push([x, y]); dirs.push(d); seen.add(key(x, y));
        }
      }
      if (!ok) continue;
      // decisions: every turn corner; straight passes at inner corners, half as many as turns (rounded up)
      const turnAt = [], passCand = [];
      for (let i = 1; i < path.length - 1; i++) {
        const r = rel(dirs[i - 1], dirs[i]);
        if (r !== 'S') turnAt.push(i); else if (inner(path[i][0], path[i][1])) passCand.push(i);
      }
      const nPass = Math.ceil(T / 2);
      if (passCand.length < nPass) continue;
      const passAt = rng.shuffle(passCand).slice(0, nPass).sort((a, b) => a - b);
      const decAt = turnAt.concat(passAt).sort((a, b) => a - b);
      // distractor corners, decoys first: one block down a wrong way from a decision corner (so "head for the nearest
      // sign" is no guide), then anywhere off the route
      const offRoute = [], decoy = [];
      for (let yy = 0; yy < N; yy++) for (let xx = 0; xx < N; xx++) if (!seen.has(key(xx, yy))) offRoute.push([xx, yy]);
      for (const i of rng.shuffle(decAt.slice())) {
        const din = dirs[i - 1], right = dirs[i];
        for (const nd of rng.shuffle([din, (din + 1) % 4, (din + 3) % 4])) {
          if (nd === right) continue;
          const q = [path[i][0] + DIRS[nd][0], path[i][1] + DIRS[nd][1]];
          if (q[0] >= 0 && q[1] >= 0 && q[0] < N && q[1] < N && !seen.has(key(q[0], q[1])) && !decoy.some((c) => c[0] === q[0] && c[1] === q[1])) { decoy.push(q); break; }
        }
      }
      const nD = spec.distract || 0;
      if (offRoute.length < nD) continue;
      const rest = rng.shuffle(offRoute.filter((c) => !decoy.some((q) => q[0] === c[0] && q[1] === c[1])));
      const dist = decoy.slice(0, nD).concat(rest).slice(0, nD);
      const pool = rng.shuffle(signs), need = decAt.length + nD + 1;
      if (pool.length < need) throw new Error('wayfind: not enough signs');
      const at = {}, decisions = [];
      decAt.forEach((i, j) => { at[key(path[i][0], path[i][1])] = pool[j].id; decisions.push({ i, x: path[i][0], y: path[i][1], sign: pool[j].id, ans: rel(dirs[i - 1], dirs[i]), kind: turnAt.indexOf(i) >= 0 ? 'turn' : 'pass' }); });
      dist.forEach((c, j) => { at[key(c[0], c[1])] = pool[decAt.length + j].id; });
      const goal = pool[need - 1].id;
      const out = { n: N, path, dirs, start: path[0], dir0: dirs[0], end: path[path.length - 1], signs: at, goal, decisions, spec: Object.assign({}, spec) };
      return out;
    }
    throw new Error('wayfind: no route for ' + JSON.stringify(spec));
  }
  // How many decisions map-reading guesses would get right with the whole map in view ("head for the centre", "head for
  // the nearest sign not yet passed"). Routes must fit the town, so these beat chance; that is why the walk shows only
  // the corner you stand at, never the map (diagnostic; tests/unit/measure-wayfind.test.js).
  function cheap(r) {
    const vis = new Set([key(r.path[0][0], r.path[0][1])]), signs = Object.keys(r.signs).map((k) => k.split(',').map(Number));
    let c1 = 0, c2 = 0, last = 0;
    for (const d of r.decisions) {
      for (let i = last + 1; i <= d.i; i++) vis.add(key(r.path[i][0], r.path[i][1]));
      last = d.i;
      const din = r.dirs[d.i - 1], o = { S: din, L: (din + 3) % 4, R: (din + 1) % 4 };
      let b1 = null, v1 = 1e9, b2 = null, v2 = 1e9;
      for (const c of ['S', 'L', 'R']) {
        const q = [d.x + DIRS[o[c]][0], d.y + DIRS[o[c]][1]], cd = Math.abs(q[0] - (N - 1) / 2) + Math.abs(q[1] - (N - 1) / 2);
        if (cd < v1) { v1 = cd; b1 = c; }
        for (const sg of signs) { if (vis.has(key(sg[0], sg[1]))) continue; const dd = Math.abs(sg[0] - q[0]) + Math.abs(sg[1] - q[1]); if (dd < v2) { v2 = dd; b2 = c; } }
      }
      if (b1 === d.ans) c1++;
      if (b2 === d.ans) c2++;
    }
    return { centre: c1, nearest: c2, n: r.decisions.length };
  }
  // where a choice leads from decision j: the next corner if it follows the route
  function step(r, j, choice) { const d = r.decisions[j]; return { ok: choice === d.ans, ans: d.ans }; }
  // ---- adaptive state (state.game.wayfind) ----
  function newState() { return { lv: { turns: 0, extra: 0, distract: 0, delay: 0 }, next: 0, last: null, hist: [], upd: 0 }; }
  function get(state) { const g = (state.game = state.game || {}); return g.wayfind && g.wayfind.lv ? g.wayfind : newState(); }
  function spec(st) { const s = {}; for (const k in DIMS) s[k] = DIMS[k].steps[Math.min(DIMS[k].steps.length - 1, st.lv[k] || 0)]; return s; }
  // after a walk: ≥ 0.8 → one dimension up (in rotation), ≤ 0.5 → the last raised one back down. Returns the change.
  function adapt(state, score, at) {
    const st = JSON.parse(JSON.stringify(get(state))), change = { dim: null, dir: 0 };
    st.hist = (st.hist || []).concat([[Math.round(score * 100) / 100, at]]).slice(-20);
    if (score >= params.up) {
      for (let k = 0; k < ORDER.length; k++) {
        const dim = ORDER[(st.next + k) % ORDER.length];
        if (st.lv[dim] < DIMS[dim].steps.length - 1) { st.lv[dim]++; st.last = dim; st.next = (ORDER.indexOf(dim) + 1) % ORDER.length; change.dim = dim; change.dir = 1; break; }
      }
    } else if (score <= params.down) {
      const dim = st.last && st.lv[st.last] > 0 ? st.last : ORDER.slice().reverse().find((x) => st.lv[x] > 0);
      if (dim) { st.lv[dim]--; change.dim = dim; change.dir = -1; st.last = null; }
    }
    st.upd = at;
    state.game = state.game || {}; state.game.wayfind = st;
    return change;
  }
  function changeText(c) {
    if (!c || !c.dim) return null;
    return c.dir > 0 ? 'Next route: ' + DIMS[c.dim].text + ' (you walked this one with few misses).' : 'Next route: back to ' + DIMS[c.dim].text.replace(/^(more|a longer|a) /, 'fewer ').replace('fewer route', 'a shorter route').replace('fewer wait', 'a shorter wait') + ' (several misses on this one).';
  }
  const studyMs = (r) => params.studyBase + params.studyPer * r.decisions.length;
  // ---- the module segment ----
  function eligible(ctx) {
    if (ctx.fixed) return 1;
    const k = ctx.known || {};
    return (k.words || 0) >= params.minKnown && landmarks(ctx.content).length >= 20 ? 1 : 0;
  }
  function create(ctx, budgetMs) {
    const state = ctx.state, fixed = ctx.fixed, rng = fixed ? M.rng.make(String(fixed.seed) + '|wayfind') : ctx.rng.fork('wayfind');
    const first = !fixed && !(get(state).hist || []).length && !(state.flags && state.flags['ex:wayfind-intro']);
    let n = 0, cur = null, tally = { n: 0, correct: 0, routes: 0 }, lines = [], ended = false, budget = budgetMs || 180000;
    const queue = [];
    function newRoute() {
      const sp = fixed ? spec({ lv: { turns: Math.min(2, (fixed.tier || 1)), extra: 1, distract: 1, delay: 0 } }) : spec(get(state));
      const r = route(rng, sp, ctx.content);
      cur = r;
      if (first && !tally.routes && !queue.introDone) {
        queue.introDone = true;
        const tr = route(rng, { turns: 3, extra: 0, distract: 2, delay: 0 }, ctx.content);
        queue.push({ ex: 'wayfind', step: 'learn', fmt: 'study', skipFeedback: true, route: tr, studyMs: studyMs(tr), intro: true });
      }
      queue.push({ ex: 'wayfind', step: 'learn', fmt: 'study', skipFeedback: true, route: r, studyMs: studyMs(r) });
      if (sp.delay > 0) queue.push({ ex: 'wayfind', step: 'delay', fmt: 'study', skipFeedback: true, delayS: sp.delay, seed: rng.int(1e9) });
      queue.push({ ex: 'wayfind', step: 'walk', fmt: 'wayfind', skipFeedback: true, route: r, key: null });
    }
    return {
      next(nowMs, segMs) {
        if (ended) return null;
        if (!queue.length) { if (tally.routes && segMs >= budget * 0.75) return null; if (tally.routes >= 4) return null; newRoute(); }
        n++;
        return queue.shift();
      },
      record(res) {
        const t = res && res.trial;
        return null;
      },
      // the screen hands back the walk's answers on the trial (trial.out = { r: [[j, choice, ok, rtMs]] })
      finish(trial, at) {
        const out = trial.out || {}, r = out.r || [], ok = r.filter((x) => x[2]).length, score = r.length ? ok / r.length : 0;
        tally.n += r.length; tally.correct += ok; tally.routes++;
        let change = null;
        if (!fixed) change = adapt(state, score, at);
        const ct = changeText(change);
        lines.push('Route ' + tally.routes + ': ' + ok + ' of ' + r.length + ' corners right' + (ct ? ' · ' + ct : ''));
        return { score, change, text: ct };
      },
      summary() { return { title: 'Wayfinding', lines: lines.slice(-4), n: tally.n, correct: tally.correct }; }
    };
  }
  if (M.plan && M.plan.register) M.plan.register('wayfind', { role: 'module', title: 'Wayfinding', blurb: 'Learn a route through a Japanese town by its signs, then walk it from memory.', ex: ['wayfind'],
    modes: { guided: 1, stories: 0.5, free: 1 }, minMs: 90000, maxMs: 240000, grace: 45000, eligible, create: (ctx, b) => { const s = create(ctx, b); return wrap(s); } });
  // the plan calls record(res); the walk's result is read from the trial the segment issued
  function wrap(s) {
    const issued = {};
    return {
      next(nowMs, segMs) { const t = s.next(nowMs, segMs); if (t) issued[t.step + ':' + Object.keys(issued).length] = t; return t; },
      record(res) {
        const t = Object.values(issued).find((x) => x.id === res.id);
        if (!t || t.step !== 'walk') return null;
        const f = s.finish(t, typeof res.at === 'number' ? res.at : 0);
        t.result = f;
        return { event: f.change && f.change.dim ? 'wayfind-' + (f.change.dir > 0 ? 'up' : 'down') : null };
      },
      summary: s.summary
    };
  }
  M.wayfind = { N, DIRS, DIMS, ORDER, params, key, inner, rel, landmarks, route, cheap, step, newState, get, spec, adapt, changeText, studyMs, eligible, create, wrap };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
