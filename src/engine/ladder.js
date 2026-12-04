// Challenge ladder per skill: two dimensions (answer format, context distance), each held at the edge
// (success 0.65-0.80 over a window), one dimension steps at a time. update() returns the change so the UI can say why.
(function (M) { 'use strict';
  const FMTS = {
    mean: ['choice2', 'choice4', 'choice6', 'type'],
    form: ['choice4', 'choice6', 'tiles', 'type'],
    kana: ['choice2', 'choice4', 'choice6', 'type'],
    listen: ['choice4', 'choice6', 'audio'],
    read: ['choice4', 'tiles', 'type']
  };
  const params = { win: 10, hi: 0.8, lo: 0.65, ctxMax: 3, explore: 0.2 };
  function make(facet, start) {
    const fmts = (FMTS[facet] || FMTS.mean).slice();
    return { facet, fmts, fmt: Math.min(start || 0, fmts.length - 1), ctx: 0, win: [], turn: 'ctx', stack: [], ev: [] };
  }
  function pick(skill, rng) {
    let f = skill.fmt, c = skill.ctx;
    if (rng && rng.next() < params.explore) {
      f = Math.max(0, skill.fmt - rng.int(2));
      c = Math.max(0, skill.ctx - rng.int(2));
    }
    return { fmt: skill.fmts[f], ctxDist: c, frontier: f === skill.fmt && c === skill.ctx, lvl: { fmt: f, ctx: c } };
  }
  function canUp(s, dim) { return dim === 'fmt' ? s.fmt < s.fmts.length - 1 : s.ctx < params.ctxMax; }
  function step(s, dim, dir) {
    const from = s[dim];
    s[dim] += dir;
    s.win = [];
    return { dim, dir, from, to: s[dim] };
  }
  function update(skill, correct, used) {
    if (used && used.frontier === false) return null;
    skill.win.push(correct ? 1 : 0);
    if (skill.win.length < params.win) return null;
    skill.win = skill.win.slice(-params.win);
    const rate = skill.win.reduce((a, b) => a + b, 0) / skill.win.length;
    let ev = null;
    if (rate > params.hi) {
      const order = skill.turn === 'fmt' ? ['fmt', 'ctx'] : ['ctx', 'fmt'];
      const dim = order.find((d) => canUp(skill, d));
      if (dim) {
        ev = step(skill, dim, 1);
        ev.reason = 'success ' + Math.round(rate * 100) + '% is above ' + Math.round(params.hi * 100) + '%: ' + (dim === 'fmt' ? 'harder answer format' : 'more distant contexts');
        skill.stack.push(dim);
        skill.turn = dim === 'fmt' ? 'ctx' : 'fmt';
      } else { skill.win = []; ev = { dim: 'none', dir: 1, ceiling: true, reason: 'top of the ladder reached' }; }
    } else if (rate < params.lo) {
      let dim = skill.stack.pop();
      if (!dim) dim = skill.fmt >= skill.ctx ? 'fmt' : 'ctx';
      if (skill[dim] > 0) {
        ev = step(skill, dim, -1);
        ev.reason = 'success ' + Math.round(rate * 100) + '% is below ' + Math.round(params.lo * 100) + '%: ' + (dim === 'fmt' ? 'easier answer format' : 'closer contexts');
        skill.turn = dim;
      } else skill.win = [];
    }
    if (ev) { skill.ev.push(ev); if (skill.ev.length > 10) skill.ev.shift(); }
    return ev;
  }
  // Number of options for a choice format; 0 for other formats.
  function nOptions(fmt) { const m = /^choice(\d)$/.exec(fmt); return m ? +m[1] : 0; }
  M.ladder = { FMTS, params, make, pick, update, nOptions };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
