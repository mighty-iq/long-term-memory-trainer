// Builds one trial spec (format, context, options, answer) for an item-facet. Used by session.js.
// Extra trial fields beyond CONTRACTS section 3: itemId, kind ('kana'|'word'), dir ('see'|'hear' for kana),
// prompt:{show}, optionIds, tiles, check:{kind,target,opts} (feed to M.match.check), early (early check), retest, skill.
(function (M) { 'use strict';
  const isGrammar = (item) => !!item && String(item.id).indexOf('g:') === 0;
  const skillKey = (facet, item) => (facet === 'kana' ? 'kana:' + item.script : facet + (isGrammar(item) ? ':grammar' : ':word'));
  function ladderFor(state, facet, item) {
    const pr = state.profile = state.profile || {};
    pr.ladder = pr.ladder || {};
    const k = skillKey(facet, item);
    if (!pr.ladder[k]) {
      pr.ladder[k] = M.ladder.make(facet, 0);
      if (isGrammar(item)) pr.ladder[k].fmts = ['choice2', 'choice4']; // grammar points are recognised, not typed: two and four options
    }
    return { lad: pr.ladder[k], skill: k };
  }
  // Grammar: an example sentence for the point, rotating through the examples (the scene shift for grammar) and, for the first
  // meeting, the one whose words the player knows best. Returns { sent, ctx }.
  function grammarCtx(env, g, rec, study) {
    const byId = M.contexts.index(env.content), get = (id) => byId[id];
    const list = (g.examples || []).map(get).filter(Boolean);
    if (!list.length) return { sent: null, ctx: { id: 'g|-', sid: M.util.shortId('g|-'), font: 'gothic', voice: { rate: 1, hi: false } } };
    const known = new Set((env.metWords || []).map((w) => w.id));
    const score = (x) => (x.words || []).filter((w) => known.has(w)).length - 0.5 * (x.words || []).filter((w) => !known.has(w)).length;
    const seen = ((rec && rec.ctx) || []).map(M.util.shortId), cid = (x) => 'g|' + x.id;
    let pool = list.filter((x) => seen.indexOf(M.util.shortId(cid(x))) < 0);
    if (!pool.length) pool = list.slice();
    pool = pool.slice().sort((a, b) => score(b) - score(a));
    const sent = study ? pool[0] : pool[Math.min(pool.length - 1, env.rng.int(Math.min(3, pool.length)))];
    const id = cid(sent);
    return { sent, ctx: { id, sid: M.util.shortId(id), sent: sent.id, font: 'gothic', voice: { rate: 1, hi: false }, place: sent.place || null, who: sent.who || null } };
  }
  function buildGrammar(env, sp, p, g) {
    const rec = env.state.items[sp.key];
    const base = { phase: sp.phase, key: sp.key, itemId: p.itemId, item: g, facet: p.facet, kind: 'grammar', isNew: !!sp.study };
    if (sp.early) base.early = true;
    if (sp.retest) base.retest = true;
    const { lad, skill } = ladderFor(env.state, p.facet, g);
    base.skill = skill;
    if (sp.study) {
      const gc = grammarCtx(env, g, rec, true);
      return { trial: Object.assign(base, { ex: 'meet', fmt: 'study', ctx: gc.ctx, sentId: gc.sent && gc.sent.id, answer: g.en, prompt: { show: 'grammar' } }), used: null, skill };
    }
    let used = M.ladder.pick(lad, env.rng), fmt = used.fmt;
    if (sp.easy) { fmt = lad.fmts[Math.max(0, lad.fmt - 1)]; used = { frontier: false }; }
    const gc = grammarCtx(env, g, rec, false);
    const t = Object.assign(base, { ex: 'recall', fmt, ctx: gc.ctx, sentId: gc.sent && gc.sent.id, dist: used.ctxDist || 0 });
    t.prompt = { show: p.facet === 'mean' ? 'grammar-sent' : 'grammar-en' };
    const res = M.options.avoidSlot(M.options.grammarChoices(env, g, p.facet, M.ladder.nOptions(fmt) || 4), env.lastSlot, env.rng);
    Object.assign(t, { options: res.options, optionIds: res.optionIds, answer: res.answer, answerIdx: res.answerIdx });
    return { trial: t, used, skill };
  }
  // env: { state, content, rng, metWords, metKana, lastSlot }; sp: { key, phase, study, easy, minDist, retest, early }
  function build(env, sp) {
    const F = M.facets, p = F.parse(sp.key), ix = M.teach.index(env.content);
    const item = ix.byId[p.itemId];
    if (isGrammar(item)) return buildGrammar(env, sp, p, item);
    const rec = env.state.items[sp.key];
    const base = { phase: sp.phase, key: sp.key, itemId: p.itemId, item, facet: p.facet, kind: p.facet === 'kana' ? 'kana' : 'word', isNew: !!sp.study };
    if (sp.pcheck) base.pcheck = true;
    if (sp.early) base.early = true;
    if (sp.retest) base.retest = true;
    const { lad, skill } = ladderFor(env.state, p.facet, item);
    base.skill = skill;
    if (sp.study) {
      const ctx = M.contexts.pick({ ctx: [] }, env.content, env.rng, 0, p.itemId);
      const t = Object.assign(base, { ex: p.facet === 'kana' ? 'kana' : 'meet', fmt: 'study', ctx, answer: p.facet === 'kana' ? item.romaji : item.gloss[0], prompt: { show: p.facet === 'kana' ? 'kana' : 'jp' } });
      return { trial: t, used: null, skill };
    }
    let used = M.ladder.pick(lad, env.rng), fmt = used.fmt, dist = used.ctxDist;
    if (sp.easy) { fmt = lad.fmts[Math.max(0, lad.fmt - 1)]; dist = 0; used = { frontier: false }; }
    dist = Math.max(dist, sp.minDist || 0);
    const exposures = rec && rec.actr ? rec.actr.enc.length : 0;
    const ctx = M.contexts.pick(rec || { ctx: [] }, env.content, env.rng, dist, p.itemId);
    const t = Object.assign(base, { ex: p.facet === 'kana' ? 'kana' : 'recall', fmt, ctx, dist });
    let dir = 'see';
    if (p.facet === 'kana' && fmt.indexOf('choice') === 0 && exposures >= 1 && env.rng.next() < 0.5) dir = 'hear';
    if (p.facet === 'kana') t.dir = dir;
    t.prompt = { show: p.facet === 'kana' ? (dir === 'hear' ? 'audio' : 'kana') : p.facet === 'mean' ? 'jp' : p.facet === 'form' ? 'en' : p.facet === 'listen' ? 'audio' : 'jp' };
    const k = M.ladder.nOptions(fmt);
    if (k) {
      const res = M.options.avoidSlot(M.options.choices(env, item, p.facet, k, { exposures, dir }), env.lastSlot, env.rng);
      Object.assign(t, { options: res.options, optionIds: res.optionIds, answer: res.answer, answerIdx: res.answerIdx });
    } else if (fmt === 'tiles') {
      const tl = M.options.tiles(env, item);
      Object.assign(t, { tiles: tl.tiles, answer: item.kana });
    } else {
      t.answer = p.facet === 'kana' ? item.romaji : p.facet === 'mean' ? item.gloss[0] : item.kana;
    }
    if (p.facet === 'mean') t.check = { kind: 'meaning', target: { gloss: item.gloss, syn: item.syn || [] } };
    else if (p.facet === 'kana') t.check = { kind: 'kana', target: item.ch, opts: { label: item.romaji } };
    else t.check = { kind: 'kana', target: { kana: item.kana, lemma: item.lemma } };
    // Twins (CONTRACTS-2 §3): 20-30% of eligible recognition trials become a two-way lookalike discrimination for the same key.
    // The ladder and Elo read the trial as choice2; it never counts as a step on the format ladder (frontier false).
    if (!sp.early && !sp.easy && !sp.retest && M.twins) {
      const f = M.twins.inline(env, item, p.facet, fmt, exposures);
      if (f) { Object.assign(t, f); delete t.dir; delete t.tiles; return { trial: t, used: { frontier: false }, skill }; }
    }
    return { trial: t, used, skill };
  }
  M.trials = { build, skillKey, ladderFor };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
