// Cues (PLAN §3; O1 Q4, A6–A8, A33, A34): intentions that fire by themselves, and Japanese words that come to mind unbidden.
//   1. Focal in-game cue (inline def 'cues'): one card plants an intention ("when the word you are asked about has the
//      part 日, tap ◇"); it is practised in action for its first 10 cue encounters (a short reminder after a miss or a
//      false alarm), then never announced again. Every evaluable core trial carries cueBtn while the intention lives;
//      trials whose item has the feature carry cue:{id}. Scored: hits, misses, late taps, false alarms, and the monitoring
//      cost (log-RT of cue-free trials with an active intention against trials without one). Practice in action removed
//      the monitoring cost in McDaniel & Scullin 2010 (A6); an if–then plan alone did not.
//   2. Weekly cue planting (screen 'cues'): three everyday cues (opening the fridge, a train door …) linked to Japanese
//      words with one when–then sentence, three matched control words left unplanted (the built-in comparison), and a few
//      cue → word retrievals inserted into the core (≤ 2 a session, 4 per cue a week).
//   3. Pop log (Home panel): one tap when a Japanese word came to mind by itself, optionally which one.
// Records: game['cueI:<n>'] (intention), game['cueRT'] (RTs without an intention), game['cueW:<week>'], game['pop:<id>']. Pure.
(function (M) { 'use strict';
  const DAY = 86400000;
  // Kanji parts with a plain English name (the card shows the part and three of the player's own words with it).
  const COMPS = { '日': 'sun', '口': 'mouth', '木': 'tree', '言': 'speech', '亻': 'person', '人': 'person', '⻌': 'road', '辶': 'road', '艹': 'grass',
    '女': 'woman', '心': 'heart', '忄': 'heart', '土': 'earth', '宀': 'roof', '田': 'field', '門': 'gate', '目': 'eye', '月': 'moon', '糸': 'thread',
    '氵': 'water', '水': 'water', '金': 'metal', '雨': 'rain', '食': 'food', '火': 'fire', '子': 'child', '大': 'big', '白': 'white', '夕': 'evening',
    '刂': 'knife', '彳': 'step', '囗': 'box', '手': 'hand', '扌': 'hand', '貝': 'shell', '車': 'car', '山': 'mountain', '石': 'stone', '米': 'rice', '力': 'power' };
  const MARK = { feat: '゛', en: 'voicing marks', kind: 'mark' };
  const VOICED = /[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポヴ]/;
  // Everyday cues for the weekly planting, each with words that fit it (the first one the player knows is suggested).
  const LIFE = [
    { id: 'fridge', en: 'opening the fridge', when: 'When I open the fridge', words: ['冷蔵庫', '牛乳', '水', '卵', '冷たい'] },
    { id: 'train', en: 'a train door closing', when: 'When a train door closes', words: ['電車', '駅', 'ドア', '乗る'] },
    { id: 'coffee', en: 'a cup of coffee or tea', when: 'When I have coffee or tea', words: ['コーヒー', 'お茶', '飲む', '朝'] },
    { id: 'keys', en: 'picking up your keys', when: 'When I pick up my keys', words: ['鍵', '家', '出る', '行く'] },
    { id: 'teeth', en: 'brushing your teeth', when: 'When I brush my teeth', words: ['歯', '水', '朝', '夜'] },
    { id: 'phone', en: 'unlocking your phone', when: 'When I unlock my phone', words: ['電話', '見る', '時間'] },
    { id: 'shoes', en: 'putting on your shoes', when: 'When I put on my shoes', words: ['靴', '外', '歩く'] },
    { id: 'rain', en: 'seeing rain', when: 'When I see rain', words: ['雨', '傘', '天気'] },
    { id: 'window', en: 'looking out of a window', when: 'When I look out of a window', words: ['窓', '空', '外'] },
    { id: 'mirror', en: 'looking in a mirror', when: 'When I look in a mirror', words: ['顔', '目', '見る'] },
    { id: 'door', en: 'opening a door', when: 'When I open a door', words: ['ドア', '開ける', '入る'] },
    { id: 'meal', en: 'sitting down to eat', when: 'When I sit down to eat', words: ['ご飯', '食べる', 'パン'] }
  ];
  const params = { pracN: 10, minItems: 20, minSessions: 2, minWordsComp: 25, restDays: 3, activeDays: 14, retireAfter: 40,
    share: [[0.08, 0.35], [0.03, 0.08]], examples: 3, rtKeep: 60, faRemindMax: 1, missRemindMax: 3,
    linkPerSession: 2, linkPerCue: 4, linkFrom: 3, plantMinWords: 10, lifePerWeek: 3, remindAfter: 1 };
  const g = (state) => (state.game = state.game || {});

  // ---- features ----
  const kjCache = new WeakMap();
  function kanjiIx(content) { let ix = kjCache.get(content); if (!ix) { ix = {}; for (const k of content.kanji || []) ix[k.ch] = k; kjCache.set(content, ix); } return ix; }
  // Parts of a kanji, three levels down (what the eye sees in it).
  function parts(ch, content, depth) {
    const out = new Set([ch]), k = kanjiIx(content)[ch];
    if (k && (depth || 0) < 3) for (const c of k.comps || []) parts(c, content, (depth || 0) + 1).forEach((x) => out.add(x));
    return out;
  }
  function hasFeat(intent, item, content) {
    if (!intent || !item) return false;
    if (intent.kind === 'mark') return item.ch ? VOICED.test(item.ch) : (!item.kanji || !item.kanji.length) && VOICED.test(item.kana || '');
    for (const ch of Array.from(item.lemma || '')) if (/[一-鿿々]/.test(ch) && parts(ch, content).has(intent.feat)) return true;
    return false;
  }
  // Trials where the item is on screen as the stimulus: word meaning/reading trials and kana shown as the cue.
  function evaluable(t) {
    if (!t || t.fmt === 'study' || !t.item || t.kind === 'grammar') return false;
    if (t.ex === 'recall') return t.facet === 'mean' || t.facet === 'read';
    if (t.ex === 'kana') return t.facet === 'kana' && t.dir === 'see';
    return false;
  }
  // The player's met words (meaning facet) and kana.
  function metItems(state, content) {
    const items = (state && state.items) || {}, words = [], kana = [];
    const byId = {};
    for (const w of content.words || []) byId[w.id] = w;
    for (const k of content.kana || []) byId[k.id] = k;
    for (const key in items) {
      const i = key.lastIndexOf('#'), id = key.slice(0, i), fac = key.slice(i + 1), it = byId[id];
      if (!it) continue;
      if (fac === 'mean') words.push(it); else if (fac === 'kana') kana.push(it);
    }
    return { words, kana };
  }
  // A cue for the next intention: a part found in a share of the player's words inside the level's band, or the
  // voicing marks for players who mostly know kana. → { kind, feat, en, share, examples }
  function chooseFeature(state, content, level, avoid) {
    const met = metItems(state, content), band = params.share[Math.min(level || 0, params.share.length - 1)];
    if (met.words.length >= params.minWordsComp) {
      const cnt = {}, ex = {};
      for (const w of met.words) {
        const seen = new Set();
        for (const ch of Array.from(w.lemma || '')) if (/[一-鿿々]/.test(ch)) parts(ch, content).forEach((p) => seen.add(p));
        seen.forEach((p) => { if (COMPS[p]) { cnt[p] = (cnt[p] || 0) + 1; (ex[p] = ex[p] || []).push(w.lemma); } });
      }
      const list = Object.keys(cnt).filter((p) => (avoid || []).indexOf(p) < 0).map((p) => ({ p, share: cnt[p] / met.words.length }))
        .filter((x) => x.share >= band[0] && x.share <= band[1]).sort((a, b) => b.share - a.share || (a.p < b.p ? -1 : 1));
      if (list.length) { const x = list[0]; return { kind: 'comp', feat: x.p, en: COMPS[x.p], share: x.share, examples: ex[x.p].slice(0, params.examples) }; }
    }
    if ((avoid || []).indexOf(MARK.feat) >= 0) return null;
    const all = met.kana.concat(met.words.filter((w) => !(w.kanji || []).length));
    const hit = all.filter((it) => hasFeat(MARK, it, content));
    const share = all.length ? hit.length / all.length : 0;
    if (hit.length >= 3 && share >= 0.04) return Object.assign({}, MARK, { share, examples: hit.slice(0, params.examples).map((it) => it.ch || it.lemma) });
    return null;
  }

  // ---- intentions ----
  function intents(state) {
    const out = [];
    for (const k in (state && state.game) || {}) if (k.indexOf('cueI:') === 0 && state.game[k]) out.push(state.game[k]);
    return out.sort((a, b) => a.n - b.n);
  }
  function activeIntent(state) { return intents(state).find((x) => x.ph === 'prac' || x.ph === 'silent') || null; }
  function newIntent(state, f, at) {
    const all = intents(state), n = all.length + 1;
    const lvl = all.length && score(all[all.length - 1]).hitRate >= 0.8 ? Math.min((all[all.length - 1].lvl || 0) + 1, params.share.length - 1) : (all.length ? all[all.length - 1].lvl || 0 : 0);
    const r = { n, kind: f.kind, feat: f.feat, en: f.en, lvl, planted: at, ph: 'prac', prac: 0, hits: 0, miss: 0, late: 0, fa: 0, cueN: 0, offN: 0, rtOn: {}, upd: at };
    g(state)['cueI:' + n] = r;
    return r;
  }
  function score(it) {
    const silent = (it.hits || 0) + (it.miss || 0);
    return { cueN: it.cueN || 0, silent, hitRate: silent ? it.hits / silent : null, faRate: it.offN ? (it.fa || 0) / it.offN : null, late: it.late || 0,
      cost: cost(it) };
  }
  function pushRt(map, fmt, rt) { const a = (map[fmt] = map[fmt] || []); a.push(Math.round(Math.log(rt) * 1000) / 1000); if (a.length > params.rtKeep) a.shift(); }
  // Monitoring cost: how much slower cue-free trials are while the intention lives, per answer format, as a ratio.
  function cost(it, base) {
    const off = base || {};
    let num = 0, den = 0;
    for (const fmt in it.rtOn || {}) {
      const on = it.rtOn[fmt], b = off[fmt];
      if (!on || on.length < 5 || !b || b.length < 5) continue;
      const m = (a) => a.reduce((s, x) => s + x, 0) / a.length;
      num += (Math.exp(m(on) - m(b)) - 1) * on.length; den += on.length;
    }
    return den ? Math.round((num / den) * 1000) / 1000 : null;
  }
  function costOf(state, it) { return cost(it, ((state.game || {}).cueRT || {}).off); }
  function canPlant(state, content, now) {
    if (activeIntent(state)) return null;
    if ((state.sessions || []).length < params.minSessions) return null;
    const met = metItems(state, content);
    if (met.words.length + met.kana.length < params.minItems) return null;
    const all = intents(state), last = all[all.length - 1];
    if (last && typeof last.ret === 'number' && now - last.ret < params.restDays * DAY) return null;
    const lvl = last ? (score(last).hitRate >= 0.8 ? Math.min((last.lvl || 0) + 1, params.share.length - 1) : last.lvl || 0) : 0;
    return chooseFeature(state, content, lvl, all.slice(-3).map((x) => x.feat));
  }
  function retireIfDone(it, now) {
    if (it.ph === 'silent' && ((it.hits + it.miss) >= params.retireAfter || now - it.planted >= params.activeDays * DAY)) { it.ph = 'done'; it.ret = now; it.upd = now; }
    if (it.ph === 'prac' && now - it.planted >= params.activeDays * 2 * DAY) { it.ph = 'done'; it.ret = now; it.upd = now; }
  }

  // ---- weekly planting ----
  // weeks run Monday to Sunday (local day 0 of the epoch was a Thursday)
  const weekOf = (now, tz) => Math.floor((M.util.dayIndex(now, tz || 0) + 3) / 7);
  function lemmaIx(content) { const ix = {}; for (const w of content.words || []) { if (!ix[w.lemma]) ix[w.lemma] = w; } return ix; }
  function weekRec(state, now, tz) { return (state.game || {})['cueW:' + weekOf(now, tz)] || null; }
  // The offer for this week (null when planted already or too few words): three cues in a weekly rotation, a suggested
  // known word for each (with two alternatives) and three matched control words.
  function plantOffer(state, content, now, tz) {
    if (weekRec(state, now, tz)) return null;
    const met = metItems(state, content), known = new Set(met.words.map((w) => w.id));
    if (met.words.length < params.plantMinWords) return null;
    const wk = weekOf(now, tz), lx = lemmaIx(content), used = new Set(), out = [];
    const rot = LIFE.map((x, i) => LIFE[(i + wk * params.lifePerWeek) % LIFE.length]);
    const young = met.words.slice().sort((a, b) => ((state.items[b.id + '#mean'] || {}).first || 0) - ((state.items[a.id + '#mean'] || {}).first || 0));
    for (const c of rot) {
      if (out.length >= params.lifePerWeek) break;
      const fit = c.words.map((l) => lx[l]).filter((w) => w && known.has(w.id) && !used.has(w.id));
      const alt = fit.concat(young.filter((w) => !used.has(w.id) && fit.indexOf(w) < 0)).slice(0, 3);
      if (!alt.length) continue;
      used.add(alt[0].id);
      out.push({ c: c.id, en: c.en, when: c.when, words: alt.map((w) => w.id) });
    }
    if (out.length < params.lifePerWeek) return null;
    return { week: wk, cues: out };
  }
  // Matched control words: known words not planted, closest in stability (or teaching rank) to each planted word.
  function controls(state, content, planted) {
    const met = metItems(state, content).words.filter((w) => planted.indexOf(w.id) < 0);
    const S = (id) => { const r = state.items[id + '#mean']; return r && r.fsrs ? r.fsrs.S : 0; };
    const rank = (w) => w.rank || 0, byId = {};
    for (const w of content.words || []) byId[w.id] = w;
    const out = [];
    for (const id of planted) {
      const w = byId[id];
      const best = met.filter((x) => out.indexOf(x.id) < 0).sort((a, b) => Math.abs(S(a.id) - S(id)) - Math.abs(S(b.id) - S(id)) || Math.abs(rank(a) - rank(w)) - Math.abs(rank(b) - rank(w)) || (a.id < b.id ? -1 : 1))[0];
      if (best) out.push(best.id);
    }
    return out;
  }
  function sentence(cue, w) { return cue.when + ', I think of ' + w.lemma + (w.kana && w.kana !== w.lemma ? ' (' + w.kana + ')' : '') + ': “' + (w.gloss || [])[0] + '”.'; }
  // picks = [{ c, w }] (three cues, one word each) → the week's record.
  function plant(state, content, now, tz, picks) {
    const byId = {};
    for (const w of content.words || []) byId[w.id] = w;
    const life = {};
    for (const c of LIFE) life[c.id] = c;
    const cues = picks.filter((p) => life[p.c] && byId[p.w]).map((p) => ({ c: p.c, w: p.w, s: sentence(life[p.c], byId[p.w]), n: 0, ok: 0 }));
    const rec = { week: weekOf(now, tz), at: now, cues, ctrl: controls(state, content, cues.map((x) => x.w)), upd: now };
    g(state)['cueW:' + rec.week] = rec;
    return rec;
  }
  // A cue → word retrieval: the everyday cue and four of the player's words. Foils first from words that fit the same cue
  // (so the link itself has to be recalled, not inferred from the meaning), then the other planted words, then controls.
  function linkTrial(rec, i, content, rng, state) {
    const byId = {}, life = {}, lx = lemmaIx(content);
    for (const w of content.words || []) byId[w.id] = w;
    for (const c of LIFE) life[c.id] = c;
    const cue = rec.cues[i], w = byId[cue.w];
    if (!w || !life[cue.c]) return null;
    const known = (id) => !state || !!(state.items || {})[id + '#mean'];
    const fit = life[cue.c].words.map((l) => lx[l]).filter((x) => x && x.id !== cue.w && known(x.id)).map((x) => x.id);
    const rest = rec.cues.map((x) => x.w).filter((id) => id !== cue.w).concat(rec.ctrl || []);
    const pool = rng.shuffle(fit).concat(rng.shuffle(rest)).filter((id, k, a) => byId[id] && a.indexOf(id) === k && id !== cue.w);
    const ids = rng.shuffle([cue.w].concat(pool.slice(0, 3)));
    return { ex: 'cue', fmt: 'choice' + ids.length, step: 'link', life: cue.c, lifeEn: life[cue.c].en, when: life[cue.c].when, sentence: cue.s, week: rec.week, idx: i,
      options: ids.map((id) => byId[id].lemma), optionIds: ids, answerIdx: ids.indexOf(cue.w), answer: w.lemma, word: cue.w };
  }

  // ---- pop log ----
  function logPop(state, at, wordId, now, tz) {
    const rec = weekRec(state, now || at, tz), planted = !!(rec && wordId && rec.cues.some((c) => c.w === wordId));
    const ctrl = !!(rec && wordId && (rec.ctrl || []).indexOf(wordId) >= 0);
    const id = at.toString(36);
    g(state)['pop:' + id] = { at, w: wordId || null, pl: planted ? 1 : 0, ct: ctrl ? 1 : 0, upd: at };
    return id;
  }
  function pops(state, sinceMs) {
    const out = [];
    for (const k in (state && state.game) || {}) if (k.indexOf('pop:') === 0 && state.game[k] && state.game[k].at >= (sinceMs || 0)) out.push(state.game[k]);
    return out.sort((a, b) => a.at - b.at);
  }
  function popCount(state, sinceMs) { return pops(state, sinceMs).length; }

  // ---- inline def ----
  if (M.plan && M.plan.inline) M.plan.inline('cues', {
    modes: { guided: 1, stories: 1, free: 1 },
    prepare(ctx) {
      if (ctx.fixed) return null;
      const state = ctx.state, now = ctx.now, rng = ctx.rng.fork('cues');
      let it = activeIntent(state);
      if (it) { retireIfDone(it, now); if (it.ph === 'done') it = null; }
      const plantF = it ? null : canPlant(state, ctx.content, now);
      const wk = weekRec(state, now, ctx.tz), links = [];
      if (wk) {
        const order = rng.shuffle(wk.cues.map((c, i) => i).filter((i) => (wk.cues[i].n || 0) < params.linkPerCue)).slice(0, params.linkPerSession);
        order.forEach((i, j) => links.push({ i, at: params.linkFrom + j * (4 + rng.int(6)) + rng.int(4) }));
      }
      return { state, content: ctx.content, rng, now, tz: ctx.tz, it, plantF, planted: false, queue: [], links, wk, faRemind: 0, missRemind: 0, seen: {} };
    },
    insert(st, info) {
      if (st.queue.length) return st.queue.shift();
      if (st.plantF && !st.planted && info.phase !== 'warm' && info.n >= 2) {
        st.planted = true;
        return { ex: 'cue', fmt: 'study', step: 'plant', kind: st.plantF.kind, feat: st.plantF.feat, en: st.plantF.en, examples: st.plantF.examples, skipFeedback: true };
      }
      if (st.links.length && info.n >= st.links[0].at && info.phase !== 'warm') {
        const l = st.links.shift(), t = linkTrial(st.wk, l.i, st.content, st.rng.fork('link' + l.i), st.state);
        if (t) return t;
      }
      return null;
    },
    decorate(trial, st) {
      if (!st.it || !evaluable(trial)) return;
      trial.cueBtn = true; trial.cueAria = 'Cue spotted';
      if (hasFeat(st.it, trial.item, st.content)) trial.cue = { id: st.it.n };
    },
    active(st) { return !!st.it; },
    record(res, trial, st) {
      const state = st.state, at = res.at || st.now;
      if (trial && trial.ex === 'cue') {
        if (trial.step === 'plant') { const f = st.plantF; st.it = newIntent(state, f, at); st.plantF = null; }
        else if (trial.step === 'link' && st.wk) { const c = st.wk.cues[trial.idx]; if (c) { c.n = (c.n || 0) + 1; if (res.correct) c.ok = (c.ok || 0) + 1; st.wk.upd = at; } }
        return null;
      }
      const it = st.it, base = (g(state).cueRT = g(state).cueRT || { off: {}, upd: at });
      if (!evaluable(trial)) return null;
      if (!it || !trial.cueBtn) {
        if (res.correct && res.rtMs > 0) { pushRt(base.off, trial.fmt, res.rtMs); base.upd = at; }
        return null;
      }
      const cue = !!trial.cue, tap = !!res.cueTap;
      if (cue) {
        it.cueN++;
        if (it.ph === 'prac') {
          it.prac++;
          if (!tap && st.missRemind < params.missRemindMax) { st.missRemind++; st.queue.push({ ex: 'cue', fmt: 'study', step: 'remind', why: 'miss', kind: it.kind, feat: it.feat, en: it.en, word: trial.item.lemma || trial.item.ch, skipFeedback: true }); }
          if (it.prac >= params.pracN) it.ph = 'silent';
        } else if (tap) it.hits++; else it.miss++;
        st.seen[trial.id] = { cue: true, tap };
      } else {
        it.offN++;
        if (tap) {
          it.fa++;
          if (it.ph === 'prac' && st.faRemind < params.faRemindMax) { st.faRemind++; st.queue.push({ ex: 'cue', fmt: 'study', step: 'remind', why: 'fa', kind: it.kind, feat: it.feat, en: it.en, word: trial.item.lemma || trial.item.ch, skipFeedback: true }); }
        } else if (res.correct && res.rtMs > 0) pushRt(it.rtOn, trial.fmt, res.rtMs);
        st.seen[trial.id] = { cue: false, tap };
      }
      it.upd = at;
      retireIfDone(it, at);
      if (it.ph === 'done') st.it = null;
      return null;
    },
    // a tap between trials: late for a cue trial that went untapped; otherwise a false alarm
    tap(st, id) {
      const s = st.seen[id], it = st.it || intents(st.state).find((x) => x.ph !== 'done');
      if (!s || s.tap || !it) return;
      s.tap = true;
      if (s.cue) it.late = (it.late || 0) + 1; else it.fa++;
      it.upd = Math.max(it.upd || 0, st.now) + 1; // a change always moves upd forward (merges keep the newest)
    }
  });

  M.cues = { COMPS, MARK, LIFE, params, parts, hasFeat, evaluable, metItems, chooseFeature, intents, activeIntent, newIntent, score, cost, costOf, canPlant, retireIfDone,
    weekOf, weekRec, plantOffer, controls, sentence, plant, linkTrial, logPop, pops, popCount };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
