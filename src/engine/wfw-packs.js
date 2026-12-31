// Word for word, v2.1: the lines as the rehearsal sees them (CONTRACTS-6 §2). A field is a pack of lines
// (src/content/packs/*.js; 'town' = the 60 lines of v2.0). Every passage gains:
//   pack (field id), topic (names the line without its wording), gist (one plain sentence that says what it means), say,
//   src (author and work), hard (display word indices; Japanese: scoring words), hardToks (scoring words), size, marks 1 to 4, like (stems of
//   its content words), heart 1 when readers knew the line by heart.
// Hard words come from blind readers (M.content.wfwHard); a line they have not read yet falls back to the words whose
// paraphrase reads as naturally as the original (marked ^). Figures, in digits or words, always count as hard: they are
// typed whole and have to be exact. Pure: no clock, no randomness.
(function (M) { 'use strict';
  const SC = () => M.wfwScore;
  const params = { marks: [10, 15, 20], hardFree: 2, topicMax: 64, likeShared: 2, likeJac: 0.2, openN: 2 };
  // function words any reader restores: never hard by the fallback rule
  const PLAIN = new Set(('a an the of to in on at and or is are was were be been it its that which who whom whose with for by from as has have had do does did ' +
    'he she they we you i his her their our your my me him them us this these those there not no so if than then').split(' '));
  const NUMBER = new Set(('zero two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty ' +
    'thirty forty fifty sixty seventy eighty ninety hundred thousand million billion').split(' '));
  const JA_NUM = /[0-9０-９〇一二三四五六七八九十百千万]/;
  // words that are written with a number and name none (the best, one person, two people, one thing, together …)
  const JA_NONUM = /^(一番|一人|二人|一つ|一緒|一応|一部|一方|一般|一生|一体|一気|一向|八百屋|一昨[日年])/;
  const jaFigure = (t) => !t.g && JA_NUM.test(t.surf) && !JA_NONUM.test(t.surf);
  // A normalised scoring word that is a figure ("one" is left out: it is mostly a pronoun)
  const isFigure = (n) => (M.wfwSpell ? M.wfwSpell.figure(n) : /^\d/.test(n) || NUMBER.has(n));
  const STOP2 = new Set(('any every each all both when while where after before because until unless without within between about over under only never always still more most less least much many ' +
    'one even must need needs last next other another same own through during against along among across behind below above').split(' '));
  const stem = (w) => (w.length > 4 ? w.replace(/(ings?|ed|es|s|ly)$/, '') : w.replace(/s$/, ''));

  function hardOf(p, H) {
    const set = new Set(), m = H && H.hard && Array.isArray(H.hard[p.local]) ? H.hard[p.local] : null;
    if (p.lang === 'ja') {
      if (m) m.forEach((i) => { if (i >= 0 && i < p.toks.length) set.add(i); });
      p.toks.forEach((t, i) => { if (jaFigure(t)) set.add(i); else if (!m && p.fresh && p.fresh.some((x) => t.surf.indexOf(x) >= 0)) set.add(i); });
      return Array.from(set).sort((a, b) => a - b);
    }
    if (m) m.forEach((i) => { if (i >= 0 && i < p.words.length) set.add(i); });
    else (p.swaps || []).forEach((s) => {
      if (!(s.nat || []).slice(1).some(Boolean)) return;
      for (let i = s.w[0]; i < s.w[1]; i++) { const n = SC().enNorm(p.words[i])[0]; if (n && !PLAIN.has(n)) set.add(i); }
    });
    p.toks.forEach((t) => { if (isFigure(t.n)) set.add(t.d); });
    return Array.from(set).sort((a, b) => a - b);
  }
  const marksOf = (size) => { let k = 1; for (const x of params.marks) if (size > x) k++; return k; };
  function likeOf(p) {
    if (p.lang === 'ja') return Array.from(new Set(p.toks.filter((t) => !t.g).map((t) => (t.stems && t.stems[0]) || t.kana).filter((x) => x.length > 1)));
    const st = SC().STOP;
    return Array.from(new Set(p.toks.map((t) => t.n).filter((w) => w.length > 2 && !st.has(w) && !STOP2.has(w) && !isFigure(w)).map(stem)));
  }
  // The fields of one passage; x: { pack, topic, gist, say, src }
  function enrich(p, x, H) {
    if (!p) return p;
    Object.assign(p, { pack: x.pack, topic: x.topic || '', gist: x.gist || null, say: x.say || null });
    if (x.src) p.src = x.src;
    p.hard = hardOf(p, H);
    const hs = new Set(p.hard);
    p.hardToks = p.lang === 'ja' ? p.hard.slice() : p.toks.map((t, i) => (hs.has(t.d) ? i : -1)).filter((i) => i >= 0);
    if (H && H.byHeart && H.byHeart[p.local]) p.heart = 1;
    p.size = p.nWords + (p.heart ? 0 : Math.max(0, p.hard.length - params.hardFree));
    p.marks = marksOf(p.size);
    p.like = likeOf(p);
    p.open = p.toks.slice(0, params.openN).map((t) => t.n || t.kana).join(' ');
    return p;
  }
  const short = (s) => { s = String(s || ''); if (s.length <= params.topicMax) return s; const c = s.slice(0, params.topicMax), k = c.lastIndexOf(' '); return (k > 20 ? c.slice(0, k) : c) + '…'; };

  // Two lines that must not be out together (PLAN-v2.1 §2: similar lines in the gap do harm): the same line, neighbours
  // of one Piece, the same first words, the same topic head in one field, or shared content words.
  const headOf = (p) => String(p.topic || '').split(':')[0].trim().toLowerCase();
  function alike(p, q) {
    if (!p || !q) return false;
    if (p.id === q.id) return true;
    if (p.lang !== q.lang) return false;
    if (p.piece && q.piece && p.piece.id === q.piece.id) return true;
    if (p.open && p.open === q.open) return true;
    if (p.pack === q.pack && p.lang === 'en' && headOf(p) && headOf(p) === headOf(q)) return true;
    const a = p.like || [], b = new Set(q.like || []);
    let k = 0;
    for (const w of a) if (b.has(w)) k++;
    if (p.lang === 'ja') return k >= 3 || (k >= 2 && k / Math.max(1, Math.min(a.length, b.size)) >= 0.6);
    return k >= params.likeShared || k / Math.max(1, a.length + b.size - k) > params.likeJac;
  }

  const TOWN = { id: 'town', lang: 'en', name: 'Town life', blurb: 'Short everyday lines, heard around the town.' };
  // Sentences and story lines of the Japanese district (built only when somebody asks for them)
  const JSENT = { id: 'jsent', lang: 'ja', name: 'Sentences and stories', blurb: 'Lines made of the Japanese words you have met.' };
  // Adds the fields to the index of src/engine/wfw.js (ix.lines, ix.pieces, ix.byId exist already)
  function extend(ix, content, make) {
    const H = content.wfwHard || null, packs = ix.packs = {};
    ix.lines.forEach((p) => enrich(p, { pack: 'town', topic: p.cue }, H));
    packs.town = Object.assign({}, TOWN, { n: ix.lines.length, lines: ix.lines });
    const later = (o, n, build) => { let l = null; o.n = n; Object.defineProperty(o, 'lines', { enumerable: false, configurable: true, get: () => l || (l = build()) }); return o; };
    for (const pk of content.wfwPacks || []) {
      if (!pk || !pk.id || packs[pk.id]) continue;
      packs[pk.id] = later({ id: pk.id, name: pk.name, blurb: pk.blurb, lang: pk.lang || 'en' }, (pk.lines || []).length, () => {
        const lines = (pk.lines || []).map((row) => {
          let p;
          if (pk.lang === 'ja') {
            p = make.jaPack(row);
            p.fresh = Array.isArray(row.new) ? row.new.slice() : [];
            enrich(p, { pack: pk.id, topic: row.cue, gist: row.en, say: row.say, src: row.src }, H);
          } else {
            const f = String(row).split('|');
            p = make.en(f[0], f.slice(4).join('|'), { band: 0 });
            p.band = p.nWords <= 8 ? 1 : p.nWords <= 13 ? 2 : 3;
            p.cue = f[1];
            enrich(p, { pack: pk.id, topic: f[1], gist: f[2], say: f[3], src: pk.src && pk.src[f[0]] }, H);
          }
          ix.byId[p.id] = p;
          return p;
        });
        make.words(lines);
        return lines;
      });
    }
    packs.jsent = later(Object.assign({}, JSENT), null, () => make.jaList());
    ix.pieces.forEach((pc) => pc.lines.concat(pc.recite || []).forEach((p) => enrich(p, { pack: 'pieces', topic: pc.title }, H)));
    return ix;
  }
  // a Japanese sentence or story line, or a Shelf idea, on its own
  const enrichJa = (p) => enrich(p, { pack: 'jsent', topic: short(p.en), gist: null }, null);
  const enrichMat = (p) => enrich(p, { pack: 'mat', topic: short(p.title), gist: null }, null);

  M.wfwPacks = { params, PLAIN, NUMBER, isFigure, hardOf, marksOf, likeOf, enrich, enrichJa, enrichMat, extend, alike, stem };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
