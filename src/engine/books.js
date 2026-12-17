// Books (v2.0; PLAN-v2 §10; CONTRACTS-5 §4 g2): one book per Shelf source. Its binding is a row of bands, one per part
// of the text, each filled by the share of that part's ideas that come back by themselves (the Shelf's own rule through
// M.game.organicOf; an idea learned word for word when it is known cold). A part not read yet is a blank band. Ideas set
// aside for the memory check (one in four, until their 28-day check) show as a stitched seam: they belong to the book,
// so the binding never shrinks when they join training. A book is bound when every part is read and at least 80 % of
// the ideas it trains now come back by themselves; once bound it stays bound (state.flags['book:<docId>'], written by
// the shell the first time it sees it; flags merge by key). Nothing here pays points: each idea already did.
// Pure: the state and the documents come in (docs: { <docId>: { id, title, sections: [{ id, title }], ideas: [{ id,
// section, kind }] } }, the text itself is never read); a source whose document is not on this device is drawn from its
// records alone (partial: true).
(function (M) { 'use strict';
  const params = { bindShare: 0.8 };
  const HOME = { fact: 'cz', definition: 'rv', step: 'or', exact: 'vb' };
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const flagKey = (id) => 'book:' + id;
  function organicOf(rec, key) {
    if (!rec) return false;
    if (key.slice(-3) === '#vb') return typeof rec.known === 'number';
    if (M.game && typeof M.game.organicOf === 'function') return !!M.game.organicOf(rec, key);
    return !!(M.shelf && M.shelf.organic && M.shelf.organic(rec).organic);
  }
  // records of one source by idea id: { <ideaId>: [key, rec] } (the home facet's record first)
  function recsOf(state, docId) {
    const items = (state && state.items) || {}, pre = 'mat/' + docId + '.', out = {};
    for (const k in items) {
      if (k.indexOf(pre) !== 0) continue;
      const rest = k.slice(pre.length), h = rest.indexOf('#'), id = h > 0 ? rest.slice(0, h) : rest;
      if (!out[id]) out[id] = [k, items[k]];
    }
    return out;
  }
  // book(state, meta, doc) → { id, title, src, added, rest, learnAll, parts: [{ id, title, n, met, organic, held, fill }],
  //   ideas, met, organic, held, trainable, fill, share, bound, boundAt, partial }
  function book(state, meta, doc) {
    const id = meta.id, recs = recsOf(state, id), heldList = !meta.learnAll && Array.isArray(meta.held) ? meta.held : [];
    const out = { id, title: meta.title || (doc && doc.title) || '', src: meta.src || 'paste', added: num(meta.added, null), rest: !!meta.rest, learnAll: !!meta.learnAll,
      parts: [], ideas: 0, met: 0, organic: 0, held: 0, trainable: 0, fill: 0, share: 0, bound: false, boundAt: null, partial: !doc };
    const flags = (state && state.flags) || {};
    if (typeof flags[flagKey(id)] === 'number') { out.bound = true; out.boundAt = flags[flagKey(id)]; }
    const tally = (p, ideaId, kind) => {
      const x = recs[ideaId], rec = x ? x[1] : null, key = x ? x[0] : 'mat/' + id + '.' + ideaId + '#' + (HOME[kind] || 'cz');
      const aside = heldList.indexOf(ideaId) >= 0 && !(rec && rec.fsrs);
      p.n++; out.ideas++;
      if (aside) { p.held++; out.held++; } else out.trainable++;
      if (rec) { p.met++; out.met++; }
      if (rec && organicOf(rec, key)) { p.organic++; out.organic++; }
    };
    if (doc && Array.isArray(doc.sections) && Array.isArray(doc.ideas)) {
      const byPart = {};
      doc.sections.forEach((s, i) => { const p = { id: s.id, title: s.title || 'Part ' + (i + 1), n: 0, met: 0, organic: 0, held: 0, fill: 0 }; byPart[s.id] = p; out.parts.push(p); });
      for (const it of doc.ideas) { const p = byPart[it.section]; if (p) tally(p, it.id, it.kind); }
    } else {
      // only the records: one band for what was met (the rest of the text is unknown here)
      const p = { id: 'all', title: out.title, n: 0, met: 0, organic: 0, held: 0, fill: 0 };
      Object.keys(recs).sort().forEach((ideaId) => tally(p, ideaId, null));
      out.parts.push(p);
    }
    out.parts.forEach((p) => { p.fill = p.n ? p.organic / p.n : 0; });
    out.fill = out.ideas ? out.organic / out.ideas : 0;
    out.share = out.trainable ? Math.min(1, out.organic / out.trainable) : 0;
    const allRead = out.parts.length > 0 && out.parts.every((p) => !p.n || p.met > 0);
    if (!out.bound && !out.partial && allRead && out.trainable > 0 && out.share >= params.bindShare) out.bound = true;
    return out;
  }
  // list(state, docs) → the player's books, oldest first (a source removed from the shelf is not listed)
  function list(state, docs) {
    const metas = (state && state.mat && isObj(state.mat.docs)) ? state.mat.docs : {}, out = [];
    for (const id of Object.keys(metas)) {
      const m = metas[id];
      if (!isObj(m) || m.gone) continue;
      out.push(book(state, Object.assign({ id }, m), docs && isObj(docs[id]) ? docs[id] : null));
    }
    out.sort((a, b) => num(a.added, 0) - num(b.added, 0) || (a.id < b.id ? -1 : 1));
    return out;
  }
  // Books bound now that no flag remembers yet (the shell flags them, shows the moment, and invites to Chimera the
  // first time any book is bound).
  function newlyBound(state, docs) {
    const flags = (state && state.flags) || {};
    return list(state, docs).filter((b) => b.bound && typeof flags[flagKey(b.id)] !== 'number').map((b) => b.id);
  }
  const boundCount = (state) => { let n = 0; const f = (state && state.flags) || {}; for (const k in f) if (k.indexOf('book:') === 0 && typeof f[k] === 'number') n++; return n; };

  M.books = { params, book, list, newlyBound, boundCount, flagKey };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
