// Word for word, v2.1: which lines come next (PLAN-v2.1 §3.1, §3.6; CONTRACTS-6 §2). Two candidates from different fields,
// never met, at the player's size, unlike every line that is out and unlike each other; now and then one that is clearly
// heavier. Fields he picked, one line in five from elsewhere; Town life while his line is short or when he picked it.
// Pieces give one line a round, Japanese lines come from words he has met. Pure: the caller brings time and randomness.
(function (M) { 'use strict';
  const W = () => M.wfw, K = () => M.wfwPacks;
  const params = { span: 1.5, wide: [3, 5, 8, 99], heavy: [3, 6], elsewhere: 0.2, townBelow: 10, jaMin: 80, jaOther: 0.2, reach: 3, pieceAfter: 6, pieceReh: 3, recite: 4 };
  const items = (state) => (state && state.items) || {};
  const unmet = (state, p) => !items(state)[p.id + '#vb'];

  // ---------- Japanese: words the player has met ----------
  function knownWords(state) { return M.wfwSeg && M.wfwSeg.knownWords ? M.wfwSeg.knownWords(state) : new Set(); }
  const langsOn = (state, set, known) => ['en', 'ja'].filter((l) => (l === 'en' ? set.langs.en : set.langs.ja == null ? known.size >= params.jaMin : set.langs.ja));
  // The words of a Japanese line he has not met: [[word, meaning], …] for the gloss before the look, or null when there
  // are too many (at most one in five of the line's words). A pack line explains some words itself: that meaning wins, and
  // such a word does not count. For the others the first three meanings, since the first alone is often the wrong one here.
  function jaGloss(p, content, known) {
    const byId = M.teach && M.teach.index ? M.teach.index(content).byId : null, own = (p.gloss || []).map((g) => [g[0], g[1]]);
    // (揚げる explained by the row and linked to 上げる in the word list: the same word family by ear, not in this line)
    const twin = (x) => !!x && x.length > 1 && (p.text || '').indexOf(x[0]) < 0 && own.some((g) => g[0].length === x.length && g[0].slice(1) === x.slice(1));
    const word = (id) => (byId ? byId[id] : (content.words || []).find((y) => y.id === id)) || null, told = (x) => !!x && own.some((g) => g[0] === x || (g[0].indexOf(x) >= 0 && (x.length > 1 || /[\u4e00-\u9fff]/.test(x))));
    const no = (p.words || []).filter((x) => !known.has(x)).map(word).filter((x) => x && !told(x.lemma) && !told(x.kana) && !twin(x.lemma)), n = no.length + (p.fresh || []).filter((x) => !told(x)).length;
    if (p.pack === 'jsent') { if (!(p.words || []).length || no.length / p.words.length > W().params.jaUnknownMax) return null; } else if (n / Math.max(1, p.toks.length) > params.jaOther) return null;
    return own.concat(no.filter((x) => x.gloss && x.gloss.length).map((x) => [x.lemma || x.kana, x.gloss.slice(0, 3).join(', ')]));
  }

  // ---------- the lines that could come ----------
  // Unmet lines of a language: { all, picked: his fields only }. aim: the size looked for (Town life while it is short)
  function pool(state, content, lang, set, aim, known) {
    const ix = W().index(content), pick = set.fields[lang], all = [], picked = [];
    for (const id in ix.packs) {
      const mine = pick.indexOf(id) >= 0;
      if (ix.packs[id].lang !== lang || (id === 'town' && !mine && aim >= params.townBelow)) continue;
      if (lang === 'ja' && id === 'jsent' && !known.size) continue;
      const last = id === 'jsent' ? null : W().sampleOf(ix.packs[id]);
      for (const p of ix.packs[id].lines) {
        if (!unmet(state, p)) continue;
        if (lang === 'ja' && ((p.level === 'read' && !mine) || p.chunks.length < 3 || !jaGloss(p, content, known))) continue; // the classics only when he picked them
        all.push(p === last ? Object.assign(Object.create(p), { _late: true, _p: p }) : p);
        if (mine) picked.push(all[all.length - 1]);
      }
    }
    return { all, picked: pick.length ? picked : all };
  }
  const real = (p) => (p && p._p) || p;
  // One line of `list` with a size within [lo, hi], unlike every line of `away`, from a field not in `not`: a field at
  // random first, then a line of it (so that small and large fields come equally often)
  function draw(list, lo, hi, away, not, rng) {
    const ok = list.filter((p) => p.size >= lo && p.size <= hi && !(not && not.has(p.pack)) && !away.some((q) => K().alike(q, p)));
    if (!ok.length) return null;
    const best = ok.filter((p) => !p._late), use = best.length ? best : ok, fields = Array.from(new Set(use.map((p) => p.pack))).sort();
    const f = fields[rng.int(fields.length)], l = use.filter((p) => p.pack === f);
    return real(l[rng.int(l.length)]);
  }
  // pair(state, content, { lang, aim, L, away, set, known, rng, heavy, one, skip, not }) → { a, b, heavy } (a null: nothing left)
  //  away: passages that must stay unlike; heavy: b is 3 to 6 above his size L; one: only a; skip(p): lines to leave out now;
  //  not: fields to avoid if others have something; want(p): lines to take as long as there are any (those with a clip)
  function pair(state, content, o) {
    if (o.want) { const x = pair(state, content, Object.assign({}, o, { want: null, town: true, skip: (p) => !o.want(p) || (o.skip && o.skip(p)) })); if (x.a) return x; }
    const P = pool(state, content, o.lang, o.set, o.town ? 0 : o.aim, o.known), rng = o.rng, keep = (l) => (o.skip ? l.filter((p) => !o.skip(real(p))) : l);
    const his = keep(P.picked), all = keep(P.all), elsewhere = his.length !== all.length && rng.next() < params.elsewhere ? all.filter((p) => his.indexOf(p) < 0) : null;
    // his fields at his size, then a little wider, then every field, then wider still; never far above him
    const near = (not, away) => {
      const at = (l, d) => (l && l.length ? draw(l, o.aim - d, o.aim + Math.min(d, params.wide[0]), away, not, rng) : null);
      const tries = [[elsewhere, params.span], [his, params.span], [his, params.wide[0]], [all, params.span]].concat(params.wide.map((d) => [all, d]));
      for (let i = 0; i < tries.length; i++) { const p = at(tries[i][0], tries[i][1]); if (p) return p; }
      return null;
    };
    // the last ones: the shortest lines that are left above him
    const least = (away) => { const l = all.map((p) => p.size).sort((x, y) => x - y); for (const s of new Set(l)) { const p = draw(all, s, s + 1, away, null, rng); if (p) return p; } return null; };
    const a = (o.not && o.not.size && near(o.not, o.away || [])) || near(null, o.away || []) || least(o.away || []);
    if (!a || o.one) return { a, b: null, heavy: false };
    const away = (o.away || []).concat([a]), not = new Set([a.pack]);
    let b = null, heavy = false;
    if (o.heavy) { b = draw(his, o.L + params.heavy[0], o.L + params.heavy[1], away, not, rng) || draw(all, o.L + params.heavy[0], o.L + params.heavy[1], away, not, rng); heavy = !!b; }
    if (!b) b = near(not, away) || near(null, away);
    if (b && !heavy && b.size > o.L + params.heavy[0]) heavy = true;
    return { a, b, heavy };
  }
  // His fields with nothing left within reach of his size
  function usedFields(state, content, lang, set, L) {
    const ix = W().index(content);
    return set.fields[lang].filter((id) => ix.packs[id] && id !== 'jsent' && !ix.packs[id].lines.some((p) => unmet(state, p) && p.size <= L + params.reach));
  }

  // ---------- Pieces ----------
  // The next line of the Piece in progress ({ p, mine: he started it himself }): the line before it was met on an earlier day and told back at least once.
  // A new Piece starts by itself once enough lines were met (the next one in order).
  function pieceLine(state, content, w, now, tz) {
    const ix = W().index(content), it = items(state), mine = (pc) => w.pieces[pc.id].mine || 0;
    for (const pc of ix.pieces.filter((x) => w.pieces[x.id] && !w.pieces[x.id].done).sort((a, b) => mine(b) - mine(a))) {
      const k = pc.lines.findIndex((l) => !it[l.id + '#vb']);
      if (k < 0) continue;
      const before = k > 0 ? it[pc.lines[k - 1].id + '#vb'] : null;
      if (before && (W().dayNo(before.first, tz) >= W().dayNo(now, tz) || (W().stOf(before) < 1 && !(before.h || []).length))) return null;
      return { p: pc.lines[k], mine: !!mine(pc) };
    }
    if (w.reh < params.pieceReh || W().records(state).length < params.pieceAfter) return null;
    const nx = ix.pieces.find((x) => !w.pieces[x.id]);
    if (!nx) return null;
    w.pieces[nx.id] = { at: now }; w.upd = Math.max(w.upd || 0, now);
    return { p: nx.lines[0], mine: false };
  }
  // A part of a Piece to say in one go: every line of it has come back after three days or more
  function pieceRecital(state, content, w) {
    const ix = W().index(content), it = items(state);
    for (const pc of ix.pieces) {
      if (!w.pieces[pc.id] || w.pieces[pc.id].done) continue;
      for (const r of pc.recite) {
        if (it[r.id + '#vb']) continue;
        const ok = pc.lines.slice(r.piece.from, r.piece.to).every((l) => { const x = it[l.id + '#vb']; return x && (W().isV20(x) ? x.cue >= 3 && x.vb && x.vb.reps >= 2 : x.st >= params.recite); });
        if (ok) return r;
      }
    }
    return null;
  }
  M.wfwPick = { params, knownWords, langsOn, jaGloss, pool, pair, usedFields, pieceLine, pieceRecital };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
