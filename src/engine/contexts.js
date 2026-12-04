// Scene shift: the context a retrieval trial is shown in. Same answer, different carrier (sentence, font, voice,
// place, speaker). Distance 0 = the anchor scene, 3 = a never-seen combination.
// Sentence frames are the word's own sentences (the anchor first) and, from stories the player has read to the end
// (allow(), registered by session.create), the story lines the word appears in, each in its own story's scene.
(function (M) { 'use strict';
  const params = { distinctFirst: 5, neverSeenShare: 0.1, maxHist: 20 };
  const FONTS = ['gothic', 'mincho'];
  const VOICES = [{ rate: 1, hi: false }, { rate: 0.8, hi: false }, { rate: 1, hi: true }];
  const vtag = (v) => (v.rate < 1 ? 's' : '') + (v.hi ? 'h' : '') || 'n';
  const cache = new WeakMap(), lineCache = new WeakMap(), allowed = new WeakMap(), named = new WeakMap();
  function index(content) {
    let ix = cache.get(content);
    if (!ix) { ix = {}; for (const s of content.sents || []) ix[s.id] = s; ix.words = {}; for (const w of content.words || []) ix.words[w.id] = w; cache.set(content, ix); }
    return ix;
  }
  // Story lines ('sl:SS-EE-n') as sentence-shaped frames: the line's parts and English, its story's place, its speaker.
  function lineIndex(content) {
    let li = lineCache.get(content);
    if (!li) {
      li = {};
      for (const st of content.stories || []) for (const l of st.lines || []) {
        if (l && l.id && Array.isArray(l.parts)) li[l.id] = { id: l.id, parts: l.parts, en: l.en || '', words: l.words || [], audio: l.audio || l.id, level: l.level, place: st.place || null, who: l.who || null, story: st.id, line: true };
      }
      lineCache.set(content, li);
    }
    return li;
  }
  // The sentence or story line behind a context's sent id (renderers: src/ex/recall/prompt.js).
  function sentence(content, id) {
    if (!id || !content) return null;
    return String(id).indexOf('sl:') === 0 ? lineIndex(content)[id] || null : index(content)[id] || null;
  }
  // Story lines serve as frames only from stories read to the end (no spoilers, no story detail met before its story,
  // and a frame the player really met the word in). session.create registers them for the content it runs on.
  function allow(content, storyIds) { if (content) allowed.set(content, new Set(storyIds || [])); }
  // A sentence that names a place or a person keeps its own place or speaker in every scene; one that names neither
  // may take any (a sentence about the station never sits under a library label, a line to Ken is never said by Ken).
  const PLACE_EN = /\b(?:station|platform|caf[eé]|school|park|shop|store|home|house|street|road|library|hospital|restaurant|office|room|kitchen|classroom|class|bank|hotel|airport|beach|temple|shrine|museum|cinema|theat(?:er|re)|supermarket|post office|toilet|bathroom|garden|city|town|village|countryside|mountain|river|sea|lake|bridge|market|bakery|company|zoo|gym|pool|church|farm|factory|university|airport)(?:e?s)?\b/i;
  const SELF_EN = /\b(?:I am|I'm) (?:a |an |the |his |her |your |their |our )?(?:mother|father|mom|dad|mum|son|daughter|brother|sister|wife|husband|boy|girl|man|woman|grandmother|grandfather|aunt|uncle)\b|\bmy (?:wife|husband|boyfriend|girlfriend)\b/i;
  const SELF_JA = /僕|ぼく|俺|おれ|あたし/;
  function names(s, content) {
    let n = named.get(s);
    if (n) return n;
    const ja = (s.parts || []).map((p) => p.t || '').join(''), en = s.en || '';
    const pl = (content.places || []).some((p) => (p.jp && ja.indexOf(p.jp) >= 0) || (p.en && new RegExp('\\b' + p.en + 's?\\b', 'i').test(en)));
    const ppl = (content.people || []).some((p) => (p.jp && ja.indexOf(p.jp) >= 0) || (p.en && new RegExp('\\b' + p.en + '\\b').test(en)));
    n = { place: pl || PLACE_EN.test(en), who: ppl || SELF_JA.test(ja) || SELF_EN.test(en) };
    named.set(s, n);
    return n;
  }
  // How many never-seen combinations (distance 3) a word's sentences allow: a sentence that names its place and its
  // speaker offers only font and voice (experiments skip words with too little room for a never-seen test scene).
  function room(content, itemId) {
    const ix = index(content), w = ix.words[itemId];
    if (!w) return 0;
    const aix = content.audioIndex, nv = !aix || aix[(w.audio || w.id) + '@hi'] ? VOICES.length : VOICES.length - 1;
    const np = Math.max(1, (content.places || []).length), nw = Math.max(1, (content.people || []).length);
    let n = 0;
    for (const sid of w.sents || []) { const s = ix[sid]; if (!s) continue; const nm = names(s, content); n += FONTS.length * nv * (nm.place ? 1 : np) * (nm.who ? 1 : nw); }
    return n;
  }
  const ctxId = (sent, font, v, place, who) => [sent || '-', font[0], vtag(v), place || '-', who || '-'].join('|');
  function spec(sent, font, v, place, who) {
    const id = ctxId(sent && sent.id, font, v, place, who);
    const c = { id, sid: M.util.shortId(id), sent: sent ? sent.id : undefined, font, voice: { rate: v.rate, hi: v.hi }, place: place || null, who: who || null };
    if (sent && sent.line) c.line = true;
    return c;
  }
  // opts.lines === false: no story-line frames (First meetings render sentences only)
  function pick(rec, content, rng, distance, itemId, opts) {
    rec = rec || {};
    const ix = index(content);
    const id = itemId || rec.id;
    const w = id && ix.words[id];
    const sents = ((w && w.sents) || []).map((s) => ix[s]).filter(Boolean);
    const okStories = allowed.get(content), li = w && w.lines && w.lines.length && okStories && okStories.size && !(opts && opts.lines === false) ? lineIndex(content) : null;
    const lines = li ? w.lines.map((l) => li[l]).filter((l) => l && okStories.has(l.story) && l.parts.some((pt) => pt.w === id)) : [];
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
        // another sentence, or a story line the word appears in, each in its own scene
        let pool = (sents.length > 1 ? sents.slice(1) : []).concat(lines);
        if (!pool.length) pool = [anchorS];
        for (const s of pool) for (const f of FONTS) for (const v of voices) out.push(s ? spec(s, f, v, s.place, s.who) : spec(null, f, v, rng.pick(places), rng.pick(people)));
        if (!sents.length) for (const p of places) out.push(spec(null, rng.pick(FONTS), rng.pick(voices), p, rng.pick(people)));
      } else {
        // a new combination; a sentence that names a place or a person keeps its own (names())
        for (let i = 0; i < 12; i++) {
          const s = sents.length ? rng.pick(sents) : null, f = rng.pick(FONTS), v = rng.pick(voices);
          let pl = places.length ? rng.pick(places) : null, wh = people.length ? rng.pick(people) : null;
          if (s) { const n = names(s, content); if (n.place) pl = s.place; if (n.who) wh = s.who; }
          out.push(spec(s, f, v, pl, wh));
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
    // a story line was read in its story, so it never serves as a designed never-seen context
    const ok = (c) => c.sid !== last && (xm === 'steady' || seen.length >= params.distinctFirst || seen.indexOf(c.sid) < 0) && (!needUnseen || (seen.indexOf(c.sid) < 0 && !c.line));
    const tryOrder = xm === 'steady' ? [1, 0] : [d, d + 1, d - 1, d + 2, d - 2, 3, 2, 1, 0].filter((x, i, a) => x >= 0 && x <= 3 && a.indexOf(x) === i);
    // nov: a designed never-seen context (~10% of later reviews) — the context-transfer index compares these with the rest
    for (const x of tryOrder) { const c = gen(x).filter(ok); if (c.length) { const out = rng.pick(c); if (needUnseen) out.nov = true; return out; } }
    const c = gen(1).concat(gen(2)).filter((q) => q.sid !== last);
    return c.length ? rng.pick(c) : anchor;
  }
  M.contexts = { params, pick, index, sentence, allow, names, room, FONTS, VOICES };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
