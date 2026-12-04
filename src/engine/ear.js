// Ear: high-variability perceptual training on Japanese sound contrasts (long vowels, small っ, moraic ん, pitch).
// Pure engine. A trial plays one member of a minimal pair (at one of several speeds) and asks which it was; a short
// "say it aloud" self-check follows after errors and once in a while after a hit (no microphone: the player judges
// whether it matched the clip). Adaptive: which contrast to practise (the weakest of those open), the speed band.
// Evidence: HVPT, pre-post g = .92 (.71 bias-corrected), plateau near 400 minutes (R2): a bet on transfer to listening, not a promise.
(function (M) { 'use strict';
  const TYPES = ['long', 'sokuon', 'n', 'pitch'];
  const TYPE_NAME = { long: 'long vowels', sokuon: 'small っ', n: 'ん', pitch: 'pitch' };
  const TIP = { long: 'Hold the long vowel for two beats.', sokuon: 'Close the gap: a silent beat before the next consonant.', n: 'The ん is a full beat of its own.', pitch: 'Listen for where the pitch drops, and copy the up and down.' };
  const params = { win: 10, hi: 0.85, lo: 0.65, levelMax: 3, openAt: { sokuon: 6, n: 12, pitch: 20 }, perPair: 2, sayEvery: 3, blockMax: 14, seen: 120 };
  // speed variants per level: 'slow' = the slow render where it exists, 'norm' = the clip, 'fast' = the clip at 1.15x (never for pitch: the rate shifts it)
  const LEVELS = [['slow'], ['slow', 'norm'], ['norm', 'slow', 'fast'], ['norm', 'fast']];
  const RATE = { slow: 1, norm: 1, fast: 1.15 };

  function prof(state) {
    const p = (state.profile = state.profile || {});
    if (!p.ear) p.ear = { v: 1, level: 0, win: [], types: {}, n: 0, say: { n: 0, ok: 0 }, ev: [], seen: {}, upd: 0 };
    return p.ear;
  }
  const tstat = (ep, t) => (ep.types[t] = ep.types[t] || { n: 0, win: [] });
  const accOf = (w) => (w.length ? w.reduce((a, b) => a + b, 0) / w.length : null);

  // pairs by type: both clips present; band at or below `band`
  function pairs(content, has, band) {
    const by = {}; TYPES.forEach((t) => { by[t] = []; });
    for (const e of content.ear || []) if (by[e.type] && e.band <= band && has(e.a.audio) && has(e.b.audio)) by[e.type].push(e);
    return by;
  }
  // types open for this player: long first, the others after enough answers on the earlier ones
  function openTypes(ep, by) {
    const out = [];
    if (by.long.length) out.push('long');
    for (const t of ['sokuon', 'n', 'pitch']) {
      const need = params.openAt[t], done = out.reduce((a, x) => a + tstat(ep, x).n, 0);
      if (by[t].length && (done >= need || !by.long.length)) out.push(t);
    }
    return out.length ? out : TYPES.filter((t) => by[t].length);
  }
  // the weakest open contrast gets more of the time (accuracy window of 10), unseen ones a fair share
  function pickType(rng, ep, open) {
    const w = open.map((t) => { const a = accOf(tstat(ep, t).win); return a == null ? 1.3 : 0.6 + 2.4 * Math.max(0, 1 - a); });
    let r = rng.next() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < open.length; i++) { r -= w[i]; if (r <= 0) return open[i]; }
    return open[open.length - 1];
  }
  function variant(rng, level, type, hasKey, key) {
    const opts = LEVELS[Math.max(0, Math.min(params.levelMax, level))].filter((v) => !(type === 'pitch' && v === 'fast') && (v !== 'slow' || hasKey(key + '@slow')));
    const list = opts.length ? opts : ['norm'];
    return list[rng.int(list.length)];
  }
  const label = (type, m) => (type === 'pitch' ? m.en : m.kana);

  // one identify trial; opts: { type, pair?, play? }
  function identify(rng, ep, by, hasKey, o) {
    const open = o.type ? [o.type] : openTypes(ep, by), type = o.type || pickType(rng, ep, open);
    const list = by[type]; if (!list.length) return null;
    // pairs heard least often first, each at most params.perPair times in a segment
    const cnt = o.count || {};
    const cand = list.filter((e) => (cnt[e.id] || 0) < params.perPair);
    if (!cand.length) return null;
    const least = Math.min.apply(null, cand.map((e) => (ep.seen[e.id] || 0) + (cnt[e.id] || 0) * 10));
    const pool = cand.filter((e) => (ep.seen[e.id] || 0) + (cnt[e.id] || 0) * 10 === least);
    const e = pool[rng.int(pool.length)], plays = rng.next() < 0.5 ? 'a' : 'b', m = e[plays], other = e[plays === 'a' ? 'b' : 'a'];
    const swap = rng.next() < 0.5, labs = swap ? [label(type, other), label(type, m)] : [label(type, m), label(type, other)];
    const v = variant(rng, ep.level, type, hasKey, m.audio);
    return { ex: 'ear', ea: 'identify', type, pairId: e.id, plays, audio: m.audio, variant: v, key: v === 'slow' ? m.audio + '@slow' : m.audio, rate: RATE[v], options: labs, answerIdx: swap ? 1 : 0,
      answer: label(type, m), heard: { jp: m.jp, kana: m.kana, en: m.en }, other: { jp: other.jp, kana: other.kana, en: other.en }, tip: TIP[type], lvl: ep.level };
  }
  const sayStep = (t) => ({ ex: 'ear', ea: 'say', type: t.type, pairId: t.pairId, audio: t.audio, key: t.audio, word: t.heard, other: t.other, tip: TIP[t.type], skipFeedback: true });

  // Records one scored identify answer; returns a stated change { dim, dir, reason } or null.
  function adapt(ep, type, correct, at) {
    ep.n++; ep.upd = at || ep.upd;
    const ts = tstat(ep, type); ts.n++; ts.win.push(correct ? 1 : 0); if (ts.win.length > params.win) ts.win.shift();
    ep.win.push(correct ? 1 : 0); if (ep.win.length < params.win) return null;
    ep.win = ep.win.slice(-params.win);
    const a = accOf(ep.win), pct = Math.round(a * 100); let ev = null;
    if (a > params.hi && ep.level < params.levelMax) { ep.level++; ev = { dim: 'speed', dir: 1, to: ep.level, reason: pct + '% right is above ' + Math.round(params.hi * 100) + '%: a wider mix of speeds, faster clips included' }; }
    else if (a < params.lo && ep.level > 0) { ep.level--; ev = { dim: 'speed', dir: -1, to: ep.level, reason: pct + '% right is below ' + Math.round(params.lo * 100) + '%: back to slower clips' }; }
    if (ev) { ep.win = []; ep.ev.push(ev); if (ep.ev.length > 10) ep.ev.shift(); }
    return ev;
  }

  function createSegment(ctx, budgetMs) {
    const st = ctx.state, content = ctx.content, rng = ctx.rng;
    const hasKey = ctx.has || ((k) => !!(content.audioIndex || {})[k]);
    const ep = prof(st), known = ctx.known || {};
    const band = Math.max(1, Math.min(6, 1 + Math.floor((known.words || 0) / 250)));
    const by = pairs(content, hasKey, band), issued = [], queue = [], count = {}, stats = { n: 0, correct: 0, byType: {}, say: 0, sayOk: 0 }, changes = [];
    let blocks = 0, idn = 0;
    function fill() {
      if (idn >= params.blockMax * 4) return false;
      for (let i = 0; i < 4; i++) {
        const t = identify(rng, ep, by, hasKey, { count });
        if (!t) break;
        count[t.pairId] = (count[t.pairId] || 0) + 1; idn++; t.seg = 'ear'; queue.push(t);
      }
      blocks++;
      return queue.length > 0;
    }
    function next(nowMs, segMs) {
      if (!queue.length) { if (segMs != null && segMs >= budgetMs - 15000 && blocks > 0) return null; if (!fill()) return null; }
      const t = queue.shift(); issued.push(t); return t;
    }
    function record(res) {
      const t = issued.find((x) => x.id === res.id) || issued.find((x) => !x.done); if (!t) return null;
      t.done = true;
      if (t.ea === 'say') { stats.say++; if (res.correct) stats.sayOk++; ep.say.n++; if (res.correct) ep.say.ok++; return null; }
      stats.n++; if (res.correct) stats.correct++;
      const bt = (stats.byType[t.type] = stats.byType[t.type] || [0, 0]); bt[0]++; if (res.correct) bt[1]++;
      ep.seen[t.pairId] = (ep.seen[t.pairId] || 0) + 1;
      const ks = Object.keys(ep.seen); if (ks.length > params.seen) delete ep.seen[ks[0]];
      const ev = adapt(ep, t.type, !!res.correct, res.at);
      if (ev) changes.push(ev);
      // the say-aloud step: after every miss, and after every third hit
      if (!res.correct || (stats.n % params.sayEvery === 0)) queue.unshift(sayStep(t));
      return ev ? { event: ev } : null;
    }
    function summary() {
      const lines = [];
      if (stats.n) lines.push(stats.correct + ' of ' + stats.n + ' heard right' + ' (' + Object.keys(stats.byType).map((k) => TYPE_NAME[k] + ' ' + stats.byType[k][1] + '/' + stats.byType[k][0]).join(', ') + ')');
      if (stats.say) lines.push('Said aloud: ' + stats.sayOk + ' of ' + stats.say + ' matched the clip');
      changes.forEach((c) => lines.push('Changed: ' + c.reason));
      return { title: 'Ear', lines, n: stats.n, correct: stats.correct };
    }
    return { next, record, summary, _ep: ep, _by: by };
  }
  function eligible(ctx) {
    if (ctx.fixed) return 0;
    const has = ctx.has || ((k) => !!(ctx.content.audioIndex || {})[k]);
    const by = pairs(ctx.content, has, 1 + Math.floor(((ctx.known || {}).words || 0) / 250));
    return by.long.length + by.sokuon.length + by.n.length >= 6 ? 1 : 0;
  }
  // clips this segment may play (so lazy packs load before the set): every usable pair and its slow render
  function audio(ctx) {
    const ix = ctx.content.audioIndex || {}, out = [];
    for (const e of ctx.content.ear || []) for (const m of [e.a, e.b]) if (ix[m.audio]) { out.push(m.audio); if (ix[m.audio + '@slow']) out.push(m.audio + '@slow'); }
    return out;
  }
  if (M.plan && M.plan.register) M.plan.register('ear', { audio, role: 'module', title: 'Ear', blurb: 'Hear the difference: long vowels, small っ, ん and pitch.', ex: ['ear'], modes: { guided: 0.8, free: 1 }, minMs: 90000, maxMs: 240000, grace: 20000, eligible, create: createSegment });

  M.ear = { TYPES, TYPE_NAME, TIP, LEVELS, params, prof, pairs, openTypes, pickType, identify, sayStep, adapt, createSegment, variant };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
