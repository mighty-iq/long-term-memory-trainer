// A simulated player for Word for word's rehearsal (tests/unit/wfw-*.test.js, tests/sim/rehearsal.mjs). A machine to run the
// engine against, not a claim about people. Plain assumptions:
//  • A line has a strength z in logits: 1.39 (four in five right) minus the length slope times (size - his ability), minus
//    the gap slope for every doubling of the first minute, plus the line's own scatter. The words of a line then fail one
//    by one with the rate that makes "every hard word and nine in ten exact" come true with probability sigmoid(z).
//  • A line once told back or shown again is easier the next time that day (+0.7 for each, up to three).
//  • Over days a line is forgotten by the FSRS curve (src/engine/fsrs.js). Its first stability grows with what happened on
//    its first day: 0.12 days for a look (S0), times 1.35 for a recall within four minutes and 1.7 for one after four or more, 1.1
//    for an echo right after the line was hidden (v2.0's first try); a recall on a later day moves it by FSRS's own rule. So
//    three lines in four are there the next day after two recalls, and two in three two days after a single one (word pairs
//    without feedback kept .39 and, recalled at once, .21: docs/research/R14 B1; the ratios follow R14 B2 and B4).
//  • v2.0's cue levels make an answer easier by 0.8 a level (t.ease, set by tests/sim/rehearsal.mjs), and a recall that was
//    given words counts as FSRS's "hard" (R15 7: hints add nothing days later).
//  • Time: reading, typing, first letters and checks take his seconds a word plus a few seconds a step, with 20 % scatter.
(function (M) { 'use strict';
  const MIN = 60000, DAY = 86400000, sig = (x) => 1 / (1 + Math.exp(-x)), logit = (p) => Math.log(p / (1 - p)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const PACE = { look: [1.6, 6], type: [2.6, 8], letters: [1, 8], quick: [0.5, 5], tiles: [1.6, 8] };
  const FILES = ['src/core/util.js', 'src/core/rng.js', 'src/engine/fsrs.js', 'src/engine/actr.js', 'src/engine/teach.js', 'src/engine/plan.js', 'src/engine/track.js', 'src/content/wfw-lex.js', 'src/content/wfw-freq.js', 'src/engine/shelf-forms.js',
    'src/engine/wfw-spell.js', 'src/engine/wfw-score.js', 'src/content/wfw-lines.js', 'src/content/words.js', 'src/content/sents.js', 'src/content/stories.js', 'src/engine/wfw-packs.js', 'src/engine/wfw-station.js', 'src/engine/wfw-size.js',
    'src/engine/wfw-plateau.js', 'src/engine/wfw-set.js', 'src/engine/wfw-pick.js', 'src/engine/wfw-round.js', 'src/engine/wfw.js', 'src/engine/wfw-quick.js', 'src/engine/wfw-over.js', 'src/engine/wfw-seg.js'];
  // o: { id, seed, A ability (size), b length slope, s scatter, gap slope, way 'letters'|'type'|'tiles', speed, always: 'right'|'wrong'|null,
  //      growth words a day, S0 first stability in days, pick(cards) index, knew(t), read(t) }
  function make(o) {
    const pl = Object.assign({ A: 13, b: 0.3, s: 1, gap: 0.2, way: 'letters', speed: 1, always: null, growth: 0, S0: 0.12, seed: 'p' }, o), r = M.rng.make('player/' + pl.seed), W = M.wfw, C = pl.content || M.content;
    const norm = () => { let u = 0; while (!u) u = r.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r.next()); };
    const st = pl.state || { items: {}, log: [], sessions: [], profile: { id: pl.id || 'p1', settings: {} }, game: {} }, mem = {};
    const T0 = { t: null };
    const jit = () => 0.8 + 0.4 * r.next(), secs = (k, load) => (PACE[k][0] * load * pl.speed + PACE[k][1]) * jit();
    const lineMem = (id) => mem[id] || (mem[id] = { z: pl.s * norm(), S: 0, D: 5, last: null, seen: 0, day: null });
    function strength(t, p, now) {
      const m = lineMem(p.id), ease = t.ease || 0, A = pl.A + pl.growth * ((now - (T0.t || now)) / DAY), k = Math.sqrt(1 + 0.346 * pl.s * pl.s), g = (now - m.last) / 1000;
      if (m.day != null && Math.floor(now / DAY) > m.day && g > 4 * 3600) return clamp(logit(clamp(M.fsrs.R(g / 86400, Math.max(0.05, m.S)), 0.002, 0.998)) + 0.5 * m.z + ease, -7, 7);
      return clamp(k * (Math.log(4) - pl.b * (p.size - A)) + m.z - pl.gap * Math.log2(Math.max(0.25, g / 60)) + 0.7 * Math.min(3, m.seen) + ease, -7, 7);
    }
    // what an event leaves behind. kind: 'look' | 'tell'; ok; gap in seconds
    function learn(id, now, kind, ok, gap, eased) {
      const m = lineMem(id), day = Math.floor(now / DAY);
      if (kind === 'look') { if (m.day == null || day > m.day) { m.S = Math.max(m.S, pl.S0); m.seen = 0; } else m.seen++; }
      else if (m.day != null && day > m.day && gap > 4 * 3600) { const n = M.fsrs.next({ S: Math.max(0.05, m.S), D: m.D }, ok ? (eased ? 2 : 3) : 1, gap / 86400); m.S = n.S; m.D = n.D; m.seen = 0; }
      else { m.S *= ok ? (gap < 15 ? 1.1 : gap < 240 ? 1.35 : 1.7) : 1.15; m.seen++; }
      m.day = day; m.last = now;
    }
    const modeOf = (t, p) => (t.ask === 'own' ? (p.lang === 'ja' ? 'tiles' : pl.way) : t.ask === 'type' && pl.way === 'tiles' ? 'tiles' : t.ask);
    function answer(t, p, now) {
      const n = p.toks.length, h = p.hardToks.length, z = strength(t, p, now), m = modeOf(t, p);
      const e = pl.always === 'right' ? 0 : pl.always === 'wrong' ? 0.8 : M.wfwSize.errorRate(z, n, h), ops = p.toks.map((_, i) => ({ k: r.next() < e ? 'miss' : 'exact', t: i, a: 'x' + r.int(3) }));
      if (pl.always === 'wrong' && !ops.some((x) => x.k === 'miss')) ops[0].k = 'miss';
      const bad = ops.filter((x) => x.k === 'miss').length, f = { ops, total: n, exact: n - bad, extra: 0, share: (n - bad) / n };
      return { mode: m, first: f, right: W.right(p, f, { mode: m, prompts: [] }), hard: { ok: h - ops.filter((x) => x.k === 'miss' && p.hardToks.indexOf(x.t) >= 0).length, of: h }, prompts: [], idk: false, sugg: false,
        slips: ops.filter((x) => x.k === 'miss').slice(0, 2).map((x) => [x.t, x.a]), ms: 1000, pause: null, repaired: [], marked: [] };
    }
    // Play one trial: fills t.out, returns its seconds
    function act(t, now) {
      const p = t.passage || (t.pid ? W.passage(C, t.pid) : null);
      if (t.step === 'cards') { t.out = { pick: t.cards[pl.pick ? pl.pick(t.cards) : r.int(t.cards.length)].pid, auto: false }; return 5 * jit(); }
      if (t.step === 'pocket') { t.out = { pid: pl.noPocket ? null : t.options[r.int(2)].pid, call: ['every', 'slip', 'help'][r.int(3)] }; return 8 * jit(); }
      if (t.step === 'setup') { t.out = t.q === 'fields' ? { fields: pl.fields || [] } : { sound: !!pl.sound }; return 15 * jit(); }
      if (t.step === 'knock') { t.out = { ok: true }; return 10 * jit(); }
      if (t.ex === 'wfw-spot') { t.out = {}; learn(t.pid, now, 'look', true, 0); return 14 * jit(); }
      if (t.ex === 'wfw-over') { t.out = t.step === 'hear' ? { heard: true } : { first: { share: 0.5, exact: 3, total: 6, mk: 1, mo: 2 } }; return (t.step === 'hear' ? 12 : 30) * jit(); }
      if (t.step === 'look') {
        const read = pl.read && pl.read(t), knew = !!(pl.knew && pl.knew(t)), d = secs('look', p.nWords) * (t.looks > 1 ? 1.8 : 1);
        t.out = { ms: d * 1000, looks: t.looks, by: read ? 'read' : t.by, again: 0, knew, toRead: !!read };
        learn(p.id, now + d * 1000, 'look'); if (t.looks > 1) { lineMem(p.id).seen++; lineMem(p.id).S *= 1.15; }
        return d;
      }
      t.out = answer(t, p, now);
      const m = t.out.mode, d = secs(m, m === 'letters' ? p.nWords + 1.6 * p.hard.length : p.nWords), g = lineMem(p.id).last == null ? 0 : (now - lineMem(p.id).last) / 1000;
      learn(p.id, now + d * 1000, 'tell', t.out.right, g, t.ease > 0);
      return d;
    }
    // One round straight through the segment. o: { part, budget (ms), away, split, stop(t, k) → true ends it like "End session", gapMs between parts }
    function round(now, o) {
      o = o || {};
      if (T0.t == null) T0.t = now;
      if (pl.way !== 'tiles') { W.prof2(st).mode = { en: pl.way, ja: 'tiles' }; }
      const budget = o.budget || 8 * MIN, split = o.bMs ? { bMs: o.bMs } : null, out = [], has = pl.has || null;
      const seg = M.wfwSeg.createSegment({ state: st, content: C, rng: M.rng.make('r/' + pl.seed + '/' + now), now, tz: pl.tz || 0, sid: 'S' + now, wfwPart: o.part || null, away: o.away, split, has }, budget);
      let ms = 0, at = now, lim = budget, k = 0, part = 'a';
      const run = () => {
        for (;;) {
          if (ms >= lim + 60000 && !(seg.hold && seg.hold())) { out.cut = true; break; }
          const t = seg.next(at, ms);
          if (!t) break;
          t.id = 'S' + now + '-' + (++k); t._t0 = at - now; t._ms = ms; t._part = part;
          if (o.stop && o.stop(t, k)) { out.stopped = t; return false; }
          if (o.idle && o.idle(t, k)) at += o.idle(t, k); // the page was hidden, or he paused
          const d = act(t, at) * 1000, res = { id: t.id, at: at + d, correct: true };
          if (t.fmt === 'wfw' && t.ex === 'wfw' && o.check !== false && t.out.first) t._pv = W.preview(st, t.pid, Object.assign({ at: at + d, step: t.step }, t.out));
          t._r0 = t.pid && st.items[t.key] ? JSON.parse(JSON.stringify(st.items[t.key])) : null;
          t._ret = seg.record(res); t._res = res; t._d = d;
          st.log.push({ id: t.id, ex: t.ex, key: t.key || null, fmt: t.fmt, at: res.at, correct: t.fmt === 'study' ? true : !!(t.out && t.out.right), x: res.x });
          out.push(t); ms += d + 700; at += d + 700;
        }
        return true;
      };
      const whole = run();
      if (split && whole) { at += o.gapMs || 6 * MIN; ms = 0; lim = o.bMs; part = 'b'; seg.part('b', o.bMs); run(); }
      out.ms = at - now; out.seg = seg; out.now = now;
      return out;
    }
    // the chance that a line comes back right at a later time, by the same assumptions (0 when it was never met)
    const chance = (id, now) => { const m = mem[id]; if (!m || m.last == null) return 0; const z = logit(clamp(M.fsrs.R((now - m.last) / DAY, Math.max(0.05, m.S)), 0.002, 0.998)) + 0.5 * m.z; return sig(z); };
    return { st, pl, mem, r, round, act, learn, chance };
  }
  M.wfwPlayer = { make, FILES, PACE };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
