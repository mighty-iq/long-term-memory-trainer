// The Shelf, text side (PLAN-v2 §4; CONTRACTS-4 §5; R10 Q1-Q3, Q6). Pasted text → sections (a long text enters as a
// series) → ideas (fact, definition, step, exact) → the wordings of the AI-free forms: cz cloze at changing positions,
// rv reverse cloze from "X is / means Y", nx what comes next (or just before), or steps in order (a window, a missing
// step, which procedure), rc recall a section, rg recognition with lures from the player's other ideas, ak the
// player's own question. Text is kept as pasted; NFKC is used only for matching. Japanese and Russian are split with
// the browser's Intl.Segmenter (a regex fallback where it is missing). Pure: no DOM, no Date.now, no Math.random.
// v2.0 (CONTRACTS-5 §1–§3): ap, an application question the AI helper made from the player's text (labelled AI-made),
// is one more form of an idea: its items come from ctx.ai or the document's sidecar record ('<docId>~ai', read from
// memory); at most one review in three per idea (never when one of the idea's last two wordings was ap); never for a
// set-aside idea, never on a twin's reserved term; a flagged item leaves for good. Probes and first checks never use it.
(function (M) { 'use strict';
  const params = { secMin: 70, secMax: 240, ideaMinWords: 4, ideaMaxWords: 70, termsMax: 3, stepsMin: 3, orWindow: 4, fillWindow: 4, nxMaxWords: 22,
    commonShare: 0.4, titleMax: 80, termMaxWords: 5 };
  const FORMS = ['cz', 'rv', 'nx', 'or', 'rc', 'rg', 'ak', 'ap'];
  // how hard a form is to answer (recognition → cued → free): the session aims the mix at the player's success rate
  const LEVEL = { rg: 0, nx: 1, or: 1, cz: 2, rv: 2, ap: 2, rc: 3, ak: 3 };

  // ---- normalisation (matching only; the text itself is never changed) ----
  const nfkc = (s) => String(s == null ? '' : s).normalize('NFKC');
  const toHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  // lower case, NFKC, ё → е, katakana → hiragana, punctuation out, spaces collapsed
  function norm(s) {
    return toHira(nfkc(s).toLowerCase()).replace(/ё/g, 'е').replace(/[‘’‛′`]/g, "'")
      .replace(/[^\p{L}\p{N}'\s]+/gu, ' ').replace(/(^|\s)'+|'+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const normTerm = (s, lang) => { let t = norm(s); if (lang === 'en') t = t.replace(/^(?:the|a|an) /, ''); return t; };

  // ---- language: Japanese (kana or kanji), Russian (Cyrillic), else English rules for any Latin script ----
  function langOf(text) {
    const s = String(text || '').slice(0, 6000);
    let ja = 0, ru = 0, lat = 0;
    for (const ch of s) {
      if (/[぀-ヿ㐀-鿿]/.test(ch)) ja++;
      else if (/[Ѐ-ӿ]/.test(ch)) ru++;
      else if (/[A-Za-zÀ-ɏ]/.test(ch)) lat++;
    }
    if (ja >= 10 && ja * 3 >= lat) return 'ja';
    if (ru > lat) return 'ru';
    return 'en';
  }

  // ---- stop words (cloze targets skip them) ----
  const STOP = {
    en: new Set(('a about above after again against all almost also although always am among an and another any are around as at be because been before ' +
      'being below between both but by called can cannot could did do does doing done down during each either else enough even ever every few for from ' +
      'further get gets got had has have having he her here hers him his how however i if in into is it its itself just less like made make makes many ' +
      'may me might more most much must my near neither never no nor not now of off often on once one only onto or other others our out over own per ' +
      'perhaps quite rather really same see seen she should since so some something sometimes still such than that the their them then there these ' +
      'they thing things this those though through thus to too toward towards under until up upon us used uses using very via was way we well were what ' +
      'when where whether which while who whom whose why will with within without would yet you your first second third next last also lot lots part ' +
      'parts kind kinds called mean means example new old good great small large big long short high low inside outside behind beside across along ' +
      'away back front already soon later today must makes making moves moving goes going comes coming takes taking gives given keeps become becomes ' +
      'became turns turned look looks looked feel feels felt seem seems seemed need needs needed help helps want wants tell tells told say says said ' +
      'show shows shown try tries put puts set sets let lets ask asks went came took gave found find finds keep kept left right true often usually ' +
      'only even ever whole every each together across around about against').split(' ')),
    ru: new Set(('а без более бы был была были было быть в вам вас весь во вот все всего всех вы где да даже для до его ее если есть еще же за здесь ' +
      'и из или им их к как когда кто ли либо мне может мы на над нас не него нее нет ни них но ну о об однако он она они оно от очень по под при с ' +
      'со так также такой там те тем то того тоже той только том ты у уже хотя чего чем что чтобы чье чья эта эти это этого этой этом этот я ' +
      'который которая которые которого которой котором можно нужно надо будет будут было себя свой своя свои своих этих тех всё раз два три ' +
      'затем потом сначала наконец также поэтому однако кроме после перед между через около внутри снова очень всегда часто иногда тогда сейчас ' +
      'именно почти лишь более менее многие много мало каждый каждая каждое другой другая другие').split(' ').map((w) => w.replace(/ё/g, 'е')))
  };

  // ---- segmentation ----
  const segCache = {};
  function segmenter(lang, gran) {
    const k = lang + ':' + gran;
    if (segCache[k] !== undefined) return segCache[k];
    let s = null;
    try { if (typeof Intl !== 'undefined' && Intl.Segmenter) s = new Intl.Segmenter(lang, { granularity: gran }); } catch (e) { s = null; }
    return (segCache[k] = s);
  }
  // abbreviations an English sentence may not end on (the segmenter splits after "Dr." and "e.g.", R10 A31)
  const ABBR = /(?:^|\s)(?:dr|mr|mrs|ms|st|prof|sr|jr|vs|etc|e\.g|i\.e|no|fig|approx|ca|cf|al|mt|ft|inc|ltd|co|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|[a-z])\.$/i;
  function sentences(text, lang) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    let out = null;
    const seg = segmenter(lang === 'ja' ? 'ja' : lang === 'ru' ? 'ru' : 'en', 'sentence');
    if (seg) { try { out = Array.from(seg.segment(t), (x) => x.segment.trim()).filter(Boolean); } catch (e) { out = null; } }
    if (!out) out = lang === 'ja' ? t.split(/(?<=[。！？!?])/) : t.split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}"“«(])/u);
    out = out.map((x) => x.trim()).filter(Boolean);
    const merged = [];
    for (const s of out) {
      const prev = merged[merged.length - 1];
      if (prev != null && lang !== 'ja' && ABBR.test(prev)) merged[merged.length - 1] = prev + ' ' + s;
      else merged.push(s);
    }
    return merged;
  }
  // Word tokens with their offsets: [{ w, i, like }]. Japanese through the word segmenter; adjacent kanji or katakana
  // pieces join into one compound (冷蔵 + 庫 → 冷蔵庫).
  const JA_CONTENT = /^[゠-ヿ㐀-鿿々０-９0-9ー]+$/;
  function words(text, lang) {
    const t = String(text || ''), out = [];
    if (lang === 'ja') {
      const seg = segmenter('ja', 'word');
      const parts = [];
      if (seg) { try { for (const x of seg.segment(t)) parts.push({ w: x.segment, i: x.index, like: !!x.isWordLike }); } catch (e) { parts.length = 0; } }
      if (!parts.length) { const re = /[゠-ヿ㐀-鿿々ー0-9０-９]+|[぀-ゟ]+|[A-Za-z]+/g; let m; while ((m = re.exec(t))) parts.push({ w: m[0], i: m.index, like: true }); }
      for (const p of parts) {
        const last = out[out.length - 1];
        if (last && JA_CONTENT.test(last.w) && JA_CONTENT.test(p.w) && last.i + last.w.length === p.i && (last.w + p.w).length <= 8) { last.w += p.w; continue; }
        out.push({ w: p.w, i: p.i, like: p.like });
      }
      return out;
    }
    const re = /\d[\d,.]*\d%?|\d%?|[\p{L}\p{N}][\p{L}\p{N}'’-]*[\p{L}\p{N}]|[\p{L}\p{N}]/gu;
    let m;
    while ((m = re.exec(t))) out.push({ w: m[0], i: m.index, like: true });
    return out;
  }
  const wordCount = (text, lang) => (lang === 'ja' ? Math.ceil(Array.from(String(text || '').replace(/\s+/g, '')).length / 2.5) : words(text, lang).length);

  // ---- blocks and sections ----
  // A heading: a markdown "#" line, or one short line with no sentence ending followed by more text.
  const LIST = /^\s*(?:(\d{1,2})[.)．）]|[-*•·▪◦]|\((\d{1,2})\)|([①-⑳]))\s*/;
  function blocks(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), out = [];
    let para = [];
    const flush = () => { if (para.length) { out.push({ type: 'p', text: para.join(' ').replace(/\s+/g, ' ').trim() }); para = []; } };
    for (let k = 0; k < lines.length; k++) {
      const raw = lines[k], line = raw.trim();
      if (!line) { flush(); continue; }
      const md = /^#{1,6}\s+(.+)$/.exec(line);
      if (md) { flush(); out.push({ type: 'h', text: md[1].trim() }); continue; }
      const li = LIST.exec(line);
      if (li && line.replace(LIST, '').trim().length > 1) {
        flush();
        const n = li[1] || li[2] ? parseInt(li[1] || li[2], 10) : li[3] ? li[3].charCodeAt(0) - 0x245f : null;
        out.push({ type: 'li', text: line.replace(LIST, '').trim(), n });
        continue;
      }
      let next = '';
      for (let j = k + 1; j < lines.length && !next; j++) next = lines[j].trim();
      const short = line.length <= 70 && !/[.!?。！？:;…,、]$/.test(line) && line.split(/\s+/).length <= 10;
      if (short && !para.length && next && (k === 0 || !(lines[k - 1] || '').trim())) { out.push({ type: 'h', text: line }); continue; }
      // a list item that wrapped onto the next line keeps its continuation
      const last = out[out.length - 1];
      if (!para.length && last && last.type === 'li' && (lines[k - 1] || '').trim()) { last.text += ' ' + line; continue; }
      para.push(line);
    }
    flush();
    return out;
  }
  // Sections of about secMin–secMax words: headings start a section, paragraphs join until the section is long enough,
  // a long paragraph splits at sentence ends; list items stay with their section (a procedure is not cut in half
  // unless it is very long).
  function sections(text, lang) {
    lang = lang || langOf(text);
    const bl = blocks(text), out = [];
    let cur = null;
    const words0 = (s) => wordCount(s, lang);
    const start = (title) => { cur = { title: title || null, parts: [], words: 0 }; out.push(cur); };
    const add = (b) => { cur.parts.push(b); cur.words += words0(b.text); };
    for (const b of bl) {
      if (b.type === 'h') { if (!cur || cur.parts.length) start(b.text.slice(0, params.titleMax)); else cur.title = b.text.slice(0, params.titleMax); continue; }
      if (!cur) start(null);
      const w = words0(b.text);
      if (b.type === 'p' && w > params.secMax) {
        // split a long paragraph at sentence ends into pieces of about secMax words
        let piece = [];
        let pw = 0;
        for (const s of sentences(b.text, lang)) {
          const sw = words0(s);
          if (pw && pw + sw > params.secMax) { if (cur.words >= params.secMin) start(cur.title); add({ type: 'p', text: piece.join(' ') }); piece = []; pw = 0; }
          piece.push(s); pw += sw;
        }
        if (piece.length) { if (cur.words >= params.secMin && cur.words + pw > params.secMax) start(cur.title); add({ type: 'p', text: piece.join(' ') }); }
        continue;
      }
      const listGoesOn = b.type === 'li' && cur.parts.length && cur.parts[cur.parts.length - 1].type === 'li' && cur.words < params.secMax * 2;
      if (cur.words >= params.secMin && cur.words + w > params.secMax && !listGoesOn) start(cur.title);
      add(b);
    }
    // a tiny last section joins the one before it (same title or none)
    const res = out.filter((s) => s.parts.length);
    for (let k = res.length - 1; k > 0; k--) if (res[k].words < params.secMin / 2 && res[k - 1].words + res[k].words <= params.secMax * 1.5 && (!res[k].title || res[k].title === res[k - 1].title)) {
      res[k - 1].parts = res[k - 1].parts.concat(res[k].parts); res[k - 1].words += res[k].words; res.splice(k, 1);
    }
    // repeated titles of a split section read "Title (2)"
    const seen = {};
    return res.map((s, k) => {
      let title = s.title;
      if (title) { seen[title] = (seen[title] || 0) + 1; if (seen[title] > 1) title += ' (' + seen[title] + ')'; }
      return { id: 's' + (k + 1), title, parts: s.parts, text: s.parts.map((p) => (p.type === 'li' ? '• ' : '') + p.text).join('\n'), words: s.words };
    });
  }

  // ---- ideas ----
  const SEQ = { en: /^(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|then|next|after(?:wards| that| this)?|finally|lastly|last|now|step \d+)\b[,:]?\s*/i,
    ru: /^(?:сначала|затем|потом|после (?:этого|того)|наконец|в конце|далее|шаг \d+)[,:]?\s*/i, ja: /^(?:まず|最初に|次に|それから|その後|最後に|続いて)[、，]?/ };
  const IMPER = /^(?:add|mix|pour|place|put|take|turn|remove|cut|open|close|press|hold|wait|check|fill|heat|let|make|set|use|keep|stir|cover|connect|attach|insert|choose|select|click|write|repeat|start|stop|leave|rinse|wash|dry|measure|water|tap|plug|unplug|fold|lift|lower|move|run|save|type|enter|find|mark|label|count|weigh|warm|cool|boil|bake|soak|spread|trim|loosen|tighten|wipe|clean|apply|allow|bring|return|discard|gently|slowly|carefully)\b/i;
  const RU_IMPER = /^[\p{L}-]+(?:ите|йте|ьте)\b/u;
  // "X is a Y", "X means Y", "Y is called X", "XとはYのことです", "X — это Y", "Y называется X" → { term, body }
  function definition(text, lang) {
    const s = String(text).trim().replace(/[.!?。．]+$/, '');
    let m;
    const clean = (x) => String(x || '').trim().replace(/^(?:an?|the)\s+/i, '').replace(/[,;:]+$/, '').trim();
    const shortTerm = (x) => { const w = x.split(/\s+/).filter(Boolean); return x.length >= 2 && w.length <= params.termMaxWords && !/[,;:]/.test(x); };
    if (lang === 'ja') {
      if ((m = /^(.{1,20}?)(?:とは|というのは)[、,]?(.{4,}?)(?:のこと)?(?:です|だ|である|をいう|を指す)?$/.exec(s)) && shortTerm(m[1])) return { term: m[1].trim(), body: m[2].trim() };
      if ((m = /^(.{4,}?)を(?:「)?(.{1,15}?)(?:」)?と(?:いう|いいます|呼ぶ|呼びます|呼ばれる)$/.exec(s))) return { term: m[2].trim(), body: m[1].trim() };
      return null;
    }
    if (lang === 'ru') {
      if ((m = /^(.{2,40}?)\s+[—–-]\s+(?:это\s+)?(.{6,})$/.exec(s)) && shortTerm(m[1])) return { term: m[1].trim(), body: m[2].trim() };
      if ((m = /^(.{6,}?)\s+называ(?:ется|ются|ют)\s+(.{2,40})$/i.exec(s)) && shortTerm(m[2])) return { term: m[2].trim(), body: m[1].trim() };
      if ((m = /^(.{2,40}?)\s+означает\s+(.{6,})$/i.exec(s)) && shortTerm(m[1])) return { term: m[1].trim(), body: m[2].trim() };
      return null;
    }
    if ((m = /^(.{6,}?)\s+(?:is|are)\s+(?:called|known as|named)\s+(.{2,60})$/i.exec(s)) && shortTerm(clean(m[2]))) return { term: clean(m[2]), body: m[1].trim() };
    if ((m = /^(.{2,60}?)\s+(?:means|refers to|stands for)\s+(.{6,})$/i.exec(s)) && shortTerm(clean(m[1]))) return { term: clean(m[1]), body: m[2].trim() };
    if ((m = /^((?:an?|the)\s+)?([A-Za-z][\w'-]*(?:\s+[\w'-]+){0,3}?)\s+(?:is|are)\s+((?:an?|the|one of the)\s+.{8,})$/i.exec(s)) && shortTerm(m[2]) && !STOP.en.has(m[2].toLowerCase())) {
      return { term: m[2].trim(), body: m[3].trim() };
    }
    return null;
  }

  const DET = new Set('the a an this that these those its their his her our your my some any each every no one two three several many few'.split(' '));
  // nouns a sentence frame predicts ("for about a week", "on its side", "at the bottom"): poor gaps whatever their rank
  const FRAME = new Set(('week weeks day days month months year years hour hours minute minutes second seconds side sides top bottom end ' +
    'edge half time times place way piece bit couple number amount lot sort kind sorts kinds front middle centre center rest').split(' '));
  // Item validity (fix round 1, review2-items S1-S4, blind readers): gaps go where a reader cannot guess them, lures fit
  // the gap. zipfMid/zipfWeight: a word's gap score rises as it gets rarer than zipfMid (Zipf scale, src/content/
  // wfw-freq.js) and falls as it gets commoner; zipfCommon: at or above it a word is one the sentence frame predicts
  // ("for about a week", "on its side") and loses one more point; numbersMany: a sentence with that many numbers lets one
  // be worked out from the others, so its numbers keep only numDerived of the number bonus; defBonus: the defined term
  // ranks high but no longer first by rule (a reader who knows the idea guesses it from the definition).
  const itemParams = { zipfMid: 3.8, zipfWeight: 0.9, zipfCommon: 5.0, numbersMany: 3, numDerived: 0.5, defBonus: 3,
    lureLenMin: 0.67, lureLenMax: 1.5, lureZipf: 0.8, lureCount: 1.2, lureForm: 3, longestKeep: 0.25 };
  // English word frequency on the Zipf scale (wordfreq, src/content/wfw-freq.js); a phrase is as rare as its rarest
  // content word; a word missing from the list is rarer than the list's floor. → number, or null when the list is not
  // loaded or the language is not English.
  let zipfMap = null;
  function zipfOf(term, lang) {
    if (lang && lang !== 'en') return null;
    const src = M.content && M.content.wfwFreq;
    if (!src || !Array.isArray(src.bins)) return null;
    if (!zipfMap) {
      zipfMap = new Map();
      src.bins.forEach((s, k) => {
        let prev = '';
        for (const e of String(s || '').split(',')) { if (!e) continue; const n = parseInt(e[0], 36) || 0; const w = prev.slice(0, n) + e.slice(1); zipfMap.set(w, src.min + (k + 0.5) * src.step); prev = w; }
      });
    }
    const ws = String(term || '').toLowerCase().match(/[a-z]+/g);
    if (!ws) return null;
    let z = Infinity;
    for (const w of ws) {
      if (ws.length > 1 && STOP.en.has(w)) continue;
      const v = zipfMap.has(w) ? zipfMap.get(w) : src.min - src.step;
      if (v < z) z = v;
    }
    return z === Infinity ? null : z;
  }
  // Key terms of a sentence, best first: numbers, names and words a reader cannot guess from the sentence (rare words
  // outrank common ones; a word the frame predicts ranks low), capitalised names joined into one term, a defined term
  // high; words found in most ideas of the document (its topic) rank low. → [{ t, i }] (text as written, offset)
  function terms(text, lang, ctx) {
    ctx = ctx || {};
    const ws = words(text, lang), stop = STOP[lang] || STOP.en, cand = [], P = itemParams;
    const df = ctx.df || {}, nIdeas = Math.max(1, ctx.nIdeas || 1);
    const nNums = ws.filter((x) => /^\d/.test(x.w)).length;
    // rarer than zipfMid scores up, commoner scores down; a word the sentence frame predicts loses one more point
    const rarity = (t) => { const z = zipfOf(t, lang); return z == null ? 0 : (P.zipfMid - z) * P.zipfWeight - (z >= P.zipfCommon ? 1 : 0); };
    for (let k = 0; k < ws.length; k++) {
      const x = ws[k], low = norm(x.w);
      if (!low) continue;
      const num = /^\d/.test(x.w);
      let ok, score = 0;
      if (lang === 'ja') {
        const n = Array.from(x.w).length;
        ok = num || (JA_CONTENT.test(x.w) && (n >= 2 || (x.like && /[\u3400-\u9fff]/.test(x.w))));
        score = n >= 2 ? n / 3 : 0.3;
      }
      else {
        const caps = /^\p{Lu}/u.test(x.w) && k > 0, acro = /^\p{Lu}{2,}$/u.test(x.w);
        ok = num || acro || (!stop.has(low) && Array.from(low).length >= (lang === 'ru' ? 5 : 4)) || (caps && !stop.has(low));
        // capitalised words in a row make one name (Appian Way, Roman Empire)
        if (ok && caps && !num) {
          let j = k, txt = x.w;
          while (j + 1 < ws.length && /^\p{Lu}/u.test(ws[j + 1].w) && ws[j + 1].i - (ws[j].i + ws[j].w.length) <= 1 && j - k < 3) { j++; txt = text.slice(x.i, ws[j].i + ws[j].w.length); }
          if (j > k) { cand.push({ t: txt, i: x.i, s: 3 + j - k + Math.max(0, rarity(txt)) }); k = j; continue; }
        }
        score = Math.min(Array.from(low).length, 10) / 10 + (caps ? 1.5 : 0) + (acro ? 1 : 0);
        // English nouns tend to follow a determiner (the evaporator, its heat); adverbs and verb forms make poor gaps
        if (lang === 'en' && !caps) {
          const p1 = k > 0 ? norm(ws[k - 1].w) : '', p2 = k > 1 ? norm(ws[k - 2].w) : '';
          if (DET.has(p1) || (DET.has(p2) && !STOP.en.has(p1))) score += FRAME.has(low) ? 0 : 1.5;
          if (FRAME.has(low)) score -= 2; // "for about a week", "on its side": the frame predicts these
          if (/(?:ly|ing|ed)$/.test(low)) score -= 1.5;
          // "the refrigerant flows": a word in -s right after a noun (or "then") is likely its verb
          if (/[^s']s$/.test(low) && p1 && !DET.has(p1) && (!STOP.en.has(p1) || /^(?:then|also|often|still|never|always|now)$/.test(p1))) score -= 1.2;
        }
        // Russian verb and adjective endings make poorer gaps than nouns
        if (lang === 'ru') { if (/(?:ть|ться|ет|ит|ут|ют|ят|ат|ся|сь)$/.test(low)) score -= 1; else if (/(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ым|им|ыми|ими|ую|юю)$/.test(low)) score -= 0.6; }
      }
      if (!ok) continue;
      // a number is hard to guess, unless the sentence holds enough numbers to work it out from the others
      if (num) score += nNums >= P.numbersMany ? 2 * P.numDerived : 2;
      else if (lang === 'en' && !/^\p{Lu}{2,}$/u.test(x.w)) score += rarity(low);
      const f = df[low] || 0;
      if (f >= 2 && f / nIdeas <= params.commonShare) score += 1;
      if (f / nIdeas > params.commonShare && nIdeas >= 4) score -= 2.5;
      cand.push({ t: x.w, i: x.i, s: score });
    }
    if (ctx.def && ctx.def.term) {
      const at = String(text).indexOf(ctx.def.term);
      if (at >= 0) cand.push({ t: ctx.def.term, i: at, s: P.defBonus + Math.min(Array.from(ctx.def.term).length, 10) / 10 + (lang === 'en' ? rarity(ctx.def.term) : 0) });
    }
    cand.sort((a, b) => b.s - a.s || a.i - b.i);
    const out = [], used = [];
    for (const c of cand) {
      const n = normTerm(c.t, lang);
      if (!n || out.some((o) => normTerm(o.t, lang) === n)) continue;
      if (used.some(([a, b]) => c.i < b && c.i + c.t.length > a)) continue;
      out.push({ t: c.t, i: c.i }); used.push([c.i, c.i + c.t.length]);
      if (out.length >= params.termsMax) break;
    }
    return out;
  }

  // Ideas of a document: one sentence each (very short ones join the next), kinds from the text. Steps: list items or
  // sequence/imperative sentences, when a section has stepsMin or more of them. → ideas in reading order
  function ideas(secs, lang) {
    const out = [];
    for (const sec of secs) {
      const sIdeas = [];
      for (const part of sec.parts) {
        const sents = part.type === 'li' ? [part.text] : sentences(part.text, lang);
        let carry = '';
        for (let k = 0; k < sents.length; k++) {
          const s = (carry ? carry + ' ' : '') + sents[k];
          if (wordCount(s, lang) < params.ideaMinWords && k < sents.length - 1 && part.type !== 'li') { carry = s; continue; }
          carry = '';
          sIdeas.push({ text: s, li: part.type === 'li', n: part.n });
        }
        if (carry) { if (sIdeas.length) sIdeas[sIdeas.length - 1].text += ' ' + carry; else sIdeas.push({ text: carry, li: part.type === 'li' }); }
      }
      const stepLike = sIdeas.map((x) => x.li || (SEQ[lang] || SEQ.en).test(x.text) || (lang === 'en' && IMPER.test(x.text)) || (lang === 'ru' && RU_IMPER.test(x.text)));
      const nSteps = stepLike.filter(Boolean).length;
      const proc = nSteps >= params.stepsMin && nSteps >= sIdeas.length / 2;
      let order = 0;
      sIdeas.forEach((x, k) => {
        const idea = { id: 'i' + (out.length + 1), section: sec.id, text: x.text, kind: 'fact' };
        if (proc && stepLike[k]) { idea.kind = 'step'; idea.step = order++; }
        else { const d = definition(x.text, lang); if (d) { idea.kind = 'definition'; idea.def = d; } }
        out.push(idea);
      });
    }
    // document frequency of words across ideas (topic words rank low as cloze targets)
    const df = {};
    for (const it of out) { const seen = new Set(); for (const w of words(it.text, lang)) { const n = norm(w.w); if (n && !seen.has(n)) { seen.add(n); df[n] = (df[n] || 0) + 1; } } }
    for (const it of out) it.terms = terms(it.text, lang, { df, nIdeas: out.length, def: it.def });
    return out;
  }

  // ---- building a document ----
  // build(text, { title, src, id, lang }) → { id, title, lang, src, text, sections:[{id,title,text}], ideas:[…] }
  // Ideas carry { id, section, text, kind, forms: { terms:[{t,i}], def, step, ak:[] } }.
  function titleOf(text, secs) {
    const first = secs.find((s) => s.title);
    if (first) return first.title;
    const line = String(text || '').trim().split('\n')[0] || 'Untitled';
    const w = line.split(/\s+/).slice(0, 8).join(' ');
    return (w.length > params.titleMax ? w.slice(0, params.titleMax) : w) + (line.length > w.length ? '…' : '');
  }
  function docId(text) { const n = norm(text); return 'd' + (M.util ? M.util.hash(n) : 0).toString(36) + n.length.toString(36); }
  function build(text, o) {
    o = o || {};
    const lang = o.lang || langOf(text);
    const secs = sections(text, lang), list = ideas(secs, lang);
    const doc = { id: o.id || docId(text), title: (o.title || titleOf(text, secs)).slice(0, params.titleMax), lang, src: o.src || 'paste', text: String(text),
      sections: secs.map((s) => ({ id: s.id, title: s.title, text: s.text, words: s.words })),
      ideas: list.map((it) => ({ id: it.id, section: it.section, text: it.text, kind: it.kind, forms: { terms: it.terms, def: it.def || null, step: it.step == null ? null : it.step, ak: [] } })) };
    return doc;
  }
  // A starter text arrives with hand-checked ideas: { id, title, text, ideas:[{ text, kind, terms:[…], def, step, section }] }
  function fromStarter(st) {
    const lang = st.lang || 'en', secs = st.sections || [{ id: 's1', title: st.title }];
    // a section's text is its ideas in order: sentences run on as a paragraph, steps stand on numbered lines
    const textOf = (sid) => {
      const lines = [];
      let para = [];
      for (const x of st.ideas.filter((y) => (y.section || 's1') === sid)) {
        if (x.kind === 'step') { if (para.length) { lines.push(para.join(' ')); para = []; } lines.push((x.step + 1) + '. ' + x.text); } else para.push(x.text);
      }
      if (para.length) lines.push(para.join(' '));
      return lines.join('\n');
    };
    const sections0 = secs.map((s) => { const text = s.text || textOf(s.id); return { id: s.id, title: s.title || null, text, words: wordCount(text, lang) }; });
    const doc = { id: st.id, title: st.title, lang, src: 'starter', text: sections0.map((s) => (s.title ? '# ' + s.title + '\n' : '') + s.text).join('\n\n'), sections: sections0, ideas: [] };
    st.ideas.forEach((x, k) => {
      const ts = (x.terms || []).map((t) => ({ t, i: x.text.indexOf(t) })).filter((t) => t.i >= 0);
      doc.ideas.push({ id: 'i' + (k + 1), section: x.section || 's1', text: x.text, kind: x.kind || 'fact',
        forms: { terms: ts, def: x.def || null, step: x.step == null ? null : x.step, ak: [], lures: x.lures || null } });
    });
    return doc;
  }

  // ---- wordings ----
  const BLANK = '_____';
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The sentence with every occurrence of the term blanked (English plurals too), so the stem never gives it away.
  function blankOut(text, term, lang) {
    const t = String(term || '');
    if (!t) return text;
    if (lang === 'ja') return String(text).split(t).join(BLANK);
    const re = new RegExp('(^|[^\\p{L}\\p{N}])' + escRe(t) + (lang === 'en' ? "(?:e?s|'s)?" : '') + '(?=$|[^\\p{L}\\p{N}])', 'giu');
    return String(text).replace(re, (m, pre) => pre + BLANK);
  }
  const typeOf = (t, lang) => (/^\d/.test(t) ? 'num' : lang !== 'ja' && /^\p{Lu}/u.test(t) ? 'name' : 'word');
  // Character bigram overlap (Dice), for near-duplicate and "centre" checks.
  function grams(s) { const a = norm(s), g = new Set(); for (let k = 0; k < a.length - 1; k++) g.add(a.slice(k, k + 2)); return g; }
  function dice(a, b) { const A = grams(a), B = grams(b); if (!A.size || !B.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return (2 * n) / (A.size + B.size); }

  // The English form of a term, so lures fit the gap: how many words, plural or not, an -ly/-ing/-ed ending, and
  // whether it takes "an" rather than "a".
  const tailOf = (t) => { const w = String(t).trim().toLowerCase().split(/\s+/); return w[w.length - 1] || ''; };
  const nWords = (t) => String(t).trim().split(/\s+/).filter(Boolean).length;
  const pluralEn = (t) => { const w = tailOf(t); return w.length > 3 && /^[a-z]+s$/.test(w) && !/(?:ss|us|is|ics|ness)$/.test(w); };
  const suffixEn = (t) => { const w = tailOf(t); return /ly$/.test(w) && w.length > 4 ? 'ly' : /ing$/.test(w) && w.length > 5 ? 'ing' : /ed$/.test(w) && w.length > 4 ? 'ed' : ''; };
  const anEn = (t) => {
    const s = String(t).trim().toLowerCase();
    if (/^\d/.test(s)) return /^(?:8|11|18)(?:[^\d]|$)|^8\d*(?:[^\d]|$)|^(?:11|18)\d{3}(?:[^\d]|$)/.test(s.replace(/,/g, ''));
    return (/^[aeiou]/.test(s) && !/^(?:uni|use|usu|uti|ura|ure|uro|eu|one|once|ewe)/.test(s)) || /^(?:hour|honest|honou?r|heir)/.test(s);
  };
  // the article right before the gap ("a _____", "an _____"), or ''
  const articleBefore = (stem) => ((/(?:^|[^\p{L}])(an?)\s+_____/iu.exec(String(stem || '')) || [])[1] || '').toLowerCase();
  // How many ideas of a document, other than one, hold a term (whole words, English plurals too): a lure that appears
  // all over the text beside an answer that appears nowhere else gives the answer away (review2-items S1).
  function counter(doc, skipId, lang) {
    if (!doc || !Array.isArray(doc.ideas)) return null;
    const texts = doc.ideas.filter((x) => x.id !== skipId && x.kind !== 'exact').map((x) => ' ' + norm(x.text) + ' ');
    const memo = new Map();
    return (term) => {
      const n = normTerm(term, lang);
      if (!n) return 0;
      if (memo.has(n)) return memo.get(n);
      const forms = lang === 'en' ? [n, n + 's', n + 'es', n.replace(/(?:es|s)$/, '')] : [n];
      const c = texts.filter((t) => forms.some((f) => f && (lang === 'ja' ? t.indexOf(f) >= 0 : t.indexOf(' ' + f + ' ') >= 0))).length;
      memo.set(n, c);
      return c;
    };
  }
  // Lures for a term: terms of the player's ideas of the same kind (a number for a number, a name for a name), in the
  // same form (as many words, plural for plural, the same -ly/-ing/-ed ending, the article before the gap still right),
  // of similar length and frequency, never in the stem, never a near twin of the answer; ideas from the same document
  // first (things that can be confused, R10 A9-A10), as often elsewhere in the text as the answer (o.count). Numbers
  // also get nearby numbers. → [text] (may be short); out.cue is true when the answer still stands out as the option
  // found least or most often in the rest of the text.
  function lureTerms(answer, pool, n, rng, o) {
    o = o || {};
    const P = itemParams, lang = o.lang || 'en', na = normTerm(answer, lang), stem = norm(o.stem || '');
    // a word capitalised only because it starts the sentence is a word, not a name: its lures are words, capitalised
    const startWord = !!o.atStart && lang !== 'ja' && /^\p{Lu}\p{Ll}*$/u.test(String(answer).split(/\s+/)[0]) && !/\s\p{Lu}/u.test(answer);
    const type = startWord ? 'word' : typeOf(answer, lang);
    const shape = (t) => (/\p{L}/u.test(t) ? 'a' : '') + String(t).replace(/\D/g, '').length; // "312 BC" is no lure for "1,100"
    const len = Array.from(na).length, seen = new Set([na]), cands = [];
    const cap = (t) => (startWord ? t.charAt(0).toUpperCase() + t.slice(1) : t);
    const art = lang === 'en' ? articleBefore(o.stem) : '';
    const za = zipfOf(answer, lang), count = typeof o.count === 'function' ? o.count : null, ca = count ? count(answer) : null;
    // the same form as the answer: as many words, plural for plural, the same -ly/-ing/-ed ending
    const formOk = (t) => nWords(t) === nWords(answer) && (lang !== 'en' || type === 'num' || (pluralEn(t) === pluralEn(answer) && suffixEn(t) === suffixEn(answer)));
    // soft fit: form, length, frequency and how often the term appears elsewhere in the text
    const fit = (t) => {
      let w = 0;
      if (lang === 'en' && type !== 'num') {
        if (pluralEn(t) !== pluralEn(answer)) w -= P.lureForm;
        if (suffixEn(t) !== suffixEn(answer)) w -= P.lureForm;
      }
      if (nWords(t) !== nWords(answer)) w -= P.lureForm;
      const r = Array.from(normTerm(t, lang)).length / Math.max(1, len);
      if (r < P.lureLenMin || r > P.lureLenMax) w -= 1;
      if (za != null) { const zl = zipfOf(t, lang); if (zl != null) w -= Math.min(2, Math.abs(zl - za)) * P.lureZipf; }
      if (ca != null) w -= Math.min(3, Math.abs(count(t) - ca)) * P.lureCount;
      return w;
    };
    for (const p of pool || []) {
      if (!p || !p.t || (p.lang && p.lang !== lang) || typeOf(p.t, lang) !== type) continue;
      if (type === 'num' && Math.abs(parseInt(shape(p.t).replace('a', ''), 10) - parseInt(shape(answer).replace('a', ''), 10)) > 1) continue;
      if (type === 'num' && (shape(p.t)[0] === 'a') !== (shape(answer)[0] === 'a')) continue;
      const np = normTerm(p.t, lang), pl = Array.from(np).length;
      if (!np || seen.has(np) || np.indexOf(na) >= 0 || na.indexOf(np) >= 0) continue;
      if (stem && (' ' + stem + ' ').indexOf(' ' + np + ' ') >= 0) continue;
      if (pl < len * 0.5 || pl > len * 2 + 2) continue;
      if (dice(np, na) > 0.75) continue;
      if (art && (art === 'an') !== anEn(cap(p.t))) continue; // "an _____" never takes "condenser"
      seen.add(np);
      cands.push({ t: cap(p.t), ok: formOk(p.t), w: (p.doc && p.doc === o.doc ? 2 : 0) + (p.section && p.section === o.section ? 0.5 : 0) + (p.best ? 0.6 : 0) + (p.def ? 0.4 : 0) + fit(p.t) + rng.next() });
    }
    // nearby numbers: plausible values that appear nowhere in the text
    if (type === 'num') {
      const v = parseFloat(String(answer).replace(/,/g, '')), suf = /%$/.test(answer) ? '%' : '';
      if (isFinite(v)) {
        const dec = (String(answer).split('.')[1] || '').replace(/\D/g, '').length, comma = /\d,\d{3}/.test(answer);
        const steps = [0.5, 0.75, 1.25, 1.5, 2, 0.9, 1.1];
        for (const f of rng.shuffle(steps)) {
          let x = v * f;
          x = dec ? Number(x.toFixed(dec)) : Math.round(x);
          if (Math.abs(v) >= 1000 && Math.abs(v) < 2100 && !dec && !suf && !comma) x = Math.round(v + (f - 1) * 40); // years move by decades
          let s = (dec ? x.toFixed(dec) : String(x));
          if (comma && !dec) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
          s += suf;
          const ns = normTerm(s, lang);
          if (seen.has(ns) || x === v || x <= 0) continue;
          if (art && (art === 'an') !== anEn(s)) continue;
          seen.add(ns);
          cands.push({ t: s, ok: true, w: 1.5 + fit(s) + rng.next() });
        }
      }
    }
    cands.sort((a, b) => b.w - a.w);
    let out = cands.slice(0, n).map((c) => c.t);
    // length: lures matched around the answer leave it in the middle (review2-items: a "middle length" pick then beats
    // chance), so a drawn number of the lures is shorter than the answer and the rest longer
    if (cands.length > n) {
      const L = (t) => Array.from(normTerm(t, lang)).length;
      const good = cands.filter((c) => c.ok).length >= n ? cands.filter((c) => c.ok) : cands;
      const want = rng.int(n + 1), shorter = good.filter((c) => L(c.t) < len), longer = good.filter((c) => L(c.t) > len);
      // a side without enough lures gives its places to the other side before equal lengths fill in
      let ns = Math.min(want, shorter.length), nl = Math.min(n - want, longer.length);
      if (ns + nl < n) { const more = n - ns - nl; if (shorter.length > ns) ns = Math.min(shorter.length, ns + more); else nl = Math.min(longer.length, nl + more); }
      // lures of one length leave a lone option in the middle (or at an end), so each takes a length of its own where it can
      const used = new Set([len]);
      const take = (list, k) => {
        const got = [];
        for (const c of list) { if (got.length >= k) break; if (!used.has(L(c.t))) { got.push(c); used.add(L(c.t)); } }
        for (const c of list) { if (got.length >= k) break; if (got.indexOf(c) < 0) got.push(c); }
        return got;
      };
      const pickS = take(shorter, ns), pickL = take(longer, nl);
      const fill = good.filter((c) => pickS.indexOf(c) < 0 && pickL.indexOf(c) < 0).concat(cands.filter((c) => good.indexOf(c) < 0));
      const chosen = pickS.concat(pickL).concat(fill).slice(0, n);
      // keep the best-scored lures' order (the plan only decides which ones)
      out = cands.filter((c) => chosen.indexOf(c) >= 0).map((c) => c.t);
    }
    // the answer must not stand out as the option found least (or most) often in the rest of the text
    const odd = (ls) => {
      if (!count || ls.length < 2) return false;
      const cs = ls.map(count);
      return ca < Math.min.apply(null, cs) || ca > Math.max.apply(null, cs);
    };
    if (odd(out)) {
      const rest = cands.slice(n).map((c) => c.t);
      for (let k = out.length - 1; k >= 0 && odd(out); k--) {
        // prefer a swap on the same side of the answer's length, so the length plan holds
        const side = (t) => Math.sign(Array.from(normTerm(t, lang)).length - len), ok = (t) => { const c = count(t); return (ca < Math.min.apply(null, out.map(count)) ? c <= ca : c >= ca); };
        const swap = rest.find((t) => ok(t) && side(t) === side(out[k])) || rest.find(ok);
        if (swap) { rest.splice(rest.indexOf(swap), 1); out = out.slice(0, k).concat([swap], out.slice(k + 1)); }
      }
    }
    out.cue = odd(out);
    return out;
  }
  // The right option must not be the "centre" of the set (the option most like the others): if it is, the most similar
  // lure leaves and the next candidate comes in (playbook: never let one option be central).
  function notCentral(answer, opts) {
    const all = [answer].concat(opts);
    if (all.length < 3) return false;
    const avg = all.map((x, k) => all.reduce((s, y, j) => s + (j === k ? 0 : dice(x, y)), 0) / (all.length - 1));
    return !(avg[0] > Math.max.apply(null, avg.slice(1)) + 1e-9);
  }
  // Does the answer stand out by how often it appears in the rest of the text (alone the rarest or the commonest)?
  function standsOut(answer, lures, count) {
    if (typeof count !== 'function' || !lures || lures.length < 2) return false;
    const ca = count(answer), cs = lures.map(count);
    return ca < Math.min.apply(null, cs) || ca > Math.max.apply(null, cs);
  }
  // Steps that fit the place of a missing step: the step itself with one of its terms changed to that term's lures
  // (hand-checked lures first), every option changed at the same place, so no option is the centre of the set and only
  // the detail tells them apart (review2-items S4; blind readers placed steps by their order alone). → [text] (0 or n)
  // Fix round 2 (review2-items re-check: the right step was the shortest option 0.406, chance 0.333): every usable term and
  // pair of its lures is a candidate set, and the set is drawn so the right step is the shortest, the longest or neither
  // about equally often (a candidate in that place when there is one).
  function variants(idea, doc, ctx, rng, n) {
    const f = idea.forms || {}, lang = doc.lang, cands = [];
    for (const t of (f.terms || []).slice(0, 2)) {
      const stem = blankOut(idea.text, t.t, lang);
      if ((stem.split(BLANK).length - 1) !== 1) continue; // one place only, so the variants differ in one detail
      const hand = f.lures && f.lures[t.t];
      const ls = hand ? hand.slice(0, 3) : lureTerms(t.t, ctx.pool, n + 1, rng, { lang, stem, doc: doc.id, section: idea.section, atStart: stem.indexOf(BLANK) === 0, count: counter(doc, idea.id, lang) });
      if (ls.length < n) continue;
      const atStart = stem.indexOf(BLANK) === 0;
      const vAll = ls.map((l) => stem.replace(BLANK, atStart ? String(l).charAt(0).toUpperCase() + String(l).slice(1) : l)).filter((v) => norm(v) !== norm(idea.text));
      // every pair (n = 2) or the first n of them
      const sets = n === 2 ? [] : [vAll.slice(0, n)];
      if (n === 2) for (let a = 0; a < vAll.length; a++) for (let b = a + 1; b < vAll.length; b++) sets.push([vAll[a], vAll[b]]);
      for (const vs of sets) if (vs.length === n) cands.push(vs);
    }
    if (!cands.length) return [];
    // a tie at an end counts as that end (a reader picking the shortest still finds it half the time)
    const place = (vs) => { const L = idea.text.length, ls = vs.map((v) => v.length); return L <= Math.min.apply(null, ls) ? 0 : L >= Math.max.apply(null, ls) ? 2 : 1; };
    // the drawn place, else one of the places the step allows, drawn alike
    const want = rng.int(3), at = (k) => cands.filter((vs) => place(vs) === k), open = [0, 1, 2].filter((k) => at(k).length);
    const pool = at(want).length ? at(want) : at(open[rng.int(open.length)]);
    return rng.shuffle(pool[rng.int(pool.length)].slice());
  }

  // The AI-made items of an idea: ctx.ai (a list, for tests and callers that have them) or the document's sidecar record
  // held in memory by the document store. Flagged items are gone.
  function aiItems(idea, doc, ctx) {
    let list = ctx && ctx.ai !== undefined ? ctx.ai : null;
    if (!list) {
      let side = null;
      try { side = M.docstore && typeof M.docstore.peek === 'function' ? M.docstore.peek(doc.id + '~ai') : null; } catch (err) { side = null; }
      list = side && side.items && Array.isArray(side.items[idea.id]) ? side.items[idea.id] : [];
    }
    return (list || []).filter((it) => it && typeof it.id === 'string' && it.q && it.key && !it.flagged && (it.kind === 'short' || (Array.isArray(it.options) && it.options.indexOf(it.key) >= 0)));
  }
  // Which wordings an idea has now. ctx: { visible(idea) → bool, reserved: term index kept for the memory checks (or
  // null), flagged: Set of retired wording ids, procs: [{ section, doc, title }] procedures on the shelf, pool,
  // wd: the idea's wordings met (newest last), ai: its AI-made items (else read from the sidecar) }
  function available(idea, doc, ctx) {
    ctx = ctx || {};
    const f = idea.forms || {}, out = [], vis = ctx.visible || (() => true), flagged = ctx.flagged || new Set();
    const ts = (f.terms || []);
    const add = (w) => { if (!flagged.has(w) && !flagged.has(w.split(':')[0])) out.push(w); };
    if (idea.kind === 'exact') return out;
    ts.forEach((t, k) => { if (k === ctx.reserved) return; add('cz:' + k); add('rg:' + k); });
    if (idea.kind === 'definition' && f.def && blankOut(f.def.body, f.def.term, doc.lang).indexOf(BLANK) < 0) { add('rv:t'); add('rv:c'); }
    const sec = doc.ideas.filter((x) => x.section === idea.section && x.kind !== 'exact');
    const at = sec.indexOf(idea);
    const shortOk = (x) => x && wordCount(x.text, doc.lang) <= params.nxMaxWords && vis(x);
    if (shortOk(idea) && at > 0 && shortOk(sec[at - 1])) add('nx:n');
    if (shortOk(idea) && at >= 0 && at < sec.length - 1 && shortOk(sec[at + 1])) add('nx:p');
    if (idea.kind === 'step') {
      const steps = sec.filter((x) => x.kind === 'step');
      if (steps.length >= 3 && steps.every(vis)) { add('or:w'); add('or:f'); }
      if ((ctx.procs || []).filter((p) => !(p.doc === doc.id && p.section === idea.section)).length >= 2) add('or:m');
    }
    if (sec.filter(vis).length >= 2) add('rc:s');
    (f.ak || []).forEach((q, k) => { if (q && q.q) add('ak:' + k); });
    // AI-made application questions: one review in three at most, never for a set-aside idea, never on a reserved term
    const recent = (ctx.wd || []).slice(-2);
    if (vis(idea) && !recent.some((w) => formOf(w) === 'ap')) {
      const rt = ctx.reserved != null && ts[ctx.reserved] ? normTerm(ts[ctx.reserved].t, doc.lang) : null;
      for (const it of aiItems(idea, doc, ctx)) if (!rt || normTerm(it.key, doc.lang).indexOf(rt) < 0) add('ap:' + it.id);
    }
    return out;
  }
  const formOf = (wid) => String(wid || '').split(':')[0];

  // make(idea, doc, wid, ctx, rng) → the question for one wording, or null when it cannot be made (too few lures):
  // { wid, form, fmt, stem, cue, answer, options, answerIdx, steps, quote, lang }
  function make(idea, doc, wid, ctx, rng) {
    ctx = ctx || {};
    const f = idea.forms || {}, lang = doc.lang, form = formOf(wid), arg = String(wid).split(':')[1];
    const base = { wid, form, lang, quote: idea.text, idea: idea.id, doc: doc.id };
    const vis = ctx.visible || (() => true);
    const choice = (answer, lures, extra) => {
      if (lures.length < 2) return null;
      const opts = rng.shuffle([answer].concat(lures));
      return Object.assign(base, { fmt: 'choice', answer, options: opts, answerIdx: opts.indexOf(answer) }, extra);
    };
    if (form === 'cz' || form === 'rg') {
      const t = (f.terms || [])[+arg];
      if (!t) return null;
      const stem = blankOut(idea.text, t.t, lang);
      if (stem.indexOf(BLANK) < 0) return null;
      if (form === 'cz') return Object.assign(base, { fmt: 'type', stem, answer: t.t });
      const lo = { lang, stem, doc: doc.id, section: idea.section, atStart: stem.indexOf(BLANK) === 0, count: counter(doc, idea.id, lang) };
      const hand = !!(f.lures && f.lures[t.t]); // hand-checked lures stay as written
      let lures = hand ? f.lures[t.t].slice(0, 3) : lureTerms(t.t, ctx.pool, 3, rng, lo);
      if (!hand && lures.length >= 3 && !notCentral(t.t, lures)) {
        const alt = lureTerms(t.t, ctx.pool, 6, rng.fork('alt'), lo).filter((x) => lures.indexOf(x) < 0);
        for (let k = 0; k < alt.length && !notCentral(t.t, lures); k++) lures = lures.slice(0, 2).concat([alt[k]]);
      }
      // a gap whose answer alone is found nowhere else in the text (or everywhere) is not asked this way (S1)
      if (!hand && standsOut(t.t, lures, lo.count)) return null;
      return choice(t.t, lures, { stem });
    }
    if (form === 'rv') {
      const d = f.def;
      if (!d) return null;
      if (arg === 't') return Object.assign(base, { fmt: 'type', cue: d.body, answer: d.term });
      if (f.lures && f.lures[d.term]) return choice(d.term, f.lures[d.term].slice(0, 3), { cue: d.body });
      const pool = (ctx.pool || []).filter((p) => p.def).concat(ctx.pool || []);
      const lo = { lang, stem: d.body, doc: doc.id, section: idea.section, atStart: true, count: counter(doc, idea.id, lang) };
      const lures = lureTerms(d.term, pool, 3, rng, lo);
      if (standsOut(d.term, lures, lo.count)) return null;
      return choice(d.term, lures, { cue: d.body });
    }
    const sec = doc.ideas.filter((x) => x.section === idea.section && x.kind !== 'exact'), at = sec.indexOf(idea);
    const textLures = (exclude, n) => {
      const len = wordCount(idea.text, lang);
      const c = doc.ideas.filter((x) => exclude.indexOf(x) < 0 && x.kind !== 'exact' && vis(x) && wordCount(x.text, lang) <= params.nxMaxWords && dice(x.text, idea.text) < 0.8)
        .map((x) => ({ x, w: (x.section === idea.section ? 1 : 0) - Math.abs(wordCount(x.text, lang) - len) / 20 + rng.next() * 0.8 }));
      return c.sort((a, b) => b.w - a.w).slice(0, n).map((c2) => c2.x.text);
    };
    if (form === 'nx') {
      const cueIdea = arg === 'n' ? sec[at - 1] : sec[at + 1];
      if (!cueIdea) return null;
      const lures = textLures([idea, cueIdea, sec[at - 2], sec[at + 2]].filter(Boolean), 2);
      return choice(idea.text, lures, { cue: cueIdea.text, dir: arg });
    }
    if (form === 'or') {
      const steps = sec.filter((x) => x.kind === 'step').sort((a, b) => a.forms.step - b.forms.step);
      const k = steps.indexOf(idea);
      if (arg === 'w') {
        if (steps.length < 3) return null;
        const w = Math.min(params.orWindow, steps.length), s0 = Math.max(0, Math.min(steps.length - w, k - 1));
        const win = steps.slice(s0, s0 + w).map((x) => x.text);
        let shown = rng.shuffle(win);
        for (let g = 0; g < 5 && shown.every((x, j) => x === win[j]); g++) shown = rng.shuffle(win); // never already in order
        return Object.assign(base, { fmt: 'order', steps: win, shown, answer: win.join(' → '), quote: win.join('\n') });
      }
      if (arg === 'f') {
        const w = Math.min(params.fillWindow, steps.length), s0 = Math.max(0, Math.min(steps.length - w, k - 1)); // fits a small phone
        const win = steps.slice(s0, s0 + w).map((x) => (x === idea ? BLANK : x.text));
        // lures that fit the place: the step with one detail changed (variants); else steps of the same procedure
        // that are not on screen (they fit the topic, not the place), then steps of the player's other procedures,
        // then other sentences; never with the right step as the centre of the set (S4)
        let lures = variants(idea, doc, ctx, rng.fork('v'), 2);
        if (lures.length < 2) {
          const outside = steps.filter((x, j) => j < s0 || j >= s0 + w).map((x) => x.text);
          const other = (ctx.stepPool || []).filter((t) => t !== idea.text && steps.every((x) => x.text !== t));
          const pool2 = rng.shuffle(outside).concat(rng.shuffle(other));
          lures = pool2.slice(0, 2);
          for (let g = 2; g < pool2.length && lures.length === 2 && !notCentral(idea.text, lures); g++) lures = [lures[0], pool2[g]];
          if (lures.length < 2) lures = lures.concat(textLures(steps, 2 - lures.length));
        }
        const c = choice(idea.text, lures, { steps: win });
        if (c) c.quote = steps.slice(s0, s0 + w).map((x) => x.text).join('\n');
        return c;
      }
      if (arg === 'm') {
        const mine = doc.sections.find((s) => s.id === idea.section), title = (mine && mine.title) || doc.title;
        const others = (ctx.procs || []).filter((p) => p.title && norm(p.title) !== norm(title) && !(p.doc === doc.id && p.section === idea.section)).map((p) => p.title);
        const uniq = others.filter((t, j) => others.findIndex((u) => norm(u) === norm(t)) === j);
        return choice(title, rng.shuffle(uniq).slice(0, 2), { cue: idea.text });
      }
      return null;
    }
    if (form === 'rc') {
      const list = sec.filter(vis);
      const s = doc.sections.find((x) => x.id === idea.section);
      return Object.assign(base, { fmt: 'recall', title: (s && s.title) || doc.title, ideas: list.map((x) => ({ id: x.id, text: x.text, terms: ((x.forms && x.forms.terms) || []).map((t) => t.t) })),
        answer: list.map((x) => x.text).join(' '), quote: list.map((x) => x.text).join('\n') });
    }
    if (form === 'ak') {
      const q = (f.ak || [])[+arg];
      if (!q || !q.q) return null;
      return Object.assign(base, { fmt: 'self', cue: q.q, answer: q.a || '', own: true });
    }
    if (form === 'ap') {
      const it = aiItems(idea, doc, ctx).find((x) => x.id === arg);
      if (!it) return null;
      const ai = { id: it.id, model: it.model || null, route: it.route || null };
      if (it.kind === 'mc') {
        const opts = rng.shuffle(it.options.slice());
        return Object.assign(base, { fmt: 'choice', cue: it.q, answer: it.key, options: opts, answerIdx: opts.indexOf(it.key), quote: it.quote || idea.text, ai });
      }
      return Object.assign(base, { fmt: 'type', cue: it.q, answer: it.key, quote: it.quote || idea.text, ai });
    }
    return null;
  }

  // ---- typed answers ----
  function lev(a, b) {
    const m = a.length, n = b.length;
    let prev = []; for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  const digits = (s) => String(s).replace(/[^\d.]/g, '').replace(/\.$/, '');
  // check(input, target, lang, { vocab }) → { ok, near }. Exact after normalisation (case, NFKC, ё/е, kana, articles);
  // an English plural; a slip of one letter (two from 9 letters) counts as near, never when the input is another word of
  // the player's text (vocab: Set of normalised words).
  function check(input, target, lang, o) {
    o = o || {};
    const a = normTerm(input, lang), b = normTerm(target, lang);
    if (!a || !b) return { ok: false, near: false };
    if (a === b) return { ok: true, near: false };
    if (/^\d/.test(b)) { const x = digits(input), y = digits(target); return { ok: !!x && x === y, near: false }; }
    const ca = a.replace(/\s+/g, ''), cb = b.replace(/\s+/g, '');
    if (ca === cb) return { ok: true, near: false };
    if (lang === 'en' && (a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a)) return { ok: true, near: false };
    const n = Array.from(cb).length, tol = n >= 9 ? 2 : n >= 5 ? 1 : 0;
    if (tol && lev(Array.from(ca), Array.from(cb)) <= tol) {
      if (o.vocab && o.vocab.has(a)) return { ok: false, near: false };
      return { ok: true, near: true };
    }
    return { ok: false, near: false };
  }
  // Which ideas a free recall mentions: an idea counts when one of its key terms (or a near slip of one) is in the text
  // the player typed. → [idea ids]
  function found(typed, list, lang) {
    const t = ' ' + norm(typed) + ' ', toks = new Set(norm(typed).split(' '));
    const out = [];
    for (const it of list || []) {
      const ts = it.terms || [];
      const hit = ts.some((term) => {
        const n = normTerm(term, lang);
        if (!n) return false;
        if (t.indexOf(' ' + n + ' ') >= 0 || (lang === 'ja' && t.indexOf(n) >= 0)) return true;
        if (lang === 'en' && (t.indexOf(' ' + n + 's ') >= 0 || t.indexOf(' ' + n + 'es ') >= 0)) return true;
        if (n.indexOf(' ') < 0 && Array.from(n).length >= 6) for (const w of toks) if (Math.abs(w.length - n.length) <= 1 && lev(Array.from(w), Array.from(n)) <= 1) return true;
        return false;
      });
      if (hit) out.push(it.id);
    }
    return out;
  }
  // The normalised words of a document (typo rules never accept another word of the player's text).
  function vocab(doc) {
    const v = new Set();
    for (const it of (doc && doc.ideas) || []) for (const w of words(it.text, doc.lang)) { const n = norm(w.w); if (n) v.add(n); }
    return v;
  }

  M.shelfForms = { params, FORMS, LEVEL, BLANK, nfkc, norm, normTerm, langOf, sentences, words, wordCount, blocks, sections, definition, terms, ideas,
    build, fromStarter, docId, titleOf, blankOut, lureTerms, notCentral, standsOut, variants, counter, zipfOf, itemParams, articleBefore, anEn, pluralEn, suffixEn, dice, available, make, formOf, check, found, vocab, lev, typeOf, aiItems };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
