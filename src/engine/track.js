// Districts as tracks (CONTRACTS-4 §2, v2.0). A track is a content object plus the behaviours the shared engines inject:
// teaching order, facets, trial builder and answer check. Every record lives in the one state.items under a scoped id:
// Japanese ids keep their v1 form ('w:0001', 'k:h:あ', 'g:…'); other tracks use '<track>/<local id>' ('wfw/<lineId>',
// 'mat/<docId>.<ideaId>'); a facet keeps the '#<facet>' suffix. Log rows get their track from the key the same way.
// Which districts a player follows is profile.tracks (save schema 3): { <id>: { id, added, active, upd } }; a save
// without it (v1.1) follows Japanese only. Pure: no DOM, no clock; callers pass the time.
//
// def = { id, kind: 'language'|'practice'|'material', title, blurb, lang,
//   content(state) → content object,                index(content) → { byId } (cached per content object by the track),
//   teach: { nextBatch(state, content, size, sess, exclude) → items with .id (and .set for interleaving rules) },
//   facets: { of(itemId) → [facet ids; the first is the one a new item is met with], canOpen(facet, items, itemId) },
//   build(env, spec) → trial or { trial, used, skill },  check(input, target, kind, opts) → { ok, near, diag },
//   optional: prior(item) → difficulty, ladderFor(state, facet, item) → { lad, skill }, segments: [plan segment ids],
//   logMax (log rows kept for this track; 2,000 when absent) }
(function (M) { 'use strict';
  const defs = {}, order = [];
  // track codes handed out in CONTRACTS-4 §1 (never pick your own): their ids are recognised before they register
  const CODES = ['ja', 'wfw', 'mat'];
  const KINDS = ['language', 'practice', 'material'];
  const ID = /^[a-z][a-z0-9]{1,7}$/;
  const isFn = (f) => typeof f === 'function';

  function register(def) {
    if (!def || typeof def.id !== 'string' || !ID.test(def.id)) throw new Error('M.track.register needs an id of 2-8 lowercase letters or digits');
    if (KINDS.indexOf(def.kind) < 0) throw new Error('track ' + def.id + ': kind must be one of ' + KINDS.join(', '));
    if (typeof def.title !== 'string' || !def.title) throw new Error('track ' + def.id + ': title is required');
    if (!isFn(def.content) || !isFn(def.index)) throw new Error('track ' + def.id + ': content(state) and index(content) are required');
    if (!def.teach || !isFn(def.teach.nextBatch)) throw new Error('track ' + def.id + ': teach.nextBatch is required');
    if (!def.facets || !isFn(def.facets.of) || !isFn(def.facets.canOpen)) throw new Error('track ' + def.id + ': facets.of and facets.canOpen are required');
    if (!isFn(def.build) || !isFn(def.check)) throw new Error('track ' + def.id + ': build(env, spec) and check(input, target, kind, opts) are required');
    const d = Object.assign({ blurb: '', lang: 'en', segments: [] }, def);
    d.segments = Array.isArray(d.segments) ? d.segments.slice() : [];
    defs[d.id] = d;
    if (order.indexOf(d.id) < 0) order.push(d.id);
    return d;
  }
  const get = (id) => (Object.prototype.hasOwnProperty.call(defs, id) ? defs[id] : null);
  const list = () => order.map((id) => defs[id]);

  // ---- ids ----
  const known = (t) => Object.prototype.hasOwnProperty.call(defs, t) || CODES.indexOf(t) >= 0;
  // The track of an item id, a facet key or a log key ('ja' when it has no track prefix).
  function of(id) {
    if (typeof id !== 'string') return 'ja';
    const i = id.indexOf('/');
    if (i > 0 && i <= 8) { const t = id.slice(0, i); if (t !== 'ja' && known(t)) return t; }
    return 'ja';
  }
  // The district a record or log row belongs to: of(key), except that Word for word's Japanese passages (facet vb on a
  // Japanese id: 's:…#vb', 'sl:…#vb') belong to Word for word, so they never count as Japanese rows or records.
  function rowOf(key) { const t = of(key); return t === 'ja' && typeof key === 'string' && key.slice(-3) === '#vb' ? 'wfw' : t; }
  // The id without its track prefix (Japanese ids are returned as they are).
  function local(id) { const t = of(id); return t === 'ja' ? id : id.slice(t.length + 1); }
  // A scoped id for a track's local id (Japanese: the local id itself).
  function scoped(track, localId) { return track === 'ja' ? localId : track + '/' + localId; }
  // The kind prefix of an id after its facet and track prefix are stripped: 'w', 'k', 'g', 'sl' … ('' when it has none).
  // The prefix tests of v1 ('w:' a word, 'k:' a kana …) mean Japanese; code that may meet other tracks' ids asks of() too.
  function kindOf(id) {
    if (typeof id !== 'string') return '';
    const h = id.lastIndexOf('#'), loc = local(h > 0 ? id.slice(0, h) : id), c = loc.indexOf(':');
    return c > 0 ? loc.slice(0, c) : '';
  }
  // The track a plan segment belongs to: its def.track, else the track that lists it, else Japanese.
  function segOf(segId) {
    const d = M.plan && M.plan.segments ? M.plan.segments[segId] : null;
    if (d && typeof d.track === 'string' && d.track) return d.track;
    for (const id of order) if (id !== 'ja' && defs[id].segments.indexOf(segId) >= 0) return id;
    return 'ja';
  }

  // ---- what the player follows (profile.tracks) ----
  const blocks = (state) => { const t = state && state.profile && state.profile.tracks; return t && typeof t === 'object' && !Array.isArray(t) ? t : null; };
  function block(state, id) { const t = blocks(state); return t && t[id] && typeof t[id] === 'object' ? t[id] : null; }
  // Followed districts in their order (oldest added first; Japanese first for a v1.1 save), registered tracks only.
  function followed(state) {
    const t = blocks(state);
    if (!t) return get('ja') ? ['ja'] : [];
    const out = Object.keys(t).filter((id) => t[id] && t[id].active === true && get(id));
    const at = (id) => (typeof t[id].added === 'number' ? t[id].added : Infinity);
    return out.sort((a, b) => at(a) - at(b) || order.indexOf(a) - order.indexOf(b));
  }
  function follows(state, id) { return followed(state).indexOf(id) >= 0; }
  // Follow or rest a district (adds its block the first time). Returns the block. The caller saves.
  function setFollow(state, id, on, now) {
    if (!get(id)) throw new Error('unknown track ' + id);
    const pr = state.profile = state.profile || {};
    if (!blocks(state)) pr.tracks = { ja: { id: 'ja', added: typeof state.created === 'number' ? state.created : now, active: true, upd: 0 } };
    const t = pr.tracks;
    if (!t[id]) t[id] = { id, added: now, active: !!on, upd: now };
    else { t[id].active = !!on; t[id].upd = Math.max(now, (t[id].upd || 0) + 1); }
    return t[id];
  }
  // Time of the last log row of a district (null when it has none; rows by rowOf).
  function lastPlayed(state, id) {
    const log = (state && state.log) || [];
    for (let i = log.length - 1; i >= 0; i--) { const e = log[i]; if (e && typeof e.at === 'number' && rowOf(e.key) === id) return e.at; }
    return null;
  }
  // The track's content object (null when the track is not registered or has none).
  function contentOf(id, state) { const d = get(id); if (!d) return null; try { return d.content(state) || null; } catch (e) { return null; } }
  // Log rows kept per track (CONTRACTS-4 §3: Japanese keeps 2,000).
  function logMax(id) { const d = get(id); return d && typeof d.logMax === 'number' && d.logMax > 0 ? d.logMax : 2000; }

  // ---- the Japanese track: today's functions, wrapped without change ----
  // The Japanese session keeps its own order (kana and words in turn, grammar every third batch, placement checks:
  // src/engine/session.js); teach.nextBatch is the plain form for other callers: the next kana row, else the next words.
  register({
    id: 'ja', kind: 'language', title: 'Japanese', lang: 'ja',
    blurb: 'Kana, words and stories from a small Japanese town.',
    content: () => M.content,
    index: (content) => M.teach.index(content),
    teach: {
      nextBatch(state, content, size, sess, exclude) {
        const kb = M.teach.nextKanaBatch(state, content, size, exclude);
        return kb.length ? kb : M.teach.nextWordBatch(state, content, size, sess || { setCount: {}, lastSet: null }, exclude);
      }
    },
    facets: { of: (itemId) => M.facets.allFacets(itemId), canOpen: (facet, items, itemId) => M.facets.canOpen(facet, items, itemId) },
    build: (env, spec) => M.trials.build(env, spec),
    check: (input, target, kind, opts) => M.match.check(input, target, kind, opts),
    prior: (item) => M.elo.prior(item),
    ladderFor: (state, facet, item) => M.trials.ladderFor(state, facet, item),
    logMax: 2000
  });

  M.track = { CODES, KINDS, register, get, list, of, rowOf, local, scoped, kindOf, segOf, block, followed, follows, setFollow, lastPlayed, contentOf, logMax };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
