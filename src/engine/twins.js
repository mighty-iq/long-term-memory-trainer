// Twins: keeping similar memories apart. Pure engine (no DOM, no clock): lookalike graph, pair (two-choice
// discrimination) trials, old / similar / new streams with repetition-lag lures, and a small adaptive controller
// for similarity, lag and speed. Evidence: repetition-lag recollection training (Jennings & Jacoby 2003; R1 A10),
// pattern-separation lure discrimination (R0). Items: kana, kanji (via the words that contain them) and words.
(function (M) { 'use strict';
  const params = { shareLo: 0.20, shareHi: 0.30, shareP: 0.25, lagMin: 2, lagMax: 12, win: 8, hi: 0.85, lo: 0.6, spdMult: [0, 2, 1.5, 1.25], minDeadline: 1800, simMax: 3, spdMax: 3, inlineMinN: 4 };
  const DIMS = ['sim', 'lag', 'spd'];
  const DIM_TEXT = { sim: 'closer lookalikes', lag: 'a longer gap before the lure', spd: 'a shorter answer window' };
  const cache = new WeakMap();

  // ---- the lookalike graph (undirected; rank 0 = most similar, the best rank either list gives) ----
  function index(content) {
    let ix = cache.get(content);
    if (ix) return ix;
    ix = { kana: {}, word: {}, kanji: {}, byId: {}, kanjiBy: {}, wordsOfKanji: {} };
    const add = (map, a, b, r) => {
      const m = (map[a] = map[a] || {});
      if (m[b] == null || r < m[b]) m[b] = r;
    };
    for (const k of content.kana || []) { ix.byId[k.id] = k; (k.twins || []).forEach((t, r) => { add(ix.kana, k.id, t, r); add(ix.kana, t, k.id, r); }); }
    for (const w of content.words || []) { ix.byId[w.id] = w; (w.twins || []).forEach((t, r) => { add(ix.word, w.id, t, r); add(ix.word, t, w.id, r); }); }
    for (const k of content.kanji || []) { ix.kanjiBy[k.ch] = k; (k.twins || []).forEach((t, r) => { add(ix.kanji, k.ch, t, r); add(ix.kanji, t, k.ch, r); }); }
    for (const k of content.kanji || []) ix.wordsOfKanji[k.ch] = k.words || [];
    cache.set(content, ix);
    return ix;
  }
  const mapOf = (ix, kind) => (kind === 'kana' ? ix.kana : kind === 'kanji' ? ix.kanji : ix.word);
  const keyOf = (kind, id) => (kind === 'kana' ? id + '#kana' : kind === 'word' ? id + '#mean' : null);
  function itemOf(content, kind, id) { const ix = index(content); return kind === 'kanji' ? ix.kanjiBy[id] || null : ix.byId[id] || null; }
  const idOf = (kind, it) => (kind === 'kanji' ? it.ch : it.id);
  // met: the player has met the item (kanji: any word that contains it). state may be null for a fixed scope.
  function isMet(state, content, kind, id, fixed) {
    if (fixed) return fixed.has(kind + ':' + id);
    const items = (state && state.items) || {};
    if (kind === 'kana') return !!items[id + '#kana'];
    if (kind === 'word') return !!items[id + '#mean'];
    return (index(content).wordsOfKanji[id] || []).some((w) => !!items[w + '#mean']);
  }
  // [{ id, rank }] sorted by rank; only met items unless opts.all.
  function twinsOf(state, content, kind, id, opts) {
    opts = opts || {};
    const m = mapOf(index(content), kind)[id] || {};
    const out = Object.keys(m).map((t) => ({ id: t, rank: m[t] })).filter((x) => opts.all || isMet(state, content, kind, x.id, opts.fixed));
    out.sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1));
    return out;
  }
  // Which twin a similarity level asks for: level 0 the least similar available, level 3 the closest.
  function tierPick(list, sim) {
    if (!list.length) return null;
    const i = Math.round((1 - Math.max(0, Math.min(params.simMax, sim)) / params.simMax) * (list.length - 1));
    return list[Math.max(0, Math.min(list.length - 1, i))];
  }

  const edgeKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
  // One lookalike pair for a segment: uniform over the met edges the similarity level allows, random orientation (so the
  // number of lookalikes an option has says nothing about which is right). scope: { fixed:Set } for a device-independent set.
  function pickPair(rng, state, content, kind, sim, opts) {
    opts = opts || {};
    const m = mapOf(index(content), kind), edges = [], seen = {};
    for (const a of Object.keys(m).sort()) {
      if (!isMet(state, content, kind, a, opts.fixed)) continue;
      const la = twinsOf(state, content, kind, a, { fixed: opts.fixed });
      const pick = tierPick(la, sim);
      if (pick) { const k = a < pick.id ? a + '|' + pick.id : pick.id + '|' + a; if (!seen[k]) { seen[k] = 1; edges.push([a, pick.id]); } }
    }
    let ok = edges.filter((e) => usable(kind, itemOf(content, kind, e[0]), itemOf(content, kind, e[1]), opts.facet));
    if (opts.recent && ok.length > opts.recent.length + 1) ok = ok.filter((e) => opts.recent.indexOf(edgeKey(e[0], e[1])) < 0);
    if (!ok.length) return null;
    if (opts.miss) { // pairs the player has confused count more (weight 1 + misses, at most 3); orientation stays random
      const w = []; ok.forEach((e) => { const n = Math.min(2, opts.miss[edgeKey(e[0], e[1])] || 0); for (let i = 0; i <= n; i++) w.push(e); });
      ok = w;
    }
    const e = ok[rng.int(ok.length)], flip = rng.next() < 0.5;
    return { a: itemOf(content, kind, flip ? e[1] : e[0]), b: itemOf(content, kind, flip ? e[0] : e[1]), edge: edgeKey(e[0], e[1]) };
  }

  // ---- labels and cues ----
  const norm = (s) => (M.match && M.match.normEn ? M.match.normEn(s) : String(s).toLowerCase());
  const glossOf = (kind, it) => (kind === 'kanji' ? (it.meanings || [])[0] : (it.gloss || [])[0]) || '';
  const glossesOf = (kind, it) => (kind === 'kanji' ? it.meanings || [] : it.gloss || []).map(norm).filter(Boolean);
  // two items clash when either one's cue gloss matches (or starts) any gloss of the other: ねむる and ねる both mean "to sleep"
  const clashGloss = (kind, a, b) => {
    const x = norm(glossOf(kind, a)), y = norm(glossOf(kind, b));
    if (!x || !y) return true;
    const near = (u, v) => u === v || u.indexOf(v + ' ') === 0 || v.indexOf(u + ' ') === 0;
    return glossesOf(kind, b).some((g) => near(x, g)) || glossesOf(kind, a).some((g) => near(y, g));
  };
  const labelOf = (kind, it) => (kind === 'kana' || kind === 'kanji' ? it.ch : it.kana);
  // Facets for words: 'mean' (written word -> meanings), 'listen' (sound -> meanings), 'form' (meaning -> readings).
  // kana: sound or romaji -> glyph; kanji: meaning -> glyph.
  function usable(kind, a, b, facet) {
    if (!a || !b) return false;
    if (kind === 'kana') return a.kind !== 'small' && b.kind !== 'small' && a.script === b.script && (a.audio ? !!b.audio && a.audio !== b.audio : true) && a.romaji !== b.romaji;
    if (kind === 'kanji') return !clashGloss(kind, a, b);
    if (a.kana === b.kana) return false;
    return !clashGloss(kind, a, b);
  }
  // pair trial fields. cue: { type:'audio'|'romaji'|'gloss'|'jp', audio?, text? }. o: { facet, cue ('audio'|'romaji'), slot (avoid), rng }
  function pair(rng, kind, a, b, o) {
    o = o || {};
    const facet = kind === 'word' ? o.facet || 'mean' : kind === 'kana' ? 'kana' : 'form';
    let cue, la, lb, answer;
    if (kind === 'kana') {
      const useAudio = o.cue === 'audio' && a.audio;
      cue = useAudio ? { type: 'audio', audio: a.audio } : { type: 'romaji', text: a.romaji };
      la = a.ch; lb = b.ch;
    } else if (kind === 'kanji') {
      cue = { type: 'gloss', text: glossOf(kind, a) }; la = a.ch; lb = b.ch;
    } else if (facet === 'form') {
      cue = { type: 'gloss', text: glossOf(kind, a) }; la = a.kana; lb = b.kana;
    } else {
      cue = facet === 'listen' && a.audio ? { type: 'audio', audio: a.audio } : { type: 'jp', text: a.kana, lemma: a.lemma };
      la = glossOf(kind, a); lb = glossOf(kind, b);
    }
    answer = la;
    let ai = rng.int(2);
    if (o.avoidSlot != null && ai === o.avoidSlot && rng.next() < 0.8) ai = 1 - ai;
    const opts = ai === 0 ? [la, lb] : [lb, la];
    const ids = ai === 0 ? [idOf(kind, a), idOf(kind, b)] : [idOf(kind, b), idOf(kind, a)];
    return { ex: 'twins', tw: 'pair', fmt: 'choice2', kind, tfacet: facet, cue, options: opts, optionIds: ids, answerIdx: ai, answer, twinItem: b, twinId: idOf(kind, b) };
  }

  // ---- adaptive controller (profile.twins) ----
  function newState() { return { v: 1, sim: 0, lag: 3, spd: 0, win: [], turn: 0, stack: [], ev: [], n: 0, upd: 0 }; }
  function prof(state) { const p = (state.profile = state.profile || {}); if (!p.twins) p.twins = newState(); return p.twins; }
  const canUp = (s, d) => (d === 'sim' ? s.sim < params.simMax : d === 'lag' ? s.lag < params.lagMax : s.spd < params.spdMax);
  const canDown = (s, d) => (d === 'sim' ? s.sim > 0 : d === 'lag' ? s.lag > params.lagMin : s.spd > 0);
  function move(s, d, dir) { const from = s[d]; s[d] += dir; s.win = []; return { dim: d, dir, from, to: s[d] }; }
  // Records one scored trial; returns a change { dim, dir, reason } or null. Success window of 8 trials: above 85% the
  // next dimension (similarity, lag, speed in turn; speed only once both others have moved) goes up, below 60% the last one goes back.
  function adapt(s, correct, at) {
    s.n++; s.upd = at || s.upd;
    s.win.push(correct ? 1 : 0);
    if (s.win.length < params.win) return null;
    s.win = s.win.slice(-params.win);
    const rate = s.win.reduce((a, b) => a + b, 0) / s.win.length, pct = Math.round(rate * 100);
    let ev = null;
    if (rate > params.hi) {
      for (let i = 0; i < DIMS.length && !ev; i++) {
        const d = DIMS[(s.turn + i) % DIMS.length];
        if (d === 'spd' && !(s.sim >= 1 && s.lag >= 5)) continue;
        if (canUp(s, d)) { ev = move(s, d, 1); s.stack.push(d); s.turn = (DIMS.indexOf(d) + 1) % DIMS.length; ev.reason = pct + '% right is above ' + Math.round(params.hi * 100) + '%: ' + DIM_TEXT[d]; }
      }
      if (!ev) s.win = [];
    } else if (rate < params.lo) {
      let d = s.stack.pop();
      if (!d || !canDown(s, d)) d = DIMS.slice().reverse().find((x) => canDown(s, x));
      if (d) { ev = move(s, d, -1); s.turn = DIMS.indexOf(d); ev.reason = pct + '% right is below ' + Math.round(params.lo * 100) + '%: back to ' + (d === 'sim' ? 'easier lookalikes' : d === 'lag' ? 'a shorter gap' : 'a longer answer window'); }
      else s.win = [];
    }
    if (ev) { s.ev.push(ev); if (s.ev.length > 10) s.ev.shift(); }
    return ev;
  }
  // Answer window (ms) from the player's median response time once the speed level is above 0; null = untimed.
  function deadline(s, medianRt) {
    const m = params.spdMult[Math.max(0, Math.min(params.spdMult.length - 1, s.spd))];
    if (!m) return null;
    return Math.max(params.minDeadline, Math.round((medianRt || 2500) * m));
  }

  // ---- inline pair trials inside the core (20-30% of eligible recognition trials) ----
  // env.tw = { n, k } counts eligible core trials and Twins trials so far in the session.
  function wantsInline(env) {
    const tw = (env.tw = env.tw || { n: 0, k: 0 });
    tw.n++;
    let use;
    if (tw.n < params.inlineMinN) use = env.rng.next() < params.shareP;
    else { const share = tw.k / (tw.n - 1); use = share < params.shareLo ? true : share >= params.shareHi ? false : env.rng.next() < params.shareP; }
    if (use) tw.k++;
    return use;
  }
  // Returns trial fields for a core recognition trial of `item` (facet kana/mean/listen/form), or null.
  function inline(env, item, facet, fmt, exposures) {
    if (!/^choice/.test(fmt) || (facet !== 'kana' && facet !== 'mean' && facet !== 'listen' && facet !== 'form')) return null;
    const kind = facet === 'kana' ? 'kana' : 'word', st = env.state, ct = env.content;
    const pr = prof(st);
    const list = twinsOf(st, ct, kind, item.id).map((x) => ({ x, it: itemOf(ct, kind, x.id) })).filter((y) => y.it && usable(kind, item, y.it, facet));
    if (!list.length) return null;
    // degree balance: among the twins of the chosen tier, prefer the one whose own twin count is closest to the item's
    const deg = (id) => Object.keys(mapOf(index(ct), kind)[id] || {}).length;
    const pick = tierPick(list.map((y) => y.x), pr.sim), tierIdx = list.findIndex((y) => y.x.id === pick.id);
    const near = list.filter((y, i) => Math.abs(i - tierIdx) <= 1).sort((a, b) => Math.abs(deg(a.x.id) - deg(item.id)) - Math.abs(deg(b.x.id) - deg(item.id)));
    const tw = near[0].it;
    if (Math.abs(deg(near[0].x.id) - deg(item.id)) > 1) return null; // keep the number of lookalikes uninformative
    if (!wantsInline(env)) return null;
    const f = pair(env.rng, kind, item, tw, { facet: facet === 'kana' ? 'kana' : facet, cue: exposures >= 1 && item.audio ? 'audio' : 'romaji', avoidSlot: env.lastSlot });
    f.inline = true;
    return f;
  }

  // ---- old / similar / new streams ----
  // ids: candidate item ids (met); twins(id) -> [twin ids] (all real lookalikes among met items, for the truth); tier(id) -> the lure
  // id for that source at the current similarity level (or null). n trials, lag L (trials between the source and its test).
  function stream(rng, ids, twins, tier, n, lag) {
    const out = [], first = {}, last = {};
    const pool = rng.shuffle(ids.slice());
    // quotas: a third of the trials are new (the first lag + 1 must be), the rest split evenly between old and similar
    const nNew = Math.max(lag + 1, Math.round(n / 3)), rest = Math.max(0, n - nNew);
    const mid = [];
    for (let j = 0; j < rest; j++) mid.push(j % 2 ? 'old' : 'similar');
    const extraNew = []; for (let j = lag + 1; j < nNew; j++) extraNew.push('new');
    const order = new Array(lag + 1).fill('new').concat(rng.shuffle(mid.concat(extraNew)));
    for (let i = 0; i < n; i++) {
      const want = order[i] || 'new';
      const tries = want === 'new' ? ['new', 'similar', 'old'] : want === 'old' ? ['old', 'similar', 'new'] : ['similar', 'old', 'new'];
      let made = null;
      for (const k of tries) {
        if (k === 'old') {
          const c = out.map((e, j) => ({ e, j })).filter((x) => last[x.e.id] === x.j && x.j !== i - 1 && Math.abs(i - 1 - x.j - lag) <= 1);
          const s = c.length ? rng.pick(c) : null;
          if (s) { made = { id: s.e.id, kind: 'old', ref: s.e.id, refIdx: s.j, lag: i - 1 - s.j }; break; }
        } else if (k === 'similar') {
          const c = [];
          out.forEach((e, j) => {
            if (last[e.id] !== j || Math.abs((i - 1 - j) - lag) > 1) return;
            const lure = tier(e.id);
            if (lure && last[lure] == null && ids.indexOf(lure) >= 0) c.push({ lure, e, j });
          });
          const s = c.length ? rng.pick(c) : null;
          if (s) { made = { id: s.lure, kind: 'similar', ref: s.e.id, refIdx: s.j, lag: i - 1 - s.j }; break; }
        } else {
          const c = pool.filter((id) => last[id] == null && !twins(id).some((t) => last[t] != null));
          const withTwin = c.filter((id) => tier(id) && ids.indexOf(tier(id)) >= 0);
          const id = (withTwin.length && rng.next() < 0.7 ? withTwin : c)[0];
          if (id) { made = { id, kind: 'new', ref: null, refIdx: null, lag: null }; break; }
        }
      }
      if (!made) break;
      out.push(made); last[made.id] = i; if (first[made.id] == null) first[made.id] = i;
    }
    return out;
  }


  // ---- the 'twins' module segment (role module) ----
  // Weekly-Cup scope: a device-independent set drawn from the content by tier only (no player records).
  function fixedScope(content, tier) {
    const set = new Set(), bandMax = Math.max(1, tier - 1);
    for (const k of content.kana || []) if (k.kind !== 'small' && (k.script === 'h' || tier >= 1) && k.kind === 'basic') set.add('kana:' + k.id);
    if (tier >= 2) for (const w of content.words || []) if (w.band <= bandMax) { set.add('word:' + w.id); (w.kanji || []).forEach((c) => set.add('kanji:' + c)); }
    return set;
  }
  const KINDS = ['kana', 'kanji', 'word'];
  function kindEdges(state, content, kind, sim, fixed) {
    const m = mapOf(index(content), kind); let n = 0;
    for (const a of Object.keys(m)) { if (!isMet(state, content, kind, a, fixed)) continue; if (twinsOf(state, content, kind, a, { fixed }).length) n++; }
    return n;
  }
  function medianRt(state) {
    const a = ((state && state.log) || []).slice(-300).filter((e) => e.ex === 'twins' && e.correct && e.rtMs).map((e) => e.rtMs).sort((x, y) => x - y);
    return a.length >= 5 ? a[a.length >> 1] : null;
  }
  const OSN = ['Old', 'Similar', 'New'];
  function createSegment(ctx, budgetMs) {
    const fixed = ctx.fixed || null, content = ctx.content, st = ctx.state;
    const scope = fixed ? fixedScope(content, fixed.tier || 0) : null;
    const rng = fixed ? M.rng.make('twins/' + fixed.seed + '/' + (fixed.tier || 0) + '/' + (fixed.week || 0)) : ctx.rng;
    const pr = fixed ? Object.assign(newState(), { sim: Math.min(params.simMax, fixed.tier || 0), lag: Math.min(8, 2 + 2 * (fixed.tier || 0)) }) : prof(st);
    const issued = [], queue = [], recent = [], stats = { n: 0, correct: 0, osn: 0, osnOk: 0, kinds: {}, marks: [] }, changes = [];
    let blocks = 0, lastKind = null, lastSlot = null, lastFmt = null;
    const avail = (kind) => kindEdges(st, content, kind, pr.sim, scope);
    const kindsNow = () => KINDS.filter((k) => avail(k) >= 2);
    function pairTrials(kind, n) {
      const out = [];
      for (let i = 0; i < n; i++) {
        const facet = kind === 'word' ? rng.pick(['mean', 'listen', 'form']) : null;
        const pp = pickPair(rng, st, content, kind, pr.sim, { facet, fixed: scope, miss: fixed ? null : pr.miss, recent });
        if (!pp) break;
        recent.push(pp.edge); if (recent.length > 6) recent.shift();
        const t = pair(rng, kind, pp.a, pp.b, { facet, cue: rng.next() < 0.5 ? 'audio' : 'romaji', avoidSlot: lastSlot });
        lastSlot = t.answerIdx;
        Object.assign(t, { item: pp.a, itemId: idOf(kind, pp.a), edge: pp.edge, seg: 'twins' });
        out.push(t);
      }
      return out;
    }
    function osnTrials(kind) {
      const ids = Object.keys(mapOf(index(content), kind)).sort().filter((id) => isMet(st, content, kind, id, scope) && twinsOf(st, content, kind, id, { fixed: scope }).length);
      if (ids.length < 6) return [];
      const lag = Math.max(params.lagMin, Math.min(pr.lag, (ids.length >> 1) - 1));
      const n = Math.min(36, 3 * (lag + 1) + 6);
      const adj = (id) => twinsOf(st, content, kind, id, { fixed: scope }).map((x) => x.id);
      const tier = (id) => { const p = tierPick(twinsOf(st, content, kind, id, { fixed: scope }), pr.sim); return p ? p.id : null; };
      const seq = stream(rng, ids, adj, tier, n, lag);
      if (seq.length < lag + 4) return [];
      const dl = !fixed ? deadline(pr, medianRt(st)) : null;
      return seq.map((e, j) => {
        const it = itemOf(content, kind, e.id), ref = e.ref ? itemOf(content, kind, e.ref) : null;
        return { ex: 'twins', tw: 'osn', fmt: 'osn', kind, item: it, itemId: e.id, label: labelOf(kind, it), answer: e.kind, options: OSN, shown: e.kind, lag: e.lag,
          refLabel: ref ? labelOf(kind, ref) : null, pos: j + 1, of: seq.length, deadline: dl, seg: 'twins', stream: lag };
      });
    }
    function fill() {
      const ks = kindsNow(); if (!ks.length) return false;
      const kind = ks.length > 1 && ks.indexOf(lastKind) >= 0 ? rng.pick(ks.filter((k) => k !== lastKind)) : rng.pick(ks);
      let list = [];
      const wantOsn = blocks % 2 === 1 || (blocks > 0 && lastFmt === 'pair' && rng.next() < 0.3);
      if (wantOsn) list = osnTrials(kind);
      if (!list.length) list = pairTrials(kind, 8);
      if (!list.length) return false;
      lastKind = kind; lastFmt = list[0].tw; blocks++;
      list.forEach((t) => queue.push(t));
      return true;
    }
    function next(nowMs, segMs) {
      if (!queue.length) { if (segMs != null && segMs >= budgetMs - 20000 && blocks > 0) return null; if (!fill()) return null; }
      const t = queue.shift(); issued.push(t); return t;
    }
    function record(res) {
      const t = issued.find((x) => x.id === res.id) || issued.find((x) => !x.done);
      if (!t) return null;
      t.done = true;
      stats.n++; if (res.correct) stats.correct++; stats.kinds[t.kind] = (stats.kinds[t.kind] || 0) + 1;
      if (fixed) stats.marks.push(res.idk ? 2 : res.correct ? 1 : 0); // the Weekly Cup's share grid (2 = "I don't know")
      if (t.tw === 'osn') { stats.osn++; if (res.correct) stats.osnOk++; }
      if (fixed) return { cup: true };
      const ev = adapt(pr, !!res.correct, res.at);
      if (ev) changes.push(ev);
      if (t.edge) { pr.miss = pr.miss || {}; const m = pr.miss[t.edge] || 0; pr.miss[t.edge] = res.correct ? Math.max(0, m - 1) : Math.min(6, m + 1); if (!pr.miss[t.edge]) delete pr.miss[t.edge]; const ks = Object.keys(pr.miss); if (ks.length > 60) delete pr.miss[ks[0]]; }
      return ev ? { event: ev } : null;
    }
    function summary() {
      const lines = [];
      if (stats.n) lines.push(stats.correct + ' of ' + stats.n + ' lookalike calls right' + (stats.osn ? ' (' + stats.osnOk + ' of ' + stats.osn + ' on old / similar / new)' : ''));
      changes.forEach((c) => lines.push('Changed: ' + c.reason));
      const out = { title: 'Twins', lines, n: stats.n, correct: stats.correct };
      if (fixed) out.marks = stats.marks.slice();
      return out;
    }
    return { next, record, summary, _pr: pr };
  }
  function eligible(ctx) {
    if (ctx && ctx.fixed) return 1;
    const st = ctx.state, content = ctx.content;
    const n = KINDS.reduce((a, k) => a + kindEdges(st, content, k, 0, null), 0);
    return n >= 4 ? 1 : 0;
  }
  if (M.plan && M.plan.register) M.plan.register('twins', { role: 'module', title: 'Twins', blurb: 'Tell similar pairs apart: kana, kanji and words that are easy to mix up.', ex: ['twins'], modes: { guided: 1, stories: 1, free: 1 }, minMs: 90000, maxMs: 270000, grace: 30000, eligible, create: createSegment });

  M.twins = { params, DIMS, DIM_TEXT, index, twinsOf, tierPick, isMet, itemOf, idOf, labelOf, glossOf, usable, pair, edgeKey, pickPair, newState, prof, adapt, deadline, wantsInline, inline, stream, keyOf, fixedScope, createSegment, medianRt, OSN };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
