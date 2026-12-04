// Answer options and tiles for choice trials. Distractors for meaning are glosses of words already met (same part
// of speech first, never the target's own set during its first 3 exposures); kana foils include the target's twins.
(function (M) { 'use strict';
  // env: { rng, content, metWords:[word], metKana:[kana] }; o: { exposures, dir:'see'|'hear' }
  // word pairs that read as near-synonyms to a learner (by reading): never in one option set
  const CLASH = [['げんき', 'だいじょうぶ'], ['たのしい', 'おもしろい'], ['わかる', 'しる'], ['みち', 'とおり']];
  const overlap = (a, b) => a.some((g) => b.indexOf(g) >= 0);
  function fromContent(env, list, ok, need, taken) {
    const out = [];
    if (!list.length) return out;
    for (let i = 0; i < 400 && out.length < need; i++) {
      const c = list[env.rng.int(list.length)];
      if (ok(c) && taken.indexOf(c) < 0 && out.indexOf(c) < 0) out.push(c);
    }
    return out;
  }
  function stableSortBy(rng, arr, score) {
    return rng.shuffle(arr).map((x, i) => [x, i]).sort((a, b) => score(b[0]) - score(a[0]) || a[1] - b[1]).map((p) => p[0]);
  }
  // Kana foils with balanced lookalikes: the answer and one of its twins, then other kana each paired with one of
  // their own twins, so every option has the same number of lookalikes in the set ("pick the kana that resembles
  // the most others" stays at chance). No two options share a sound (romaji or recording); kana without a sound of
  // their own (kind 'small') are never options.
  function kanaFoils(env, t, need) {
    const rng = env.rng, all = (env.content.kana || []).filter((c) => c.kind !== 'small');
    const byId = {}; all.forEach((c) => { byId[c.id] = c; });
    const sound = (c) => c.audio || c.romaji;
    const isTwin = (a, b) => (a.twins || []).indexOf(b.id) >= 0 || (b.twins || []).indexOf(a.id) >= 0;
    const chosen = [];
    const fits = (c, partner) => c && c.script === t.script && c.id !== t.id && sound(c) !== sound(t) && c.romaji !== t.romaji &&
      chosen.every((x) => x.id !== c.id && sound(x) !== sound(c) && x.romaji !== c.romaji && (x === partner || !isTwin(x, c))) && (partner === t || !isTwin(t, c));
    const metIds = {}; (env.metKana || []).forEach((c) => { metIds[c.id] = 1; });
    const order = (list) => { const m = list.filter((c) => metIds[c.id]), r = list.filter((c) => !metIds[c.id]); return rng.shuffle(m).concat(rng.shuffle(r)); };
    const twinOf = (c) => order((c.twins || []).map((id) => byId[id]).filter(Boolean)).find((x) => fits(x, c));
    const tw = twinOf(t);
    if (tw && chosen.length < need) chosen.push(tw);
    const pairs = !!tw;
    for (const c of order(all)) {
      if (chosen.length >= need) break;
      if (!fits(c, null) || isTwin(t, c)) continue;
      if (!pairs) { if (chosen.every((x) => !isTwin(x, c))) chosen.push(c); continue; }
      if (need - chosen.length < 2) continue;
      chosen.push(c);
      const ct = twinOf(c);
      if (ct) chosen.push(ct); else chosen.pop();
    }
    if (chosen.length < need) { // not enough balanced material (early on): fill with any distinct-sounding kana of the script
      for (const c of order(all)) { if (chosen.length >= need) break; if (fits(c, c)) chosen.push(c); }
    }
    if (chosen.length < need) { // last resort: any kana with a sound of its own, twins allowed
      const free = (c) => c.script === t.script && c.id !== t.id && sound(c) !== sound(t) && c.romaji !== t.romaji && chosen.every((x) => x.id !== c.id && sound(x) !== sound(c) && x.romaji !== c.romaji);
      for (const c of order(all)) { if (chosen.length >= need) break; if (free(c)) chosen.push(c); }
    }
    return chosen.slice(0, need);
  }
  function choices(env, t, facet, k, o) {
    o = o || {};
    const rng = env.rng, need = Math.max(1, k - 1);
    let ans, ids, texts, foils;
    if (facet === 'kana') {
      const see = o.dir !== 'hear';
      foils = kanaFoils(env, t, need);
      ans = see ? t.romaji : t.ch;
      texts = foils.map((c) => (see ? c.romaji : c.ch));
    } else if (facet === 'form' || facet === 'read') {
      // readings: the answer's kana against other words' readings. Plausible foils (similar length, first kana and letters) are
      // chosen so that no option is central: every option is about as similar to the others as the answer is, so "pick the one
      // most like the rest" does not find it (review I3).
      const ok = (w) => w.id !== t.id && w.kana !== t.kana;
      const sim = (a, b) => (a.length === b.length ? 2 : 0) + (a[0] === b[0] ? 2 : 0) + Array.from(a).filter((c) => b.indexOf(c) >= 0).length * 0.5;
      const sc = (w) => sim(w.kana, t.kana);
      let pool = stableSortBy(rng, env.metWords.filter(ok), sc);
      const seenK = {}; pool = pool.filter((w) => (seenK[w.kana] ? false : (seenK[w.kana] = true)));
      if (pool.length < need + 12) pool = pool.concat(fromContent(env, env.content.words, (w) => ok(w) && !seenK[w.kana] && (seenK[w.kana] = true), need + 12 - pool.length, pool));
      pool = pool.slice(0, Math.max(need + 12, 24));
      const spread = (set) => {
        const all = [t.kana].concat(set.map((w) => w.kana)), c = all.map((a, i) => all.reduce((q, b, j) => q + (i === j ? 0 : sim(a, b)), 0));
        return Math.max.apply(null, c) - Math.min.apply(null, c) + (c.slice(1).every((x) => c[0] > x) ? 3 : 0) + (c.slice(1).every((x) => c[0] < x) ? 1 : 0); // never the sole most central, rarely the sole least
      };
      let best = null, bs = Infinity;
      for (let i = 0; i < 150 && pool.length >= need; i++) {
        const set = rng.shuffle(pool.slice()).slice(0, need), sp = spread(set) + rng.next() * 0.5;
        if (sp < bs) { bs = sp; best = set; }
      }
      foils = best || pool.slice(0, need);
      ans = t.kana; texts = foils.map((w) => w.kana);
    } else {
      // meanings: one foil per semantic set, no foil that reads like the answer or another foil (gloss overlap)
      const own = t.set || null; // same-set words are never offered with the answer, at any exposure (review I6)
      const en = M.match && M.match.normEn ? M.match.normEn : (x) => String(x).toLowerCase();
      const forms = (w) => w.gloss.map(en);
      const tf = forms(t);
      // two glosses clash when equal after normalising, or one starts with the other as whole words ("that" / "that over there")
      const near = (a, b) => a.some((x) => b.some((y) => x === y || x.indexOf(y + ' ') === 0 || y.indexOf(x + ' ') === 0));
      const arguable = (a, b) => CLASH.some((p) => (p[0] === a.kana && p[1] === b.kana) || (p[1] === a.kana && p[0] === b.kana));
      const clash = (w, chosen) => {
        const f = forms(w);
        if (near(f, tf) || arguable(w, t)) return true;
        return chosen.some((c) => (c.set && c.set === w.set) || near(forms(c), f) || arguable(c, w));
      };
      const ok = (w) => w.id !== t.id && !overlap(w.gloss, t.gloss) && !(own && w.set === own);
      // foils of about the answer's recency: the newest word is not the answer by default (review I7)
      const its = (env.state && env.state.items) || {}, mw = env.metWords.slice();
      if (env.state) { const fs = (w) => { const r = its[w.id + '#mean']; return r && r.first ? r.first : 0; }; mw.sort((a, b) => fs(a) - fs(b)); }
      const rank = {}; mw.forEach((w, i) => { rank[w.id] = i; });
      const nW = Math.max(1, mw.length), tr = rank[t.id] != null ? rank[t.id] : nW;
      const keyed = env.metWords.map((w) => [w, (w.pos === t.pos ? 10 : 0) - (Math.abs((rank[w.id] || 0) - tr) / nW + rng.next() * 0.3)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
      const pickFrom = (list) => { for (const w of list) { if (foils.length >= need) break; if (ok(w) && !clash(w, foils)) foils.push(w); } };
      foils = [];
      pickFrom(keyed);
      if (foils.length < need) pickFrom(rng.shuffle((env.content.words || []).slice()));
      ans = t.gloss[0]; texts = foils.map((w) => w.gloss[0]);
    }
    ids = foils.map((f) => f.id);
    const opts = rng.shuffle(texts.map((x, i) => ({ text: x, id: ids[i] })).concat([{ text: ans, id: t.id }]));
    return { options: opts.map((x) => x.text), optionIds: opts.map((x) => x.id), answer: ans, answerIdx: opts.findIndex((x) => x.id === t.id && x.text === ans) };
  }
  // Move the answer away from the previous trial's slot (no "same position" shortcut).
  function avoidSlot(res, lastSlot, rng) {
    const n = res.options.length;
    if (n < 2 || lastSlot == null || res.answerIdx !== lastSlot) return res;
    let j = rng.int(n - 1); if (j >= res.answerIdx) j++;
    const sw = (a) => { const t = a[j]; a[j] = a[res.answerIdx]; a[res.answerIdx] = t; };
    sw(res.options); sw(res.optionIds); res.answerIdx = j;
    return res;
  }
  // Tiles for assembling a reading: its kana units plus distractor units.
  function tiles(env, t) {
    const us = M.teach.units(t.kana, env.content).map((k) => k.ch);
    const extra = us.length > 3 ? 3 : 2, out = us.slice();
    const pool = env.metKana.map((k) => k.ch).filter((c) => us.indexOf(c) < 0);
    const src = pool.length >= extra ? pool : (env.content.kana || []).map((k) => k.ch).filter((c) => us.indexOf(c) < 0 && c.length === 1);
    for (const c of env.rng.shuffle(src)) { if (out.length >= us.length + extra) break; if (out.indexOf(c) < 0) out.push(c); }
    return { tiles: env.rng.shuffle(out), units: us };
  }
  // Grammar choices. mean: the point's name -> its English function; form: the function -> its written form (the name).
  // Foils come from other points, the same kind first and points the player has met before the rest; never the same written
  // form (g:18 と / g:24 と), never the same first word in English ("is, am, are" / "is not …"), and one foil per distinct function.
  const gfirst = (g) => String(g.en || '').toLowerCase().replace(/[^a-z' ]/g, ' ').trim().split(/\s+/)[0];
  const gform = (g) => M.teach.literal(g) || g.name;
  function grammarChoices(env, g, facet, k) {
    const all = (env.content.grammar || []).filter((x) => x.id !== g.id), met = (x) => !!env.state.items[x.id + '#mean'];
    const rank = (x) => -((x.kind === g.kind ? 0 : 1) + (met(x) ? 0 : 2) + (Math.abs((x.stage || 1) - (g.stage || 1)) > 1 ? 1 : 0)); // higher is preferred
    const order = stableSortBy(env.rng, all, rank), foils = [], seenF = {}, seenW = {};
    // particles that can fill one slot with a close meaning (に/へ, に/で, と/や …) never share an option set (review I2)
    const CF = (M.flow && M.flow.CONFLICT) || {}, conf = (a, b) => { const x = gform(a), y = gform(b); return (CF[x] || []).indexOf(y) >= 0 || (CF[y] || []).indexOf(x) >= 0; };
    seenF[gform(g)] = 1; seenW[gfirst(g)] = 1;
    const label = (x) => (facet === 'form' ? x.name : x.en);
    for (const x of order) {
      if (foils.length >= k - 1) break;
      if (seenF[gform(x)] || seenW[gfirst(x)] || conf(x, g) || foils.some((f) => conf(f, x))) continue;
      seenF[gform(x)] = 1; seenW[gfirst(x)] = 1; foils.push(x);
    }
    const s = env.rng.int(foils.length + 1), all2 = foils.slice(0, s).concat([g], foils.slice(s));
    return { options: all2.map(label), optionIds: all2.map((x) => x.id), answer: label(g), answerIdx: s };
  }
  M.options = { choices, avoidSlot, tiles, grammarChoices };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
