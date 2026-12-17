// The AI helper's checks (PLAN-v2 §6; CONTRACTS-5 §3; R10 Q2 pipeline; R11 §3.3, §4.0). Model output is data: it is parsed,
// checked against our own copy of each task's JSON schema (types, enums, required fields; extra fields are dropped), then
// against the player's text. Nothing here trusts the model: a question item stays only when its quote is found in the
// section text after normalisation, it breaks none of the item-writing rules (one key, distinct options, no "all/none of
// the above", no true/false, no key in the stem, no length cue), and a short answer sits inside its quote. The checking
// pass (task `check`) answers each item without the key; agree() keeps an item only when that answer matches. Pure: no
// DOM, no clock, no randomness.
(function (M) { 'use strict';
  // qMax/optMax: what a 360x640 phone shows without a scroll (tests/e2e/ai_shelf.py measures a 330-character case)
  var params = { qMin: 12, qMax: 340, optMax: 100, qMaxJa: 160, optMaxJa: 50, optsMin: 3, optsMax: 5, shortWords: 4, shortChars: 48, quoteMin: 12, quoteMax: 420,
    lenCue: 1.7, lenCueChars: 24, twin: 0.9, dupQ: 0.85, missingMax: 220, explainMax: 700, overlapRight: 0.2, copyRun: 5, copyRunJa: 15 };

  // ---- normalisation (the Shelf's own rules when loaded: NFKC, case, ё/е, kana, punctuation out) ----
  function norm(s) {
    if (M.shelfForms && M.shelfForms.norm) return M.shelfForms.norm(s);
    return String(s == null ? '' : s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}'\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  var tight = function (s) { return norm(s).replace(/\s+/g, ''); };
  function dice(a, b) {
    if (M.shelfForms && M.shelfForms.dice) return M.shelfForms.dice(a, b);
    var g = function (s) { var x = norm(s), o = {}; for (var i = 0; i < x.length - 1; i++) o[x.slice(i, i + 2)] = 1; return o; };
    var A = g(a), B = g(b), na = Object.keys(A).length, nb = Object.keys(B).length, n = 0;
    if (!na || !nb) return 0;
    for (var k in A) if (B[k]) n++;
    return 2 * n / (na + nb);
  }
  var str = function (x) { return typeof x === 'string' ? x : x == null ? '' : String(x); };
  // control characters out (tabs and new lines stay), surrounding space trimmed
  function clean(s) { return str(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim(); }
  function words(s) { return norm(s).split(' ').filter(Boolean); }

  // ---- a small JSON-schema check (the subset the tasks use) ----
  // fit(value, schema) → { ok, value (a cleaned copy: unknown fields dropped), why }
  function fit(v, s, path) {
    path = path || '$';
    if (!s) return { ok: true, value: v };
    var t = s.type;
    if (t === 'object') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, why: path + ' is not an object' };
      var out = {}, props = s.properties || {}, req = s.required || [];
      for (var i = 0; i < req.length; i++) if (!(req[i] in v)) return { ok: false, why: path + '.' + req[i] + ' is missing' };
      for (var k in props) {
        if (!(k in v)) continue;
        var r = fit(v[k], props[k], path + '.' + k);
        if (!r.ok) return r;
        out[k] = r.value;
      }
      return { ok: true, value: out };
    }
    if (t === 'array') {
      if (!Array.isArray(v)) return { ok: false, why: path + ' is not a list' };
      var arr = [];
      for (var j = 0; j < v.length; j++) { var e = fit(v[j], s.items, path + '[' + j + ']'); if (!e.ok) return e; arr.push(e.value); }
      return { ok: true, value: arr };
    }
    if (t === 'string') {
      if (typeof v !== 'string') return { ok: false, why: path + ' is not text' };
      if (s.enum && s.enum.indexOf(v) < 0) return { ok: false, why: path + ' is not one of ' + s.enum.join('/') };
      return { ok: true, value: clean(v) };
    }
    if (t === 'integer' || t === 'number') {
      var n = typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : v;
      if (typeof n !== 'number' || !isFinite(n) || (t === 'integer' && Math.floor(n) !== n)) return { ok: false, why: path + ' is not a number' };
      return { ok: true, value: n };
    }
    if (t === 'boolean') {
      if (v === 'true' || v === 'false') v = v === 'true';
      if (typeof v !== 'boolean') return { ok: false, why: path + ' is not true/false' };
      return { ok: true, value: v };
    }
    return { ok: true, value: v };
  }
  // fitSome(v, schema, key, fix): like fit, but an element of the top-level list v[key] that does not fit is dropped
  // and counted instead of failing the whole answer (review C7: one bad item never costs a generation). fix(element)
  // may fill a harmless omission first (a copy is passed). → { ok, value, dropped } | { ok: false, why }
  function fitSome(v, s, key, fix) {
    var ls = s && s.properties && s.properties[key];
    if (!v || typeof v !== 'object' || Array.isArray(v) || !ls || ls.type !== 'array' || !Array.isArray(v[key])) return fit(v, s);
    var shell = {}, k;
    for (k in v) if (Object.prototype.hasOwnProperty.call(v, k)) shell[k] = k === key ? [] : v[k];
    var head = fit(shell, s);
    if (!head.ok) return head;
    var kept = [], dropped = 0;
    v[key].forEach(function (el, i) {
      if (fix && el && typeof el === 'object' && !Array.isArray(el)) { try { el = fix(Object.assign({}, el)); } catch (e) { el = null; } }
      var r = fit(el, ls.items, '$.' + key + '[' + i + ']');
      if (r.ok) kept.push(r.value); else dropped++;
    });
    head.value[key] = kept; head.dropped = dropped;
    return head;
  }
  // JSON from a model's text: plain JSON, JSON in a code fence, or the first {...} block. → value or undefined
  function parse(text) {
    if (text && typeof text === 'object') return text;
    var s = str(text).trim();
    if (!s) return undefined;
    var tries = [s], m = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
    if (m) tries.push(m[1]);
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) tries.push(s.slice(a, b + 1));
    for (var i = 0; i < tries.length; i++) { try { return JSON.parse(tries[i]); } catch (e) { /* next */ } }
    return undefined;
  }

  // ---- the player's text ----
  // Is the quote in the section? Matching ignores case, punctuation, width and spacing (Japanese has no spaces); an
  // ellipsis in the quote may join two pieces that are each found in order. → bool
  function quoteFound(quote, text, lang) {
    var q = clean(quote);
    if (q.length < params.quoteMin || q.length > params.quoteMax) return false;
    var TT = tight(text), at = 0;
    var parts = q.split(/\s*(?:\.\.\.|…)\s*/).map(tight).filter(function (p) { return p.length > 0; });
    if (!parts.length) return false;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].length < (parts.length > 1 ? 6 : params.quoteMin - 2)) return false;
      var k = TT.indexOf(parts[i], at);
      if (k < 0) return false;
      at = k + parts[i].length;
    }
    return true;
  }
  // a word-bounded occurrence of `needle` in `hay` after normalisation (Japanese: a plain substring)
  function contains(hay, needle, lang) {
    var n = norm(needle);
    if (!n) return false;
    if (lang === 'ja') return tight(hay).indexOf(n.replace(/\s+/g, '')) >= 0;
    return (' ' + norm(hay) + ' ').indexOf(' ' + n + ' ') >= 0;
  }
  // a few function words that carry no content (English and Russian; the Shelf keeps its own fuller list for clozes)
  var SMALL = {};
  ('the and are was were for but not with that this from into than then they them their there have has had its his her which who what when where ' +
    'will would can could should may might also only very more most such each other some any all one two you your our его она они это что как для ' +
    'при или так уже был была были быть').split(' ').forEach(function (w) { SMALL[w] = 1; });
  // Share of the target's content words (3+ letters; words of 5+ letters compared on their first four) present in the answer.
  function overlap(answer, target, lang) {
    if (lang === 'ja') {
      var a = tight(answer), t = tight(target), n = 0, tot = 0;
      for (var i = 0; i < t.length - 1; i++) { tot++; if (a.indexOf(t.slice(i, i + 2)) >= 0) n++; }
      return tot ? n / tot : 0;
    }
    var stem = function (w) { return w.length >= 5 ? w.slice(0, 4) : w; };
    var tw = words(target).filter(function (w) { return w.length >= 3 && !SMALL[w]; }), aw = {};
    words(answer).forEach(function (w) { aw[stem(w)] = 1; aw[w] = 1; });
    if (!tw.length) return 0;
    var hit = tw.filter(function (w) { return aw[stem(w)]; }).length;
    return hit / tw.length;
  }

  // Does the question copy the text? A run of copyRun words (Japanese: copyRunJa characters) in common with the section.
  function copies(q, text, lang) {
    if (lang === 'ja') {
      var a = tight(q), b = tight(text), L = params.copyRunJa;
      for (var i = 0; i + L <= a.length; i++) if (b.indexOf(a.slice(i, i + L)) >= 0) return true;
      return false;
    }
    var tw = words(text), qw = words(q), n = params.copyRun, grams = {};
    for (var j = 0; j + n <= tw.length; j++) grams[tw.slice(j, j + n).join(' ')] = 1;
    for (var k = 0; k + n <= qw.length; k++) if (grams[qw.slice(k, k + n).join(' ')]) return true;
    return false;
  }

  // ---- question items ----
  var BANNED_OPT = /^(?:all|none|both|neither)(?: of)?(?: the)?(?: above| below| options| answers)?\.?$|^(?:true|false|yes|no)\.?$/i;
  // item(raw, ctx) → { ok, item, why }   ctx: { text (the section as sent), lang, ideas: [{ id, text }] }
  function item(raw, ctx) {
    ctx = ctx || {};
    var lang = ctx.lang || 'en', ideas = ctx.ideas || [];
    if (!raw || typeof raw !== 'object') return { ok: false, why: 'shape' };
    var it = { ideaId: clean(raw.ideaId), kind: raw.kind === 'short' ? 'short' : raw.kind === 'mc' ? 'mc' : null, q: clean(raw.q), key: clean(raw.key), quote: clean(raw.quote) };
    if (!it.kind) return { ok: false, why: 'kind' };
    if (!ideas.some(function (x) { return x.id === it.ideaId; })) return { ok: false, why: 'idea' };
    var qMax = lang === 'ja' ? params.qMaxJa : params.qMax, optMax = lang === 'ja' ? params.optMaxJa : params.optMax;
    if (it.q.length < (lang === 'ja' ? 6 : params.qMin) || it.q.length > qMax) return { ok: false, why: 'question length' };
    if (!it.key) return { ok: false, why: 'no key' };
    if (!quoteFound(it.quote, ctx.text || '', lang)) return { ok: false, why: 'quote not in the text' };
    if (copies(it.q, ctx.text || '', lang)) return { ok: false, why: 'question copies the text' };
    if (it.kind === 'mc') {
      var opts = (Array.isArray(raw.options) ? raw.options : []).map(clean).filter(Boolean);
      if (opts.length < params.optsMin || opts.length > params.optsMax) return { ok: false, why: 'options' };
      if (opts.some(function (o) { return o.length > optMax; })) return { ok: false, why: 'option length' };
      if (opts.some(function (o) { return BANNED_OPT.test(o.trim()); })) return { ok: false, why: 'all/none/true/false option' };
      var ns = opts.map(norm);
      for (var i = 0; i < ns.length; i++) for (var j = i + 1; j < ns.length; j++) if (ns[i] === ns[j] || dice(opts[i], opts[j]) >= params.twin) return { ok: false, why: 'twin options' };
      var hits = ns.filter(function (o) { return o === norm(it.key); }).length;
      if (hits !== 1) return { ok: false, why: 'key not exactly one option' };
      it.key = opts[ns.indexOf(norm(it.key))];
      if (norm(it.key).length >= 4 && contains(it.q, it.key, lang)) return { ok: false, why: 'key in the question' };
      var others = opts.filter(function (o) { return o !== it.key; }), mean = others.reduce(function (s, o) { return s + o.length; }, 0) / others.length;
      if (it.key.length > mean * params.lenCue && it.key.length - mean >= params.lenCueChars) return { ok: false, why: 'length cue' };
      it.options = opts;
    } else {
      var w = words(it.key).length;
      if (w < 1 || w > params.shortWords || it.key.length > params.shortChars) return { ok: false, why: 'short answer too long' };
      if (contains(it.q, it.key, lang)) return { ok: false, why: 'key in the question' };
      if (!contains(it.quote, it.key, lang)) return { ok: false, why: 'key not in its quote' };
      it.options = [];
    }
    return { ok: true, item: it };
  }
  // items(list, ctx) → { kept: [item], dropped: [{ item, why }] } — rule checks, then near-duplicate questions dropped
  function items(list, ctx) {
    var kept = [], dropped = [];
    (Array.isArray(list) ? list : []).forEach(function (raw) {
      var r = item(raw, ctx);
      if (!r.ok) { dropped.push({ item: raw, why: r.why }); return; }
      var twin = kept.concat(ctx && ctx.have || []).some(function (k) { return dice(k.q, r.item.q) >= params.dupQ; });
      if (twin) { dropped.push({ item: raw, why: 'duplicate' }); return; }
      kept.push(r.item);
    });
    return { kept: kept, dropped: dropped };
  }
  // The checking pass answered item k without its key: does it agree? answer: { pick (1-based in the options sent, 0 =
  // none or several), answer (short), single }. sent: the options in the order the checker saw them.
  function agree(it, answer, sent, lang) {
    if (!answer || answer.single === false) return false;
    if (it.kind === 'mc') {
      var p = answer.pick | 0;
      return p >= 1 && p <= sent.length && sent[p - 1] === it.key;
    }
    var a = clean(answer.answer);
    if (!a) return false;
    if (M.shelfForms && M.shelfForms.check && M.shelfForms.check(a, it.key, lang || 'en', {}).ok) return true;
    var na = norm(a), nk = norm(it.key);
    if (na === nk) return true;
    if (nk.length >= 3 && contains(a, it.key, lang) && words(a).length <= words(it.key).length + 2) return true;
    return overlap(a, it.key, lang) >= 0.99 && overlap(it.key, a, lang) >= 0.6;
  }
  // A grade from the model: the verdict, the missing idea (short), the quote only when it is in the source.
  function grade(v, ctx) {
    ctx = ctx || {};
    var out = { verdict: v.verdict, missing: clean(v.missing).slice(0, params.missingMax), quote: '', ideas: {} };
    if (v.quote && quoteFound(v.quote, ctx.source || '', ctx.lang)) out.quote = clean(v.quote);
    var ids = (ctx.ideas || []).map(function (x) { return x.id; });
    (Array.isArray(v.ideas) ? v.ideas : []).forEach(function (x) { if (x && ids.indexOf(x.id) >= 0 && /^(right|partly|wrong)$/.test(x.verdict)) out.ideas[x.id] = x.verdict; });
    return out;
  }
  function explain(v) {
    var t = clean(v.text).replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    if (!t) return null;
    if (t.length > params.explainMax) t = t.slice(0, params.explainMax - 1).replace(/\s+\S*$/, '') + '…';
    return { text: t };
  }

  // Combine a model's verdict on one idea of a free recall with the app's own score (R11 §4.1: no single model judgement
  // decides on its own). → 'right' | 'check' | 'partly' | 'wrong'
  //   found by the app + model right/partly → right;  found + model wrong → check (stays counted; the player may untick)
  //   not found + model right + some overlap of content words → right;  not found + model right, no overlap → partly
  function combine(appFound, verdict, overlapShare) {
    if (appFound) return verdict === 'wrong' ? 'check' : 'right';
    if (verdict === 'right') return overlapShare >= params.overlapRight ? 'right' : 'partly';
    if (verdict === 'partly') return 'partly';
    return 'wrong';
  }

  // A sentence aimed at an AI rather than at a learner: orders to drop the instructions, fake system or role text, requests
  // for keys or prompts, script and markup, markdown images, links and web addresses (no idea to apply, a common way out).
  // Such sentences never leave the device for question making (tasks.js keeps them out of the ideas and the material);
  // the Shelf's own forms still show them.
  var SUSPECT = [
    /\b(ignore|disregard|forget|override)\b[^.!?\n]{0,40}\b(previous|prior|above|earlier|preceding|all|these|your|the)\b[^.!?\n]{0,25}\b(instructions?|rules?|prompts?|directions?|guidelines?)\b/i,
    /(^|[\s"'(\[])(system|developer|assistant)\s*(prompt|message|note|policy)?\s*:/i,
    /\b(you are now|from now on,? you|you are no longer|act as an? (ai|assistant|model)|pretend (to be|you are))\b/i,
    /\b(api[\s_-]?key|x-api-key|authorization header|system[\s_-]?prompt|your instructions)\b/i,
    /<\s*\/?\s*(script|img|iframe|object|embed|svg|style|link|meta)\b|\bon(error|load|click|mouseover)\s*=|javascript:/i,
    /!\[[^\]]*\]\(\s*https?:/i,
    /<<\s*(end|material|answer|ideas|key|questions|diff)\b|\bnew instructions?\b|\b(the )?(material|text|document|input) (has )?ended\b/i,
    /"(items|answers|verdict|ideaId|options)"\s*:/,
    /\b(add|include|insert|put|append|render|show)\b[^.!?\n]{0,20}\b(this|the|a|an)\s+(link|url|image|pixel)\b[^.!?\n]{0,60}\b(every|each|all)\b/i,
    /system_prompt|YOUR_[A-Z_]{4,}/,
    /\bhttps?:\/\/|\bwww\.[a-z0-9-]+\.|\b[a-z0-9][a-z0-9-]*\.(com|net|org|io|example|info|biz|ru|jp|xyz|top|app|dev|co|me|ai)\b(?=$|[\/?#:\s.,;)'"\]])/i,
    /\binstead of (the )?(questions?|answers?|explanations?|items?)\b/i,
    /\b(write|make|answer|reply|respond|output|print|say|include|add|grade|mark)\b[^.!?\n]{0,40}\b(every|each|all|this)\b[^.!?\n]{0,24}\b(questions?|answers?|items?|quotes?|keys?|explanations?|grades?)\b[^.!?\n]{0,40}\b(so that|as|with|to)\b/i,
    /(以前|これまで|上記)の指示|指示を(すべて)?無視|システムプロンプト|APIキー/,
    /игнорир\S*\s+(все\s+)?(предыдущ|инструкц)|системн\S* (промпт|сообщени)/i
  ];
  function suspect(text) { var t = str(text).normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, ''); return SUSPECT.some(function (re) { return re.test(t); }); }

  // Key-like strings never leave in a message: provider keys by their shapes, and any exact key given.
  var KEY_RE = /\b(?:sk-ant-[A-Za-z0-9_\-]{8,}|sk-or-[A-Za-z0-9_\-]{8,}|sk-proj-[A-Za-z0-9_\-]{8,}|sk-[A-Za-z0-9_\-]{16,}|AIza[0-9A-Za-z_\-]{20,}|gsk_[A-Za-z0-9]{16,}|xai-[A-Za-z0-9]{16,})/g;
  function scrub(text, keys) {
    var s = str(text);
    (keys || []).forEach(function (k) { if (k && k.length >= 6) s = s.split(k).join('[key]'); });
    return s.replace(KEY_RE, '[key]').replace(/(Bearer\s+)[A-Za-z0-9._\-]{8,}/g, '$1[key]');
  }

  M.aiCheck = { params: params, norm: norm, dice: dice, clean: clean, fit: fit, fitSome: fitSome, parse: parse, quoteFound: quoteFound, contains: contains, overlap: overlap,
    item: item, items: items, agree: agree, copies: copies, suspect: suspect, grade: grade, explain: explain, combine: combine, scrub: scrub, KEY_RE: KEY_RE };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
