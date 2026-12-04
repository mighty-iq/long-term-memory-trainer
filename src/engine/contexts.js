// Scene shift: the context a retrieval trial is shown in. Same answer, different carrier (sentence, font, voice,
// place, speaker). Distance 0 = the anchor scene, 3 = a never-seen combination.
(function (M) { 'use strict';
  const params = { distinctFirst: 5, neverSeenShare: 0.1, maxHist: 20 };
  const FONTS = ['gothic', 'mincho'];
  const VOICES = [{ rate: 1, hi: false }, { rate: 0.8, hi: false }, { rate: 1, hi: true }];
  const vtag = (v) => (v.rate < 1 ? 's' : '') + (v.hi ? 'h' : '') || 'n';
  const cache = new WeakMap();
  function index(content) {
    let ix = cache.get(content);
    if (!ix) { ix = {}; for (const s of content.sents || []) ix[s.id] = s; ix.words = {}; for (const w of content.words || []) ix.words[w.id] = w; cache.set(content, ix); }
    return ix;
  }
  const ctxId = (sent, font, v, place, who) => [sent || '-', font[0], vtag(v), place || '-', who || '-'].join('|');
  function spec(sent, font, v, place, who) {
    const id = ctxId(sent && sent.id, font, v, place, who);
    return { id, sid: M.util.shortId(id), sent: sent ? sent.id : undefined, font, voice: { rate: v.rate, hi: v.hi }, place: place || null, who: who || null };
  }
  function pick(rec, content, rng, distance, itemId) {
    rec = rec || {};
    const ix = index(content);
    const id = itemId || rec.id;
    const w = id && ix.words[id];
    const sents = ((w && w.sents) || []).map((s) => ix[s]).filter(Boolean);
    const places = (content.places || []).map((p) => p.id), people = (content.people || []).map((p) => p.id);
    // the higher voice exists for some clips only (band-1 words): without it a 'hi' context would sound like the plain
    // one yet count as another context
    const aix = content.audioIndex, voices = !aix || !w || aix[(w.audio || w.id) + '@hi'] ? VOICES : VOICES.filter((v) => !v.hi);
    // item records keep short context ids (M.util.shortId); compare in that form (older full ids are shortened here)
    const seen = (rec.ctx || []).map(M.util.shortId), last = seen[seen.length - 1];
    const anchorS = sents[0] || null;
    const aPlace = anchorS ? anchorS.place : (places.length ? places[0] : null), aWho = anchorS ? anchorS.who : (people.length ? people[0] : null);
    const anchor = spec(anchorS, FONTS[0], VOICES[0], aPlace, aWho);
    const gen = (d) => {
      const out = [];
      if (d === 0) out.push(anchor);
      else if (d === 1) { for (const f of FONTS) for (const v of voices) out.push(spec(anchorS, f, v, aPlace, aWho)); }
      else if (d === 2) {
        const pool = sents.length > 1 ? sents.slice(1) : [anchorS];
        for (const s of pool) for (const f of FONTS) for (const v of voices) out.push(s ? spec(s, f, v, s.place, s.who) : spec(null, f, v, rng.pick(places), rng.pick(people)));
        if (!sents.length) for (const p of places) out.push(spec(null, rng.pick(FONTS), rng.pick(voices), p, rng.pick(people)));
      } else {
        for (let i = 0; i < 12; i++) {
          const s = sents.length ? rng.pick(sents) : null;
          out.push(spec(s, rng.pick(FONTS), rng.pick(voices), places.length ? rng.pick(places) : null, people.length ? rng.pick(people) : null));
        }
      }
      return out;
    };
    let d = Math.max(0, Math.min(3, distance | 0)), needUnseen = false;
    // Your experiments (src/engine/experiments.js) set rec._xm for one build: 'test' = the outcome trial in a never-seen
    // context; 'steady' = the anchor scene only (same sentence, place and person; font and voice may vary)
    const xm = rec._xm || null;
    if (rec.reanchor) d = Math.max(d, 2); // a leech's new first meeting: another sentence and scene
    else if (!seen.length) d = 0;
    else if (xm === 'test') { d = 3; needUnseen = true; }
    else if (xm === 'steady') d = 1;
    else if (rec.slow && seen.length >= params.distinctFirst && d < 3) d++; // accurate but slow: more variety
    else if (seen.length < params.distinctFirst && d === 0) d = 1;
    else if (seen.length >= params.distinctFirst && rng.next() < params.neverSeenShare) { d = 3; needUnseen = true; }
    const ok = (c) => c.sid !== last && (xm === 'steady' || seen.length >= params.distinctFirst || seen.indexOf(c.sid) < 0) && (!needUnseen || seen.indexOf(c.sid) < 0);
    const tryOrder = xm === 'steady' ? [1, 0] : [d, d + 1, d - 1, d + 2, d - 2, 3, 2, 1, 0].filter((x, i, a) => x >= 0 && x <= 3 && a.indexOf(x) === i);
    // nov: a designed never-seen context (~10% of later reviews) — the context-transfer index compares these with the rest
    for (const x of tryOrder) { const c = gen(x).filter(ok); if (c.length) { const out = rng.pick(c); if (needUnseen) out.nov = true; return out; } }
    const c = gen(1).concat(gen(2)).filter((q) => q.sid !== last);
    return c.length ? rng.pick(c) : anchor;
  }
  M.contexts = { params, pick, index, FONTS, VOICES };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
