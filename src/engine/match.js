// Answer matching: our own romaji -> kana converter and tolerant, diagnostic checks.
(function (M) { 'use strict';
  const rows = { k: 'かきくけこ', g: 'がぎぐげご', s: 'さしすせそ', z: 'ざじずぜぞ', t: 'たちつてと', d: 'だぢづでど', n: 'なにぬねの',
    h: 'はひふへほ', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ', m: 'まみむめも', r: 'らりるれろ' };
  const T = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', ya: 'や', yu: 'ゆ', yo: 'よ', wa: 'わ', wo: 'を', wi: 'うぃ', we: 'うぇ',
    shi: 'し', chi: 'ち', tsu: 'つ', fu: 'ふ', ji: 'じ', dzu: 'づ', vu: 'ゔ' };
  const V = 'aiueo';
  for (const c in rows) for (let i = 0; i < 5; i++) T[c + V[i]] = rows[c][i];
  for (const c of 'kgnhbpmr') for (const [y, s] of [['ya', 'ゃ'], ['yu', 'ゅ'], ['yo', 'ょ']]) T[c + y] = rows[c][1] + s;
  for (const [pre, base] of [['sh', 'し'], ['sy', 'し'], ['ch', 'ち'], ['ty', 'ち'], ['j', 'じ'], ['jy', 'じ'], ['zy', 'じ'], ['dy', 'ぢ']])
    for (const [v, s] of [['a', 'ゃ'], ['u', 'ゅ'], ['o', 'ょ']]) T[pre + v] = base + s;
  Object.assign(T, { she: 'しぇ', che: 'ちぇ', je: 'じぇ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ', va: 'ゔぁ', vi: 'ゔぃ', ve: 'ゔぇ', vo: 'ゔぉ',
    tsa: 'つぁ', tsi: 'つぃ', tse: 'つぇ', tso: 'つぉ', thi: 'てぃ', dhi: 'でぃ', twu: 'とぅ', dwu: 'どぅ' });
  const small = { a: 'ぁ', i: 'ぃ', u: 'ぅ', e: 'ぇ', o: 'ぉ' };
  for (const p of ['x', 'l']) {
    for (const v of V) T[p + v] = small[v];
    Object.assign(T, { [p + 'ya']: 'ゃ', [p + 'yu']: 'ゅ', [p + 'yo']: 'ょ', [p + 'tu']: 'っ', [p + 'tsu']: 'っ', [p + 'wa']: 'ゎ' });
  }
  const MACRON = { 'ā': 'aa', 'ī': 'ii', 'ū': 'uu', 'ē': 'ee', 'ō': 'ou', 'â': 'aa', 'î': 'ii', 'û': 'uu', 'ê': 'ee', 'ô': 'ou' };
  const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const toHira = (s) => String(s).replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const isV = (c) => !!c && V.indexOf(c) >= 0;
  const isCons = (c) => !!c && /[a-z]/.test(c) && !isV(c);

  // opts: { katakana: force katakana, nn: 'syll' (default: nn before a vowel or y = n + next syllable) | 'nn' (nn = ん) }
  function romajiToKana(str, opts) {
    opts = opts || {};
    const lc = [], up = [];
    for (const ch of Array.from(String(str).normalize('NFC'))) {
      const m = MACRON[ch.toLowerCase()];
      const isUp = ch !== ch.toLowerCase();
      for (const c of (m || ch.toLowerCase())) { lc.push(c); up.push(isUp); }
    }
    let out = '', i = 0;
    const emit = (k, u) => { out += (opts.katakana || u) ? toKata(k) : k; };
    while (i < lc.length) {
      const c = lc[i], u = up[i], n1 = lc[i + 1];
      if (c === '-') { out += 'ー'; i++; continue; }
      if (!/[a-z]/.test(c)) { if (c === "'") { i++; continue; } out += c; i++; continue; }
      if (c === 'n') {
        if (n1 === "'") { emit('ん', u); i += 2; continue; }
        if (n1 === 'n') {
          const a = lc[i + 2];
          if ((opts.nn || 'syll') === 'syll' && (isV(a) || a === 'y')) { emit('ん', u); i += 1; } else { emit('ん', u); i += 2; }
          continue;
        }
        if (!isV(n1) && n1 !== 'y') { emit('ん', u); i++; continue; }
      }
      if (c === 'm' && (n1 === 'b' || n1 === 'm' || n1 === 'p')) { emit('ん', u); i++; continue; }
      if (isCons(c) && c !== 'n' && n1 === c) { emit('っ', u); i++; continue; }
      if (c === 't' && n1 === 'c' && lc[i + 2] === 'h') { emit('っ', u); i++; continue; }
      let hit = null;
      for (let len = 4; len >= 1; len--) {
        const k = lc.slice(i, i + len).join('');
        if (k.length === len && T[k]) { hit = [T[k], len]; break; }
      }
      if (hit) { emit(hit[0], u); i += hit[1]; } else { out += c; i++; }
    }
    return out;
  }

  // ---- checking ----
  const A = 'あかがさざただなはばぱまやゃらわぁゎ', I = 'いきぎしじちぢにひびぴみりぃ', U = 'うくぐすずつづぬふぶぷむゆゅるぅゔ',
    E = 'えけげせぜてでねへべぺめれぇ', O = 'おこごそぞとどのほぼぽもよょろをぉ';
  function vowelOf(c) { return A.indexOf(c) >= 0 ? 'a' : I.indexOf(c) >= 0 ? 'i' : U.indexOf(c) >= 0 ? 'u' : E.indexOf(c) >= 0 ? 'e' : O.indexOf(c) >= 0 ? 'o' : ''; }
  function shorten(s) {
    let out = '', prev = '';
    for (const c of s) {
      if (c === 'ー') continue;
      const long = (c === 'あ' && prev === 'a') || (c === 'い' && (prev === 'i' || prev === 'e')) || (c === 'う' && (prev === 'u' || prev === 'o')) ||
        (c === 'え' && prev === 'e') || (c === 'お' && prev === 'o');
      if (long) continue;
      out += c; prev = vowelOf(c);
    }
    return out;
  }
  const stripDaku = (s) => s.normalize('NFD').replace(/[゙゚]/g, '').normalize('NFC');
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
  const norm = (s) => toHira(String(s).normalize('NFC').replace(/\s+/g, ''));
  const GREETINGS = ['こんにちは', 'こんばんは'];
  function macronVariants(s) {
    let outs = [s];
    for (const [ch, alts] of [['ō', ['ou', 'oo']], ['ô', ['ou', 'oo']], ['ē', ['ei', 'ee']], ['ê', ['ei', 'ee']]]) {
      if (s.toLowerCase().indexOf(ch) < 0) continue;
      const next = [];
      for (const o of outs) for (const a of alts) next.push(o.split(ch).join(a).split(ch.toUpperCase()).join(a.toUpperCase()));
      outs = next;
    }
    return outs;
  }
  function kanaCandidates(input) {
    const s = String(input).trim();
    if (!/[A-Za-zÀ-ſ]/.test(s)) return [norm(s)];
    const set = [];
    for (const v of macronVariants(s)) for (const nn of ['syll', 'nn']) {
      const k = norm(romajiToKana(v, { nn }));
      if (set.indexOf(k) < 0) set.push(k);
    }
    return set;
  }
  // Variants of the target in which particles are spelled as they are said.
  function particleForms(target, opts) {
    const forms = [];
    const segs = String(target).split(/\s+/);
    const map = { 'は': 'わ', 'を': 'お', 'へ': 'え' };
    if (segs.length > 1 || opts.particle) {
      const alt = segs.map((s) => (map[s] ? map[s] : s)).join('');
      if (alt !== segs.join('')) forms.push(norm(alt));
    }
    const t = norm(target);
    if ((opts.greeting || GREETINGS.indexOf(t) >= 0) && t.slice(-1) === 'は') forms.push(t.slice(0, -1) + 'わ');
    return forms;
  }
  function diagnose(a, t) {
    if (a.replace(/っ/g, '') === t.replace(/っ/g, '')) return 'sokuon';
    if (a.replace(/ん/g, '') === t.replace(/ん/g, '')) return 'n';
    if (shorten(a) === shorten(t)) return 'long-vowel';
    if (stripDaku(a) === stripDaku(t)) return 'dakuten';
    return null;
  }
  // A doubled vowel stands for the long-vowel mark of a loanword (koohii = コーヒー): only same-vowel pairs, so no other word matches.
  function doubledToMark(s) {
    let out = '', prev = '';
    for (const c of s) {
      const v = vowelOf(c);
      const same = (c === 'あ' && prev === 'a') || (c === 'い' && prev === 'i') || (c === 'う' && prev === 'u') || (c === 'え' && prev === 'e') || (c === 'お' && prev === 'o');
      if (same) { out += 'ー'; continue; }
      out += c; prev = v;
    }
    return out;
  }
  // kind 'kana': typed reading (romaji or kana). target: string or { kana, lemma }. opts: { particle, greeting, label }.
  // opts.label: the item's own romaji label (ぢ ji, づ zu, ティ ti), accepted as typed.
  function checkKana(input, target, opts) {
    const tk = typeof target === 'string' ? target : target.kana;
    const lemma = typeof target === 'string' ? null : target.lemma;
    const t = norm(tk), cands = kanaCandidates(input);
    if (lemma && String(input).trim() === lemma) return { ok: true, near: false, diag: null };
    if (opts && opts.label && String(input).trim().toLowerCase().replace(/\s+/g, '') === String(opts.label).toLowerCase().replace(/[()\s]/g, '')) return { ok: true, near: false, diag: null };
    if (t.indexOf('ー') >= 0 && cands.some((a) => doubledToMark(a) === t)) return { ok: true, near: false, diag: null };
    if (cands.indexOf(t) >= 0) return { ok: true, near: false, diag: null };
    const pf = particleForms(tk, opts || {});
    for (const f of pf) if (cands.indexOf(f) >= 0) return { ok: true, near: false, diag: 'particle' };
    let diag = null;
    for (const a of cands) { diag = diagnose(a, t); if (diag) break; }
    if (diag) return { ok: false, near: true, diag };
    const d = Math.min.apply(null, cands.map((a) => lev(a, t)));
    if (d <= 1 && t.length >= 2) return { ok: false, near: true, diag: 'typo' };
    return { ok: false, near: false, diag: null };
  }
  const normEn = (s) => String(s).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(a|an|the|to)\s+/, '').replace(/^(a|an|the)\s+/, '');
  // the typed answer keeps parenthesised words as words: "x (anything)" is not "x"; the full gloss with its parenthesis still passes
  const normFull = (s) => normEn(String(s).replace(/[()]/g, ' '));
  const stem = (s) => s.replace(/(ies)$/, 'y').replace(/(es|s)$/, '');
  // target: string | array of glosses | { gloss:[...], syn:[...] }
  function checkMeaning(input, target) {
    const list = Array.isArray(target) ? target : typeof target === 'string' ? [target] : (target.gloss || []).concat(target.syn || []);
    const x = /[()]/.test(String(input)) ? normFull(input) : normEn(input);
    if (!x) return { ok: false, near: false, diag: null };
    const forms = list.map(normEn).filter(Boolean).concat(list.filter((g) => /[()]/.test(g)).map(normFull).filter(Boolean));
    for (const f of forms) if (f === x || stem(f) === stem(x)) return { ok: true, near: false, diag: null };
    for (const f of forms) {
      const lim = f.length >= 9 ? 2 : f.length >= 4 ? 1 : 0;
      if (lim && lev(f, x) <= lim) return { ok: false, near: true, diag: 'typo' };
    }
    return { ok: false, near: false, diag: null };
  }
  function check(input, target, kind, opts) {
    return kind === 'meaning' ? checkMeaning(input, target) : checkKana(input, target, opts);
  }
  M.match = { romajiToKana, toHira, toKata, check, lev, normEn };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
