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
  // Key terms of a sentence, best first: content words and numbers, capitalised names joined into one term, a defined
  // term first; words found in most ideas of the document (its topic) rank low. → [{ t, i }] (text as written, offset)
  function terms(text, lang, ctx) {
    ctx = ctx || {};
    const ws = words(text, lang), stop = STOP[lang] || STOP.en, cand = [];
    const df = ctx.df || {}, nIdeas = Math.max(1, ctx.nIdeas || 1);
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
          if (j > k) { cand.push({ t: txt, i: x.i, s: 3 + j - k }); k = j; continue; }
        }
        score = Math.min(Array.from(low).length, 10) / 10 + (caps ? 1.5 : 0) + (acro ? 1 : 0);
        // English nouns tend to follow a determiner (the evaporator, its heat); adverbs and verb forms make poor gaps
        if (lang === 'en' && !caps) {
          const p1 = k > 0 ? norm(ws[k - 1].w) : '', p2 = k > 1 ? norm(ws[k - 2].w) : '';
          if (DET.has(p1) || (DET.has(p2) && !STOP.en.has(p1))) score += 1.5;
          if (/(?:ly|ing|ed)$/.test(low)) score -= 1.5;
          // "the refrigerant flows": a word in -s right after a noun (or "then") is likely its verb
          if (/[^s']s$/.test(low) && p1 && !DET.has(p1) && (!STOP.en.has(p1) || /^(?:then|also|often|still|never|always|now)$/.test(p1))) score -= 1.2;
        }
        // Russian verb and adjective endings make poorer gaps than nouns
        if (lang === 'ru') { if (/(?:ть|ться|ет|ит|ут|ют|ят|ат|ся|сь)$/.test(low)) score -= 1; else if (/(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ым|им|ыми|ими|ую|юю)$/.test(low)) score -= 0.6; }
      }
      if (!ok) continue;
      if (num) score += 2;
      const f = df[low] || 0;
      if (f >= 2 && f / nIdeas <= params.commonShare) score += 1;
      if (f / nIdeas > params.commonShare && nIdeas >= 4) score -= 2.5;
      cand.push({ t: x.w, i: x.i, s: score });
    }
    if (ctx.def && ctx.def.term) {
      const at = String(text).indexOf(ctx.def.term);
      if (at >= 0) cand.push({ t: ctx.def.term, i: at, s: 9 });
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

  // Lures for a term: terms of the player's other ideas of the same kind (a number for a number, a name for a name),
  // similar length, never in the stem, never a near twin of the answer; ideas from the same document first (things that
  // can be confused, R10 A9-A10). Numbers with too few real lures get nearby numbers. → [text] (may be short)
  function lureTerms(answer, pool, n, rng, o) {
    o = o || {};
    const lang = o.lang || 'en', na = normTerm(answer, lang), stem = norm(o.stem || '');
    // a word capitalised only because it starts the sentence is a word, not a name: its lures are words, capitalised
    const startWord = !!o.atStart && lang !== 'ja' && /^\p{Lu}\p{Ll}*$/u.test(String(answer).split(/\s+/)[0]) && !/\s\p{Lu}/u.test(answer);
    const type = startWord ? 'word' : typeOf(answer, lang);
    const shape = (t) => (/\p{L}/u.test(t) ? 'a' : '') + String(t).replace(/\D/g, '').length; // "312 BC" is no lure for "1,100"
    const len = Array.from(na).length, seen = new Set([na]), cands = [];
    for (const p of pool || []) {
      if (!p || !p.t || (p.lang && p.lang !== lang) || typeOf(p.t, lang) !== type) continue;
      if (type === 'num' && Math.abs(parseInt(shape(p.t).replace('a', ''), 10) - parseInt(shape(answer).replace('a', ''), 10)) > 1) continue;
      if (type === 'num' && (shape(p.t)[0] === 'a') !== (shape(answer)[0] === 'a')) continue;
      const np = normTerm(p.t, lang), pl = Array.from(np).length;
      if (!np || seen.has(np) || np.indexOf(na) >= 0 || na.indexOf(np) >= 0) continue;
      if (stem && (' ' + stem + ' ').indexOf(' ' + np + ' ') >= 0) continue;
      if (pl < len * 0.5 || pl > len * 2 + 2) continue;
      if (dice(np, na) > 0.75) continue;
      seen.add(np);
      cands.push({ t: p.t, w: (p.doc && p.doc === o.doc ? 2 : 0) + (p.section && p.section === o.section ? 0.5 : 0) + (p.best ? 0.6 : 0) + (p.def ? 0.4 : 0) + rng.next() });
    }
    cands.sort((a, b) => b.w - a.w);
    const cap = (t) => (startWord ? t.charAt(0).toUpperCase() + t.slice(1) : t);
    const out = cands.slice(0, n).map((c) => cap(c.t));
    if (type === 'num' && out.length < n) {
      const v = parseFloat(String(answer).replace(/,/g, '')), suf = /%$/.test(answer) ? '%' : '';
      if (isFinite(v)) {
        const dec = (String(answer).split('.')[1] || '').replace(/\D/g, '').length;
        const steps = [0.5, 0.75, 1.25, 1.5, 2, 0.9, 1.1];
        for (const f of rng.shuffle(steps)) {
          if (out.length >= n) break;
          let x = v * f;
          x = dec ? Number(x.toFixed(dec)) : Math.round(x);
          if (Math.abs(v) >= 1000 && Math.abs(v) < 2100 && !dec && !suf) x = Math.round(v + (f - 1) * 40); // years move by decades
          const s = (dec ? x.toFixed(dec) : String(x)) + suf;
          if (!seen.has(normTerm(s, lang)) && x !== v && x > 0) { seen.add(normTerm(s, lang)); out.push(s); }
        }
      }
    }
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
      const lo = { lang, stem, doc: doc.id, section: idea.section, atStart: stem.indexOf(BLANK) === 0 };
      const hand = !!(f.lures && f.lures[t.t]); // hand-checked lures stay as written
      let lures = hand ? f.lures[t.t].slice(0, 3) : lureTerms(t.t, ctx.pool, 3, rng, lo);
      if (!hand && lures.length >= 3 && !notCentral(t.t, lures)) {
        const alt = lureTerms(t.t, ctx.pool, 6, rng.fork('alt'), lo).filter((x) => lures.indexOf(x) < 0);
        for (let k = 0; k < alt.length && !notCentral(t.t, lures); k++) lures = lures.slice(0, 2).concat([alt[k]]);
      }
      return choice(t.t, lures, { stem });
    }
    if (form === 'rv') {
      const d = f.def;
      if (!d) return null;
      if (arg === 't') return Object.assign(base, { fmt: 'type', cue: d.body, answer: d.term });
      if (f.lures && f.lures[d.term]) return choice(d.term, f.lures[d.term].slice(0, 3), { cue: d.body });
      const pool = (ctx.pool || []).filter((p) => p.def).concat(ctx.pool || []);
      return choice(d.term, lureTerms(d.term, pool, 3, rng, { lang, stem: d.body, doc: doc.id, section: idea.section, atStart: true }), { cue: d.body });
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
        // lures: steps of the same procedure that are not on screen (they fit the topic, not the place), then steps of
        // the player's other procedures, then other sentences
        const outside = steps.filter((x, j) => j < s0 || j >= s0 + w).map((x) => x.text);
        const other = (ctx.stepPool || []).filter((t) => t !== idea.text && steps.every((x) => x.text !== t));
        let lures = rng.shuffle(outside).slice(0, 2);
        if (lures.length < 2) lures = lures.concat(rng.shuffle(other).slice(0, 2 - lures.length));
        if (lures.length < 2) lures = lures.concat(textLures(steps, 2 - lures.length));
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
    build, fromStarter, docId, titleOf, blankOut, lureTerms, notCentral, dice, available, make, formOf, check, found, vocab, lev, typeOf, aiItems };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
