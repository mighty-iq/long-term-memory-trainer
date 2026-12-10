// Full placement (PLAN §6; R3 Q3): three self-report taps set a prior only; then, for players who read hiragana and
// claim 100 words or more, a vocabulary breadth test — yes/no over the 250-word bands with about a quarter of our own
// pseudowords (M.content.pseudo), hits and false alarms scored separately, cfg = (h − f) / (1 − f) per band, adaptive
// across bands (up after ≥ 0.8, down after ≤ 0.4), flagged unreliable when false alarms pass 0.25 — then 8–12 meaning
// checks on "yes" words that rescale the estimate (guessing removed), a listen-and-fill-one-kana task (original items;
// it doubles as the audio check) and kanji recognition for the band reached. Items come from two parallel pools (A, B)
// so placement can run again as a check. Words are shown in hiragana only and matched to the pseudowords' lengths, so
// neither script nor length gives a pseudoword away. Our own level names. Pure: randomness comes in.
(function (M) { 'use strict';
  const params = { bandSize: 250, block: 8, words: 6, pseudo: 2, up: 0.8, down: 0.4, minBlocks: 5, maxBlocks: 7, perBand: 3, faMax: 0.25, minLen: 3, maxLen: 5,
    verify: 10, listen: 5, kanji: 6, opts: 4, shrink: 3, seInflate: 1.9, edgeSd: 45 };
  const LEVELS = [
    { id: 'first-steps', name: 'First steps', min: -1, what: 'learning to read hiragana' },
    { id: 'street-signs', name: 'Street signs', min: 0, what: 'reads hiragana, fewer than 100 words' },
    { id: 'corner-shop', name: 'Corner shop', min: 100, what: 'about 100–500 words' },
    { id: 'market-day', name: 'Market day', min: 500, what: 'about 500–1,000 words' },
    { id: 'station-hall', name: 'Station hall', min: 1000, what: 'about 1,000–2,000 words' },
    { id: 'old-town', name: 'Old town', min: 2000, what: '2,000 words or more' }];
  const len = (s) => Array.from(String(s)).length;
  const SMALL = /[ぁぃぅぇぉゃゅょゎっ]/;
  const hiraOnly = (s) => /^[ぁ-ゖー]+$/.test(s);
  const formOf = (key) => (M.util.hash('plc|' + key) % 2 ? 'B' : 'A');
  // eligible words per band and form: not loanwords, hiragana reading of 3–5 kana, a gloss
  function pools(content) {
    const by = {}, P = { A: [], B: [] };
    for (const w of (content && content.words) || []) {
      if (w.loan || !w.band || !hiraOnly(w.kana) || len(w.kana) < params.minLen || len(w.kana) > params.maxLen || !(w.gloss || []).length) continue;
      const f = formOf(w.id), b = (by[w.band] = by[w.band] || { A: [], B: [] });
      b[f].push(w);
    }
    for (const p of (content && content.pseudo) || []) if (hiraOnly(p) && len(p) >= params.minLen && len(p) <= params.maxLen) P[formOf('p:' + p)].push(p);
    const bands = Object.keys(by).map(Number).sort((a, b) => a - b);
    return { by, pseudo: P, bands };
  }
  function startBand(claim, bands) {
    const b = claim === '500+' ? 3 : claim === '100-500' ? 2 : 1;
    return Math.min(b, bands.length ? bands[bands.length - 1] : 1);
  }
  // The yes/no run: blocks of 6 words of one band and 2 pseudowords, the words drawn to match the pseudowords' lengths.
  function create(content, rng, o) {
    o = o || {};
    const pl = pools(content), form = o.form === 'B' ? 'B' : 'A', B = pl.bands;
    const usedW = new Set(), pseudo = rng.shuffle(pl.pseudo[form]);
    const plen = {}; pseudo.forEach((p) => { plen[len(p)] = (plen[len(p)] || 0) + 1; });
    const lenDraw = () => { const tot = pseudo.length; let x = rng.next() * tot; for (const L in plen) { x -= plen[L]; if (x < 0) return +L; } return 4; };
    let band = startBand(o.claim, B), queue = [], blocks = [], cur = null, pi = 0, done = false;
    const st = { bands: {}, fa: [0, 0], order: [] };
    function newBlock() {
      if (done) return false;
      const pool = (pl.by[band] || {})[form] || [], words = [];
      for (let t = 0; words.length < params.words && t < 200; t++) {
        const L = lenDraw(), c = pool.filter((w) => !usedW.has(w.id) && len(w.kana) === L);
        const pick = c.length ? c[rng.int(c.length)] : pool.filter((w) => !usedW.has(w.id))[0];
        if (!pick) break;
        usedW.add(pick.id); words.push(pick);
      }
      if (words.length < params.words || pi + params.pseudo > pseudo.length) { done = true; return false; }
      const items = words.map((w) => ({ kind: 'word', id: w.id, kana: w.kana, band }));
      for (let i = 0; i < params.pseudo; i++) items.push({ kind: 'pseudo', kana: pseudo[pi++], band });
      cur = { band, n: 0 }; blocks.push(cur); st.order.push(band);
      queue = rng.shuffle(items);
      return true;
    }
    const cfgOf = (b) => { const x = st.bands[b]; if (!x || !x.n) return null; const h = x.yes / x.n, f = Math.min(0.99, faRate()); return Math.max(0, Math.min(1, (h - f) / (1 - f))); };
    const faRate = () => (st.fa[0] ? st.fa[1] / st.fa[0] : 0);
    // after a block: up or down toward the edge of what the player knows; once it is bracketed, more blocks where the
    // rate is least certain (nearest the middle), until minBlocks; never past maxBlocks
    function decide() {
      if (blocks.length >= params.maxBlocks) return false;
      const c = cfgOf(band), tested = (b) => !!st.bands[b], nb = B.indexOf(band);
      if (c >= params.up && nb < B.length - 1 && !tested(B[nb + 1])) { band = B[nb + 1]; return true; }
      if (c <= params.down && nb > 0 && !tested(B[nb - 1])) { band = B[nb - 1]; return true; }
      const open = B.filter((b) => tested(b) && st.bands[b].blocks < params.perBand && ((pl.by[b] || {})[form] || []).some((w) => !usedW.has(w.id)));
      const mid = open.filter((b) => { const x = cfgOf(b); return x > 0.1 && x < 0.95; });
      if (blocks.length < params.minBlocks || mid.length) {
        const cands = mid.length ? mid : open;
        if (!cands.length) return false;
        band = cands.sort((a, b) => Math.abs(cfgOf(a) - 0.55) - Math.abs(cfgOf(b) - 0.55) || st.bands[a].blocks - st.bands[b].blocks)[0];
        return true;
      }
      return false;
    }
    return {
      form, pools: pl,
      next() {
        if (done) return null;
        if (!queue.length) { if (blocks.length && !decide()) { done = true; return null; } if (!newBlock()) return null; }
        return queue.shift();
      },
      record(item, yes) {
        if (item.kind === 'pseudo') { st.fa[0]++; if (yes) st.fa[1]++; }
        else { const x = (st.bands[item.band] = st.bands[item.band] || { n: 0, yes: 0, blocks: 0, yesIds: [] }); x.n++; if (yes) { x.yes++; x.yesIds.push(item.id); } }
        cur.n++;
        if (cur.n === params.words + params.pseudo) st.bands[cur.band].blocks++;
      },
      state: () => st, done: () => done,
      result() { return estimate(st, B); }
    };
  }
  // Size from band rates: tested bands by cfg, bands below the lowest tested one as known when it passed, bands above
  // the highest tested one falling away; a 90 % interval from the binomial errors of h and f.
  function estimate(st, B) {
    const f = Math.min(0.99, st.fa[0] ? st.fa[1] / st.fa[0] : 0), nf = st.fa[0], per = {}, tested = B.filter((b) => st.bands[b] && st.bands[b].n);
    if (!tested.length) return { est: 0, lo: 0, hi: 0, f, nf, reliable: false, bands: per, top: 0 };
    let est = 0, v = 0;
    const lo = tested[0], hi = tested[tested.length - 1];
    for (const b of tested) {
      const x = st.bands[b], h = x.yes / x.n, c = Math.max(0, Math.min(1, (h - f) / (1 - f)));
      per[b] = { n: x.n, yes: x.yes, h: Math.round(h * 1000) / 1000, cfg: Math.round(c * 1000) / 1000 };
      v += Math.pow(params.bandSize, 2) * (h * (1 - h) / x.n + (nf ? f * (1 - f) / nf : 0.01) * Math.pow(1 - h, 2) / Math.pow(1 - f, 2)) / Math.pow(1 - f, 2);
    }
    for (const b of B) {
      if (per[b]) est += params.bandSize * per[b].cfg;
      else if (b < lo) est += params.bandSize * (per[lo].cfg >= params.up ? 1 : per[lo].cfg);
      else if (b > hi) { const k = B.indexOf(b) - B.indexOf(hi); est += params.bandSize * Math.max(0, per[hi].cfg * (1 - 0.5 * k)); }
    }
    // the binomial error alone misses the band-edge and extrapolation error: widened by a factor calibrated on simulated
    // players of known size (tests/unit/measure-placement.test.js), plus a fixed edge term
    const se = Math.sqrt(v * params.seInflate * params.seInflate + params.edgeSd * params.edgeSd), top = tested.filter((b) => per[b].cfg >= 0.5).slice(-1)[0] || 0;
    return { est: Math.round(est), lo: Math.max(0, Math.round(est - 1.645 * se)), hi: Math.round(est + 1.645 * se), f: Math.round(f * 1000) / 1000, nf, reliable: nf >= 4 && f <= params.faMax, bands: per, top };
  }
  // 8–12 meaning checks on words answered yes (spread over the bands), four meanings each from the same band
  function verifyItems(content, rng, yesIds, n) {
    const byId = {}; (content.words || []).forEach((w) => { byId[w.id] = w; });
    const ids = rng.shuffle(yesIds.filter((id) => byId[id])).slice(0, n || params.verify), out = [];
    const slot = rng.shuffle(ids.map((_, i) => i % params.opts));
    ids.forEach((id, i) => {
      const w = byId[id], g = w.gloss[0], seen = new Set([g.toLowerCase()]);
      const foils = rng.shuffle((content.words || []).filter((x) => x.band === w.band && x.id !== id && x.gloss && x.gloss[0])).map((x) => x.gloss[0]).filter((x) => { const k = x.toLowerCase(); if (seen.has(k) || (w.gloss || []).some((y) => y.toLowerCase() === k)) return false; seen.add(k); return true; }).slice(0, params.opts - 1);
      const s = slot[i], opts = foils.slice(0, s).concat([g], foils.slice(s));
      out.push({ id, kana: w.kana, lemma: w.lemma, options: opts, answerIdx: s });
    });
    return out;
  }
  // Formula scoring (R7 §7.2): (R − W/(k − 1)) / n, where "I don't know" counts in n but in neither R nor W. With no
  // IDK, W = n − R and this is v1's guessing correction (p − 1/k)/(1 − 1/k) exactly.
  function formula(R, W, n, k) { if (!n) return 0; k = k || params.opts; return (R - W / (k - 1)) / n; }
  // rows of a four-option check ([k, picked, 1|0]; picked −1 = "I don't know") → { n, ok, w, idk }
  function tally(rows) {
    const t = { n: 0, ok: 0, w: 0, idk: 0 };
    for (const a of rows || []) { t.n++; if (a[1] < 0) t.idk++; else if (a[2]) t.ok++; else t.w++; }
    return t;
  }
  function rescale(r, v) {
    if (!v || !v.n) return Object.assign({}, r, { verified: null });
    const W = v.w != null ? v.w : v.n - v.ok; // v1 records have no w: every miss was a wrong pick
    const k = Math.max(0, Math.min(1, formula(v.ok, W, v.n, params.opts)));
    const kk = (v.n * k + params.shrink * 1) / (v.n + params.shrink); // shrink toward the yes/no estimate on few checks
    return Object.assign({}, r, { est: Math.round(r.est * kk), lo: Math.round(r.lo * kk), hi: Math.round(r.hi * kk), verified: Math.round(k * 1000) / 1000, factor: Math.round(kk * 1000) / 1000 });
  }
  // Listen and fill one kana: hear a word, see it with one kana missing, pick it from four; a foil never makes another
  // real word or a listed pseudoword, and never sounds the same as the answer.
  const ROWS = 'あいうえお かきくけこ がぎぐげご さしすせそ ざじずぜぞ たちつてと だぢづでど なにぬねの はひふへほ ばびぶべぼ ぱぴぷぺぽ まみむめも や_ゆ_よ らりるれろ わ____'.split(' ');
  const SAME = { ぢ: 'じ', づ: 'ず', を: 'お' };
  function kanaPos(ch) { for (let r = 0; r < ROWS.length; r++) { const i = ROWS[r].indexOf(ch); if (i >= 0) return [r, i]; } return null; }
  function listenItems(content, rng, n, has) {
    const words = (content.words || []).filter((w) => !w.loan && w.audio && hiraOnly(w.kana) && len(w.kana) >= 3 && len(w.kana) <= 5 && (!has || has(w.audio)) && w.band <= 2);
    const real = new Set((content.words || []).map((w) => w.kana).concat(content.pseudo || []));
    const out = [], used = new Set();
    for (const w of rng.shuffle(words)) {
      if (out.length >= (n || params.listen)) break;
      const cs = Array.from(w.kana), pos = rng.shuffle(cs.map((_, i) => i)).filter((i) => kanaPos(cs[i]) && !SAME[cs[i]] && !(cs[i + 1] && SMALL.test(cs[i + 1])) && cs[i] !== 'ん');
      if (!pos.length || used.has(w.id)) continue;
      const i = pos[0], [r, v] = kanaPos(cs[i]);
      const cand = [];
      ROWS[r].split('').forEach((c, j) => { if (j !== v && c !== '_' && !SAME[c]) cand.push(c); });            // same consonant, other vowel
      ROWS.forEach((row, rr) => { if (rr !== r && row[v] && row[v] !== '_' && !SAME[row[v]]) cand.push(row[v]); }); // same vowel, other consonant
      const foils = [];
      for (const c of rng.shuffle(cand)) {
        if (foils.length >= params.opts - 1) break;
        const alt = cs.slice(); alt[i] = c;
        if (real.has(alt.join('')) || SAME[c] === cs[i] || SAME[cs[i]] === c || foils.indexOf(c) >= 0 || c === cs[i]) continue;
        foils.push(c);
      }
      if (foils.length < params.opts - 1) continue;
      used.add(w.id);
      const s = rng.int(params.opts), opts = foils.slice(0, s).concat([cs[i]], foils.slice(s));
      out.push({ id: w.id, audio: w.audio, kana: w.kana, at: i, shown: cs.map((c, j) => (j === i ? '□' : c)).join(''), options: opts, answerIdx: s });
    }
    return out;
  }
  // Kanji recognition for the band reached: kanji from words of bands ≤ band → four meanings
  function kanjiItems(content, rng, band, n) {
    const inBand = new Set(); (content.words || []).forEach((w) => { if (w.band <= Math.max(1, band)) (w.kanji || []).forEach((k) => inBand.add(k)); });
    const K = (content.kanji || []).filter((k) => inBand.has(k.ch) && (k.meanings || []).length);
    const out = [], pool = rng.shuffle(K), all = (content.kanji || []).filter((k) => (k.meanings || []).length);
    for (const k of pool) {
      if (out.length >= (n || params.kanji)) break;
      const m = k.meanings[0], seen = new Set(k.meanings.map((x) => x.toLowerCase()));
      const foils = rng.shuffle(all.filter((x) => x.ch !== k.ch)).map((x) => x.meanings[0]).filter((x) => { const q = x.toLowerCase(); if (seen.has(q)) return false; seen.add(q); return true; }).slice(0, params.opts - 1);
      if (foils.length < params.opts - 1) continue;
      const s = rng.int(params.opts);
      out.push({ ch: k.ch, options: foils.slice(0, s).concat([m], foils.slice(s)), answerIdx: s });
    }
    return out;
  }
  function level(words, readsHira) {
    if (!readsHira) return LEVELS[0];
    let L = LEVELS[1];
    for (const x of LEVELS.slice(1)) if (words >= x.min) L = x;
    return L;
  }
  // where new words start: the careful side of the estimate (one-sided 90 %), in teaching order
  function startAt(r) { return Math.max(0, Math.round(r.lo != null ? r.lo : 0)); }
  M.placement = { params, LEVELS, pools, formOf, startBand, create, estimate, verifyItems, formula, tally, rescale, listenItems, kanjiItems, level, startAt, ROWS };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
