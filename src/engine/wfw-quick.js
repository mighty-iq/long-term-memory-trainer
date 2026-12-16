// Quick lines (exercise wfw-quick; PLAN-v2 §3; R9 §4.1 item 7, §4.6). A fixed block of 16 short lines, each read once
// for a set time and told back at once. Two of them recur unannounced, four times each, 2–5 trials apart (hidden
// repeats); the other eight are met once. The slope of the repeated lines against the new ones is an in-session index of
// verbatim learning without intent (a new bet); the next block, a day or more later, opens with a surprise recall of the
// last block, which reveals the repeats. Measured only in these fixed blocks: same length band, same reading time, same
// layout family. Pure (time and randomness come in).
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { trials: 16, occ: 4, everyDays: 3, recallMinDays: 1, keepBlocks: 12, keepTexts: 3, readBase: 800, readPerWord: 400, minWords: 5, maxWords: 8, glanceMs: 1500 };
  // Positions of repeat A and repeat B in the 16 trials (0-based); the other eight positions take new lines.
  const LAYOUTS = [[[0, 4, 8, 13], [2, 6, 11, 15]], [[1, 5, 9, 14], [3, 7, 10, 15]], [[0, 3, 7, 12], [2, 6, 10, 14]]];

  // One short line from the vocabulary (src/content/wfw-lines.js QUICK). avoid: nouns and names already used in the block.
  function line(rng, Q, used) {
    const pick = (a, tag) => { const free = a.filter((x) => !used.has(tag + ':' + (Array.isArray(x) ? x[0] : x))); const v = (free.length ? free : a)[rng.int((free.length ? free : a).length)]; used.add(tag + ':' + (Array.isArray(v) ? v[0] : v)); return v; };
    const name = pick(Q.names, 'n'), adj = pick(Q.adj, 'a'), noun = pick(Q.nouns, 'o'), num = Q.nums[rng.int(Q.nums.length)];
    const vt = pick(Q.vt, 'v'), vi = Q.vi[rng.int(Q.vi.length)], place = pick(Q.places, 'p'), time = Q.times[rng.int(Q.times.length)];
    const forms = [
      () => name + ' ' + vt + ' ' + num + ' ' + adj + ' ' + noun[1] + ' ' + place + '.',
      () => name + ' ' + vt + ' the ' + adj + ' ' + noun[0] + ' ' + time + '.',
      () => 'The ' + adj + ' ' + noun[0] + ' was ' + place + ' ' + time + '.',
      () => name + ' ' + vi + ' ' + place + ' ' + time + '.',
      () => name + ' and ' + pick(Q.names, 'n') + ' ' + vt + ' ' + num + ' ' + adj + ' ' + noun[1] + '.'
    ];
    for (let k = 0; k < 8; k++) {
      const s = forms[rng.int(forms.length)]();
      const n = s.split(/\s+/).length;
      if (n >= params.minWords && n <= params.maxWords) return s;
    }
    return forms[0]();
  }
  // plan(rng, Q) → { lines: [10 texts], seq: [line index per trial], rep: [0, 1], layout }
  function plan(rng, Q, layoutIdx) {
    const used = new Set(), lines = [];
    while (lines.length < 10) { const s = line(rng, Q, used); if (lines.indexOf(s) < 0) lines.push(s); }
    const L = LAYOUTS[(layoutIdx || 0) % LAYOUTS.length], seq = new Array(params.trials).fill(-1);
    L[0].forEach((i) => { seq[i] = 0; }); L[1].forEach((i) => { seq[i] = 1; });
    let f = 2;
    for (let i = 0; i < seq.length; i++) if (seq[i] < 0) seq[i] = f++;
    return { lines, seq, rep: [0, 1], layout: (layoutIdx || 0) % LAYOUTS.length };
  }
  const readMs = (text) => params.readBase + params.readPerWord * String(text).split(/\s+/).length;
  // slope(seq, shares): least-squares slope of the repeated lines' shares over their occurrence (1..4), each first taken
  // relative to the mean of the new lines; gain = repeats at occurrences 3–4 minus new lines. null without enough data.
  function slope(seq, shares) {
    const fill = [], occ = {};
    seq.forEach((li, i) => { const s = shares[i]; if (s == null) return; if (li >= 2) fill.push(s); else (occ[li] = occ[li] || []).push(s); });
    if (fill.length < 3) return null;
    const fm = fill.reduce((a, b) => a + b, 0) / fill.length, slopes = [], late = [];
    for (const li in occ) {
      const ys = occ[li];
      if (ys.length < 3) continue;
      const xs = ys.map((_, k) => k + 1), xm = xs.reduce((a, b) => a + b, 0) / xs.length, ym = ys.reduce((a, b) => a + b, 0) / ys.length;
      let num = 0, den = 0;
      xs.forEach((x, k) => { num += (x - xm) * (ys[k] - ym); den += (x - xm) * (x - xm); });
      slopes.push(den ? num / den : 0);
      ys.slice(2).forEach((y) => late.push(y));
    }
    if (!slopes.length) return null;
    const sl = slopes.reduce((a, b) => a + b, 0) / slopes.length, lm = late.length ? late.reduce((a, b) => a + b, 0) / late.length : null;
    return { slope: Math.round(sl * 1000) / 1000, gain: lm == null ? null : Math.round((lm - fm) * 1000) / 1000, fill: Math.round(fm * 1000) / 1000, n: fill.length + late.length };
  }
  function store(w) { w.quick = w.quick || { blocks: [] }; w.quick.blocks = w.quick.blocks || []; return w.quick; }
  function lastBlock(w) { const b = store(w).blocks; return b.length ? b[b.length - 1] : null; }
  // Is a block due? Never before the player has met a few lines; then every few days. opts.force for Free play's pick.
  function due(w, now, nLines) {
    const last = lastBlock(w);
    if ((nLines || 0) < 4) return false;
    return !last || now - last.at >= params.everyDays * DAY;
  }
  // The previous block, if its surprise recall is open (at least a day old, not asked yet, texts kept).
  function recallOpen(w, now) {
    const b = lastBlock(w);
    return b && !b.recall && b.lines && now - b.at >= params.recallMinDays * DAY ? b : null;
  }
  // start a block record (texts kept for the surprise recall of the next block; older blocks keep only their numbers)
  function begin(w, id, now, pl, mode) {
    const q = store(w);
    const b = { id, at: now, mode, layout: pl.layout, lines: pl.lines.slice(), seq: pl.seq.slice(), sh: new Array(pl.seq.length).fill(null), slope: null };
    q.blocks.push(b);
    if (q.blocks.length > params.keepBlocks) q.blocks.splice(0, q.blocks.length - params.keepBlocks);
    q.blocks.slice(0, -params.keepTexts).forEach((x) => { delete x.lines; });
    w.upd = now;
    return b;
  }
  function note(w, id, i, share, now) {
    const b = store(w).blocks.find((x) => x.id === id);
    if (!b) return null;
    b.sh[i] = Math.round(share * 100) / 100;
    b.slope = slope(b.seq, b.sh);
    w.upd = now;
    return b;
  }
  // The surprise recall: the best-matching line of the old block, whether it was a repeat, and the share kept.
  function recallScore(b, answer) {
    let best = null;
    (b.lines || []).forEach((t, li) => { const r = M.wfwScore.score(t, answer); if (!best || r.wording > best.r.wording) best = { li, r }; });
    if (!best) return null;
    return { li: best.li, text: b.lines[best.li], rep: best.li < 2, share: best.r.share, wording: best.r.wording, ops: best.r.ops };
  }
  function recallSave(w, b, res, now) { b.recall = { at: now, rep: res && res.rep ? 1 : 0, share: res ? Math.round(res.share * 100) : 0 }; w.upd = now; }
  M.wfwQuick = { params, LAYOUTS, line, plan, readMs, slope, store, lastBlock, due, recallOpen, begin, note, recallScore, recallSave };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
