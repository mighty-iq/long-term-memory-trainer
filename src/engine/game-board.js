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
// v2.0 districts (CONTRACTS-5 §4 g2): quests come from every followed district with the same five kinds (the save's
// merge keeps one quest per kind): Word for word ('lines': tell lines back after a gap, lines known cold, new lines)
// and the Shelf ('ideas': recall ideas after a gap, ideas that come back by themselves, new ideas). A quest of a resting
// district stays on the board (it never expires) and says so. Cards: a line card per passage known cold, a Piece card
// per Piece known by heart (always the gold finish), an idea card per Shelf idea that came back by itself (its text only
// on this device, through o.ideaText). The finale's reveal stays a word card (toReveal); the other cards are revealed
// on the Town tab and in the results moments.
// v2.1 (PLAN-v2.1 §7): Word for word's quests are its rehearsal's: carry two lines to the last call, every hard word in one
// line, open cold (the line taken along), and lines known cold. They have kinds of their own; "tell back" and "learn" quests
// of v2.0 that are still on a board count as before. A line's card says its field, its weight and its best distance.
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
  // v2: a passage's text (Word for word's own lookup, guarded) and a Piece's facts
  function passageOf(content, id) { try { return M.wfw && typeof M.wfw.passage === 'function' ? M.wfw.passage(content, id) : null; } catch (e) { return null; } }
  function pieceOf(content, id) { try { const ix = M.wfw && M.wfw.index ? M.wfw.index(content) : null; return ix && ix.pieces ? ix.pieces.find((p) => p.id === id) || null : null; } catch (e) { return null; } }
  // cards(state, content, o) → [{ id, kind: 'word'|'line'|'piece'|'idea', track, jp, kana, gloss, place, who, met, got,
  // scenes, finish, rare, revealed, … }], newest first. o.ideaText(docId, ideaId) → the idea's text on this device or null.
  function cards(state, content, o) {
    o = o || {};
    const v = G.view(state), ix = words(content), items = (state && state.items) || {}, out = [];
    const docs = (state && state.mat && state.mat.docs) || {}, matRec = {};
    for (const k in items) if (k.indexOf('mat/') === 0) { const i = k.lastIndexOf('#'); if (i > 0 && !matRec[k.slice(0, i)]) matRec[k.slice(0, i)] = items[k]; }
    for (const id in v.got) {
      const base = { id, got: num(v.got[id], 0), revealed: v.cards.revealed[id] != null };
      if (G.isVb(id) && G.rowOf(id) !== 'mat') {
        // a passage known cold: its line, the listeners it was told to cold, the day it was met
        const r = items[id] || {}, pid = id.slice(0, -3), p = passageOf(content, pid), lst = {};
        (r.cold || []).forEach((c) => { if (Array.isArray(c) && c[1]) lst[String(c[1]).split(':')[0]] = 1; });
        const best = M.wfw && M.wfw.bestOf ? M.wfw.bestOf(r, 0) : 0;
        out.push(Object.assign(base, { kind: 'line', track: 'wfw', field: p ? p.pack || null : null, marks: p ? p.marks || null : null, best: best >= 3 ? best : null, text: p ? p.text : '', lang: p ? p.lang : 'en', piece: p && p.piece ? p.piece.id : null,
          met: typeof r.first === 'number' ? r.first : null, scenes: Object.keys(lst).length, finish: finishOf(id, false), rare: false }));
        continue;
      }
      if (id.indexOf('wfw/piece:') === 0) {
        const pc = pieceOf(content, id.slice(10)), pr = state && state.profile && state.profile.wfw && state.profile.wfw.pieces ? state.profile.wfw.pieces[id.slice(10)] : null;
        out.push(Object.assign(base, { kind: 'piece', track: 'wfw', title: pc ? pc.title : '', by: pc ? pc.by || '' : '', lines: pc && pc.lines ? pc.lines.length : 0,
          met: pr && typeof pr.at === 'number' ? pr.at : null, scenes: 0, finish: 'gold', rare: true }));
        continue;
      }
      if (G.rowOf(id) === 'mat') {
        // an idea of the Shelf (one learned word for word comes as '<item>#vb', known cold)
        const m = /^mat\/([^.#/]+)\.([^.#/]+)(#vb)?$/.exec(id);
        if (!m) continue;
        const r = (m[3] ? items[id] : matRec[id]) || {}, d = docs[m[1]];
        let text = null; try { text = o.ideaText ? o.ideaText(m[1], m[2]) : null; } catch (e) { text = null; }
        const forms = {}; (r.succ || []).forEach((s) => { if (Array.isArray(s) && s[2]) forms[String(s[2]).replace('*', '')] = 1; });
        out.push(Object.assign(base, { kind: 'idea', track: 'mat', doc: m[1], exact: !!m[3], title: d ? d.title || '' : '', gone: !d, text: typeof text === 'string' ? text : null,
          met: typeof r.first === 'number' ? r.first : null, scenes: Object.keys(forms).length, finish: finishOf(id, false), rare: false }));
        continue;
      }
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
      out.push(Object.assign(base, { kind: 'word', track: 'ja', jp: w ? w.lemma || w.kana : id, kana: w ? w.kana : '', gloss: w && w.gloss ? [].concat(w.gloss).slice(0, 2).join('; ') : '',
        place: s ? s.place || null : null, who: s ? s.who || null : null, met, scenes: Object.keys(ctx).length, finish: finishOf(id, rare), rare }));
    }
    out.sort((a, b) => b.got - a.got || (a.id < b.id ? -1 : 1));
    return out;
  }
  // Word cards earned since `since` and not yet revealed, newest first (the finale reveals at most `max`; other kinds
  // are revealed on the Town tab and in the results moments).
  function toReveal(state, content, since, max) {
    return cards(state, content).filter((c) => c.kind === 'word' && !c.revealed && c.got >= since).slice(0, max == null ? 1 : max);
  }
  function markRevealed(state, ids, now) {
    const v = G.block(state);
    let ch = false;
    (ids || []).forEach((id) => { if (v.cards.revealed[id] == null) { v.cards.revealed[id] = now; ch = true; } });
    if (ch) v.upd = Math.max(num(v.upd, 0), now);
    return ch;
  }

  // ---------- quests ----------
  const KINDS = ['back', 'pair', 'organic', 'story', 'open', 'carry', 'hard', 'meet'];
  const GAPS = [21, 7, 3, 1];
  // Japanese words and kana only (v2.0 first half): another district's record, or a Word for word passage (facet vb), never
  // counts for a quest; district-aware quests come with M5. key: the record's key when the caller has it.
  const japanese = (k) => typeof k !== 'string' || (M.track && M.track.rowOf ? M.track.rowOf(k) === 'ja' : true);
  const scopeOf = (id, key) => (!japanese(id) || (key != null && !japanese(key)) ? null : G.isWord(id) ? 'words' : G.isKana(id) ? 'kana' : null);
  const noun = (scope, n) => (scope === 'kana' ? 'kana' : scope === 'lines' ? (n === 1 ? 'line' : 'lines') : scope === 'ideas' ? (n === 1 ? 'idea' : 'ideas') : n === 1 ? 'word' : 'words');
  const gapText = (g) => (g >= 21 ? 'three weeks' : g >= 7 ? 'a week' : g > 1 ? g + ' days' : 'a day');
  // v2: the district a quest belongs to (by its scope)
  const TRACK_OF = { words: 'ja', kana: 'ja', lines: 'wfw', ideas: 'mat' };
  const trackOf = (q) => (q && q.scope && TRACK_OF[q.scope]) || 'ja';
  // A quest counts from the moment it appears, and its words say so ("5 more"): a quest offered at the end of a session
  // must not read as if that session's words should have counted (fresh-player run, fix round 3).
  function text(q) {
    const n = q.target;
    if (q.scope === 'lines') {
      if (q.kind === 'carry') return 'Carry ' + n + ' more ' + noun('lines', n) + ' to the last call';
      if (q.kind === 'hard') return 'Get every hard word right in one line';
      if (q.kind === 'open') return 'Take a line along, and open your next visit with it';
      if (q.kind === 'back') return 'Tell back ' + n + ' more ' + noun('lines', n) + ' exactly after at least ' + gapText(q.gap);
      if (q.kind === 'organic') return n + ' more ' + noun('lines', n) + ' known cold';
      if (q.kind === 'meet') return 'Learn ' + n + ' more new ' + noun('lines', n) + ' word for word';
    }
    if (q.scope === 'ideas') {
      if (q.kind === 'back') return 'Recall ' + n + ' more ' + noun('ideas', n) + ' from your texts after at least ' + gapText(q.gap);
      if (q.kind === 'organic') return n + ' more ' + noun('ideas', n) + (n === 1 ? ' comes back by itself' : ' come back by themselves');
      if (q.kind === 'meet') return 'Meet ' + n + ' more new ' + noun('ideas', n) + ' on your shelf';
    }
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
  const WHY_D = {
    lines: { carry: 'The last call comes after the longest wait of the round.', hard: 'Hard words are the ones a reader could not guess: they show what you really kept.', open: 'The first thing you are asked, with no warm-up: it shows what stayed.', back: 'Telling a line back after a gap is what keeps the exact words.', organic: 'Known cold: you can say it exactly a week later, without a cue.', meet: 'New lines move into your Recital Hall.' },
    ideas: { back: 'Recalling an idea after a gap is what makes it last.', organic: 'An idea that comes back by itself is ready for new questions.', meet: 'New ideas move into your workshop.' }
  };
  const whyOf = (q) => (WHY_D[q.scope] && WHY_D[q.scope][q.kind]) || WHY[q.kind] || '';
  // v2: a Word for word attempt that counts as telling a line back (h rows: [at, share %, mode, cue, ctx, flags, step])
  const toldBack = (h) => Array.isArray(h) && h[1] === 100 && !(h[5] & 15) && !HELD_STEP[h[6]] && (h[2] === 'letters' || (h[2] === 'type' && num(h[3], 0) >= 3));
  const HARD_MIN = 2;
  const HELD_STEP = { held: 1, held7: 1, held7spot: 1 };
  const isLine = (k) => typeof k === 'string' && k.slice(-3) === '#vb';
  const isIdea = (k) => typeof k === 'string' && k.indexOf('mat/') === 0;
  // The districts' offers for one kind each (followed districts only), from their records.
  function districtNeeds(state, now) {
    const items = (state && state.items) || {}, v = G.view(state), out = { wfw: {}, mat: {} };
    const fol = M.track && M.track.followed ? M.track.followed(state) : ['ja'];
    if (fol.indexOf('wfw') >= 0) {
      let cold = 0, met = 0, told = 0;
      for (const k in items) {
        const r = items[k];
        if (!isLine(k) || !r || (r.ho && !r.ho.done) || G.rowOf(k) !== 'wfw') continue;
        met++;
        if (typeof r.st === 'number' && Array.isArray(r.h) && r.h.length) told++;
        if (!r.known && (Array.isArray(r.cold) && r.cold.length || (typeof r.lastExp === 'number' && now - r.lastExp >= 7 * DAY))) cold++;
      }
      if (cold >= 1) out.wfw.organic = { scope: 'lines', target: 1 };
      // after the first rehearsal (or on a save of v2.0): the last call, the pocket and the hard words are known by then
      if (told || met) out.wfw.carry = { scope: 'lines', target: 2 };
      if (told) { out.wfw.open = { scope: 'lines', target: 1 }; out.wfw.hard = { scope: 'lines', target: 1 }; }
    }
    if (fol.indexOf('mat') >= 0) {
      const back = {}, near = {}, met = {};
      for (const k in items) {
        const r = items[k];
        if (!isIdea(k) || !r || r.held) continue;
        const id = G.itemOf(k);
        met[id] = 1;
        if (typeof r.seen === 'number') for (const g of GAPS) if ((now - r.seen) / DAY >= g) (back[g] = back[g] || {})[id] = 1;
        const succ = Array.isArray(r.succ) ? r.succ : [];
        if (v.got[id] == null && succ.length >= 2 && !G.organicOf(r, k)) near[id] = 1;
      }
      const c = (o) => Object.keys(o || {}).length;
      for (const g of GAPS) { const n = c(back[g]); if (n >= 3) { out.mat.back = { scope: 'ideas', gap: g, target: Math.min(5, n) }; break; } }
      const nn = c(near); if (nn >= 2) out.mat.organic = { scope: 'ideas', target: nn >= 6 ? 3 : nn >= 4 ? 2 : 1 };
      const docs = (state && state.mat && state.mat.docs) || {};
      if (Object.keys(docs).some((id) => docs[id] && !docs[id].rest) && c(met) < 400) out.mat.meet = { scope: 'ideas', target: 4 };
    }
    return out;
  }
  const dueish = (r, now, target) => {
    if (!r.fsrs || !(r.fsrs.S > 0) || !M.fsrs || typeof M.fsrs.R !== 'function') return true;
    return M.fsrs.R(Math.max(0, (now - r.fsrs.last) / DAY), r.fsrs.S) < target + 0.03;
  };
  // needs(state, content, now) → { kind: offer fields } for every kind the plan can serve now
  // v2: slots (the board now) lets each kind go to the followed district with the fewest quests on the board; a save that
  // follows Japanese alone gets exactly the v1.1 offers.
  function needs(state, content, now, slots, raw) {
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
    if (raw) return out;
    const c = candidates(state, now, out), pick = {}, onBoard = {};
    if (!c) return out;
    (slots || []).forEach((s) => { const t = trackOf(s); onBoard[t] = (onBoard[t] || 0) + 1; });
    for (const kind of KINDS) {
      if (!c[kind] || !c[kind].length) continue;
      const best = c[kind].slice().sort((a, b) => (onBoard[a[0]] || 0) - (onBoard[b[0]] || 0))[0];
      pick[kind] = best[1]; onBoard[best[0]] = (onBoard[best[0]] || 0) + 1;
    }
    return pick;
  }
  // v2: every followed district's offers by kind ({ kind: [[track, offer], …] }, Japanese first), or null when the
  // player follows Japanese alone and the other districts offer nothing (then the v1.1 offers stand as they are)
  function candidates(state, now, ja) {
    const dn = districtNeeds(state, now);
    const fol = M.track && M.track.followed ? M.track.followed(state) : ['ja'], jaOn = fol.indexOf('ja') >= 0;
    if (!Object.keys(dn.wfw).length && !Object.keys(dn.mat).length && jaOn) return null;
    const out = {};
    for (const kind of KINDS) {
      const l = [];
      if (jaOn && ja[kind]) l.push(['ja', ja[kind]]);
      for (const t of ['wfw', 'mat']) if (dn[t][kind]) l.push([t, dn[t][kind]]);
      if (l.length) out[kind] = l;
    }
    return out;
  }
  // progress(state, q) → how many of q.target are done since the quest appeared
  function progress(state, q) {
    const v = G.view(state), from = num(q.acceptedAt, num(q.from, 0)), items = (state && state.items) || {};
    if (q.scope === 'lines' || q.scope === 'ideas') return districtProgress(state, q, v, from, items);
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
  // v2: progress of a Word for word or Shelf quest, from durable records (h rows, success rows, got)
  function districtProgress(state, q, v, from, items) {
    const seen = {};
    // v2.1: every hard word of a line right, given in full or by first letters (two hard words or more), from the log
    if (q.kind === 'hard') { for (const e of (state && state.log) || []) if (e && e.at >= from && G.isLineRow(e) && !e.x.pr && !e.x.sg && num(e.x.ht, 0) >= HARD_MIN && e.x.hw === e.x.ht && (e.x.md === 'type' || e.x.md === 'letters')) seen[e.key] = 1; return Object.keys(seen).length; }
    if (q.kind === 'organic') {
      let c = 0;
      for (const k in v.got) if (num(v.got[k], -1) >= from && G.rowOf(k) === (q.scope === 'lines' ? 'wfw' : 'mat') && (q.scope !== 'lines' || G.isVb(k))) c++;
      return c;
    }
    for (const k in items) {
      const r = items[k];
      if (!r || (q.scope === 'lines' ? !isLine(k) || G.rowOf(k) !== 'wfw' : !isIdea(k))) continue;
      const id = q.scope === 'lines' ? k : G.itemOf(k);
      if (seen[id]) continue;
      if (q.kind === 'meet') { if (num(r.first, -1) >= from) seen[id] = 1; continue; }
      // v2.1 rows end in the step and 1 when the answer was right: the last call, the line that was taken along
      if (q.kind === 'carry' || q.kind === 'open') { const want = q.kind === 'open' ? 'open' : 'last'; if ((Array.isArray(r.h) ? r.h : []).some((x) => Array.isArray(x) && x[0] >= from && x[6] === want && x[7] === 1)) seen[id] = 1; continue; }
      if (q.kind !== 'back') continue;
      if (q.scope === 'ideas') { if ((r.succ || []).some((s) => Array.isArray(s) && s[0] >= from && num(s[1], 0) >= q.gap - 0.5 && !s[4])) seen[id] = 1; continue; }
      const h = Array.isArray(r.h) ? r.h : [];
      for (let i = 0; i < h.length; i++) {
        if (!toldBack(h[i]) || h[i][0] < from) continue;
        const prev = i > 0 ? h[i - 1][0] : num(r.first, null);
        if (prev != null && (h[i][0] - prev) / DAY >= q.gap - 0.5) { seen[id] = 1; break; }
      }
    }
    return Object.keys(seen).length;
  }
  function offer(kind, need, now, i) {
    return Object.assign({ id: kind + '-' + now.toString(36) + (i ? '-' + i : ''), kind, from: now, acceptedAt: now }, need);
  }
  // fill(state, content, now) → the offers added (mutates state.game.v11.quests): empty slots take the kinds the plan
  // needs most that the board does not show yet.
  // v2: with several districts, each free slot goes to the district with the fewest quests on the board (then by kind
  // order), so the board spreads over districts; a save that follows Japanese alone fills exactly as in v1.1
  function fill(state, content, now, avoid) {
    const v = G.block(state), q = v.quests, added = [];
    const have = {}; q.slots.forEach((s) => { have[s.kind] = 1; });
    const ja = needs(state, content, now, null, true), c = candidates(state, now, ja);
    const take = (kind, need) => {
      const o = offer(kind, need, now, q.slots.length);
      if (q.gone[o.id] != null || q.done.some((d) => d.id === o.id)) return false;
      q.slots.push(o); have[kind] = 1; added.push(o); return true;
    };
    if (!c) {
      for (const kind of KINDS) {
        if (q.slots.length >= G.params.slots) break;
        if (have[kind] || !ja[kind] || kind === avoid) continue;
        take(kind, ja[kind]);
      }
    } else {
      const onBoard = {}; q.slots.forEach((s) => { const t = trackOf(s); onBoard[t] = (onBoard[t] || 0) + 1; });
      const tried = {};
      while (q.slots.length < G.params.slots) {
        let best = null;
        KINDS.forEach((kind, ki) => {
          if (have[kind] || kind === avoid || !c[kind]) return;
          c[kind].forEach((x, xi) => { if (tried[kind + x[0]]) return; const sc = (onBoard[x[0]] || 0) * 100 + ki * 10 + xi; if (!best || sc < best.sc) best = { sc, kind, t: x[0], need: x[1] }; });
        });
        if (!best) break;
        tried[best.kind + best.t] = 1;
        if (take(best.kind, best.need)) onBoard[best.t] = (onBoard[best.t] || 0) + 1;
      }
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
    const fol = M.track && M.track.followed ? M.track.followed(state) : ['ja'];
    return v.quests.slots.map((s) => { const have = Math.min(s.target, progress(state, s)), t = trackOf(s); return Object.assign({}, s, { text: text(s), why: whyOf(s), have, pct: s.target ? have / s.target : 0, track: t, resting: fol.indexOf(t) < 0 }); });
  }
  const doneCount = (state) => G.view(state).quests.done.length;

  G.cards = { FINISH, RARE, finishOf, list: cards, toReveal, markRevealed };
  G.quests = { KINDS, GAPS, text, WHY, WHY_D, whyOf, trackOf, needs, candidates, districtNeeds, progress, fill, swap, check, list, doneCount };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
