// The quest board and the memory cards (v1.1; CONTRACTS-3 §4; R7 §3 mechanics 7–8). Pure; extends M.game (load after
// src/engine/game.js).
// Quests: three slots of small goals drawn from what the plan needs now (items ready to come back after a gap, words
// close to coming back by themselves, similar pairs the player mixed up, an unread story, first kana or words for a
// beginner). A quest counts from the moment it appears (acceptedAt; the player picks by swapping, free and at any time).
// Slots never expire. Progress is read from durable records (success rows, state.game.v11.got/tw, story records), never
// from minutes or visits; a finished quest moves to done and its slot refills. Quests pay no points (their parts already
// did); a finished quest strings a lantern in the town.
// Cards: one per word that came back by itself (v11.got), with its word, anchor scene, the day it was met and how many
// scenes it has come back in. Its finish is stable per word (a hash); a recall across 60+ days gives a rare finish.
// Finite, earned only by memory, no duplicates, nothing to buy, never lost.
(function (M) { 'use strict';
  const G = M.game, DAY = 86400000;
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const hash = (s) => (M.util && M.util.hash ? M.util.hash(String(s)) : 0);

  // ---------- cards ----------
  const FINISH = ['paper', 'ink', 'indigo', 'moss', 'tea', 'sky', 'clay'], RARE = ['gold', 'silver', 'pearl'];
  const wordCache = new WeakMap();
  function words(content) {
    let ix = content ? wordCache.get(content) : null;
    if (ix) return ix;
    ix = { w: {}, s: {} };
    for (const w of (content && content.words) || []) ix.w[w.id] = w;
    for (const s of (content && content.sents) || []) ix.s[s.id] = s;
    if (content) wordCache.set(content, ix);
    return ix;
  }
  const finishOf = (id, rare) => (rare ? RARE[hash('rare|' + id) % RARE.length] : FINISH[hash('fin|' + id) % FINISH.length]);
  // cards(state, content) → [{ id, jp, kana, gloss, place, who, met, got, scenes, finish, rare, revealed }], newest first
  function cards(state, content) {
    const v = G.view(state), ix = words(content), items = (state && state.items) || {}, out = [];
    for (const id in v.got) {
      if (!G.isWord(id)) continue;
      const w = ix.w[id] || null, s = w && w.sents ? ix.s[w.sents[0]] : null;
      let met = null; const ctx = {};
      for (const f of ['mean', 'listen', 'form', 'read']) {
        const r = items[id + '#' + f];
        if (!r) continue;
        if (typeof r.first === 'number') met = met == null ? r.first : Math.min(met, r.first);
        (r.ctxOk || []).forEach((c) => { ctx[c] = 1; });
        (r.succ || []).forEach((x) => { if (Array.isArray(x) && x[2]) ctx[x[2]] = 1; });
      }
      const rare = v.rare[id] != null;
      out.push({ id, jp: w ? w.lemma || w.kana : id, kana: w ? w.kana : '', gloss: w && w.gloss ? [].concat(w.gloss).slice(0, 2).join('; ') : '',
        place: s ? s.place || null : null, who: s ? s.who || null : null, met, got: num(v.got[id], 0), scenes: Object.keys(ctx).length,
        finish: finishOf(id, rare), rare, revealed: v.cards.revealed[id] != null });
    }
    out.sort((a, b) => b.got - a.got || (a.id < b.id ? -1 : 1));
    return out;
  }
  // Cards earned since `since` and not yet revealed, newest first (the finale reveals at most `max`).
  function toReveal(state, content, since, max) {
    return cards(state, content).filter((c) => !c.revealed && c.got >= since).slice(0, max == null ? 1 : max);
  }
  function markRevealed(state, ids, now) {
    const v = G.block(state);
    let ch = false;
    (ids || []).forEach((id) => { if (v.cards.revealed[id] == null) { v.cards.revealed[id] = now; ch = true; } });
    if (ch) v.upd = Math.max(num(v.upd, 0), now);
    return ch;
  }

  // ---------- quests ----------
  const KINDS = ['back', 'pair', 'organic', 'story', 'meet'];
  const GAPS = [21, 7, 3, 1];
  // Japanese words and kana only (v2.0 first half): another district's record, or a Word for word passage (facet vb), never
  // counts for a quest; district-aware quests come with M5. key: the record's key when the caller has it.
  const japanese = (k) => typeof k !== 'string' || (M.track && M.track.rowOf ? M.track.rowOf(k) === 'ja' : true);
  const scopeOf = (id, key) => (!japanese(id) || (key != null && !japanese(key)) ? null : G.isWord(id) ? 'words' : G.isKana(id) ? 'kana' : null);
  const noun = (scope, n) => (scope === 'kana' ? 'kana' : n === 1 ? 'word' : 'words');
  const gapText = (g) => (g >= 21 ? 'three weeks' : g >= 7 ? 'a week' : g > 1 ? g + ' days' : 'a day');
  // A quest counts from the moment it appears, and its words say so ("5 more"): a quest offered at the end of a session
  // must not read as if that session's words should have counted (fresh-player run, fix round 3).
  function text(q) {
    const n = q.target;
    if (q.kind === 'back') return 'Bring back ' + n + ' more ' + noun(q.scope, n) + ' after at least ' + gapText(q.gap);
    if (q.kind === 'organic') return n + ' more ' + noun(q.scope, n) + (n === 1 ? ' comes back by itself' : ' come back by themselves');
    if (q.kind === 'pair') return 'Tell apart ' + n + ' more similar ' + (n === 1 ? 'pair' : 'pairs') + ' you mixed up';
    if (q.kind === 'story') return 'Finish a new story';
    if (q.kind === 'meet') return 'Meet ' + n + ' more new ' + noun(q.scope, n);
    return '';
  }
  const WHY = {
    back: 'Recalling after a gap is what makes a memory last.',
    organic: 'A word that comes back by itself is ready for real life.',
    pair: 'Telling similar things apart keeps memories from blurring.',
    story: 'Stories bring your words back in new places.',
    meet: 'New words and kana move into your town.'
  };
  const dueish = (r, now, target) => {
    if (!r.fsrs || !(r.fsrs.S > 0) || !M.fsrs || typeof M.fsrs.R !== 'function') return true;
    return M.fsrs.R(Math.max(0, (now - r.fsrs.last) / DAY), r.fsrs.S) < target + 0.03;
  };
  // needs(state, content, now) → { kind: offer fields } for every kind the plan can serve now
  function needs(state, content, now) {
    const items = (state && state.items) || {}, v = G.view(state), out = {};
    const target = num(state && state.profile && state.profile.settings && state.profile.settings.retention, 0.85);
    const back = { words: {}, kana: {} }, near = { words: {}, kana: {} }, met = { words: {}, kana: {} };
    for (const k in items) {
      const r = items[k], id = G.itemOf(k), sc = scopeOf(id, k);
      if (!r || !sc) continue;
      met[sc][id] = 1;
      if (r.fsrs && typeof r.seen === 'number' && dueish(r, now, target)) {
        const age = (now - r.seen) / DAY;
        for (const g of GAPS) if (age >= g) (back[sc][g] = back[sc][g] || {})[id] = 1;
      }
      const succ = Array.isArray(r.succ) ? r.succ : [];
      if (v.got[id] == null && succ.length >= 2 && !G.organicOf(r, k)) {
        const ctx = new Set(succ.map((s) => s[2]).concat(r.ctxOk || []));
        if (ctx.size >= 2) near[sc][id] = 1;
      }
    }
    const n = (o) => Object.keys(o || {}).length;
    for (const sc of ['words', 'kana']) {
      if (out.back) break;
      for (const g of GAPS) { const c = n(back[sc][g]); if (c >= 3) { out.back = { scope: sc, gap: g, target: Math.min(5, c) }; break; } }
    }
    for (const sc of ['words', 'kana']) { const c = n(near[sc]); if (!out.organic && c >= 2) out.organic = { scope: sc, target: c >= 6 ? 3 : c >= 4 ? 2 : 1 }; }
    const pr = state && state.profile && state.profile.twins, miss = pr && isObj(pr.miss) ? Object.keys(pr.miss).filter((e) => num(pr.miss[e], 0) > 0 && v.tw[e] == null) : [];
    if (miss.length) out.pair = { target: Math.min(3, miss.length) };
    const stories = (content && content.stories) || [], game = (state && state.game) || {};
    const finished = stories.filter((s) => game['story:' + s.id] && game['story:' + s.id].done > 0).length;
    if (stories.length && finished < stories.length && (finished > 0 || n(met.words) >= 40)) out.story = { target: 1 };
    const total = n(met.words) + n(met.kana);
    if (total < 40) out.meet = { scope: n(met.kana) < 46 && (!state.profile || !state.profile.stage) ? 'kana' : 'words', target: 5 };
    return out;
  }
  // progress(state, q) → how many of q.target are done since the quest appeared
  function progress(state, q) {
    const v = G.view(state), from = num(q.acceptedAt, num(q.from, 0)), items = (state && state.items) || {};
    if (q.kind === 'back') {
      const seen = {};
      for (const k in items) {
        const id = G.itemOf(k);
        if (seen[id] || scopeOf(id, k) !== q.scope) continue;
        const succ = (items[k] && items[k].succ) || [];
        if (succ.some((s) => Array.isArray(s) && s[0] >= from && num(s[1], 0) >= q.gap - 0.5)) seen[id] = 1;
      }
      return Object.keys(seen).length;
    }
    if (q.kind === 'organic') { let c = 0; for (const id in v.got) if (scopeOf(id) === q.scope && v.got[id] >= from) c++; return c; }
    if (q.kind === 'pair') { let c = 0; for (const e in v.tw) if (v.tw[e] >= from) c++; return c; }
    if (q.kind === 'story') { let c = 0; const game = (state && state.game) || {}; for (const k in game) if (k.indexOf('story:') === 0 && game[k] && num(game[k].fin, -1) >= from) c++; return c; }
    if (q.kind === 'meet') {
      const seen = {};
      for (const k in items) { const id = G.itemOf(k); if (scopeOf(id, k) === q.scope && items[k] && num(items[k].first, -1) >= from) seen[id] = 1; }
      return Object.keys(seen).length;
    }
    return 0;
  }
  function offer(kind, need, now, i) {
    return Object.assign({ id: kind + '-' + now.toString(36) + (i ? '-' + i : ''), kind, from: now, acceptedAt: now }, need);
  }
  // fill(state, content, now) → the offers added (mutates state.game.v11.quests): empty slots take the kinds the plan
  // needs most that the board does not show yet.
  function fill(state, content, now, avoid) {
    const v = G.block(state), q = v.quests, nd = needs(state, content, now), added = [];
    const have = {}; q.slots.forEach((s) => { have[s.kind] = 1; });
    for (const kind of KINDS) {
      if (q.slots.length >= G.params.slots) break;
      if (have[kind] || !nd[kind] || kind === avoid) continue;
      const o = offer(kind, nd[kind], now, q.slots.length);
      if (q.gone[o.id] != null || q.done.some((d) => d.id === o.id)) continue;
      q.slots.push(o); have[kind] = 1; added.push(o);
    }
    if (added.length) v.upd = Math.max(num(v.upd, 0), now);
    return added;
  }
  // swap(state, content, id, now) → the new offer or null: the slot goes (a tombstone keeps it gone in merges) and a
  // different kind takes its place when the plan has one.
  function swap(state, content, id, now) {
    const v = G.block(state), q = v.quests, i = q.slots.findIndex((s) => s.id === id);
    if (i < 0) return null;
    const old = q.slots.splice(i, 1)[0];
    q.gone[old.id] = now; v.upd = Math.max(num(v.upd, 0), now);
    const add = fill(state, content, now + 1, old.kind);
    return add[0] || null;
  }
  // check(state, content, now) → quests finished now [{ id, kind, text }]; refills their slots.
  function check(state, content, now) {
    const v = G.block(state), q = v.quests, done = [];
    q.slots = q.slots.filter((s) => {
      if (progress(state, s) < s.target) return true;
      q.done.push({ id: s.id, kind: s.kind, at: now }); q.gone[s.id] = now;
      done.push({ id: s.id, kind: s.kind, text: text(s) });
      return false;
    });
    if (q.done.length > G.params.doneKeep) q.done.splice(0, q.done.length - G.params.doneKeep);
    if (done.length) v.upd = Math.max(num(v.upd, 0), now);
    fill(state, content, now);
    return done;
  }
  // list(state) → the slots with text and progress (read only)
  function list(state) {
    const v = G.view(state);
    return v.quests.slots.map((s) => { const have = Math.min(s.target, progress(state, s)); return Object.assign({}, s, { text: text(s), why: WHY[s.kind] || '', have, pct: s.target ? have / s.target : 0 }); });
  }
  const doneCount = (state) => G.view(state).quests.done.length;

  G.cards = { FINISH, RARE, finishOf, list: cards, toReveal, markRevealed };
  G.quests = { KINDS, GAPS, text, WHY, needs, progress, fill, swap, check, list, doneCount };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
