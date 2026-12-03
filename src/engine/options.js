// Answer options and tiles for choice trials. Distractors for meaning are glosses of words already met (same part
// of speech first, never the target's own set during its first 3 exposures); kana foils include the target's twins.
(function (M) { 'use strict';
  // env: { rng, content, metWords:[word], metKana:[kana] }; o: { exposures, dir:'see'|'hear' }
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
  function choices(env, t, facet, k, o) {
    o = o || {};
    const rng = env.rng, need = Math.max(1, k - 1);
    let ans, ids, texts, foils;
    if (facet === 'kana') {
      const see = o.dir !== 'hear';
      const same = (c) => c.script === t.script && c.id !== t.id && c.romaji !== t.romaji;
      let pool = env.metKana.filter(same);
      const twins = pool.filter((c) => (t.twins || []).indexOf(c.id) >= 0);
      pool = twins.concat(stableSortBy(rng, pool.filter((c) => twins.indexOf(c) < 0), () => 0));
      foils = pool.slice(0, need);
      if (foils.length < need) foils = foils.concat(fromContent(env, env.content.kana, same, need - foils.length, foils));
      ans = see ? t.romaji : t.ch;
      texts = foils.map((c) => (see ? c.romaji : c.ch));
    } else if (facet === 'form') {
      const ok = (w) => w.id !== t.id && w.kana !== t.kana;
      const sc = (w) => (w.kana.length === t.kana.length ? 2 : 0) + (w.kana[0] === t.kana[0] ? 2 : 0) + Array.from(w.kana).filter((c) => t.kana.indexOf(c) >= 0).length * 0.5;
      foils = stableSortBy(rng, env.metWords.filter(ok), sc).slice(0, need);
      if (foils.length < need) foils = foils.concat(fromContent(env, env.content.words, ok, need - foils.length, foils));
      ans = t.kana; texts = foils.map((w) => w.kana);
    } else {
      const own = (o.exposures || 0) < 3 ? t.set : null;
      const ok = (w) => w.id !== t.id && !overlap(w.gloss, t.gloss) && !(own && w.set === own);
      foils = stableSortBy(rng, env.metWords.filter(ok), (w) => (w.pos === t.pos ? 1 : 0));
      const seen = {}; foils = foils.filter((w) => (seen[w.gloss[0]] ? false : (seen[w.gloss[0]] = true))).slice(0, need);
      if (foils.length < need) foils = foils.concat(fromContent(env, env.content.words, ok, need - foils.length, foils));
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
  M.options = { choices, avoidSlot, tiles };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
