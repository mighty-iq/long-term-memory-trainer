// Quick lines (exercise wfw-quick; PLAN-v2 §3; R9 §4.1 item 7, §4.6). A fixed block of 16 short lines, each read once
// for a set time and told back at once. Two of them recur unannounced, four times each, 2–5 trials apart (hidden
// repeats); the other eight are met once. The slope of the repeated lines against the new ones is an in-session index of
// verbatim learning without intent (a new bet); the next block, a day or more later, opens with a surprise recall of the
// last block, which reveals the repeats. Measured only in these fixed blocks: same length band, same reading time.
// Fix round 1 (review2-items Q1-Q2, review2-science S3): which lines recur and where is drawn per block (a repeat is no
// longer always one of the first lines met), and the repeats are compared with new lines at the same point of the block
// (a straight-line trend of the new lines over the trials), so a warm-up or tiring alone reads about zero.
// Pure (time and randomness come in).
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { trials: 16, occ: 4, everyDays: 3, recallMinDays: 1, keepBlocks: 12, keepTexts: 3, readBase: 800, readPerWord: 400, minWords: 5, maxWords: 8, glanceMs: 1500 };
  // The three layouts of v2.0's first half (kept for old blocks and tests); new blocks draw their own (layoutOf).
  const LAYOUTS = [[[0, 4, 8, 13], [2, 6, 11, 15]], [[1, 5, 9, 14], [3, 7, 10, 15]], [[0, 3, 7, 12], [2, 6, 10, 14]]];
  // Positions of repeat A and repeat B in the trials: four each, 2–5 trials apart, first meetings anywhere they fit, never
  // on the same trial. → [[a1..a4], [b1..b4]]
  function layoutOf(rng) {
    const n = params.trials, occ = params.occ;
    for (let g = 0; g < 400; g++) {
      const one = () => { const gaps = []; for (let k = 1; k < occ; k++) gaps.push(2 + rng.int(4)); const span = gaps.reduce((a, b) => a + b, 0); if (span > n - 1) return null; const f = rng.int(n - span); const out = [f]; gaps.forEach((x) => out.push(out[out.length - 1] + x)); return out; };
      const A = one(), B = one();
      if (!A || !B || A.some((x) => B.indexOf(x) >= 0)) continue;
      return [A, B];
    }
    return LAYOUTS[0];
  }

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
  // plan(rng, Q) → { lines: [10 texts], seq: [line index per trial], rep: [the two repeated line indices], layout }
  function plan(rng, Q) {
    const used = new Set(), lines = [];
    while (lines.length < 10) { const s = line(rng, Q, used); if (lines.indexOf(s) < 0) lines.push(s); }
    const L = layoutOf(rng.fork('layout')), seq = new Array(params.trials).fill(-1);
    const order = rng.fork('which').shuffle(lines.map((x, k) => k)), rep = [order[0], order[1]], fills = order.slice(2);
    L[0].forEach((i) => { seq[i] = rep[0]; }); L[1].forEach((i) => { seq[i] = rep[1]; });
    for (let i = 0, f = 0; i < seq.length; i++) if (seq[i] < 0) seq[i] = fills[f++];
    return { lines, seq, rep, layout: L };
  }
  const isRep = (rep, li) => (Array.isArray(rep) ? rep.indexOf(li) >= 0 : li < 2); // blocks before fix round 1: lines 0 and 1
  const readMs = (text) => params.readBase + params.readPerWord * String(text).split(/\s+/).length;
  // slope(seq, shares, rep): the repeated lines against new lines at the same point of the block. The new lines' shares get
  // a least-squares trend over the trial positions (their mean when there are too few); each repeat's share is taken
  // relative to that trend at its own position; slope = the least-squares slope of those residuals over the occurrence
  // (1..4), gain = the mean residual at occurrences 3–4. A warm-up or tiring moves new lines and repeats alike and reads
  // about zero. null without enough data.
  function slope(seq, shares, rep) {
    const fx = [], fy = [], occ = {};
    seq.forEach((li, i) => { const s = shares[i]; if (s == null) return; if (!isRep(rep, li)) { fx.push(i); fy.push(s); } else (occ[li] = occ[li] || []).push([i, s]); });
    if (fy.length < 3) return null;
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, fm = mean(fy), xm0 = mean(fx);
    let sxy = 0, sxx = 0;
    fx.forEach((x, k) => { sxy += (x - xm0) * (fy[k] - fm); sxx += (x - xm0) * (x - xm0); });
    const b = fx.length >= 4 && sxx > 0 ? sxy / sxx : 0, at = (i) => fm + b * (i - xm0);
    const slopes = [], late = [];
    for (const li in occ) {
      const ys = occ[li].map(([i, s]) => s - at(i));
      if (ys.length < 3) continue;
      const xs = ys.map((_, k) => k + 1), xm = mean(xs), ym = mean(ys);
      let num = 0, den = 0;
      xs.forEach((x, k) => { num += (x - xm) * (ys[k] - ym); den += (x - xm) * (x - xm); });
      slopes.push(den ? num / den : 0);
      ys.slice(2).forEach((y) => late.push(y));
    }
    if (!slopes.length) return null;
    const r3 = (v) => Math.round(v * 1000) / 1000;
    return { slope: r3(mean(slopes)), gain: late.length ? r3(mean(late)) : null, fill: r3(fm), trend: r3(b), n: fy.length + late.length };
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
    const b = { id, at: now, mode, layout: pl.layout, rep: (pl.rep || [0, 1]).slice(), lines: pl.lines.slice(), seq: pl.seq.slice(), sh: new Array(pl.seq.length).fill(null), slope: null };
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
    b.slope = slope(b.seq, b.sh, b.rep);
    w.upd = now;
    return b;
  }
  // The surprise recall: the best-matching line of the old block, whether it was a repeat, and the share kept.
  function recallScore(b, answer) {
    let best = null;
    (b.lines || []).forEach((t, li) => { const r = M.wfwScore.score(t, answer); if (!best || r.wording > best.r.wording) best = { li, r }; });
    if (!best) return null;
    return { li: best.li, text: b.lines[best.li], rep: isRep(b.rep, best.li), share: best.r.share, wording: best.r.wording, ops: best.r.ops };
  }
  function recallSave(w, b, res, now) { b.recall = { at: now, rep: res && res.rep ? 1 : 0, share: res ? Math.round(res.share * 100) : 0 }; w.upd = now; }
  M.wfwQuick = { params, LAYOUTS, layoutOf, isRep, line, plan, readMs, slope, store, lastBlock, due, recallOpen, begin, note, recallScore, recallSave };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
