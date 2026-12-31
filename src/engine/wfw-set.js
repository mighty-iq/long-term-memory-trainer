// Word for word, v2.1: the player's settings (state.profile.wfw.set, CONTRACTS-6 §3) and the field cards of "Your fields"
// (§6). Reading never changes the state; the setters stamp set.upd so that two tabs and two devices merge.
(function (M) { 'use strict';
  const W = () => M.wfw;
  const BY = ['read', 'heard', 'mixed'];
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  // The settings with their defaults: every field, English on, Japanese once enough words are met, reading, two cards
  function setOf(state) {
    const w = state && state.profile && state.profile.wfw, s = isObj(w) && isObj(w.set) ? w.set : {}, f = isObj(s.fields) ? s.fields : {}, l = isObj(s.langs) ? s.langs : {}, b = isObj(s.by) ? s.by : {}, a = isObj(s.asked) ? s.asked : {};
    const ids = (x) => (Array.isArray(x) ? x.filter((y) => typeof y === 'string') : []);
    return { upd: typeof s.upd === 'number' ? s.upd : 0, fields: { en: ids(f.en), ja: ids(f.ja) }, langs: { en: l.en !== false, ja: typeof l.ja === 'boolean' ? l.ja : null },
      by: { en: BY.indexOf(b.en) >= 0 ? b.en : 'read', ja: BY.indexOf(b.ja) >= 0 ? b.ja : 'read' }, cards: s.cards === 'auto' ? 'auto' : 'choose', asked: { fields: a.fields ? 1 : 0, sound: a.sound ? 1 : 0 } };
  }
  // The profile block of v2.1 (made when a round starts or a setting changes, never by reading)
  function prof2(state) {
    const w = W().prof(state);
    w.v = 2;
    if (typeof w.reh !== 'number') w.reh = 0;
    if (!isObj(w.size)) w.size = {};
    if (!isObj(w.pace)) w.pace = {};
    if (!Array.isArray(w.habits)) w.habits = [];
    if (w.pocket === undefined) w.pocket = null;
    if (!isObj(w.set)) w.set = setOf(state);
    return w;
  }
  function change(state, now, fn) {
    const w = prof2(state), s = Object.assign(setOf(state), {});
    fn(s);
    s.upd = Math.max(now || 0, (s.upd || 0) + 1);
    w.set = s; w.upd = Math.max(w.upd || 0, now || 0);
    return s;
  }
  const setFields = (state, lang, ids, now) => change(state, now, (s) => { s.fields[lang === 'ja' ? 'ja' : 'en'] = Array.from(new Set((ids || []).filter((x) => typeof x === 'string'))); });
  const setLangs = (state, langs, now) => change(state, now, (s) => { for (const k of ['en', 'ja']) if (langs && typeof langs[k] === 'boolean') s.langs[k] = langs[k]; });
  const setBy = (state, lang, by, now) => change(state, now, (s) => { if (BY.indexOf(by) >= 0) s.by[lang === 'ja' ? 'ja' : 'en'] = by; });
  const setCards = (state, v, now) => change(state, now, (s) => { s.cards = v === 'auto' ? 'auto' : 'choose'; });
  const setAsked = (state, what, now) => change(state, now, (s) => { s.asked[what] = 1; });

  // A Piece the player starts himself: it comes before one that started by itself, and a line of it every other round
  function startPiece(state, id, now) {
    const w = prof2(state), x = w.pieces[id];
    if (x && x.done) return false;
    w.pieces[id] = Object.assign({ at: now }, x, { mine: now }); w.upd = Math.max(w.upd || 0, now);
    return true;
  }

  // The line shown on a field's card: one the player has met, else one of its short lines (dealt last, see the round)
  const sampleOf = (pk) => { const l = pk.lines.filter((p) => p.nWords <= 12); const a = l.length ? l : pk.lines; return a.length ? a[a.length - 1] : null; };
  function fieldsOf(state, lang, content) {
    const C = content || M.content, ix = C && C.wfw ? W().index(C) : null, items = (state && state.items) || {}, set = setOf(state), pick = set.fields[lang === 'ja' ? 'ja' : 'en'], H = C && C.wfwHard, out = [];
    if (!ix) return out;
    const L = W().line ? W().line(state, lang) : null, top = (L && L.words ? L.words : 9) + 3;
    for (const id in ix.packs) {
      const pk = ix.packs[id];
      if (pk.lang !== lang) continue;
      if (id === 'jsent') { out.push({ id, name: pk.name, blurb: pk.blurb, lang, n: null, met: null, known: null, on: pick.length ? pick.indexOf(id) >= 0 : true, marks: [1, 2], sample: null, guess: null, used: false }); continue; }
      let met = 0, known = 0, left = 0, lo = 9, hi = 0, seen = null;
      for (const p of pk.lines) {
        const r = items[p.id + '#vb'];
        lo = Math.min(lo, p.marks || 1); hi = Math.max(hi, p.marks || 1);
        if (r) { met++; if (r.known) known++; if (!seen && !W().heldOpen(r)) seen = p; } else if (p.size <= top) left++;
      }
      const g = H && H.field && H.field[id], s = seen || sampleOf(pk);
      out.push({ id, name: pk.name, blurb: pk.blurb, lang, n: pk.lines.length, met, known, on: pick.length ? pick.indexOf(id) >= 0 : true, marks: [lo > hi ? 1 : lo, hi || 1], sample: s ? s.text : null,
        guess: g && g.hidden ? { restored: g.restored, hidden: g.hidden } : null, used: !left });
    }
    return out;
  }
  M.wfw = Object.assign(M.wfw || {}, { setOf, prof2, setFields, setLangs, setBy, setCards, setAsked, startPiece, fieldsOf, sampleOf });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
