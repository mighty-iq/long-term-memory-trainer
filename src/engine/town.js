// The memory town (PLAN §9, §12): districts = content areas, buildings = item groups, height = stability. Words live in
// the district of the place where their anchor scene is set (station, café, school …); kana in the Kana quarter;
// grammar in the Town hall. A building is a run of ~10 items in teaching order; its floors grow with the median
// stability of its met items (1 floor at 1 day, one more per doubling); it takes root (a foundation mark) once every
// item is met and at least 80% are organic; items whose predicted recall fell below the target are "ready for a deep
// recall" (an opportunity, never a loss). A district is surveyed when its first item is met (the teaching order is
// itself gated by mastery: kana before words, katakana after hiragana, grammar by words known). Residents appear when
// the player meets them in a scene. Pure; derived from the records, nothing stored.
// v1.1 (Lantern Town): every item is a window — 'o' lit (comes back by itself now, by the same rule as every number on
// screen: any facet, M.storeSchema.organicIds), 'e' ember (it came back by itself before, state.game.v11.got, but no facet
// does right now: a warm glow, never a dark loss), 'm' met, '.' not met yet — in teaching order (building.win);
// districts and totals count lit and ember windows, so totals.lit equals the store's organic count.
(function (M) { 'use strict';
  const DAY = 86400000;
  const params = { perBuilding: 10, rootShare: 0.8, maxFloors: 7 };
  const cache = new WeakMap();
  // The static layout from the content (cached): districts with their buildings' item ids.
  function layout(content) {
    let L = cache.get(content);
    if (L) return L;
    const places = (content.places || []).map((p) => ({ id: p.id, name: p.en || p.id, jp: p.jp || '' }));
    const sentById = {}; for (const s of content.sents || []) sentById[s.id] = s;
    const byPlace = {}; places.forEach((p) => { byPlace[p.id] = []; });
    const other = [];
    for (const w of content.words || []) {
      const s = w.sents && sentById[w.sents[0]], pl = s && byPlace[s.place] ? s.place : null;
      (pl ? byPlace[pl] : other).push(w.id);
    }
    // words whose anchor has no drawn place join the smallest districts, so no word is left out
    other.forEach((id) => { const p = places.slice().sort((a, b) => byPlace[a.id].length - byPlace[b.id].length)[0]; if (p) byPlace[p.id].push(id); });
    const chunk = (ids, prefix, label) => { const out = []; for (let i = 0; i < ids.length; i += params.perBuilding) out.push({ id: prefix + ':' + out.length, name: label(out.length, ids.slice(i, i + params.perBuilding)), ids: ids.slice(i, i + params.perBuilding) }); return out; };
    const kanaIds = (content.kana || []).filter((k) => k.audio || k.kind !== 'small').map((k) => k.id);
    const kanaById = {}; for (const k of content.kana || []) kanaById[k.id] = k;
    const districts = [{ id: 'kana', name: 'Kana quarter', jp: 'かな', kind: 'kana', buildings: chunk(kanaIds, 'kana', (n, ids) => (kanaById[ids[0]] ? kanaById[ids[0]].ch : '') + '–' + (kanaById[ids[ids.length - 1]] ? kanaById[ids[ids.length - 1]].ch : '')) }];
    const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    places.forEach((p) => { if (byPlace[p.id].length) districts.push({ id: 'pl:' + p.id, name: cap(p.name), jp: p.jp, kind: 'words', buildings: chunk(byPlace[p.id], p.id, (n) => cap(p.name) + ' ' + (n + 1)) }); });
    const gram = content.grammar || [];
    if (gram.length) {
      const stages = {}; for (const g of gram) (stages[g.stage] = stages[g.stage] || []).push(g.id);
      districts.push({ id: 'grammar', name: 'Town hall', jp: '文法', kind: 'grammar', buildings: Object.keys(stages).sort().map((st) => ({ id: 'g:' + st, name: 'Grammar stage ' + st, ids: stages[st] })) });
    }
    L = { districts, people: (content.people || []).map((p) => ({ id: p.id, name: p.en || p.id, jp: p.jp || '', hue: p.hue })) };
    cache.set(content, L);
    return L;
  }
  const mainKey = (id) => id + (id.indexOf('k:') === 0 ? '#kana' : '#mean');
  function organicOf(rec) {
    if (!M.organic || !rec) return false;
    try { return M.organic.check(rec, { type: 'tap' }).organic; } catch (e) { return false; }
  }
  // build(state, content, now, opts) → { districts:[{ id, name, jp, kind, surveyed, met, total, lit, ember, buildings:[{ id, name,
  // total, met, floors, organic, rooted, ready, win, ids }] }], residents:[{ id, name, jp, met }], totals:{ met, rooted, ready,
  // surveyed, buildings, lit, ember } }
  function build(state, content, now, opts) {
    opts = opts || {};
    const L = layout(content), items = state.items || {}, target = opts.retention || (state.profile && state.profile.settings && state.profile.settings.retention) || 0.85;
    const totals = { met: 0, rooted: 0, ready: 0, surveyed: 0, buildings: 0, lit: 0, ember: 0 };
    const got = (state.game && state.game.v11 && state.game.v11.got) || {};
    const orgIds = M.storeSchema && M.storeSchema.organicIds ? M.storeSchema.organicIds(state) : null;
    const isOrg = (id) => (orgIds ? !!orgIds[id] : organicOf(items[mainKey(id)]));
    const districts = L.districts.map((d) => {
      let dMet = 0, dTotal = 0, dLit = 0, dEmber = 0;
      const buildings = d.buildings.map((b) => {
        const S = []; let met = 0, org = 0, ready = 0, win = '';
        for (const id of b.ids) {
          const r = items[mainKey(id)], o = isOrg(id);
          if (o) org++;
          if (!r || !r.fsrs) { win += o ? 'o' : got[id] != null ? 'e' : '.'; continue; }
          met++; S.push(r.fsrs.S);
          win += o ? 'o' : got[id] != null ? 'e' : 'm';
          if (M.fsrs.R(Math.max(0, (now - r.fsrs.last) / DAY), r.fsrs.S) < target) ready++;
        }
        const em = (win.match(/e/g) || []).length;
        dLit += org; dEmber += em; totals.lit += org; totals.ember += em;
        S.sort((x, y) => x - y);
        const med = S.length ? S[S.length >> 1] : 0;
        const floors = met ? Math.max(1, Math.min(params.maxFloors, Math.round(Math.log2(1 + med)))) : 0;
        const rooted = met === b.ids.length && org >= params.rootShare * b.ids.length;
        dMet += met; dTotal += b.ids.length;
        if (rooted) totals.rooted++;
        totals.ready += ready; totals.buildings++;
        return { id: b.id, name: b.name, total: b.ids.length, met, floors, organic: org, rooted, ready, win, ids: b.ids };
      });
      const surveyed = dMet > 0;
      if (surveyed) totals.surveyed++;
      totals.met += dMet;
      return { id: d.id, name: d.name, jp: d.jp, kind: d.kind, surveyed, met: dMet, total: dTotal, lit: dLit, ember: dEmber, buildings, rooted: buildings.length > 0 && buildings.every((b) => b.rooted) };
    });
    // residents: people in the anchor scenes of words the player has met
    const sentById = {}; for (const s of content.sents || []) sentById[s.id] = s;
    const metPeople = {};
    for (const w of content.words || []) { const r = items[w.id + '#mean']; if (!r) continue; for (const sid of (w.sents || []).slice(0, 2)) { const s = sentById[sid]; if (s && s.who) metPeople[s.who] = 1; } }
    const residents = L.people.map((p) => ({ id: p.id, name: p.name, jp: p.jp, hue: p.hue, met: !!metPeople[p.id] }));
    return { districts, residents, totals };
  }

  // ---------- v2.0 quarters of the other districts (CONTRACTS-5 §4 g2) ----------
  // quarters(state, content, now, o) → { wfw, mat } (null for a district not registered): what the Recital Hall (Word
  // for word) and the Workshop (the Shelf) draw. Each says whether the player follows the district (on), rests it (rest:
  // it shows quietly, every light it earned stays lit) or never added it (neither).
  //  • wfw: lines in the order they were met, each a window lit once the line is known cold (the passage's organic
  //    criterion, durable); Pieces as banners (started, known by heart).
  //  • mat: the books (M.books.list with o.docs, the documents on this device), ideas met and coming back by themselves.
  function followState(state, id) {
    const b = M.track && M.track.block ? M.track.block(state, id) : null;
    const on = !!(M.track && M.track.follows && M.track.follows(state, id));
    return { on, rest: !on && !!b };
  }
  function quarters(state, content, now, o) {
    o = o || {};
    const items = (state && state.items) || {}, got = (state && state.game && state.game.v11 && state.game.v11.got) || {}, out = { wfw: null, mat: null };
    if (!M.track || M.track.get('wfw')) {
      const lines = [];
      for (const k in items) {
        if (k.slice(-3) !== '#vb' || (M.track && M.track.rowOf && M.track.rowOf(k) !== 'wfw')) continue;
        const r = items[k];
        if (!r || typeof r.first !== 'number') continue;
        lines.push({ id: k, first: r.first, lit: typeof r.known === 'number' || got[k] != null, held: !!(r.ho && !r.ho.done) });
      }
      lines.sort((a, b) => a.first - b.first || (a.id < b.id ? -1 : 1));
      const pcs = [], pr = state && state.profile && state.profile.wfw && state.profile.wfw.pieces;
      let ix = null; try { ix = M.wfw && M.wfw.index ? M.wfw.index(content) : null; } catch (e) { ix = null; }
      if (pr && typeof pr === 'object') for (const id of Object.keys(pr).sort((a, b) => (pr[a].at || 0) - (pr[b].at || 0))) {
        const pc = ix && ix.pieces ? ix.pieces.find((x) => x.id === id) : null;
        pcs.push({ id, title: pc ? pc.title : id, by: pc ? pc.by || '' : '', done: typeof pr[id].done === 'number' || got['wfw/piece:' + id] != null, n: pc && pc.lines ? pc.lines.length : 0 });
      }
      out.wfw = Object.assign({ id: 'wfw', lines, pieces: pcs, met: lines.length, lit: lines.filter((x) => x.lit).length }, followState(state, 'wfw'));
    }
    if (!M.track || M.track.get('mat')) {
      const books = M.books ? M.books.list(state, o.docs || {}) : [];
      let met = 0, lit = 0;
      books.forEach((b) => { met += b.met; lit += b.organic; });
      out.mat = Object.assign({ id: 'mat', books, met, lit, bound: books.filter((b) => b.bound).length }, followState(state, 'mat'));
    }
    return out;
  }

  M.town = { params, layout, build, mainKey, quarters, followState };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
