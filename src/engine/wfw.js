// Word for word engine (CONTRACTS-4 §4; PLAN-v2 §3; R9 §4). Pure: time and randomness come in. Passages, their item
// records (state.items['<id>#vb'], scheduling in rec.vb, never rec.fsrs: Word for word stays out of the word counts and due
// piles), cue levels and the hint ladder, grades, known cold, held-out lines, Spot-the-original lure sets, the
// meaning-first arm, and the player's difficulty profile (state.profile.wfw: dimensions stepped one at a time, a plateau
// rule with a stated reason, the verbatim span). The segment lives in src/engine/wfw-seg.js, Quick lines in wfw-quick.js.
//  • A passage: { id, track, lang, kind, text, words, toks, chunks: [[start, end)] over toks, units, swaps, band, who,
//    place, cue, audioKey?, piece?: { id, line, n } }. English ids 'wfw/<line id>'; Japanese ids are the sentence or story
//    line id (track ja).
//  • Cue levels: 0 the full line, 1 tiles (every word shown), 2 first letters of every word, 3 first letter of each chunk,
//    4 none. Only full typing at level 4 with no hint and no keyboard suggestion counts as cue-free.
//  • Known cold: exact, cue-free reproduction at least 7 days after the last exposure, on two separate days in two
//    contexts (listener or entry point); tiles and hints never count.
(function (M) { 'use strict';
  const DAY = 86400000;
  const SC = () => M.wfwScore;
  const params = {
    retention: 0.85, target: [0.7, 0.85], cueStart: 3, cueUp: 0.9, cueDown: 0.5, cueMin: 1, cueMax: 4,
    coldDays: 7, coldNeed: 2, coldCtx: 2, coldWindow: 60, twinMaxDays: 21, histKeep: 8, coldKeep: 6, roundMin: 4, roundMax: 8,
    plateauN: 3, gainEps: 0.05, roundsKeep: 12, evKeep: 10, mfWeek: 7, reviewsKeep: 600,
    holdEvery: 6, jaWordsMin: 80, jaUnknownMax: 0.2, jaKana: [0, 12, 20, 99],
    softCap: { base: 4000, perWord: 650, min: 6000, max: 30000 },
    rates: [1, 1.1, 1.2], delays: [0, 4000, 8000],
    listeners: ['yuki', 'mika', 'ken', 'hana']
  };
  // Difficulty dimensions per language (min..max); stepped one at a time in this order.
  // English passages gain the audio dimensions (listening without the text, another voice, faster audio) when the build
  // carries English clips (src/audio/wfw-index.js); Japanese passages keep one clip each (no voice dimension).
  const DIMS = {
    en: { len: [1, 3], exp: [0, 1], delay: [0, 2], mod: [0, 1], voice: [0, 1], rate: [0, 2] },
    ja: { len: [1, 3], exp: [0, 1], delay: [0, 2], mod: [0, 1], rate: [0, 2] }
  };
  const ORDER = ['len', 'exp', 'delay', 'mod', 'voice', 'rate'];
  const AUDIO_DIMS = { mod: 1, voice: 1, rate: 1 };
  const DIM_NAME = { len: 'longer lines', exp: 'one read instead of two', delay: 'a short pause before you answer', mod: 'listening without the text', voice: 'a new voice', rate: 'faster audio' };
  const DIM_EASE = { len: 'shorter lines', exp: 'two reads again', delay: 'answering straight away', mod: 'the text with the audio again', voice: 'the same voice again', rate: 'slower audio again' };
  // An adaptive change says what changes and why in plain words, never as a threshold (release candidate: the notice
  // read "Twist: longer lines. 97% of words exact on the first try is above 85%, so longer lines."):
  // "Longer lines from now on: you got 97% of the words right on the first try." / "Shorter lines for now: about half the
  // words were right on the first try." The same for every dimension and for Japanese passages.
  const DIM_UP = { len: 'Longer lines', exp: 'One read instead of two', delay: 'A short pause before you answer', mod: 'Listening without the text', voice: 'A new voice', rate: 'Faster audio' };
  const DIM_DOWN = { len: 'Shorter lines', exp: 'Two reads again', delay: 'Answering straight away', mod: 'The text with the audio again', voice: 'The same voice again', rate: 'Slower audio again' };
  function shareWords(pct, up) {
    if (up) return pct >= 100 ? 'you got every word right on the first try.' : 'you got ' + pct + '% of the words right on the first try.';
    return (pct < 20 ? 'only a few of the words were' : pct < 40 ? 'about a third of the words were' : pct < 58 ? 'about half the words were' : 'about two in three of the words were') + ' right on the first try.';
  }
  function changeNotice(dim, up, pct) { return { label: up ? DIM_UP[dim] + ' from now on' : DIM_DOWN[dim] + ' for now', reason: shareWords(pct, up) }; }
  const PLATEAU_LABEL = { switch: 'A different change next', shorten: 'Shorter lines for a while', meaning: 'Meaning first for a week' };
  // The notice a stored event shows (events saved before this wording are said the new way from their own fields)
  function notice(ev) {
    if (!ev) return null;
    if (ev.kind === 'twist' && /^(Twist|Easier): /.test(ev.label || '')) { const m = /(\d+)%/.exec(ev.reason || ''); return changeNotice(ev.dim, ev.dir > 0, m ? +m[1] : (ev.dir > 0 ? 90 : 50)); }
    if (ev.kind === 'plateau' && /^Three sessions/.test(ev.reason || '')) {
      const m = /gain on (.+), so the next change comes from (.+)\.$/.exec(ev.reason);
      return { label: PLATEAU_LABEL[ev.act] || 'Something new', reason: plateauReason(ev.act, m ? m[1] : null, m ? m[2] : null) };
    }
    return { label: ev.label, reason: ev.reason };
  }
  function plateauReason(act, cur, next) {
    if (act === 'switch') return 'three sessions brought no gain' + (cur ? ' on ' + cur : '') + (next ? ', so the next change comes from ' + next : ', so the next change comes from another side') + '.';
    if (act === 'shorten') return 'three sessions brought no gain, and shorter lines help more of each line stick.';
    return 'three sessions brought no gain, so every new line starts with its meaning, which helps some people keep the exact words.';
  }

  // ---------- passages ----------
  // Markup → display text, display words, chunk ranges (over display words), units and swaps (over display words).
  function parseMarkup(markup) {
    let src = String(markup || ''), who = null;
    const sp = /^([a-z]+):\s+/.exec(src);
    if (sp) { who = sp[1]; src = src.slice(sp[0].length); }
    const groups = [];
    let text = '', i = 0, chunkStarts = [0];
    while (i < src.length) {
      const c = src[i];
      if (src.startsWith(' / ', i)) { text += ' '; chunkStarts.push(text.length); i += 3; continue; }
      if (c === '{' || c === '[') {
        const close = src.indexOf(c === '{' ? '}' : ']', i);
        // an alternative marked ^ reads as naturally as the original in this line (judged by hand; Spot the original
        // balances on it, review2-items I2 and blind round 2): the mark is never shown or scored
        const raw = src.slice(i + 1, close).split('|'), alts = raw.map((a) => a.replace(/\^$/, '')), nat = raw.map((a, k) => k === 0 || /\^$/.test(a));
        groups.push({ unit: c === '{', alts, nat, at: text.length, len: alts[0].length });
        text += alts[0]; i = close + 1; continue;
      }
      text += c; i++;
    }
    // display words with their character offsets
    const words = [], offs = [];
    const re = /\S+/g; let m;
    while ((m = re.exec(text))) { words.push(m[0]); offs.push(m.index); }
    const wordAt = (pos) => { let k = 0; while (k + 1 < offs.length && offs[k + 1] <= pos) k++; return k; };
    const chunkW = chunkStarts.map((s) => wordAt(s));
    const chunks = chunkW.map((s, k) => [s, k + 1 < chunkW.length ? chunkW[k + 1] : words.length]).filter((c) => c[1] > c[0]);
    const span = (g) => [wordAt(g.at), wordAt(g.at + Math.max(0, g.len - 1)) + 1];
    return { text, words, chunks, who,
      units: groups.filter((g) => g.unit).map((g) => g.alts.slice()),
      swaps: groups.filter((g) => g.alts.length > 1).map((g) => ({ w: span(g), alts: g.alts.slice(), nat: g.nat.slice() })) };
  }
  // Display-word ranges → scoring-token ranges.
  function toTokRanges(ranges, toks) {
    return ranges.map((r) => { let s = -1, e = -1; toks.forEach((t, i) => { if (t.d >= r[0] && t.d < r[1]) { if (s < 0) s = i; e = i + 1; } }); return s < 0 ? null : [s, e]; }).filter(Boolean);
  }
  function enPassage(id, markup, extra) {
    const pm = parseMarkup(markup), et = SC().enTokens(pm.text);
    return Object.assign({ id: 'wfw/' + id, local: id, track: 'wfw', lang: 'en', kind: 'line', text: pm.text, words: pm.words, toks: et.toks,
      chunks: toTokRanges(pm.chunks, et.toks), chunkWords: pm.chunks, units: pm.units, swaps: pm.swaps, who: pm.who, nWords: pm.words.length }, extra || {});
  }
  // Japanese: chunks = a content word or name with the particles after it.
  function jaChunks(toks) {
    const out = [];
    toks.forEach((t, i) => { if (!out.length || !t.g) out.push([i, i + 1]); else out[out.length - 1][1] = i + 1; });
    return out;
  }
  function jaPassage(src, kind) {
    const toks = SC().jaTokens(src.parts), kana = toks.reduce((s, t) => s + Array.from(t.kana).length, 0);
    return { id: src.id, track: 'ja', lang: 'ja', kind: 'ja', src: kind, text: src.parts.map((p) => p.t).join(''), parts: src.parts, toks,
      chunks: jaChunks(toks), en: src.en || '', who: src.who || null, words: src.words || [], audioKey: src.audio || null, nKana: kana,
      band: kana <= params.jaKana[1] ? 1 : kana <= params.jaKana[2] ? 2 : 3, nWords: toks.length };
  }
  // A line of a Japanese pack (v2.1): track wfw, id 'wfw/<line id>'; its phrase groups come with it.
  function jaPackPassage(row) {
    const p = jaPassage({ id: 'wfw/' + row.id, parts: row.parts, en: row.en, words: row.known || [] }, 'pack');
    return Object.assign(p, { local: row.id, track: 'wfw', level: row.level || null, gloss: row.gloss || [], chunks: Array.isArray(row.chunks) && row.chunks.length ? row.chunks.map((c) => c.slice()) : p.chunks });
  }
  // A Shelf idea marked "learn word for word" as a passage on track mat (PLAN-v2 §4, CONTRACTS-5 §4): the idea's text as
  // the player has it, in phrase groups cut after , ; : and otherwise every four words; English only (the scorer reads
  // English; Japanese passages need readings). Ids 'mat/<docId>.<ideaId>', like the idea's own records.
  function matPassage(doc, idea) {
    if (!doc || !idea || doc.lang !== 'en' || !idea.text) return null;
    const text = String(idea.text).replace(/\s+/g, ' ').trim(), words = text.match(/\S+/g) || [];
    if (words.length < 2) return null;
    const chunkWords = [];
    let s0 = 0;
    words.forEach((w, i) => { if (i > s0 && (i - s0 >= 4 || /[,;:]$/.test(words[i - 1]))) { chunkWords.push([s0, i]); s0 = i; } });
    chunkWords.push([s0, words.length]);
    const et = SC().enTokens(text);
    const p = { id: 'mat/' + doc.id + '.' + idea.id, local: doc.id + '.' + idea.id, track: 'mat', lang: 'en', kind: 'mat', text, words, toks: et.toks,
      chunks: toTokRanges(chunkWords, et.toks), chunkWords, units: [], swaps: [], who: null, nWords: words.length, band: words.length <= 8 ? 1 : words.length <= 13 ? 2 : 3,
      doc: doc.id, idea: idea.id, title: doc.title || '', section: idea.section || null };
    return M.wfwPacks ? M.wfwPacks.enrichMat(p) : p;
  }
  const ixCache = new WeakMap();
  // index(content) → { lines (the 60 of v2.0), pieces, byId, over, packs: { <field>: { id, name, blurb, lang, lines } } }: every
  // line of every field is in byId (Japanese sentences and story lines on demand through jaIndex).
  function index(content) {
    const W = content && content.wfw;
    if (!W) return { lines: [], pieces: [], byId: {}, quick: null, over: [], packs: {} };
    const packs = M.wfwPacks ? content.wfwPacks || [] : [], more = content.wfwPieces || [], sig = packs.length + '/' + more.length + '/' + (content.wfwHard && M.wfwPacks ? 1 : 0);
    let ix = ixCache.get(W);
    if (ix && ix.sig === sig) return ix;
    ix = { sig, lines: [], pieces: [], byId: {}, packs: {}, quick: W.quick || null, cast: W.cast || {}, places: W.places || {} };
    for (const row of W.lines || []) {
      const f = row.split('|');
      const markup = f.slice(5).join('|');
      const p = enPassage(f[0], markup, { band: +f[1], who: f[2], place: f[3], cue: f[4] });
      ix.lines.push(p); ix.byId[p.id] = p;
    }
    for (const pc of (W.pieces || []).concat(more)) {
      const lines = pc.lines.map((mk, k) => {
        const p = enPassage(pc.id + '.' + (k + 1), mk, { kind: 'piece', piece: { id: pc.id, line: k, n: pc.lines.length }, band: 0 });
        p.band = p.nWords <= 8 ? 1 : p.nWords <= 13 ? 2 : 3;
        ix.byId[p.id] = p; return p;
      });
      const recite = (pc.recite || [[0, pc.lines.length]]).map((r, k) => {
        const mk = pc.lines.slice(r[0], r[1]).map((x) => x.replace(/^[a-z]+:\s+/, '')).join(' / ');
        const p = enPassage(pc.id + '.r' + (k + 1), mk, { kind: 'recital', piece: { id: pc.id, from: r[0], to: r[1], n: pc.lines.length, recital: k }, band: 3 });
        // a recital's chunks are its lines (the hint ladder works line by line)
        let w = 0; const lw = pc.lines.slice(r[0], r[1]).map((x) => { const n = parseMarkup(x).words.length; const c = [w, w + n]; w += n; return c; });
        p.chunks = toTokRanges(lw, p.toks); p.chunkWords = lw;
        ix.byId[p.id] = p; return p;
      });
      ix.pieces.push({ id: pc.id, kind: pc.kind, title: pc.title, by: pc.by, year: pc.year, source: pc.source, lines, recite });
    }
    // Overheard lines (exercise wfw-over): their own pool, never dealt as practice lines
    ix.over = (W.over || []).map((row) => {
      const f = row.split('|');
      const p = enPassage(f[0], f.slice(4).join('|'), { kind: 'over', who: f[1], place: f[2], cue: f[3], band: 0 });
      ix.byId[p.id] = p; return p;
    });
    if (M.wfwPacks) M.wfwPacks.extend(ix, content, { en: enPassage, jaPack: jaPackPassage, jaList: () => jaIndex(content).list });
    // every word of every passage is a real word for the typo rule
    const lex = SC().lexOf({});
    if (lex && lex.add) for (const id in ix.byId) if (ix.byId[id].lang === 'en') for (const t of ix.byId[id].toks) lex.add(t.n.replace(/'s$/, ''));
    ixCache.set(W, ix);
    return ix;
  }
  const jaCache = new WeakMap();
  function jaIndex(content) {
    let j = jaCache.get(content);
    if (j) return j;
    j = { byId: {}, list: [] };
    const plus = (p) => (M.wfwPacks ? M.wfwPacks.enrichJa(p) : p);
    for (const s of content.sents || []) if (s.parts && s.parts.length) { const p = plus(jaPassage(s, 'sent')); j.byId[p.id] = p; j.list.push(p); }
    for (const st of content.stories || []) for (const l of st.lines || []) if (l.parts && l.parts.length) { const p = plus(jaPassage(l, 'story')); p.story = st.id; j.byId[p.id] = p; j.list.push(p); }
    jaCache.set(content, j);
    return j;
  }
  function passage(content, id) {
    if (!id) return null;
    const ix = index(content);
    if (ix.byId[id]) return ix.byId[id];
    if (id.indexOf('wfw/') === 0 || id.indexOf('mat/') === 0) return null; // never a Japanese sentence: that index is large
    return jaIndex(content).byId[id] || null;
  }
  const keyOf = (id) => id + '#vb';

  // ---------- the player's profile ----------
  function dimsFor(lang) { const d = {}; for (const k in DIMS[lang]) d[k] = DIMS[lang][k][0]; return d; }
  function prof(state) {
    const p = (state.profile = state.profile || {});
    if (!p.wfw || typeof p.wfw !== 'object') p.wfw = { v: 1, upd: 0 };
    const w = p.wfw;
    w.dims = w.dims || {}; w.rot = w.rot || {}; w.win = w.win || {}; w.rounds = w.rounds || {}; w.ev = w.ev || [];
    w.span = w.span || {}; w.pieces = w.pieces || {}; w.arms = w.arms || { mf: 0, pl: 0 }; w.quick = w.quick || { blocks: [] };
    for (const lang of ['en', 'ja']) { w.dims[lang] = Object.assign(dimsFor(lang), w.dims[lang] || {}); if (typeof w.rot[lang] !== 'number') w.rot[lang] = 0; w.win[lang] = w.win[lang] || []; w.rounds[lang] = w.rounds[lang] || []; }
    w.plateau = w.plateau || { n: 0, act: 0 };
    return w;
  }
  // English audio (src/audio/wfw-index.js, M.content.wfwAudio): a line's clips, its home voice first; null without clips
  const enAudioOn = () => !!(M.content && M.content.wfwAudio && M.content.wfwAudio.lines);
  function enAudio(p) {
    const vs = enAudioOn() && p && p.lang === 'en' ? M.content.wfwAudio.lines[p.local] : null;
    if (!Array.isArray(vs) || !vs.length) return null;
    return { home: 'en:' + p.local, others: vs.slice(1).map((v) => 'en:' + p.local + '@' + v), voices: vs.slice() };
  }
  const dimsOf = (lang) => ORDER.filter((k) => DIMS[lang][k] && (lang !== 'en' || !AUDIO_DIMS[k] || enAudioOn()));
  // A round closes when enough first tries are in: the share decides one step on the current dimension (toward 70–85 %),
  // then the rotation moves on. Returns the stated change or null.
  function closeRound(w, lang, now) {
    const win = w.win[lang];
    if (win.length < params.roundMin) return null;
    const share = win.reduce((s, x) => s + x, 0) / win.length, n = win.length;
    w.win[lang] = [];
    const list = dimsOf(lang), D = DIMS[lang], dims = w.dims[lang];
    let ev = null, k = w.rot[lang] % list.length;
    const lo = params.target[0], hi = params.target[1], pct = Math.round(share * 100);
    if (share > hi || share < lo) {
      const up = share > hi;
      // the current dimension, or the next one that can still move this way
      for (let t = 0; t < list.length; t++) {
        const d = list[(k + t) % list.length], v = dims[d];
        if (up ? v < D[d][1] : v > D[d][0]) {
          dims[d] = v + (up ? 1 : -1);
          const nt = changeNotice(d, up, pct);
          ev = { kind: 'twist', dim: d, dir: up ? 1 : -1, to: dims[d], lang, at: now, label: nt.label, reason: nt.reason };
          k = (k + t) % list.length;
          break;
        }
      }
    }
    w.rot[lang] = (k + 1) % list.length;
    const rounds = w.rounds[lang];
    rounds.push({ at: now, n, share: Math.round(share * 1000) / 1000, step: ev ? ev.dir : 0 });
    if (rounds.length > params.roundsKeep) rounds.splice(0, rounds.length - params.roundsKeep);
    const pl = plateauCheck(w, lang, now);
    if (ev) { w.ev.push(ev); }
    if (pl) w.ev.push(pl);
    if (w.ev.length > params.evKeep) w.ev.splice(0, w.ev.length - params.evKeep);
    w.upd = now;
    return pl || ev;
  }
  // Plateau: no step up and no gain of 5 points over three rounds → switch dimension, shorten, or meaning first (in turn).
  function plateauCheck(w, lang, now) {
    const r = w.rounds[lang], N = params.plateauN;
    if (r.length < N + 1) return null;
    const last = r.slice(-N), before = r[r.length - N - 1];
    const gain = last.some((x) => x.step > 0) || last[last.length - 1].share - before.share >= params.gainEps;
    if (gain || (w.plateau.last && now - w.plateau.last < 2 * DAY && w.plateau.lang === lang)) return null;
    const list = dimsOf(lang), cur = list[(w.rot[lang] + list.length - 1) % list.length];
    const acts = ['switch', 'shorten', 'meaning'], act = acts[w.plateau.act % acts.length];
    w.plateau.act++; w.plateau.n++; w.plateau.last = now; w.plateau.lang = lang;
    let reason;
    if (act === 'switch') { w.rot[lang] = (w.rot[lang] + 1) % list.length; reason = plateauReason(act, DIM_NAME[cur], DIM_NAME[list[w.rot[lang]]]); }
    else if (act === 'shorten') { w.dims[lang].len = Math.max(DIMS[lang].len[0], w.dims[lang].len - 1); reason = plateauReason(act); }
    else { w.mfUntil = now + params.mfWeek * DAY; reason = plateauReason(act); }
    r.length = 0; // the next plateau needs three new rounds
    return { kind: 'plateau', act, lang, at: now, label: PLATEAU_LABEL[act], reason };
  }

  // ---------- items ----------
  function rec(state, id) { return (state.items || {})[keyOf(id)] || null; }
  // The meaning-first arm of a passage: randomised per player and passage (a hash), meaning first for everything during a
  // plateau week (marked as forced), plain for held-out lines (their protocol is fixed).
  function armOf(profileId, id, w, now, hold) {
    if (hold) return { arm: 'pl', forced: false };
    if (w && w.mfUntil && now < w.mfUntil) return { arm: 'mf', forced: true };
    return { arm: hash((profileId || 'local') + '/arm/' + id) % 2 ? 'mf' : 'pl', forced: false };
  }
  function newRec(state, id, now, armInfo, w, hold) {
    state.items = state.items || {};
    const r = { first: now, seen: now, upd: now, vb: null, cue: params.cueStart, arm: armInfo.arm, h: [], cold: [], lastExp: null };
    if (armInfo.forced) r.armForced = 1;
    if (hold) r.ho = { met: now };
    if (w) w.arms[r.arm === 'mf' ? 'mf' : 'pl']++;
    state.items[keyOf(id)] = r;
    return r;
  }
  // Grade of an attempt for the schedule (FSRS grades 1–4): the first try's exact share, the cue level and any help.
  function grade(o) {
    if (o.idk || o.share < 0.5) return 1;
    if (o.share < 0.9 || o.hints || o.cue <= 1 || o.mode === 'tiles') return 2;
    if (o.share === 1 && o.cue >= 4 && !o.hints && o.mode === 'type') return 4;
    return 3;
  }
  const dayOf = (t, tz) => Math.floor((t - (tz || 0) * 60000) / DAY);
  // Retrievability of a passage's exact wording now (null before its first cross-day review).
  function recall(r, now) { const f = r && r.vb; return f && f.S > 0 ? M.fsrs.R((now - f.last) / DAY, f.S) : null; }
  function isDue(r, now, tz) {
    if (!r || r.ho && !r.ho.done) return false;
    if (r.known && !(r.vb && recall(r, now) < params.retention)) return false;
    if (!r.vb) return dayOf(r.first, tz) < dayOf(now, tz);
    if (dayOf(r.vb.last, tz) === dayOf(now, tz)) return false;
    return r.vb.reps === 1 || recall(r, now) < params.retention;
  }
  // A cold check is due when the last exposure is a week old and the passage is not known cold yet.
  const coldDue = (r, now) => !!r && !r.known && r.lastExp != null && now - r.lastExp >= params.coldDays * DAY && !(r.ho && !r.ho.done);
  const heldDue = (r, now) => !!r && !!r.ho && !r.ho.done && now - r.ho.met >= params.coldDays * DAY;
  // Twins (review2-science S2, the rule agreed with m2): trained passages first met on the same local day as a held-out
  // passage of their district. They are the trained arm of "kept", an unselected sample whatever their cue level; each
  // gets one unannounced cue-free typed check a week after its first meeting (step twin7, standing in for that day's
  // review), dealt up to twinMaxDays after the meeting. → Set of passage ids
  function twins(state, tz) {
    const items = (state && state.items) || {}, days = {}, out = new Set();
    const trk = (k) => (M.track && M.track.rowOf ? M.track.rowOf(k) : 'wfw');
    for (const k in items) { const r = items[k]; if (k.slice(-3) === '#vb' && k.indexOf('mat/') !== 0 && r && r.ho && typeof r.ho.met === 'number') (days[trk(k)] = days[trk(k)] || new Set()).add(dayOf(r.ho.met, tz)); }
    for (const k in items) {
      const r = items[k];
      if (k.slice(-3) !== '#vb' || k.indexOf('mat/') === 0 || !r || r.ho || typeof r.first !== 'number') continue;
      if (days[trk(k)] && days[trk(k)].has(dayOf(r.first, tz))) out.add(k.slice(0, -3));
    }
    return out;
  }
  const twinDue = (r, now) => !!r && !r.ho && !(r.tw && r.tw.done) && typeof r.first === 'number' && now - r.first >= params.coldDays * DAY && now - r.first <= params.twinMaxDays * DAY;
  // Counts for measurement and known cold: full typing, cue level 4, no hint, no keyboard suggestion, no exposure first.
  function cueFree(o) { return o.mode === 'type' && o.cue >= params.cueMax && !o.hints && !o.sugg && !o.exposed && !o.idk; }
  // Record one attempt. o: { at, tz, step, mode, cue, share, exact, total, extra, hints, sugg, idk, exposed, ctx, second }
  // Returns { grade, cueTo, cold?: true, known?: true, ev? }.
  function apply(state, id, o) {
    const r = rec(state, id); if (!r) return null;
    // a line of the rehearsal (v2.1) moves along the stations (src/engine/wfw-station.js); the Shelf's ideas and recitals (o.v1) keep v2.0's rules
    if (!o.v1 && typeof o.right === 'boolean' && M.wfw.applyLine) return M.wfw.applyLine(state, id, o);
    const now = o.at, out = { grade: grade(o) };
    r.seen = now; r.upd = now;
    // the schedule moves on the day's first attempt only (cross-day FSRS); held-out lines are never trained
    const counts = !(r.ho && !r.ho.done) && o.step !== 'held';
    if (counts && (!r.vb || dayOf(r.vb.last, o.tz) !== dayOf(now, o.tz))) r.vb = M.fsrs.review(r.vb, out.grade, now);
    // cue level fades with success and comes back after a hard first try (tiles never move it up past 2 at once)
    if (counts && !o.idk && o.cue === r.cue) {
      if (o.share >= params.cueUp && r.cue < params.cueMax) r.cue++;
      else if (o.share < params.cueDown && r.cue > params.cueMin) r.cue--;
    }
    out.cueTo = r.cue;
    const flags = (o.hints ? 1 : 0) | (o.sugg ? 2 : 0) | (o.idk ? 4 : 0) | (o.exposed ? 8 : 0);
    r.h.push([now, Math.round(o.share * 100), o.mode, o.cue, o.ctx || '', flags, o.step || '']);
    if (r.h.length > params.histKeep) r.h.splice(0, r.h.length - params.histKeep);
    // known cold
    const coldTry = o.step === 'cold' && r.lastExp != null && now - r.lastExp >= params.coldDays * DAY;
    if (coldTry && cueFree(o) && o.exact === o.total && !o.extra) {
      // only successes within the window count together (review2-science S11)
      r.cold = r.cold.filter((c) => now - c[0] <= params.coldWindow * DAY);
      r.cold.push([now, o.ctx || '']);
      if (r.cold.length > params.coldKeep) r.cold.splice(0, r.cold.length - params.coldKeep);
      out.cold = true;
      const days = new Set(r.cold.map((c) => dayOf(c[0], o.tz))), ctxs = new Set(r.cold.map((c) => c[1]));
      if (!r.known && days.size >= params.coldNeed && ctxs.size >= params.coldCtx) { r.known = now; out.known = true; }
    } else if (coldTry && !r.known && r.cold && r.cold.length) {
      // a miss (or help, or "I don't know") on a cold check between two successes starts the count again (S11)
      r.cold = [];
      out.coldReset = true;
    }
    // held-out: the one meeting, then the unannounced check a week later (afterwards it joins training)
    if (r.ho && o.step === 'held') { r.ho.share = Math.round(o.share * 100); }
    // a twin's week check (S2): the trained arm's own measurement row; it also counts as that day's review
    if (!r.ho && o.step === 'twin7') { r.tw = Object.assign({ at: now, share: o.idk ? 0 : Math.round(o.share * 100), free: cueFree(o) || (o.idk && o.mode === 'type' && o.cue >= params.cueMax && !o.hints && !o.sugg) ? 1 : 0 }, o.idk ? { idk: 1 } : {}); r.tw.done = now; }
    // the week check completes the hold-out (no Spot follows it any more); "I don't know" is a miss, kept as one (S1)
    if (r.ho && o.step === 'held7') { r.ho.d7 = Object.assign({ at: now, share: o.idk ? 0 : Math.round(o.share * 100), free: cueFree(o) || (o.idk && o.mode === 'type' && o.cue >= params.cueMax && !o.hints && !o.sugg) ? 1 : 0 }, o.idk ? { idk: 1 } : {}); r.ho.done = now; }
    if (r.ho && o.step === 'held7spot') { r.ho.d7 = Object.assign(r.ho.d7 || { at: now }, { spot: o.share === 1 ? 1 : 0 }); r.ho.done = now; }
    // every attempt ends with the whole line on screen: that is an exposure
    r.lastExp = now;
    return out;
  }
  // Would this attempt make the passage known cold? (the exercise shows it on the spot; apply() records it later)
  function wouldKnow(state, id, o) {
    const r = rec(state, id);
    if (!r || r.known || o.step !== 'cold' || r.lastExp == null || o.at - r.lastExp < params.coldDays * DAY) return false;
    if (!(cueFree(o) && o.exact === o.total && !o.extra)) return false;
    const cold = r.cold.filter((c) => o.at - c[0] <= params.coldWindow * DAY).concat([[o.at, o.ctx || '']]);
    return new Set(cold.map((c) => dayOf(c[0], o.tz))).size >= params.coldNeed && new Set(cold.map((c) => c[1])).size >= params.coldCtx;
  }
  // The listener for a trial: a cold check picks one the passage has not been told to in a cold success yet.
  function listenerFor(r, rng, cold, speaker) {
    const L = params.listeners.filter((x) => x !== speaker), used = new Set(((r && r.cold) || []).map((c) => String(c[1]).split(':')[0]));
    const free = cold ? L.filter((x) => !used.has(x)) : L;
    const pool = free.length ? free : L;
    return pool[rng.int(pool.length)];
  }
  function softCapMs(p) {
    const n = p.lang === 'ja' ? Math.ceil(p.nKana / 3) : p.nWords, c = params.softCap;
    return Math.max(c.min, Math.min(c.max, c.base + c.perWord * n));
  }

  // ---------- cues and hints ----------
  const firstChar = (s) => Array.from(String(s || '').replace(/^[^\p{L}\p{N}]+/u, ''))[0] || '';
  // The cue line shown while typing at a cue level: an array of chunk strings ('' at level 4).
  function cueLine(p, level) {
    if (level >= 4) return [];
    const W = chunkWordsOf(p);
    if (level <= 0) return W.map((ws) => ws.join(' '));
    if (level === 2) return W.map((ws) => ws.map((x) => firstChar(x) + '_').join(' '));
    if (level === 3) return W.map((ws) => firstChar(ws[0]) + '…');
    return W.map((ws) => ws.join(' '));
  }
  // Display words grouped by chunk (Japanese: each chunk's kana).
  function chunkWordsOf(p) {
    if (p.lang === 'ja') return p.chunks.map((c) => p.toks.slice(c[0], c[1]).map((t) => t.kana));
    return (p.chunkWords || [[0, p.words.length]]).map((c) => p.words.slice(c[0], c[1]));
  }
  // The hint ladder for one chunk: 1 first letter of the chunk, 2 first letters of its words, 3 the chunk with gaps, 4 the chunk.
  function hintFor(p, chunk, level) {
    const ws = chunkWordsOf(p)[chunk] || [];
    const sep = p.lang === 'ja' ? '' : ' ';
    if (level <= 1) return firstChar(ws[0]) + '…';
    if (level === 2) return ws.map((x) => firstChar(x) + '…').join(sep);
    if (level === 3) return ws.map((x) => Array.from(x).map((ch, i) => (i === 0 || i % 2 === 0 || !/[\p{L}\p{N}]/u.test(ch) ? ch : '_')).join('')).join(sep);
    return ws.join(sep);
  }

  // ---------- Spot the original ----------
  // Fix round 1 (review2-items I1-I3). The original O and three rewordings with no centre and no per-position majority:
  // either a square of two swaps (O, O+A, O+B, O+A+B: every option one change from two others, two from the third) or a
  // simplex of three (O, O+A+B, O+A+C, O+B+C: every pair two changes apart); at every swap half the options keep the
  // original word. Every change in a set reads as naturally as the original (alternatives marked ^ in the content), so a
  // reader's sense of the natural phrasing has nothing to go on (blind round 2). Among such sets, one is drawn aiming at
  // O being the shortest option one time in four, the longest one in four, the commonest-worded (mean Zipf of its words,
  // English wordfreq) one in four and the rarest one in four, as any option is; a line whose paraphrases leave O stuck
  // in one place on either measure is not used for Spot. pivot: the option farthest from O in letters (logged as pv).
  function applySwaps(p, picks) {
    const words = p.words.slice(), repl = [];
    picks.forEach((x) => repl.push({ w: x.sw.w, alt: x.alt }));
    repl.sort((a, b) => b.w[0] - a.w[0]);
    for (const x of repl) {
      let alt = x.alt;
      const orig = words.slice(x.w[0], x.w[1]).join(' ');
      const lead = /^[^A-Za-z0-9]*/.exec(orig)[0], trail = /[^A-Za-z0-9]*$/.exec(orig)[0];
      if (/^[A-Z]/.test(orig.replace(/^[^A-Za-z]+/, '')) && x.w[0] === 0) alt = alt.charAt(0).toUpperCase() + alt.slice(1);
      words.splice(x.w[0], x.w[1] - x.w[0], lead + alt + trail);
    }
    return words.join(' ');
  }
  const zipfOf = (t) => (M.shelfForms && typeof M.shelfForms.zipfOf === 'function' ? M.shelfForms.zipfOf(t, 'en') : null);
  // where O sits among the options on one measure: 0 the lowest (a tie included: a reader picking the lowest still finds
  // it half the time), 2 the highest, 1 strictly between
  const classOf = (vals) => { const o = vals[0], rest = vals.slice(1); return o <= Math.min.apply(null, rest) ? 0 : o >= Math.max.apply(null, rest) ? 2 : 1; };
  function spotSets(p) {
    if (p._spot !== undefined) return p._spot;
    const sw = (p.swaps || []).filter((s) => s.alts.length > 1), out = [];
    const meanZ = (t) => { const zs = SC().enNorm(t).map((w) => zipfOf(w)); return zs.some((z) => z == null) ? null : zs.reduce((a, b) => a + b, 0) / zs.length; };
    const picks = [];
    sw.forEach((s, i) => s.alts.slice(1).forEach((alt, k) => picks.push({ i, sw: s, alt, nat: !!(s.nat && s.nat[k + 1]) })));
    const sets = [];
    for (let x = 0; x < picks.length; x++) for (let y = x + 1; y < picks.length; y++) {
      if (picks[x].i === picks[y].i) continue;
      sets.push([[picks[x]], [picks[y]], [picks[x], picks[y]]]); // square
      for (let z = y + 1; z < picks.length; z++) {
        if (picks[z].i === picks[x].i || picks[z].i === picks[y].i) continue;
        sets.push([[picks[x], picks[y]], [picks[x], picks[z]], [picks[y], picks[z]]]); // simplex
      }
    }
    for (const lures of sets) {
      const texts = [p.text].concat(lures.map((ps) => applySwaps(p, ps.map((q) => ({ sw: q.sw, alt: q.alt })))));
      if (new Set(texts.map((x) => SC().enNorm(x).join(' '))).size < 4) continue;
      const zs = texts.map(meanZ);
      // content words each option shares with the others (fewest: a reader's "the odd wording")
      const cw = texts.map((x) => new Set(SC().enNorm(x).filter((w) => w.length > 3)));
      const ov = cw.map((a, k) => cw.reduce((t, b, j) => t + (j === k ? 0 : [...a].filter((w) => b.has(w)).length), 0));
      const ls = texts.map((x) => x.length), tie = ls.slice(1).some((v) => v === ls[0] && (v === Math.min.apply(null, ls) || v === Math.max.apply(null, ls)));
      const strict = (v) => (v[0] < Math.min.apply(null, v.slice(1)) ? 0 : v[0] > Math.max.apply(null, v.slice(1)) ? 2 : 1); // shared-word counts tie often
      // naturalness: rewordings made only of changes that read as naturally as the original (marked ^); a set whose three
      // rewordings are all natural leaves a reader's sense of the natural phrasing nothing to go on
      const natural = lures.every((ps) => ps.every((q) => q.nat));
      out.push({ texts, len: classOf(ls), z: zs.some((v) => v == null) ? null : classOf(zs), ov: strict(ov), natural, tie });
    }
    // only sets whose rewordings are all natural are used (blind round 2: readers who guessed by the natural wording found
    // the original 5 times in 8)
    out.splice(0, out.length, ...out.filter((c) => c.natural));
    // where O can sit on each measure; usable only when it can sit between and at one end at least (stuck in one place,
    // or only at the two ends, O would stand out)
    const reach = (k) => { const r = new Set(out.map((c) => c[k])); return r.has(null) ? '012' : [0, 1, 2].filter((v) => r.has(v)).join(''); };
    const R = { len: reach('len'), z: reach('z'), ov: reach('ov') };
    const ok = out.length && ['012', '01', '12'].indexOf(R.len) >= 0 && ['012', '01', '12'].indexOf(R.z) >= 0 && R.ov !== '0';
    if (spotSets.debug) spotSets.debug(p, out, R);
    Object.defineProperty(p, '_spot', { value: ok ? { sets: out, reach: R } : null, enumerable: false, configurable: true });
    return p._spot;
  }
  function lureSet(p, rng) {
    if (p.lang !== 'en') return null;
    const sp = spotSets(p);
    if (!sp) return null;
    const all = sp.sets;
    // targets: O's place on length and on frequency. With all three places open: the lowest one time in four, between two
    // in four, the highest one in four (as any option); with one end closed, that end never and the other one time in
    // three (so "pick the lowest", "the highest" and "one between" each find O at most one time in three). Shared words:
    // a softer target, lowest / between / highest as with three places.
    const drawIn = (r) => { const u = rng.next(); if (r === '01') return u < 1 / 3 ? 0 : 1; if (r === '12') return u < 1 / 3 ? 2 : 1; return u < 0.25 ? 0 : u < 0.75 ? 1 : 2; };
    const T = { len: drawIn(sp.reach.len), z: drawIn(sp.reach.z), ov: drawIn(sp.reach.ov) };
    // length and frequency first, shared words after; a set where O ties for the shortest or longest is avoided
    const fit = (x) => (x.len === T.len ? 5 : 0) + (x.z == null || x.z === T.z ? 3 : 0) + (x.ov === T.ov ? 2 : 0) - (x.tie ? 0.5 : 0);
    const top = Math.max.apply(null, all.map(fit)), c = all.filter((x) => fit(x) === top);
    const set = c[rng.int(c.length)].texts;
    const options = rng.shuffle(set.slice());
    let far = 1;
    for (let k = 2; k < 4; k++) if (Math.abs(set[k].length - set[0].length) > Math.abs(set[far].length - set[0].length)) far = k;
    return { options, answerIdx: options.indexOf(set[0]), pivot: options.indexOf(set[far]) };
  }

  // ---------- meaning first ----------
  // A quick gist tap before the words: the line's key words against two other lines' (English), or the meaning in English
  // against two other sentences (Japanese).
  function gistFor(p, pool, rng) {
    const keyWords = (q) => (q.units || []).map((u) => u[0]).filter((x) => !/^[A-Z]/.test(x) || q.units.length < 4).slice(0, 3);
    let right, others;
    if (p.lang === 'ja') {
      right = p.en; others = rng.shuffle(pool.filter((q) => q.id !== p.id && q.en && q.en !== p.en)).slice(0, 2).map((q) => q.en);
    } else {
      right = keyWords(p).join(' · ');
      const used = new Set(keyWords(p));
      others = rng.shuffle(pool.filter((q) => q.id !== p.id && (q.units || []).length >= 3 && !keyWords(q).some((x) => used.has(x)))).slice(0, 2).map((q) => keyWords(q).join(' · '));
    }
    if (!right || others.length < 2) return null;
    const options = rng.shuffle([right].concat(others));
    return { options, answerIdx: options.indexOf(right) };
  }

  // ---------- held-out lines ----------
  function hash(s) { let h = 0x811c9dc5; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  // One English line in six is held out (fixed per player and line): met once, checked unannounced a week later.
  const isHeld = (profileId, id) => hash((profileId || 'local') + '/' + id) % params.holdEvery === 0;

  // ---------- measurement data (CONTRACTS-5 §3; m2's readouts read it; shape settled in REQUESTS.md) ----------
  // measureData(state, now, { tz, content }) → { track, items, firsts, reviews }, ids and numbers only:
  //  • items: held-out lines (met once under the fixed protocol; the unannounced typed check a week later, ok = the first
  //    try's exact share, then the spot-the-original check, ok 0/1) and trained passages with cold checks (typed a week or
  //    more after the last exposure); day = the protocol's 7, gap = the actual days.
  //  • firsts: each trained passage's first attempt on a later day than its first meeting (none when that attempt was
  //    tiles or say-aloud, or when the log no longer reaches back to it); d = its length band.
  //  • reviews: attempts on a later day than the passage's previous exposure (held-out checks left out), with the gap and
  //    the schedule's stability just before the attempt (S, logged with the row; null for rows from before it was).
  // Held-out rows come from the records, the rest from the log (Weekly Cup rows carry no passage key). Pure.
  function measureData(state, now, opts) {
    opts = opts || {};
    const C = opts.content || M.content, tz = opts.tz || 0, items = [], firsts = [], reviews = [], recs = (state && state.items) || {}, log = (state && state.log) || [];
    // the language is read from the passage (a Japanese pack line has an id 'wfw/…' too); an id no longer in the content: its form
    const info = (id) => { const p = C && C.wfw ? passage(C, id) : null; return { lang: p ? p.lang : /^wfw\/j[a-z]+\d/.test(id) || id.indexOf('wfw/') !== 0 ? 'ja' : 'en', kind: p ? p.kind : null, band: p ? p.band : null }; };
    const rowTrack = (k) => (M.track && M.track.rowOf ? M.track.rowOf(k) : 'wfw');
    const r4 = (x) => Math.round(x * 1e4) / 1e4;
    for (const k of Object.keys(recs).sort()) {
      const r = recs[k];
      if (k.slice(-3) !== '#vb' || !r || !r.ho || typeof r.ho.met !== 'number') continue;
      const id = k.slice(0, -3), checks = [], d7 = r.ho.d7, nf = info(id);
      if (d7 && typeof d7.at === 'number' && d7.at <= now) {
        const gap = Math.round(((d7.at - r.ho.met) / DAY) * 10) / 10;
        if (d7.share != null) checks.push(Object.assign({ at: d7.at, day: params.coldDays, gap, ok: d7.idk ? 0 : d7.share / 100, form: 'type', cueFree: !!d7.free }, d7.idk ? { idk: true } : {}));
        if (d7.spot != null) checks.push({ at: d7.at, day: params.coldDays, gap, ok: d7.spot ? 1 : 0, form: 'spot', cueFree: true });
      }
      items.push({ id, track: rowTrack(k), held: true, firstMet: r.ho.met, checks, lang: nf.lang, kind: nf.kind });
    }
    // twins (S2): the trained arm, listed from their first meeting (checks empty until their week check)
    const tw = twins(state, tz);
    for (const id of Array.from(tw).sort()) {
      const r = recs[id + '#vb'], t = r && r.tw, checks = [];
      if (!r || r.first > now) continue;
      if (t && typeof t.at === 'number' && t.at <= now) checks.push(Object.assign({ at: t.at, day: params.coldDays, gap: Math.round(((t.at - r.first) / DAY) * 10) / 10, ok: t.idk ? 0 : t.share / 100, form: 'type', cueFree: !!t.free }, t.idk ? { idk: true } : {}));
      items.push({ id, track: rowTrack(id + '#vb'), held: false, kind: 'twin', firstMet: r.first, checks, lang: info(id).lang, passage: info(id).kind });
    }
    // the previous exposure: any row of the passage, or its first meeting when the log still holds every row of the
    // district or reaches back that far (otherwise it is unknown)
    let logStart = null, nRows = 0;
    for (const e of log) if (e && typeof e.at === 'number' && typeof e.key === 'string' && e.key.slice(-3) === '#vb') { if (logStart == null) logStart = e.at; nRows++; }
    const whole = nRows < (M.track && M.track.logMax ? M.track.logMax('wfw') : 2000) - 200;
    const known = (r) => !!r && typeof r.first === 'number' && (whole || r.first >= logStart - DAY);
    const lastAt = {}, trained = {}, firstDone = {};
    for (const e of log) {
      if (!e || typeof e.at !== 'number' || typeof e.key !== 'string' || e.key.slice(-3) !== '#vb' || e.at > now) continue;
      const id = e.key.slice(0, -3), r = recs[e.key];
      let prev = lastAt[id];
      if (prev == null && known(r) && r.first < e.at) prev = r.first;
      lastAt[id] = e.at;
      const x = e.x;
      if (e.ex !== 'wfw' || !x || typeof x.sh !== 'number') continue;
      const held = !!(r && r.ho) || x.st === 'held' || x.st === 'held7';
      // "I don't know" is a miss (share 0, idk) and never drops the check; cueFree says only whether help was used (S1)
      const share = e.idk ? 0 : x.sh / 100, free = x.md === 'type' && x.cu >= params.cueMax && !x.hn && !x.sg, idk = e.idk ? { idk: true } : {};
      const scored = x.md !== 'tiles' && x.md !== 'say', form = x.md || null;
      const gap = prev == null ? null : r4((e.at - prev) / DAY);
      if (!held && known(r) && !firstDone[id] && dayOf(e.at, tz) > dayOf(r.first, tz)) {
        firstDone[id] = true;
        if (scored) firsts.push(Object.assign({ id, track: rowTrack(e.key), firstMet: r.first, at: e.at, ok: share, form, cueFree: free, d: info(id).band, lang: x.lg || info(id).lang }, idk));
      }
      if (scored && x.st !== 'held' && x.st !== 'held7' && prev != null && dayOf(e.at, tz) > dayOf(prev, tz)) {
        reviews.push(Object.assign({ id, track: rowTrack(e.key), at: e.at, gap, S: typeof x.S === 'number' ? x.S : null, ok: share, form, cueFree: free, lang: x.lg || info(id).lang }, idk));
      }
      // a trained passage's own cold check (a week or more after its last exposure): kind 'cold', a sample selected by cue
      // level, so it stays out of the held/trained contrast (m2 reads the twins for that); twins keep only their twin check
      if (x.st === 'cold' && !held && !tw.has(id) && gap != null && gap >= params.coldDays) {
        const nf = info(id), row = trained[id] || (trained[id] = { id, track: rowTrack(e.key), held: false, kind: 'cold', firstMet: r && typeof r.first === 'number' ? r.first : null, checks: [], lang: nf.lang, passage: nf.kind });
        row.checks.push(Object.assign({ at: e.at, day: params.coldDays, gap: Math.round(gap * 10) / 10, ok: share, form, cueFree: free }, idk));
      }
    }
    Object.keys(trained).sort().forEach((id) => items.push(trained[id]));
    // Overheard lines (wfw-over): each line heard once in passing and its one unannounced ask (share of words kept)
    const wp = state && state.profile && state.profile.wfw, over = [];
    if (wp && wp.over && wp.over.h) for (const id of Object.keys(wp.over.h).sort()) {
      const h = wp.over.h[id], a = wp.over.a && wp.over.a[id];
      if (typeof h !== 'number' || h > now) continue;
      over.push({ id, track: 'wfw', heard: h, asked: a && a[0] <= now ? a[0] : null, gap: a && a[0] <= now ? Math.round(((a[0] - h) / DAY) * 10) / 10 : null, ok: a && a[0] <= now ? a[1] / 100 : null });
    }
    return { track: 'wfw', items, firsts, reviews: reviews.slice(-params.reviewsKeep), over };
  }

  M.wfw = Object.assign(M.wfw || {}, { params, DIMS, ORDER, DIM_NAME, DIM_EASE, DIM_UP, DIM_DOWN, notice, changeNotice, parseMarkup, enPassage, jaPassage, jaPackPassage, jaChunks, index, jaIndex, passage, keyOf,
    prof, closeRound, plateauCheck, rec, armOf, newRec, grade, recall, isDue, coldDue, heldDue, cueFree, apply, wouldKnow, listenerFor, softCapMs,
    cueLine, chunkWordsOf, hintFor, applySwaps, lureSet, spotSets, twins, twinDue, gistFor, isHeld, hash, dayOf, measureData, enAudio, enAudioOn, dimsOf, AUDIO_DIMS, matPassage });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
