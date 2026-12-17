// Weekly Cup (PLAN §9, CONTRACTS-2 §7; R5 Q3): one seeded challenge a week, identical for every player at the same
// tier, no server. Seed = the UTC ISO week + the content version + the tier. Tiers by words known (1: under 50, 2: under
// 250, 3: under 750, 4: more), fixed for the week once played. Parts run through the plan in mode 'cup' with ctx.fixed:
// a Twins round (V1's segment, device-independent scope), a story with sparks when that segment exists (V2), and
// fresh words: six words just past the tier, learned now and recalled again three or more days later. Results are
// stored per week; the share text shows tier, week and scores as a grid with the Discord link, never answers. Pure.
// v2.0 (CONTRACTS-5 §2-§3): the week's challenges on one board. A player who follows Word for word gets a Word for word
// round in the same run: a part { id: 'wfw', ms, fixed: { seed: 'cup/<week>/wfw', n } } that deals the same lines to
// everyone that week (Word for word's segment builds them from the seed alone); the Japanese parts and their seed stay
// exactly as they were, and a player who follows Japanese alone gets exactly the v1.1 Cup.
(function (M) { 'use strict';
  const DAY = 86400000, MARK_IDK = 2;
  const params = { words: 6, retestDays: 3, retestUntil: 8, tiers: [50, 250, 750], twinsMs: 100000, wordsMs: 120000, storyMs: 150000, wfwMs: 150000, wfwLines: 5, link: 'https://discord.gg/chmr' };
  // which districts take part: Japanese (a save without districts follows it), Word for word when followed
  function follows(state, id) {
    if (!M.track || typeof M.track.followed !== 'function') return id === 'ja';
    return M.track.followed(state).indexOf(id) >= 0;
  }
  const wfwSeed = (wk) => 'cup/' + wk + '/wfw';
  // ISO week of a UTC time: '2026-W49'
  function week(now) {
    const d = new Date(now), day = (d.getUTCDay() + 6) % 7, th = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - day * DAY + 3 * DAY;
    const y = new Date(th).getUTCFullYear(), first = Date.UTC(y, 0, 4), fday = (new Date(first).getUTCDay() + 6) % 7;
    const w = 1 + Math.round((th - (first - fday * DAY + 3 * DAY)) / (7 * DAY));
    return y + '-W' + String(w).padStart(2, '0');
  }
  function tierOf(state, content) {
    const k = M.plan && M.plan.known ? M.plan.known(state, content) : { words: 0 };
    let t = 1; for (const lim of params.tiers) if (k.words >= lim) t++;
    return t;
  }
  const rec = (state, wk) => (state.game && state.game['cup:' + wk]) || null;
  // The week's Cup for this player: { week, tier, seed, parts:[{ id, ms, phase? }] } (tier fixed once played).
  function spec(state, content, now) {
    const wk = week(now), r = rec(state, wk), tier = r && r.tier ? r.tier : tierOf(state, content);
    const seed = 'cup/' + wk + '/' + ((content.meta && content.meta.version) || '0') + '/' + tier;
    const parts = [], ja = follows(state, 'ja');
    if (ja) {
      if (M.plan.segments.twins) parts.push({ id: 'twins', ms: params.twinsMs });
      if (M.plan.segments.story && M.plan.segments.story.fixed !== false && M.plan.segments.story.cup) parts.push({ id: 'story', ms: params.storyMs });
      parts.push({ id: 'cup-words', ms: params.wordsMs, phase: 'learn' });
    }
    if (M.plan.segments.wfw && follows(state, 'wfw')) parts.push({ id: 'wfw', ms: params.wfwMs, fixed: { seed: wfwSeed(wk), n: params.wfwLines } });
    return { week: wk, tier, seed, parts };
  }
  function retestSpec(state, content, now) {
    const s = spec(state, content, now);
    return Object.assign({}, s, { parts: [{ id: 'cup-words', ms: 60000, phase: 'test3' }] });
  }
  const normG = (g) => (M.match && M.match.normEn ? M.match.normEn(g) : String(g).toLowerCase().trim());
  // The six fresh words: from the band just past the tier (the last band when content ends), seeded.
  function words(content, seed, tier) {
    const all = (content.words || []).filter((w) => w.gloss && w.gloss.length);
    const maxBand = all.reduce((m, w) => Math.max(m, w.band || 1), 1), band = Math.min(maxBand, tier);
    const pool = all.filter((w) => (w.band || 1) === band && !w.loan);
    // six words whose glosses never overlap, so each one's options can be the other five's glosses
    const rng = M.rng.make(seed + '/words'), pick = [], used = new Set();
    for (const w of rng.shuffle(pool)) {
      if (pick.length >= params.words) break;
      const gs = w.gloss.map(normG);
      if (gs.some((g) => used.has(g))) continue;
      pick.push(w); gs.forEach((g) => used.add(g));
    }
    return { items: pick };
  }
  // The fresh-words segment (role module, Cup only): study each word, then recall all six; or, three days on, recall only.
  function createWords(ctx) {
    const f = ctx.fixed || {}, phase = (f.part && f.part.phase) || 'learn', set = words(ctx.content, f.seed || 'x', f.tier || 1);
    const rng = M.rng.make((f.seed || 'x') + '/' + phase), trials = [];
    const glossOf = (w) => w.gloss[0];
    // foils are the glosses of the other studied words: every option was seen in study, so "the one I saw" cannot answer
    const test = (w, i) => {
      const foils = [], mine = new Set(w.gloss.map(normG));
      for (const x of rng.shuffle(set.items.filter((y) => y !== w))) {
        if (foils.length >= 3) break;
        const g = glossOf(x);
        if (!x.gloss.some((gg) => mine.has(normG(gg))) && foils.indexOf(g) < 0) foils.push(g);
      }
      const options = rng.shuffle([glossOf(w)].concat(foils));
      return { ex: 'cup-test', fmt: 'choice4', key: 'cup:' + w.id, itemId: w.id, item: w, facet: 'mean', options, answer: glossOf(w), answerIdx: options.indexOf(glossOf(w)), n: i + 1, tier: f.tier || 1 };
    };
    if (phase === 'learn') {
      set.items.forEach((w, i) => trials.push({ ex: 'cup-study', fmt: 'study', key: 'cup:' + w.id, itemId: w.id, item: w, facet: 'mean', answer: glossOf(w), n: i + 1, of: set.items.length, tier: f.tier || 1 }));
      rng.shuffle(set.items).forEach((w, i) => trials.push(test(w, i)));
    } else rng.shuffle(set.items).forEach((w, i) => trials.push(test(w, i)));
    let k = 0, n = 0, ok = 0; const marks = [];
    return {
      next() { return k < trials.length ? Object.assign({}, trials[k++]) : null; },
      // marks: 1 right, 0 wrong, 2 "I don't know" (scores 0; a neutral square in the share grid)
      record(res) { const t = trials[k - 1]; if (t && t.fmt !== 'study') { n++; if (res.correct && !res.idk) ok++; marks.push(res.idk ? MARK_IDK : res.correct ? 1 : 0); } return null; },
      summary() { return { title: phase === 'learn' ? 'Fresh words' : 'Fresh words, three days on', lines: n ? [ok + ' of ' + n + ' recalled'] : [], n, correct: ok, marks: marks.slice(), phase, of: set.items.length }; }
    };
  }
  M.plan.register('cup-words', { role: 'module', title: 'Fresh words', blurb: 'Six new words, now and three days later (Weekly Cup).', ex: ['cup-study', 'cup-test'], modes: { cup: 1 },
    minMs: 30000, maxMs: 240000, grace: 60000, eligible: (ctx) => (ctx.fixed ? 1 : 0), create: createWords,
    audio: (ctx) => { const f = ctx.fixed || {}; return words(ctx.content, f.seed || 'x', f.tier || 1).items.map((w) => w.audio).filter(Boolean); } });

  // Did this run finish its fresh words? Every planned recall answered (the share card and the three-day retest rest on
  // them); a run ended early (Pause, End session) leaves the week open to play again.
  // v2: with a Word for word round the week rests on the fresh words when they are part of the run (they come first),
  // else on the round's lines all told back.
  function complete(summary) {
    const segs = (summary && summary.segs) || [], w = segs.find((s) => s.id === 'cup-words'), v = segs.find((s) => s.id === 'wfw');
    if (w) return w.n > 0 && w.n >= (w.of || params.words);
    return !!v && v.n > 0 && v.n >= (v.of || params.wfwLines);
  }
  // Store a finished Cup run (from the plan's summary): per part n / ok / marks in answer order; the retest under
  // 'words3'. Returns null and stores nothing for a run that ended before its fresh words were all recalled.
  function save(state, cup, summary, now) {
    if (!complete(summary)) return null;
    state.game = state.game || {};
    const key = 'cup:' + cup.week, r = state.game[key] = state.game[key] || { week: cup.week, tier: cup.tier, parts: {}, upd: 0 };
    const retest = !cup.parts.some((p) => p.phase !== 'test3');
    for (const s of (summary && summary.segs) || []) {
      const part = s.id === 'cup-words' ? (retest ? 'words3' : 'words') : s.id;
      if (!s.n) continue;
      // marks are kept only when they agree with the score (a summary that flattened "I don't know" into 1 would show ●)
      const ones = Array.isArray(s.marks) ? s.marks.filter((m) => m === 1).length : -1;
      r.parts[part] = { n: s.n, ok: s.correct, marks: Array.isArray(s.marks) && s.marks.length === s.n && ones === s.correct ? s.marks.slice() : null };
    }
    if (!retest) r.playedAt = r.playedAt || now; else r.retestAt = now;
    r.upd = now;
    return r;
  }
  // Is the three-day recall of this week's (or last week's) fresh words open? Returns the week or null.
  function retestDue(state, now) {
    for (const wk of [week(now), week(now - 7 * DAY)]) {
      const r = rec(state, wk);
      if (!r || !r.playedAt || r.retestAt || !r.parts.words) continue;
      const age = (now - r.playedAt) / DAY;
      if (age >= params.retestDays && age < params.retestUntil) return wk;
    }
    return null;
  }
  const NAMES = { twins: 'Twins', words: 'Fresh words', words3: 'Three days on', story: 'Story', wfw: 'Word for word' };
  const ORDER = ['twins', 'story', 'words', 'wfw', 'words3'];
  // One answer's square in the share grid: ● right, ○ not right, □ "I don't know" (neutral: never ✕, never counted).
  const SQUARE = (m) => (m === MARK_IDK ? '\u25A1' : m ? '\u25CF' : '\u25CB');
  // The share text: tier, week, a grid of ● (right), ○ (not right) and □ ("I don't know") per part, the Discord link.
  // No answers, no words.
  function share(state, wk) {
    const r = rec(state, wk);
    if (!r) return null;
    const lines = ['Machi Weekly Cup ' + wk + ' · group ' + r.tier];
    ORDER.forEach((p) => {
      const x = r.parts[p]; if (!x) return;
      const grid = x.marks && x.marks.length === x.n ? x.marks.map(SQUARE).join('') : '●'.repeat(x.ok) + '○'.repeat(Math.max(0, x.n - x.ok));
      lines.push(NAMES[p] + ' ' + grid + ' ' + x.ok + '/' + x.n);
    });
    lines.push('Same set for everyone in this group this week. Play along with the Chimera community: ' + params.link);
    return lines.join('\n');
  }
  M.cup = { params, week, tierOf, spec, retestSpec, words, save, complete, retestDue, share, square: SQUARE, MARK_IDK, record: rec, NAMES, ORDER, wfwSeed, follows };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
