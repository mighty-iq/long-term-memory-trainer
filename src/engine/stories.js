// Stories (PLAN §3, O2 Q1–Q6): micro-stories in series, read while listening. This engine picks the story (coverage at
// the reader's level, series order, re-encounters of words near their review date, re-reads on widening gaps), builds
// the reading trial and the quick check right after it, keeps the story history in state.game['story:<id>'], and
// registers the module segment 'story'. Pure: no DOM, time and randomness come in.
//   Tokens: a run of parts with the same word id is one word token; a part with only a grammar tag is a grammar token
//   (known once that point is taught: g:NN#mean exists); names are known; punctuation is not a token.
//   Coverage = 1 − unknown non-target tokens / tokens (≥ 98 % to read with audio, ≥ 95 % to listen only; O2 Q1/Q6).
//   Targets (≤ 3) may be unknown: a multiple-choice gloss on their first appearance, their definitions after the
//   story, and a check right after it (a check after a story +28.8 points next day, O2 W8).
// The exercise (src/ex/story) writes what happened into trial.out before host.done: { seen, done, pred:{i}, gl, en, mc }.
// Weekly Cup (ctx.fixed): one story by seed among the bands the tier reaches (never an echo); checks by seed; nothing is written.
// Echo stories (echo: 1, series 11–15; PLAN-v1.1 §1G): offered only while fresh (≥ echoYoungMin of their words met within
// youngDays; a stale one is passed over and never holds up its series), never re-read, no series bonus, and ranked after
// every new main episode, so an echo never pushes a main episode aside; one story per segment as for any story.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = {
    coverRead: 0.98, coverListen: 0.95, maxTargets: 3,
    rereadGaps: [1, 3, 7, 14, 30],           // days before a read story is offered again, by times completed (W21)
    dueLo: 0.5, dueHi: 0.92,                 // predicted recall of a word "near its review date" (O2 Q6, my inference there)
    youngDays: 10,                           // words met within this many days: anchor-then-vary re-encounters
    wNew: 1, wReread: 0.35, wDue: 0.25, wYoung: 0.15, wSeries: 0.5,
    checkWords: 2, checkDetails: 1, wordOpts: 4, mcGlossOpts: 3, ckKeep: 8,
    // echo stories (echo: 1, series 11–15; PLAN-v1.1 §1G): offered only while fresh (at least this many of their words
    // met within youngDays), never re-read, no series bonus, ranked after every new main episode
    echoYoungMin: 3,
    echoClose: { checkWords: 1, checkDetails: 0 }   // the echo closer's quick check (≤ 1 min in all)
  };
  const PUNCT = /^[\s、。！？!?,.「」『』（）()…・〜ー―"'：:；;]+$/;
  const tokCache = new WeakMap(), ixCache = new WeakMap();

  function index(content) {
    let ix = ixCache.get(content);
    if (!ix) {
      ix = { words: {}, stories: {}, lines: {}, people: {}, places: {}, series: {} };
      for (const w of content.words || []) ix.words[w.id] = w;
      for (const p of content.people || []) ix.people[p.id] = p;
      for (const p of content.places || []) ix.places[p.id] = p;
      for (const s of content.stories || []) {
        ix.stories[s.id] = s;
        (ix.series[s.series] = ix.series[s.series] || []).push(s);
        (s.lines || []).forEach((l, i) => { ix.lines[l.id] = { story: s, line: l, i }; });
      }
      for (const k in ix.series) ix.series[k].sort((a, b) => a.ep - b.ep);
      ixCache.set(content, ix);
    }
    return ix;
  }
  function tokens(story) {
    let t = tokCache.get(story);
    if (t) return t;
    t = [];
    for (const l of story.lines || []) {
      let prev = null;
      for (const p of l.parts || []) {
        if (p.w) { if (prev === p.w) continue; prev = p.w; t.push({ w: p.w }); continue; }
        prev = null;
        if (p.g) t.push({ g: p.g });
        else if (!PUNCT.test(p.t || '')) t.push({ n: p.t });
      }
    }
    tokCache.set(story, t);
    return t;
  }
  // What the player knows: words met (an item record for the meaning facet) and grammar points taught.
  function known(state) {
    const words = new Set(), grammar = new Set();
    for (const key in (state && state.items) || {}) {
      const i = key.lastIndexOf('#'), id = key.slice(0, i), fac = key.slice(i + 1);
      if (fac !== 'mean') continue;
      if (id.indexOf('g:') === 0) grammar.add(id); else words.add(id);
    }
    return { words, grammar };
  }
  function coverage(story, kn) {
    const t = tokens(story), tg = new Set(story.targets || []);
    let unk = 0;
    const unkW = [], unkG = [];
    for (const x of t) {
      if (x.w) { if (!kn.words.has(x.w) && !tg.has(x.w)) { unk++; if (unkW.indexOf(x.w) < 0) unkW.push(x.w); } }
      else if (x.g) { if (!kn.grammar.has(x.g)) { unk++; if (unkG.indexOf(x.g) < 0) unkG.push(x.g); } }
    }
    const n = t.length || 1;
    return { cov: 1 - unk / n, n: t.length, unk, unkW, unkG, newTargets: (story.targets || []).filter((w) => !kn.words.has(w)) };
  }

  // ---- history ----
  const hkey = (id) => 'story:' + id;
  function hist(state, id) { return (state && state.game && state.game[hkey(id)]) || null; }
  function completed(state, id) { const h = hist(state, id); return !!(h && h.done > 0); }
  // A finished (or abandoned) reading: out = { seen, done, pred:{i}, gl, en, mc:{wid:ok} } from the exercise.
  function noteRead(state, story, out, at) {
    state.game = state.game || {};
    const k = hkey(story.id), h = Object.assign({ n: 0, done: 0, seen: 0, gl: 0 }, state.game[k] || {});
    out = out || {};
    h.n++;
    if (h.first == null) h.first = at;
    h.last = at;
    h.seen = Math.max(h.seen || 0, Math.min((story.lines || []).length, out.seen || 0));
    if (out.done) { h.done = (h.done || 0) + 1; if (h.fin == null) h.fin = at; h.lfin = at; }
    if (out.pred && out.pred.i != null && !h.pred) h.pred = { i: out.pred.i, ok: out.pred.ok ? 1 : 0, at };
    h.gl = (h.gl || 0) + (out.gl || 0);
    if (out.en) h.en = (h.en || 0) + out.en;
    if (out.mc) { h.mc = h.mc || {}; for (const w in out.mc) if (h.mc[w] == null) h.mc[w] = out.mc[w] ? 1 : 0; }
    h.upd = at;
    state.game[k] = h;
    return h;
  }
  function noteCheck(state, storyId, kind, ok, at) {
    const k = hkey(storyId), h = state.game && state.game[k];
    if (!h) return;
    h.ck = (h.ck || []).concat([[kind === 'word' ? 0 : 1, ok ? 1 : 0, at]]).slice(-params.ckKeep);
    h.upd = at;
  }
  function radioNote(state, storyId, at) {
    const k = hkey(storyId), h = state.game && state.game[k];
    if (!h) return;
    h.radio = (h.radio || 0) + 1; h.rlast = at; h.upd = at;
  }

  // ---- selection ----
  function wordStats(state, story, now) {
    let due = 0, young = 0;
    const items = (state && state.items) || {};
    for (const w of story.words || []) {
      const r = items[w + '#mean'];
      if (!r) continue;
      if (typeof r.first === 'number' && now - r.first <= params.youngDays * DAY) young++;
      const f = r.fsrs;
      if (f && f.S > 0 && typeof f.last === 'number' && M.fsrs) {
        const R = M.fsrs.R((now - f.last) / DAY, f.S);
        if (R >= params.dueLo && R <= params.dueHi) due++;
      }
    }
    return { due, young };
  }
  // Every story the player could read now, best first: [{ story, kind:'new'|'reread', cov, score, due, young }].
  function candidates(state, content, now, opts) {
    opts = opts || {};
    const ix = index(content), kn = known(state), out = [];
    const thr = opts.listen ? params.coverListen : params.coverRead;
    for (const sid of Object.keys(ix.series).sort()) {
      const eps = ix.series[sid];
      const begun = eps.some((s) => !s.echo && completed(state, s.id));   // the series bonus is for main series only
      for (let e = 0; e < eps.length; e++) {
        const s = eps[e], h = hist(state, s.id);
        if (s.echo) {
          // an echo is read once and only while fresh: one whose words were met long ago (or are not met yet) is passed
          // over, so it never holds up the later echoes of its series
          if (h && h.done > 0) continue;
          const ws = wordStats(state, s, now);
          if (ws.young < params.echoYoungMin) continue;
          const c = coverage(s, kn);
          if (c.cov >= thr && c.newTargets.length <= params.maxTargets) out.push({ story: s, kind: 'echo', cov: c.cov, c, due: ws.due, young: ws.young, score: params.wNew + params.wDue * ws.due + params.wYoung * ws.young });
          break;
        }
        if (h && h.done > 0) {
          const gap = params.rereadGaps[Math.min(h.done, params.rereadGaps.length) - 1];
          if (typeof h.last === 'number' && now - h.last >= gap * DAY) {
            const c = coverage(s, kn);
            if (c.cov >= thr) { const ws = wordStats(state, s, now); out.push({ story: s, kind: 'reread', cov: c.cov, c, due: ws.due, young: ws.young, score: params.wReread + params.wDue * ws.due + params.wYoung * ws.young }); }
          }
          continue;
        }
        // the next unread episode of this series (earlier episodes first, in order)
        const c = coverage(s, kn);
        if (c.cov >= thr && c.newTargets.length <= params.maxTargets) {
          const ws = wordStats(state, s, now);
          out.push({ story: s, kind: 'new', cov: c.cov, c, due: ws.due, young: ws.young, score: params.wNew + params.wDue * ws.due + params.wYoung * ws.young + (begun ? params.wSeries : 0) });
        }
        break;
      }
    }
    // best first; ties by a stable hash so the order does not follow the content's file order; an echo never ranks above
    // a new main episode (echoes bring words back, they never push the series aside)
    const tie = (s) => (M.util.hash(s.id + '|' + (opts.salt || '')) % 1000) / 1e6;
    const news = out.filter((x) => x.kind === 'new').map((x) => x.score + tie(x.story));
    const cap = news.length ? Math.min.apply(null, news) - 1e-6 : Infinity;
    const key = (x) => (x.kind === 'echo' ? Math.min(x.score + tie(x.story), cap) : x.score + tie(x.story));
    out.sort((a, b) => (key(b) - key(a)) || ((b.score + tie(b.story)) - (a.score + tie(a.story))));
    return out;
  }
  function pick(state, content, now, opts) { return candidates(state, content, now, opts)[0] || null; }

  // Weekly Cup: one story for everyone at a tier, chosen by the seed. Tiers follow words known (1: < 50, 2: < 250,
  // 3: < 750, 4: more; src/engine/cup.js), so the story's band reaches tier − 1 (band 1 for tiers 1 and 2).
  function fixedStory(content, fixed) {
    const all = (content.stories || []).filter((s) => !s.echo).sort((a, b) => (a.id < b.id ? -1 : 1));   // full stories only
    if (!all.length || !fixed) return null;
    const tier = Math.max(1, Number(fixed.tier) || 1), maxBand = Math.max(1, tier - 1);
    let pool = all.filter((s) => (s.band || 1) <= maxBand);
    if (!pool.length) pool = all.filter((s) => (s.band || 1) === Math.min.apply(null, all.map((x) => x.band || 1)));
    return pool[M.util.hash(String(fixed.seed) + '|story|' + tier) % pool.length];
  }

  // ---- options for the reading step and the check ----
  const norm = (s) => String(s || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '');
  // Meanings for a word: its first gloss and foils from other words (same part of speech first, never its set or twins,
  // no overlapping glosses, one foil per semantic set).
  function meaningOptions(word, content, rng, n) {
    const seen = {}, sets = {};
    (word.gloss || []).forEach((g) => { seen[norm(g)] = 1; });
    const pool = (content.words || []).filter((w) => w.id !== word.id && w.set !== word.set && (word.twins || []).indexOf(w.id) < 0 && (w.gloss || []).length && !w.gloss.some((g) => seen[norm(g)]));
    const order = rng.shuffle(pool.filter((w) => w.pos === word.pos)).concat(rng.shuffle(pool.filter((w) => w.pos !== word.pos)));
    const foils = [];
    for (const w of order) { const g = norm(w.gloss[0]); if (foils.length < n - 1 && !seen[g] && !sets[w.set]) { seen[g] = 1; sets[w.set] = 1; foils.push(w.gloss[0]); } }
    for (const w of order) { const g = norm(w.gloss[0]); if (foils.length < n - 1 && !seen[g]) { seen[g] = 1; foils.push(w.gloss[0]); } }
    const at = rng.int(foils.length + 1);
    const options = foils.slice(0, at).concat([word.gloss[0]], foils.slice(at));
    return { options, answerIdx: at, answer: word.gloss[0] };
  }
  function shuffled(answer, foils, rng) {
    const opts = rng.shuffle([answer].concat(foils));
    return { options: opts, answerIdx: opts.indexOf(answer), answer };
  }
  function firstLineWith(story, wid) { return (story.lines || []).find((l) => (l.parts || []).some((p) => p.w === wid)) || null; }

  // The reading trial.
  function readTrial(story, kn, content, rng, kind) {
    const ix = index(content);
    const targets = (story.targets || []).map((id) => ({ id, known: kn ? kn.words.has(id) : true }));
    const mc = {};
    for (const t of targets) if (!t.known && ix.words[t.id]) mc[t.id] = meaningOptions(ix.words[t.id], content, rng.fork('mc:' + t.id), params.mcGlossOpts);
    let pred = null;
    if (story.predict && Array.isArray(story.predict.options) && story.predict.options.length >= 2) {
      const p = story.predict, o = rng.fork('pred').shuffle(p.options);
      pred = { q: p.q, options: o, answerIdx: o.indexOf(p.answer), answer: p.answer, after: p.after };
    }
    return { ex: 'story', fmt: 'study', step: 'read', story: story.id, kind: kind || 'new', targets, mc, pred, skipFeedback: true };
  }
  // Quick check right after the story (O2 Q2): up to two target words (meaning, in their line) and one detail of a type
  // that is already open (never a type held back for the Sparks first-ask probe).
  function checkTrials(story, content, rng, open, n) {
    const ix = index(content), out = [], nw = n ? n.checkWords : params.checkWords, nd = n ? n.checkDetails : params.checkDetails;
    const words = rng.shuffle((story.targets || []).filter((id) => ix.words[id] && (ix.words[id].gloss || []).length)).slice(0, nw);
    for (const wid of words) {
      const w = ix.words[wid], o = meaningOptions(w, content, rng.fork('ck:' + wid), params.wordOpts), line = firstLineWith(story, wid);
      out.push(Object.assign({ ex: 'story', fmt: 'choice' + o.options.length, step: 'check', ck: 'word', story: story.id, word: wid, line: line ? line.id : null,
        q: 'What does the marked word mean?' }, o));
    }
    const okType = (t) => !open || open.indexOf(t) >= 0;
    const ds = rng.shuffle((story.details || []).filter((d) => okType(d.type) && Array.isArray(d.foils) && d.foils.length >= 2)).slice(0, nd);
    for (const d of ds) {
      const o = shuffled(d.answer, d.foils.slice(0, 3), rng.fork('ckd:' + d.id));
      out.push(Object.assign({ ex: 'story', fmt: 'choice' + o.options.length, step: 'check', ck: 'detail', story: story.id, did: d.id, dtype: d.type, ja: d.lang === 'ja', q: d.q }, o));
    }
    return out;
  }
  const openTypes = (state) => (M.sparks && M.sparks.openTypes ? M.sparks.openTypes(state) : null);
  const OPEN_CUP = () => (M.sparks && M.sparks.OPEN0 ? M.sparks.OPEN0.slice() : null);

  // ---- the segment ----
  // forced (the echo closer): { story, kind, check: { checkWords, checkDetails }, title }
  function createSegment(ctx, budget, forced) {
    const fixed = ctx.fixed || null, content = ctx.content, state = ctx.state;
    // the Weekly Cup draws everything from its seed, so every device gets the same trials
    const rng = fixed ? M.rng.make(String(fixed.seed) + '|story') : ctx.rng.fork(forced ? 'echo' : 'story');
    let story = null, kind = 'new';
    if (fixed) { story = fixedStory(content, fixed); kind = 'cup'; }
    else if (forced) { story = forced.story; kind = forced.kind; }
    else { const c = pick(state, content, ctx.now, { salt: ctx.day }); if (c) { story = c.story; kind = c.kind; } }
    if (!story) return null;
    const kn = fixed ? null : known(state);
    const queue = [readTrial(story, kn, content, rng.fork('read'), kind)], issued = [];
    const tally = { n: 0, correct: 0, read: null };
    return {
      story: story.id,
      next() { const t = queue.shift() || null; if (t) issued.push(t); return t; },
      record(res) {
        const t = res && issued.find((x) => x.id === res.id && !x.rec);
        if (t) t.rec = 1;
        if (!t) return null;
        if (t.step === 'read') {
          const out = t.out || {};
          tally.read = { seen: out.seen || 0, done: !!out.done, lines: (story.lines || []).length, pred: out.pred || null };
          if (!fixed) noteRead(state, story, out, res.at);
          // the check only after a story read to its end (never about lines the player did not see)
          if (out.done) {
            const open = fixed ? OPEN_CUP() : openTypes(state);
            const ck = checkTrials(story, content, rng.fork('check'), open, forced && forced.check);
            ck.forEach((x) => queue.push(x));
            // the Weekly Cup's story comes with its sparks: the same seeded questions for everyone, open types only
            if (fixed && M.sparks && M.sparks.fixedQuestions) {
              const asked = new Set(ck.map((x) => x.did).filter(Boolean));
              M.sparks.fixedQuestions({ content, fixed, now: res.at || ctx.now }).filter((q) => !asked.has(q.qid)).slice(0, 2)
                .forEach((q, i) => queue.push(Object.assign(M.sparks.build(q, content, M.rng.make(String(fixed.seed) + '|cupspark' + i), res.at || ctx.now, {}), { conf: true, cup: true, lead: 'Spark · from the story' })));
            }
          }
          return null;
        }
        if (t.step === 'check' || t.cup) {
          tally.n++; if (res.correct) tally.correct++;
          if (t.cup) return null;
          if (!fixed) {
            noteCheck(state, story.id, t.ck, !!res.correct, res.at);
            if (t.ck === 'detail' && M.sparks && M.sparks.noteTypeAsked) M.sparks.noteTypeAsked(state, t.dtype, res.at);
          }
        }
        return null;
      },
      summary() {
        const lines = [];
        const title = story.title && story.title.en ? '“' + story.title.en + '”' : story.id;
        if (tally.read) lines.push((tally.read.done ? (kind === 'reread' ? 'Read again: ' : 'Read: ') : 'Started: ') + title + (tally.read.done ? '' : ' (' + tally.read.seen + ' of ' + tally.read.lines + ' lines)'));
        if (tally.n) lines.push('Quick check: ' + tally.correct + ' of ' + tally.n);
        return { title: (forced && forced.title) || 'Story', lines, n: tally.n, correct: tally.correct };
      }
    };
  }
  function eligible(ctx) {
    if (ctx.fixed) return fixedStory(ctx.content, ctx.fixed) ? 1 : 0;
    const c = pick(ctx.state, ctx.content, ctx.now, { salt: ctx.day });
    return c ? (c.kind === 'new' ? 1 : 0.6) : 0;
  }
  // Clips the segment may play: the lines of the stories it could pick (lazy packs load before the set).
  function audio(ctx) {
    const out = [], list = ctx.fixed ? [fixedStory(ctx.content, ctx.fixed)].filter(Boolean) : candidates(ctx.state, ctx.content, ctx.now, { salt: ctx.day }).slice(0, 3).map((c) => c.story);
    for (const s of list) for (const l of s.lines || []) if (l.audio) out.push(l.audio);
    return out;
  }
  if (M.plan && M.plan.register) M.plan.register('story', {
    role: 'module', title: 'Story', blurb: 'A short story with its characters, read while you listen.', ex: ['story'],
    modes: { guided: 1, stories: 3, free: 1 }, minMs: 90000, maxMs: 300000, grace: 120000, eligible, create: createSegment, audio,
    cup: true   // the Weekly Cup may run it with ctx.fixed (a seeded story, its check and two sparks; nothing written)
  });

  // The echo closer (PLAN-v1.1 §1G; added after the player-level sim, tests/sim/echo.mjs): at the end of a Guided or
  // Stories-first session, one fresh echo with one quick word check (≤ 1 min), only when a fresh echo exists. It has its
  // own room after the other closers (M.plan: extraCloser), so it never takes the place of Sparks, Moments or Forecast.
  function echoPick(state, content, now, salt) { return candidates(state, content, now, { salt }).filter((c) => c.kind === 'echo')[0] || null; }
  function createEcho(ctx, budget) {
    const c = ctx.fixed ? null : echoPick(ctx.state, ctx.content, ctx.now, ctx.day);
    return c ? createSegment(ctx, budget, { story: c.story, kind: 'echo', check: params.echoClose, title: 'Short story' }) : null;
  }
  if (M.plan && M.plan.register) M.plan.register('echo', {
    role: 'closer', title: 'Short story', blurb: 'A short story with words you met in the last few days.', ex: ['story'],
    modes: { guided: 0.5, stories: 0.5 }, minMs: 30000, maxMs: 60000, grace: 15000, extraCloser: true,
    eligible: (ctx) => (!ctx.fixed && echoPick(ctx.state, ctx.content, ctx.now, ctx.day) ? 1 : 0), create: createEcho,
    audio: (ctx) => { const c = ctx.fixed ? null : echoPick(ctx.state, ctx.content, ctx.now, ctx.day); return c ? (c.story.lines || []).map((l) => l.audio).filter(Boolean) : []; }
  });

  M.stories = { params, index, tokens, known, coverage, hist, completed, noteRead, noteCheck, radioNote, wordStats, candidates, pick, fixedStory, echoPick,
    meaningOptions, readTrial, checkTrials, firstLineWith, createSegment, eligible, audio };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
