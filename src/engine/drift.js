// Drift (PLAN §3, §5 Calm; O1 A11, A14, A16): calm review. Untimed, quiet, no score pressure: a planned block (a set of
// five calm recalls, the story radio, a second set, the Drift watch every other session) that ends on its own; reveals of
// secure items (think of it, reveal, say how it came: straight to mind / took a moment / did not come), "story radio" of
// a story already read (listen only), and every other Drift session a short spontaneous-retrieval mini-task (a dull
// line-watching task with everyday phrases on screen; one tap when a Japanese word comes to mind, then type it to verify).
// Low attentional load doubled involuntary memories in the lab (A11); retrieval-practised items held up under stress (A14).
// The mini-task is exploratory and weighs little in the meters (O1 Q6 probe 5).
// A reveal is a real review: on the item's first review of a local day FSRS takes the self-report as the grade
// (3 / 2 / 1); nothing timed is recorded, so the organic state (which needs fast hint-free answers) is left alone.
// Records: game['drift'] (sessions), game['driftP:<id>'] (mini-task results). Main segment 'drift' (Calm). Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { minSecure: 6, secureS: 5, block: 5, popsMs: 75000, popsFrom: 2, popsEvery: 2, phrases: 14, radioAfter: 1 };
  const GRADE = { yes: 3, slow: 2, no: 1 };
  const g = (state) => (state.game = state.game || {});

  // Items safe for a calm review: met words (meaning) and kana with stability ≥ 5 days or secured; most faded first;
  // none already reviewed today.
  function secureItems(state, content, now, tz) {
    const byId = {}, out = [], today = M.util.dayIndex(now, tz || 0), items = (state && state.items) || {};
    for (const w of content.words || []) byId[w.id] = w;
    for (const k of content.kana || []) byId[k.id] = k;
    for (const key in items) {
      const i = key.lastIndexOf('#'), id = key.slice(0, i), fac = key.slice(i + 1), r = items[key], it = byId[id];
      if (!it || !r || !r.fsrs || (fac !== 'mean' && fac !== 'kana') || r.park) continue;
      const sec = M.storeSchema && M.storeSchema.isSecured ? M.storeSchema.isSecured(r, tz) : false;
      if (!(r.fsrs.S >= params.secureS || sec)) continue;
      if (typeof r.fsrs.last === 'number' && M.util.dayIndex(r.fsrs.last, tz || 0) === today) continue;
      if (fac === 'kana' && !it.audio && it.kind === 'small') continue;
      out.push({ key, item: it, facet: fac, R: M.fsrs.R((now - r.fsrs.last) / DAY, r.fsrs.S) });
    }
    return out.sort((a, b) => a.R - b.R || (a.key < b.key ? -1 : 1));
  }
  // Story radio: the read story heard least (and least recently).
  function radioPick(state, content) {
    let best = null;
    for (const s of content.stories || []) {
      const h = state.game && state.game['story:' + s.id];
      if (!h || !(h.done > 0)) continue;
      const k = [(h.radio || 0), (h.rlast || 0), s.id];
      if (!best || k[0] < best.k[0] || (k[0] === best.k[0] && (k[1] < best.k[1] || (k[1] === best.k[1] && k[2] < best.k[2])))) best = { s, k };
    }
    return best ? best.s : null;
  }
  // Everyday phrases for the mini-task: English lines of scenes the player has met (cue overlap brings memories up, A11).
  function phrases(state, content, rng) {
    const sents = {}, out = [];
    for (const s of content.sents || []) sents[s.id] = s;
    for (const w of content.words || []) {
      if (!(state.items || {})[w.id + '#mean']) continue;
      const s = sents[(w.sents || [])[0]];
      if (s && s.en && out.indexOf(s.en) < 0) out.push(s.en);
    }
    return rng.shuffle(out).slice(0, params.phrases);
  }
  // A typed pop is verified when it names a word the player has met (kana, lemma or an English meaning).
  function verify(state, content, text) {
    const t = String(text || '').trim();
    if (!t) return null;
    const kana = M.match && M.match.romajiToKana && /^[a-z' -]+$/i.test(t) ? M.match.romajiToKana(t.toLowerCase()) : null;
    const en = t.toLowerCase().replace(/^(to|a|an|the) /, '');
    for (const w of content.words || []) {
      if (!(state.items || {})[w.id + '#mean']) continue;
      if (w.lemma === t || w.kana === t || (kana && (w.kana === kana || (M.match.toHira && M.match.toHira(w.kana) === kana)))) return w.id;
      if ((w.gloss || []).some((gl) => String(gl).toLowerCase().replace(/^(to|a|an|the) /, '').replace(/\s*\(.*\)$/, '') === en)) return w.id;
    }
    return null;
  }
  function popsRate(state) {
    const out = [];
    for (const k in (state && state.game) || {}) if (k.indexOf('driftP:') === 0 && state.game[k]) { const r = state.game[k]; out.push({ at: r.at, perMin: r.ms ? Math.round((r.pops / (r.ms / 60000)) * 100) / 100 : 0, pops: r.pops, un: r.un }); }
    return out.sort((a, b) => a.at - b.at);
  }

  function createSegment(ctx, budgetMs) {
    if (ctx.fixed) return null;
    const state = ctx.state, content = ctx.content, rng = ctx.rng.fork('drift'), now = ctx.now, tz = ctx.tz || 0;
    const pool = secureItems(state, content, now, tz);
    if (pool.length < params.minSecure && !radioPick(state, content)) return null;
    const dr = Object.assign({ n: 0 }, g(state).drift || {});
    dr.n++; dr.upd = now; g(state).drift = dr;
    // The block is planned once and ends on its own: a set of calm recalls, the story radio (a read story), a second set,
    // and every other session from the second the Drift watch. Then the main segment returns null and Calm closes.
    const radio = radioPick(state, content);
    const steps = [];
    let used = 0, set = 0;
    const takeReveals = (n) => { set++; const k = Math.min(n, pool.length - used); for (let i = 0; i < k; i++) steps.push({ step: 'reveal', e: pool[used++], set, setN: i + 1, setOf: k }); };
    takeReveals(params.block);
    if (radio) steps.push({ step: 'radio', story: radio.id });
    takeReveals(params.block);
    const pops = dr.n >= params.popsFrom && dr.n % params.popsEvery === 0 && pool.length >= params.minSecure;
    if (pops) steps.push({ step: 'pops' });
    const firstPops = !Object.keys(state.game || {}).some((k) => k.indexOf('driftP:') === 0);
    const issued = [], tally = { reveals: 0, yes: 0, slow: 0, no: 0, radio: 0, pops: null };
    return {
      next(nowMs, segMs) {
        if (segMs != null && segMs >= budgetMs) return null;
        const s = steps.shift();
        if (!s) return null; // the planned block is done
        let t;
        if (s.step === 'reveal') t = { ex: 'drift', fmt: 'reveal', step: 'reveal', key: s.e.key, item: s.e.item, facet: s.e.facet, set: s.set, setN: s.setN, setOf: s.setOf, skipFeedback: true };
        else if (s.step === 'radio') t = { ex: 'drift', fmt: 'study', step: 'radio', story: s.story, skipFeedback: true };
        else t = { ex: 'drift', fmt: 'study', step: 'pops', ms: params.popsMs, phrases: phrases(state, content, rng.fork('ph')), first: firstPops, seed: rng.int(1e9), skipFeedback: true };
        issued.push(t);
        return t;
      },
      record(res) {
        const t = res && issued.find((x) => x.id === res.id && !x.rec);
        if (!t) return null;
        t.rec = 1;
        const at = res.at || now, out = t.out || {};
        if (t.step === 'reveal') {
          const self = GRADE[out.self] ? out.self : res.correct ? 'yes' : 'no';
          tally.reveals++; tally[self]++;
          const r = state.items[t.key];
          if (r && r.fsrs && M.util.dayIndex(r.fsrs.last, tz) < M.util.dayIndex(at, tz)) { r.fsrs = M.fsrs.review(r.fsrs, GRADE[self], at); r.seen = at; r.upd = at; }
        } else if (t.step === 'radio') {
          if (out.heard && M.stories && M.stories.radioNote) M.stories.radioNote(state, t.story, at);
          if (out.heard) tally.radio++;
        } else if (t.step === 'pops' && out.ms > 0) {
          const id = at.toString(36);
          g(state)['driftP:' + id] = { at, ms: out.ms, pops: out.pops || 0, un: out.un || 0, ws: (out.ws || []).slice(0, 20), tg: out.tg || [0, 0], fa: out.fa || 0, upd: at };
          tally.pops = { pops: out.pops || 0, un: out.un || 0, ms: out.ms };
        }
        return null;
      },
      summary() {
        const lines = [];
        if (tally.reveals) lines.push(tally.reveals + ' calm recalls: ' + tally.yes + ' came straight to mind, ' + tally.slow + ' took a moment');
        if (tally.radio) lines.push('Story radio: one story heard again');
        if (tally.pops) lines.push('Drift watch: ' + tally.pops.pops + (tally.pops.pops === 1 ? ' word' : ' words') + ' came to mind by themselves');
        return { title: 'Drift', lines, n: 0, correct: 0 };
      }
    };
  }
  function eligible(ctx) {
    if (ctx.fixed) return 0;
    return secureItems(ctx.state, ctx.content, ctx.now, ctx.tz).length >= params.minSecure ? 1 : 0;
  }
  function audio(ctx) { const s = radioPick(ctx.state, ctx.content); return s ? (s.lines || []).map((l) => l.audio).filter(Boolean) : []; }
  if (M.plan && M.plan.register) M.plan.register('drift', {
    role: 'main', title: 'Drift', blurb: 'Calm recall at your own pace, a story to listen to, nothing timed.', ex: ['drift'],
    modes: { calm: 1, free: 1 }, minMs: 60000, maxMs: 3600000, grace: 60000, eligible, create: createSegment, audio
  });

  M.drift = { params, GRADE, secureItems, radioPick, phrases, verify, popsRate, createSegment, eligible };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
