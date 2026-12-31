// Word for word: alignment and scoring of a reproduced passage (CONTRACTS-4 §4; R9 §4.3). Pure: no DOM, no clock, no
// randomness. score(target, answer, opts) → { ops, exact, near, miss, extra, total, adj, wording, meaning, ei, chunks, spell }.
//  • v2.1 (CONTRACTS-6 §4, src/engine/wfw-spell.js): spelling is not wording. ops of kind 'spell' (British or American, an
//    apostrophe, a one-letter slip that makes no other word, a homophone with opts.heard, は written わ, 下さい for ください) count as exact and
//    are counted in `spell`; figures are right by value, in digits or words, and a wrong one is a miss, never near.
//  • M.wfw.score is the rule of v2.0 without spelling flags: the memory checks (story, sentence span) use it, so that their
//    results stay comparable with earlier ones. opts.classic asks for it here.
//  • English: case- and punctuation-insensitive word tokens; contractions expanded on both sides ("I've" = "I have",
//    "cannot" = "can not"), hyphens joined, small numbers spelled out. Token alignment by edit distance with adjacent swaps.
//    Near (half credit, shown amber): a different ending of the same word ("rolls" for "roll", "gave" for "give"), a swap
//    of two neighbours, or a spelling slip (one edit; two from 8 letters) that is not another real word: the typo rule
//    never accepts a word found in the lexicon (src/content/wfw-lex.js, or opts.lex).
//  • Japanese: character alignment per word against the answer in kana or kanji (each part of a word may be written
//    either way; katakana and hiragana are equal). Near: a kana slip (one edit in a word of 3+ kana that is not another
//    known word) or a different ending on the same stem (いきます for 行きました).
//  • Hedging does not pay: every extra word counts against `adj` (exact words minus extra words) and `wording`, and
//    meaning units are matched one answer word each, scaled down when the answer is padded far past the line.
// Tokens: English [{ n, d }] (normalised word, index of the display word it came from); Japanese
// [{ alts, stems, ending, kana, w, g, name, surf }]. Chunks are [start, end) ranges over tokens.
(function (M) { 'use strict';
  const params = { nearCost: 0.5, typoMin: 4, typo2From: 8, padFactor: 1.5, padSlack: 2, kanaSlipMin: 3 };

  // ---------- shared ----------
  // Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions); works on strings or arrays.
  function osa(a, b) {
    const A = typeof a === 'string' ? Array.from(a) : a, B = typeof b === 'string' ? Array.from(b) : b, m = A.length, n = B.length;
    if (!m) return n; if (!n) return m;
    let p2 = null, p1 = new Array(n + 1), cur;
    for (let j = 0; j <= n; j++) p1[j] = j;
    for (let i = 1; i <= m; i++) {
      cur = new Array(n + 1); cur[0] = i;
      for (let j = 1; j <= n; j++) {
        const c = A[i - 1] === B[j - 1] ? 0 : 1;
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + c);
        if (p2 && i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v;
      }
      p2 = p1; p1 = cur;
    }
    return p1[n];
  }

  // ---------- lexicon (the typo rule) ----------
  // Front-coded list: entries joined by ',', each = one base-36 digit (letters shared with the previous word) + the rest.
  const lexCache = new Map();
  function decodeLex(s) {
    const set = new Set();
    let prev = '';
    for (const e of String(s || '').split(',')) { if (!e) continue; const k = parseInt(e[0], 36) || 0; const w = prev.slice(0, k) + e.slice(1); set.add(w); prev = w; }
    return set;
  }
  function lexOf(opts) {
    if (opts && opts.lex) return opts.lex instanceof Set ? opts.lex : { has: opts.lex };
    const src = M.content && M.content.wfwLex;
    if (!src) return null;
    let s = lexCache.get(src);
    if (!s) { s = decodeLex(src); lexCache.set(src, s); }
    return s;
  }

  // ---------- English ----------
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const WHOLE = { "can't": ['can', 'not'], cannot: ['can', 'not'], "won't": ['will', 'not'], "shan't": ['shall', 'not'], "let's": ['let', 'us'], "i'm": ['i', 'am'] };
  const IS_S = { it: 1, that: 1, there: 1, here: 1, what: 1, who: 1, where: 1, how: 1, he: 1, she: 1 };
  function expand(w) {
    if (WHOLE[w]) return WHOLE[w].slice();
    let m = /^([a-z]+)n't$/.exec(w); if (m) return [m[1], 'not'];
    m = /^([a-z]+)'(re|ve|ll)$/.exec(w); if (m) return [m[1], { re: 'are', ve: 'have', ll: 'will' }[m[2]]];
    m = /^([a-z]+)'s$/.exec(w); if (m && IS_S[m[1]]) return [m[1], 'is'];
    if (/^\d+$/.test(w)) { const k = parseInt(w, 10); return [k <= 20 ? NUM[k] : w]; }
    return [w];
  }
  const WORD_RE = /[a-z0-9]+(?:['-][a-z0-9]+)*/g;
  // One raw piece of text → normalised scoring words.
  function enNorm(raw) {
    const s = String(raw == null ? '' : raw).normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘`´ʼ]/g, "'").replace(/(\d),(?=\d{3}(?!\d))/g, '$1'); // "Gödel" and "Godel", "5,000" and "5000" are one word
    const out = [];
    for (const m of s.match(WORD_RE) || []) for (const x of expand(m.replace(/-/g, ''))) out.push(x);
    return out;
  }
  // Display words of a line (split on spaces) and their scoring tokens.
  function enTokens(text) {
    const words = String(text || '').split(/\s+/).filter(Boolean), toks = [];
    words.forEach((d, i) => enNorm(d).forEach((n) => toks.push({ n, d: i })));
    return { words, toks };
  }
  // Same word, another ending: stems overlap (s, es, ies, ed, d, ied, ing, 's; doubled consonants) or an irregular family.
  const IRREG = ('be am is are was were been being|have has had having|do does did done doing|go goes went gone going|give gives gave given giving|' +
    'take takes took taken taking|make makes made making|come comes came coming|see sees saw seen seeing|know knows knew known knowing|get gets got gotten getting|' +
    'find finds found finding|think thinks thought thinking|tell tells told telling|say says said saying|become becomes became becoming|leave leaves left leaving|' +
    'feel feels felt feeling|bring brings brought bringing|begin begins began begun beginning|keep keeps kept keeping|hold holds held holding|write writes wrote written writing|' +
    'stand stands stood standing|hear hears heard hearing|mean means meant meaning|meet meets met meeting|run runs ran running|pay pays paid paying|sit sits sat sitting|' +
    'speak speaks spoke spoken speaking|lead leads led leading|grow grows grew grown growing|lose loses lost losing|fall falls fell fallen falling|send sends sent sending|' +
    'build builds built building|understand understands understood understanding|draw draws drew drawn drawing|break breaks broke broken breaking|spend spends spent spending|' +
    'rise rises rose risen rising|drive drives drove driven driving|buy buys bought buying|wear wears wore worn wearing|choose chooses chose chosen choosing|' +
    'throw throws threw thrown throwing|catch catches caught catching|win wins won winning|forget forgets forgot forgotten forgetting|sell sells sold selling|' +
    'fight fights fought fighting|teach teaches taught teaching|eat eats ate eaten eating|sing sings sang sung singing|swim swims swam swum swimming|' +
    'drink drinks drank drunk drinking|fly flies flew flown flying|sleep sleeps slept sleeping|ride rides rode ridden riding|wake wakes woke woken waking|' +
    'hang hangs hung hanging|feed feeds fed feeding|hide hides hid hidden hiding|steal steals stole stolen stealing|' +
    'shake shakes shook shaken shaking|bear bears bore borne born bearing|lie lies lay lain lying|light lights lit lighting|sweep sweeps swept sweeping|' +
    'weep weeps wept weeping|bend bends bent bending|lend lends lent lending|shoot shoots shot shooting|strike strikes struck striking|' +
    'man men|woman women|child children|foot feet|tooth teeth|mouse mice|leaf leaves|life lives|wife wives|knife knives|half halves|shelf shelves|wolf wolves').split('|');
  const FAMILY = {};
  IRREG.forEach((f, i) => f.split(' ').forEach((w) => { FAMILY[w] = FAMILY[w] || []; FAMILY[w].push(i); }));
  function stems(w) {
    const out = new Set([w]);
    const add = (s) => { if (s.length >= 3) { out.add(s); const n = s.length; if (n >= 4 && s[n - 1] === s[n - 2] && !/[aeiouyls]/.test(s[n - 1])) out.add(s.slice(0, -1)); } };
    if (/'s$/.test(w)) add(w.slice(0, -2));
    if (/ies$/.test(w)) add(w.slice(0, -3) + 'y');
    if (/ied$/.test(w)) add(w.slice(0, -3) + 'y');
    if (/es$/.test(w)) add(w.slice(0, -2));
    if (/s$/.test(w) && !/ss$/.test(w)) add(w.slice(0, -1));
    if (/ed$/.test(w)) { add(w.slice(0, -2)); if (/[^aeiou]e$/.test(w.slice(0, -1))) add(w.slice(0, -1)); }
    if (/ing$/.test(w)) { add(w.slice(0, -3)); add(w.slice(0, -3) + 'e'); }
    return out;
  }
  function sameWord(t, a) {
    if (t === a || t.length < 2 || a.length < 2) return false;
    const ft = FAMILY[t], fa = FAMILY[a];
    if (ft && fa && ft.some((x) => fa.indexOf(x) >= 0)) return true;
    const st = stems(t);
    for (const s of stems(a)) if (s.length >= 3 && st.has(s)) return true;
    return false;
  }
  function isWordIn(lex, w) {
    if (!lex) return false;
    const base = w.replace(/'s$/, '');
    return lex.has(w) || lex.has(base);
  }
  // Why an answer word is close to the target word: 'ending', 'typo', or null.
  function enNear(t, a, lex) {
    if (t === a) return null;
    if (sameWord(t, a)) return 'ending';
    if (Math.min(t.length, a.length) < params.typoMin) return null;
    const d = osa(t, a);
    if (d > (Math.max(t.length, a.length) >= params.typo2From ? 2 : 1)) return null;
    if (isWordIn(lex, a)) return null; // never accept another real word
    return 'typo';
  }
  // Split or join answer words that run two target words together ("every day" / "everyday", "battle field").
  function repair(T, A) {
    const tset = new Set(T), pairs = new Set();
    for (let i = 0; i + 1 < T.length; i++) pairs.add(T[i] + ' ' + T[i + 1]);
    const out = [];
    for (let j = 0; j < A.length; j++) {
      const a = A[j], b = A[j + 1];
      if (b != null && !tset.has(a) && tset.has(a + b)) { out.push(a + b); j++; continue; }
      if (!tset.has(a)) {
        let split = null;
        for (let k = 2; k <= a.length - 2 && !split; k++) if (pairs.has(a.slice(0, k) + ' ' + a.slice(k))) split = [a.slice(0, k), a.slice(k)];
        if (split) { out.push(split[0], split[1]); continue; }
      }
      out.push(a);
    }
    return out;
  }
  // A word with hyphens typed apart ("off by one" for "off-by-one", "south west", "cloud capped" for "cloud-capp’d"): two or
  // three neighbours that make a word the answer still lacks, when one of them at least is not needed elsewhere in the line
  function joinWords(Tn, A) {
    const count = (l) => l.reduce((c, w) => { c[w] = (c[w] || 0) + 1; return c; }, Object.create(null)), ct = count(Tn), ca = count(A), n = (c, w) => c[w] || 0;
    const words = Object.keys(ct).filter((t) => t.length > 3 && n(ca, t) < ct[t]), out = [];
    if (!words.length) return A;
    for (let j = 0; j < A.length; j++) {
      let k = 0, t = null;
      for (k = 3; k > 1 && !t; k--) {
        const l = A.slice(j, j + k), w = l.join('');
        if (l.length === k && l.some((x) => n(ca, x) > n(ct, x))) t = words.find((x) => n(ca, x) < ct[x] && (x === w || M.wfwSpell.same(x, w))) || null;
        if (t) { out.push(w); l.forEach((x) => { ca[x]--; }); ca[t] = n(ca, t) + 1; j += k - 1; }
      }
      if (!t) out.push(A[j]);
    }
    return out;
  }
  // The answer's scoring words under the rules of v2.1: figures by value, contractions without their apostrophe, "it's" for
  // "its" and the other way round, words run together or cut apart
  function answerWords(p, T, Tn, answer) {
    const SP = M.wfwSpell, tset = new Set(Tn), pair = (a, b) => Tn.some((w, i) => w === a && Tn[i + 1] === b), out = [];
    for (const w of enNorm(SP.prep(answer, p.text))) {
      const f = SP.fracWords(w, Tn, out[out.length - 1]), u = f || tset.has(w) ? null : /^(\d+)([a-z]+)$/.exec(w); // "1/10", "50m"
      if (f) f.forEach((x) => out.push(x));
      else if (u && u[2] in SP.SHORT) out.push(expand(u[1])[0], u[2]);
      else if (SP.NOAP[w] && !tset.has(w)) expand(SP.NOAP[w]).forEach((x) => out.push(x)); else out.push(w);
    }
    const A = [];
    for (let j = 0; j < out.length; j++) {
      const a = out[j], b = out[j + 1], c = a === 'it' && b === 'is' ? ['its', "it's"] : a === 'you' && b === 'are' ? ['your', "you're"] : a === 'they' && b === 'are' ? [tset.has('their') ? 'their' : 'there', "they're"] : a === 'who' && b === 'is' ? ['whose', "who's"] : null;
      if (c && tset.has(c[0]) && !pair(a, b)) { A.push(c[1]); j++; continue; }
      if (a === 'its' && !tset.has('its') && pair('it', 'is')) { A.push('it', 'is'); continue; }
      A.push(a);
    }
    return SP.fitFigures(T, p.words || String(p.text || '').split(/\s+/).filter(Boolean), repair(Tn, joinWords(Tn, A)));
  }
  // Token alignment: ops in order, { k: 'exact'|'near'|'miss'|'extra', t: target index (-1 for extra), a: answer word, why }.
  // How an answer word relates to word i of the line under the rules of v2.1: { k: 'exact'|'spell'|'near', why } or null
  function relate(T, i, a, lex, x) {
    const t = T[i], SP = M.wfwSpell;
    if (t === a) return { k: 'exact' };
    const s = SP.same(t, a, x.heard);
    if (s) return { k: 'spell', why: s };
    if (x.shown && (SP.ordinal(x.shown(i), t, a) || SP.umlaut(x.shown(i), a))) return { k: 'spell', why: 'variant' };
    if (SP.isNum(a) || /\d/.test(t + a)) return null; // a wrong figure is never a slip
    const why = enNear(t, a, lex);
    if (why === 'typo' && osa(t, a) <= 1) return { k: 'spell', why: 'slip' };
    return why ? { k: 'near', why } : null;
  }
  function alignWords(T, A, lex, x) {
    const m = T.length, n = A.length, nc = params.nearCost;
    const D = [], B = [], memo = {};
    // x (v2.1): { heard, shown(i) }; without it the rule of v2.0
    const rel = x && M.wfwSpell ? (i, j) => { const k = i + ',' + j; return k in memo ? memo[k] : (memo[k] = relate(T, i, A[j], lex, x)); } : (i, j) => { const w = T[i] === A[j] ? null : enNear(T[i], A[j], lex); return T[i] === A[j] ? { k: 'exact' } : w ? { k: 'near', why: w } : null; };
    const fig = (w) => !!(x && M.wfwSpell && M.wfwSpell.isNum(w));
    const cost = (i, j) => { const r = rel(i, j); return !r ? 1 : r.k === 'exact' ? 0 : r.k === 'spell' ? 0.01 : nc; };
    for (let i = 0; i <= m; i++) { D.push(new Array(n + 1).fill(0)); B.push(new Array(n + 1).fill(null)); }
    for (let i = 1; i <= m; i++) { D[i][0] = i; B[i][0] = 'del'; }
    for (let j = 1; j <= n; j++) { D[0][j] = j; B[0][j] = 'ins'; }
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      let best = D[i - 1][j - 1] + cost(i - 1, j - 1), how = 'sub';
      if (D[i - 1][j] + 1 < best) { best = D[i - 1][j] + 1; how = 'del'; }
      if (D[i][j - 1] + 1 < best) { best = D[i][j - 1] + 1; how = 'ins'; }
      if (i > 1 && j > 1 && T[i - 1] === A[j - 2] && T[i - 2] === A[j - 1] && T[i - 1] !== T[i - 2] && !(fig(T[i - 1]) && fig(T[i - 2])) && D[i - 2][j - 2] + 1 < best) { best = D[i - 2][j - 2] + 1; how = 'swap'; }
      D[i][j] = best; B[i][j] = how;
    }
    const ops = [];
    let i = m, j = n;
    while (i > 0 || j > 0) {
      const how = B[i][j];
      if (how === 'sub') {
        const a = A[j - 1], r = rel(i - 1, j - 1);
        ops.push(!r ? { k: 'miss', t: i - 1, a } : r.why ? { k: r.k, t: i - 1, a, why: r.why } : { k: r.k, t: i - 1, a });
        i--; j--;
      } else if (how === 'swap') {
        // "May 29" for "29 May": the figure is right, its neighbour stands in the wrong place; two figures never swap
        const op = (t, a) => (fig(a) ? { k: 'exact', t, a } : { k: 'near', t, a, why: 'order' });
        ops.push(op(i - 1, A[j - 2]), op(i - 2, A[j - 1]));
        i -= 2; j -= 2;
      } else if (how === 'del') { ops.push({ k: 'miss', t: i - 1, a: null }); i--; }
      else { ops.push({ k: 'extra', t: -1, a: A[j - 1] }); j--; }
    }
    ops.reverse();
    // a substituted word counts as a miss of the target word plus an extra answer word only once: it filled the slot
    return ops;
  }

  // ---------- Japanese ----------
  const toHira = (s) => String(s).replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const JA_PUNCT = /[\s。、！？!?,.，．「」『』（）()・…〜~"'“”‘’：:；;]/g;
  const isPunctPart = (t) => !String(t || '').replace(JA_PUNCT, '');
  function product(lists, most) {
    let out = [''];
    for (const l of lists) { const nx = []; for (const a of out) for (const b of l) if (nx.indexOf(a + b) < 0) nx.push(a + b); out = nx.slice(0, most || 16); }
    return out;
  }
  // Tokens of a Japanese line from its parts ({ t, r?, w?, g? }): one per word (parts sharing w, with the ending parts
  // that carry g), one per particle or copula (g only), one per other run (names, loanwords); punctuation dropped.
  function jaTokens(parts) {
    const toks = [];
    let last = null;
    for (const p of parts || []) {
      if (!p || isPunctPart(p.t)) { last = null; continue; }
      if (p.w && last && last.w === p.w) { last.parts.push(p); continue; }
      last = { w: p.w || null, g: p.w ? null : p.g || null, name: !p.w && !p.g, parts: [p] };
      toks.push(last);
    }
    return toks.map((tk) => {
      const opts = tk.parts.map((p) => (p.r ? [toHira(p.t), toHira(p.r)] : [toHira(p.t)]));
      const k = tk.parts.findIndex((p, i) => i > 0 && p.g);
      const stemParts = k > 0 ? opts.slice(0, k) : null;
      // words the line has in kana and a keyboard writes in kanji (part.k, several joined by '|'): spelling, never shown as such
      const kanji = tk.parts.some((p) => p.k) ? product(tk.parts.map((p, i) => (p.k ? opts[i].concat(String(p.k).split('|').map(toHira)) : opts[i])), 64) : null;
      return { w: tk.w, kanji, g: tk.g, name: tk.name, surf: tk.parts.map((p) => p.t).join(''), alts: product(opts),
        kana: tk.parts.map((p) => toHira(p.r || p.t)).join(''), stems: stemParts ? product(stemParts) : null,
        ending: k > 0 ? tk.parts.slice(k).map((p) => toHira(p.r || p.t)).join('') : null };
    });
  }
  function jaNorm(s) { return toHira(String(s == null ? '' : s).normalize('NFKC')).replace(JA_PUNCT, ''); }
  // Known Japanese words (kana and written forms) for the kana-slip rule.
  const jaLexCache = new WeakMap();
  function jaLexOf(opts) {
    if (opts && opts.jaLex) return opts.jaLex;
    const C = (opts && opts.content) || M.content;
    if (!C || !C.words) return null;
    let s = jaLexCache.get(C);
    if (!s) { s = new Set(); for (const w of C.words) { if (w.kana) s.add(toHira(w.kana)); if (w.lemma) s.add(toHira(w.lemma)); } jaLexCache.set(C, s); }
    return s;
  }
  function jaNear(tk, sub, jlex) {
    if (!sub || tk.alts.indexOf(sub) >= 0) return null;
    if (tk.stems && tk.ending) for (const st of tk.stems) if (st && sub.indexOf(st) === 0 && Array.from(st).length >= 1 && (sub.length > st.length || sub === st)) return 'ending';
    if (Array.from(tk.kana).length >= params.kanaSlipMin) {
      const d = Math.min.apply(null, tk.alts.map((a) => osa(a, sub)));
      if (d === 1 && !(jlex && jlex.has(sub))) return 'kana';
    }
    return null;
  }
  // v2.1, what counts as spelling: a particle written the way it sounds (は as わ, を as お, へ as え), kanji for a word the line
  // has in kana, and in a line that was heard the words as they are spoken today (p.say, for lines in old spelling)
  const SOUND = { は: 'わ', を: 'お', へ: 'え' };
  const looseToks = (p, T, heard) => { const say = heard && p.say ? spoken(p.say, T) : null; return T.map((tk, i) => { const more = [tk.g && SOUND[tk.surf]].concat(tk.kanji || [], say ? say[i] : []).filter((x) => x && tk.alts.indexOf(x) < 0); return more.length ? Object.assign({}, tk, { alts: tk.alts.concat(more) }) : tk; }); };
  // The spoken form of each word: the line's kana laid beside say, letter by letter → [[kana, with the word's own kanji], …]
  function spoken(say, T) {
    const K = [], S = Array.from(jaNorm(say)), at = []; T.forEach((t, i) => Array.from(t.kana).forEach((c) => { K.push(c); at.push(i); }));
    const D = K.map(() => []); D.push([]);
    for (let i = K.length; i >= 0; i--) for (let j = S.length; j >= 0; j--) D[i][j] = i === K.length ? S.length - j : j === S.length ? K.length - i : Math.min(D[i + 1][j + 1] + (K[i] === S[j] ? 0 : 1), D[i + 1][j] + 1.01, D[i][j + 1] + 1.01);
    const out = T.map(() => '');
    for (let i = 0, j = 0; i < K.length || j < S.length;) {
      if (i < K.length && j < S.length && Math.abs(D[i][j] - D[i + 1][j + 1] - (K[i] === S[j] ? 0 : 1)) < 1e-6) { out[at[i]] += S[j]; i++; j++; } else if (j < S.length && (i === K.length || Math.abs(D[i][j] - D[i][j + 1] - 1.01) < 1e-6)) { out[at[Math.max(0, i - 1)]] += S[j]; j++; } else i++;
    }
    return out.map((s, i) => { const t = T[i], a = Array.from(t.surf), k = Array.from(t.kana), o = Array.from(s); let n = 0, m = 0;
      while (n < a.length && n < k.length && toHira(a[a.length - 1 - n]) === k[k.length - 1 - n]) n++; while (m < a.length && m < k.length && toHira(a[m]) === k[m]) m++;
      if (s === t.kana) return [];
      return [s].concat(o.length !== k.length || n === a.length ? [] : [n ? a.slice(0, a.length - n).join('') + o.slice(o.length - n).join('') : '', m ? o.slice(0, m).join('') + a.slice(m).join('') : ''].filter((x) => x && x !== t.surf)); });
  }
  const JD = '〇一二三四五六七八九';
  function jaNumber(n) { // 3776 → 三千七百七十六
    if (!(n >= 0) || n >= 1e8) return null;
    if (n === 0) return '〇';
    const four = (k) => { let s = ''; for (const [v, c] of [[1000, '千'], [100, '百'], [10, '十']]) { const d = Math.floor(k / v); if (d) s += (d > 1 ? JD[d] : '') + c; k %= v; } return s + (k ? JD[k] : ''); };
    const hi = Math.floor(n / 1e4);
    return (hi ? four(hi) + '万' : '') + (n % 1e4 ? four(n % 1e4) : '');
  }
  function jaFigures(T, ans) {
    if (!/\d/.test(ans)) return ans;
    const line = T.map((t) => t.surf).join('');
    return ans.replace(/\d+/g, (m) => { if (line.indexOf(m) >= 0) return m; const k = jaNumber(+m), one = Array.from(m).map((c) => JD[+c]).join(''); return k && line.indexOf(k) >= 0 ? k : line.indexOf(one) >= 0 ? one : k || m; });
  }
  function alignJa(T, ans, jlex) {
    const A = Array.from(ans), m = T.length, n = A.length;
    const D = [], B = [];
    for (let i = 0; i <= m; i++) { D.push(new Array(n + 1).fill(Infinity)); B.push(new Array(n + 1).fill(null)); }
    D[0][0] = 0;
    // a word matched with edits costs a hair more than the same edits as extra characters, so exact words win ties
    const subCost = (i, j, k) => { const s = A.slice(j, k).join(''); let c = Infinity; for (const a of T[i].alts) c = Math.min(c, osa(a, s)); return c ? c + 0.001 : 0; };
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
      const v = D[i][j];
      if (v === Infinity) continue;
      if (j < n && v + 1 < D[i][j + 1]) { D[i][j + 1] = v + 1; B[i][j + 1] = ['ins']; }
      if (i < m) {
        const maxLen = Math.max.apply(null, T[i].alts.map((a) => Array.from(a).length)) + 2;
        for (let k = j; k <= Math.min(n, j + maxLen); k++) {
          const c = k === j ? Array.from(T[i].kana).length : subCost(i, j, k);
          if (v + c < D[i + 1][k]) { D[i + 1][k] = v + c; B[i + 1][k] = ['tok', j]; }
        }
      }
    }
    const ops = [];
    let i = m, j = n, extra = '';
    const flush = () => { if (extra) { ops.push({ k: 'extra', t: -1, a: extra }); extra = ''; } };
    while (i > 0 || j > 0) {
      const b = B[i][j];
      if (!b) break;
      if (b[0] === 'ins') { extra = A[j - 1] + extra; j--; continue; }
      flush();
      const j0 = b[1], sub = A.slice(j0, j).join(''), tk = T[i - 1];
      if (tk.alts.indexOf(sub) >= 0) ops.push({ k: 'exact', t: i - 1, a: sub });
      else { const why = jaNear(tk, sub, jlex); ops.push(why ? { k: 'near', t: i - 1, a: sub, why } : { k: 'miss', t: i - 1, a: sub || null }); }
      i--; j = j0;
    }
    flush();
    return ops.reverse();
  }

  // ---------- meaning units ----------
  // units: [[alt, ...], ...] (English words; first = the word in the line). Without units: the line's content words
  // (English: words outside STOP; Japanese: words and names).
  const STOP = new Set(('a an the and or but so of to in on at by for from with into onto over under about as than then that this these those ' +
    'is am are was were be been being have has had do does did not no it its he she they we you i me him her them us my your his their our ' +
    'will would can could shall should may might must there here what who which when where how very just too also up down out off again').split(' '));
  function unitsOf(p, T) {
    if (p.units) return p.units;
    if (p.lang === 'ja') return null;
    return T.filter((t) => !STOP.has(t.n)).map((t) => [t.n]);
  }
  function meaningOf(units, A, lex, lang, ops, T) {
    if (lang === 'ja' && !units) {
      let of = 0, kept = 0;
      T.forEach((tk, i) => { if (tk.w || tk.name) { of++; if (ops.some((o) => o.t === i && (o.k === 'exact' || o.k === 'spell' || o.k === 'near'))) kept++; } });
      return { kept, of };
    }
    const used = new Set();
    let kept = 0;
    for (const u of units || []) {
      const alts = u.map((x) => enNorm(x)[0]).filter(Boolean);
      let hit = -1;
      for (let j = 0; j < A.length && hit < 0; j++) if (!used.has(j) && alts.some((x) => x === A[j] || sameWord(x, A[j]) || enNear(x, A[j], lex) === 'typo')) hit = j;
      if (hit >= 0) { used.add(hit); kept++; }
    }
    const of = (units || []).length, N = Math.max(1, T.length), cap = params.padFactor * N + params.padSlack;
    if (A.length > cap) kept = Math.floor(kept * cap / A.length);
    return { kept, of };
  }

  // ---------- score ----------
  // target: a passage { lang, text, toks?, parts?, units?, chunks? } or an English string. opts: { lang, units, chunks, lex, jaLex, content }
  function score(target, answer, opts) {
    opts = opts || {};
    const p = typeof target === 'string' ? { text: target } : target || {};
    const lang = opts.lang || p.lang || 'en', lex = lang === 'en' ? lexOf(opts) : null, v21 = !opts.classic && !!M.wfwSpell;
    let T, ops, A;
    if (lang === 'ja') {
      T = p.toks || jaTokens(p.parts || []);
      const ans = v21 ? jaFigures(T, jaNorm(answer)) : jaNorm(answer);
      ops = alignJa(v21 ? looseToks(p, T, !!opts.heard) : T, ans, jaLexOf(opts));
      if (v21) ops.forEach((o) => { if (o.k === 'exact' && T[o.t].alts.indexOf(o.a) < 0) { o.k = 'spell'; o.why = 'kana'; } else if (o.k === 'near' && o.why === 'kana') { o.k = 'spell'; o.why = 'slip'; } });
      A = ops.filter((o) => o.a).map((o) => o.a);
    } else {
      T = p.toks || enTokens(p.text).toks;
      const Tn = T.map((x) => x.n), words = p.words || String(p.text || '').split(/\s+/).filter(Boolean);
      A = v21 ? answerWords(p, T, Tn, answer) : repair(Tn, enNorm(answer));
      ops = alignWords(Tn, A, lex, v21 ? { heard: !!opts.heard, shown: (i) => (T[i].d != null ? words[T[i].d] : null) } : null);
    }
    const N = T.length;
    // a substitution (a miss with an answer word) fills the slot: only unaligned answer words are extra
    // (Japanese: a run of extra characters counts as many words as its length makes at this line's mean word length)
    const perWord = lang === 'ja' && N ? Math.max(1, T.reduce((s, t) => s + Array.from(t.kana).length, 0) / N) : 1;
    let exact = 0, near = 0, extra = 0, spell = 0;
    for (const o of ops) {
      if (o.k === 'exact') exact++; else if (o.k === 'spell') { exact++; spell++; } else if (o.k === 'near') near++;
      else if (o.k === 'extra') extra += lang === 'ja' ? Math.max(1, Math.round(Array.from(o.a).length / perWord)) : 1;
    }
    const miss = N - exact - near;
    const adj = Math.max(0, exact - extra);
    const wording = N ? Math.max(0, (exact + params.nearCost * near - extra) / N) : 0;
    const meaning = meaningOf(opts.units || unitsOf(Object.assign({ lang }, p), T), lang === 'ja' ? [] : A, lex, lang, ops, T);
    const chunks = (opts.chunks || p.chunks || [[0, N]]).map((c) => {
      let ex = 0, nr = 0;
      for (const o of ops) if (o.t >= c[0] && o.t < c[1]) { if (o.k === 'exact' || o.k === 'spell') ex++; else if (o.k === 'near') nr++; }
      return { s: c[0], e: c[1], exact: ex, near: nr, of: c[1] - c[0], ok: ex === c[1] - c[0] };
    });
    const allMeaning = meaning.of ? meaning.kept >= meaning.of : exact + near >= N;
    const ei = N && exact === N && !extra ? 4 : allMeaning && (exact + near) >= 0.75 * N ? 3 : (meaning.of ? meaning.kept >= meaning.of / 2 : exact + near >= N / 2) ? 2 : exact + near > 0 ? 1 : 0;
    return { lang, ops, total: N, exact, near, miss, extra, adj, share: N ? adj / N : 0, wording, meaning, ei, chunks, spell };
  }
  // The rule of v2.0 (no spelling flags, figures as written): the memory checks keep it
  const classic = (target, answer, opts) => score(target, answer, Object.assign({}, opts || {}, { classic: true }));

  M.wfwScore = { params, _spoken: spoken, osa, decodeLex, lexOf, enNorm, enTokens, expand, stems, sameWord, enNear, repair, alignWords,
    toHira, jaTokens, jaNorm, jaNear, alignJa, jaLexOf, jaNumber, STOP, unitsOf, meaningOf, score, classic };
  M.wfw = Object.assign(M.wfw || {}, { score: classic });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
