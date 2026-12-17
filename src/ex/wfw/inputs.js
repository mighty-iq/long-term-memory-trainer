// Word for word: the answer widgets (src/ex/wfw/*). typeBox (full typing; Japanese through romaji with a live kana line),
// tilesBox (chunk tiles with almost-right pieces: endings, articles, particles), lettersBox (first letter of each word),
// sayBox (say it aloud, then tap missed words), secondTry (fill only the gaps, with the hint ladder), piece builders.
// Keyboard-suggestion fills are noticed (a jump of 3+ characters in one input, a replacement or a paste) and reported.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  var BIG_JUMP = 3;

  // ---------- full typing ----------
  // typeBox({ lang, cue: Node|null, onSubmit(text, info), onIdk }) → { el, focus, lock, info }
  function typeBox(o) {
    var ja = o.lang === 'ja', composing = false, lastCompEnd = -1e9, locked = false, prev = 0, sugg = false, first = null;
    var ta = h('textarea.wf-in', { rows: ja ? 2 : 3, autocomplete: 'off', autocorrect: 'off', autocapitalize: ja ? 'off' : 'sentences', spellcheck: 'false', enterkeyhint: 'done',
      'aria-label': ja ? 'Type it in romaji (or kana)' : 'Type the line', placeholder: ja ? 'romaji, e.g. yuki wa…' : 'Type it here' });
    var preview = ja ? h('p.wf-kana', { lang: 'ja', 'aria-hidden': 'true' }, ' ') : null;
    var ok = M.ui.button(T().check, function (ev) { submit(ev); }, { cls: 'primary big wf-check', data: { act: 'check' } });
    var idk = o.onIdk ? M.ui.idkButton({ onIdk: function () { if (locked) return; locked = true; o.onIdk(); } }) : null;
    var el = h('div.wf-type', o.cue || null, preview, ta, h('div.wf-actions', ok, idk ? idk.el : null));
    function value() {
      var raw = ta.value.trim();
      return ja && M.match && M.match.romajiToKana ? M.match.romajiToKana(raw.replace(/\s+/g, '')) : raw;
    }
    function render() { if (preview) { var v = value(); preview.textContent = v || ' '; } ok.disabled = !ta.value.trim(); }
    function submit(ev) { if (locked || !ta.value.trim()) return; locked = true; if (idk) idk.destroy(); o.onSubmit(value(), { sugg: sugg, firstAt: first, raw: ta.value, ev: ev }); }
    ta.addEventListener('compositionstart', function () { composing = true; });
    ta.addEventListener('compositionend', function () { composing = false; lastCompEnd = performance.now(); render(); });
    ta.addEventListener('input', function (ev) {
      if (first == null) first = performance.now();
      var it = ev.inputType || '', grow = ta.value.length - prev;
      if (/insertReplacementText|insertFromPaste|insertFromDrop|insertFromYank/.test(it)) sugg = true;
      else if (!ja && grow >= BIG_JUMP) sugg = true;
      prev = ta.value.length;
      render();
    });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.shiftKey) return;
      ev.preventDefault();
      if (ev.isComposing || ev.keyCode === 229 || composing || performance.now() - lastCompEnd < 50) return;
      submit(ev);
    });
    render();
    return { el: el, input: ta, focus: function () { M.ui.focus(ta); }, lock: function () { locked = true; ta.readOnly = true; ok.disabled = true; }, info: function () { return { sugg: sugg, firstAt: first }; } };
  }

  // ---------- tiles ----------
  // Look-alike pieces: another ending, article or preposition (English); another particle or verb ending (Japanese).
  var SWAP_EN = { a: 'the', an: 'the', the: 'that', in: 'on', on: 'in', at: 'by', to: 'for', for: 'to', is: 'was', was: 'is', are: 'were', were: 'are', has: 'had', had: 'has', this: 'that', that: 'this', my: 'our', our: 'my' };
  var NUMW = { one: 1, two: 1, three: 1, four: 1, five: 1, six: 1, seven: 1, eight: 1, nine: 1, ten: 1, twelve: 1, twenty: 1, noon: 1, midnight: 1 };
  // another form of the same word that is a real word (lexicon): stops for stopped, bake for baked, roll for rolls …
  function otherForm(lw) {
    var lex = M.wfwScore.lexOf({}), has = function (w) { return w !== lw && w.length > 1 && lex && lex.has(w); }, c = [];
    var undouble = function (st) { return /([b-df-hj-np-tv-z])\1$/.test(st) ? st.slice(0, -1) : st; };
    if (/ed$/.test(lw)) { var st = undouble(lw.slice(0, -2)); c.push(st + 's', st + 'es', st + 'e' + 's', lw.slice(0, -1) + 's'); }
    if (/ing$/.test(lw)) { var st2 = undouble(lw.slice(0, -3)); c.push(st2 + 's', st2 + 'e' + 's', st2 + 'ed', st2 + 'd'); }
    if (/ies$/.test(lw)) c.push(lw.slice(0, -3) + 'y');
    if (/[^s]s$/.test(lw)) c.push(lw.slice(0, -1), lw.slice(0, -1) + 'ed');
    c.push(lw + 's', lw + 'es', lw + 'ed', lw + 'd');
    for (var i = 0; i < c.length; i++) if (has(c[i])) return c[i];
    return null;
  }
  function enVariant(chunk, rng) {
    var ws = chunk.split(' '), order = rng.shuffle(ws.map(function (_, i) { return i; }));
    for (var k = 0; k < order.length; k++) {
      var i = order[k], m = /^([^A-Za-z]*)([A-Za-z']+)([^A-Za-z']*)$/.exec(ws[i]);
      if (!m) continue;
      var w = m[2], lw = w.toLowerCase(), alt = SWAP_EN[lw] || (lw.length > 2 && !/'/.test(lw) && !NUMW[lw] && !/^[A-Z]/.test(w.slice(i ? 0 : 1)) ? otherForm(lw) : null);
      if (!alt) continue;
      if (/^[A-Z]/.test(w)) alt = alt.charAt(0).toUpperCase() + alt.slice(1);
      var out = ws.slice(); out[i] = m[1] + alt + m[3];
      return out.join(' ');
    }
    return null;
  }
  var SWAP_JA = { 'は': 'が', 'が': 'は', 'に': 'で', 'で': 'に', 'を': 'が', 'へ': 'に', 'と': 'や', 'も': 'は', 'の': 'に' };
  var END_JA = [['ました', 'ます'], ['ます', 'ました'], ['ません', 'ました'], ['でした', 'です'], ['です', 'でした'], ['ませんでした', 'ません']];
  function jaVariant(chunk) {
    for (var i = 0; i < END_JA.length; i++) if (chunk.slice(-END_JA[i][0].length) === END_JA[i][0]) return chunk.slice(0, -END_JA[i][0].length) + END_JA[i][1];
    var last = chunk.slice(-1);
    if (SWAP_JA[last] && chunk.length > 1) return chunk.slice(0, -1) + SWAP_JA[last];
    return null;
  }
  // pieces(p, rng) → [{ text, k: chunk index or -1 for a look-alike }], shuffled; at most three look-alikes.
  function pieces(p, rng) {
    var texts = M.wfw.chunkWordsOf(p).map(function (ws, i) {
      if (p.lang === 'ja') return p.toks.slice(p.chunks[i][0], p.chunks[i][1]).map(function (t) { return t.surf; }).join('');
      return ws.join(' ');
    });
    var out = texts.map(function (t, i) { return { text: t, k: i }; }), seen = {};
    texts.forEach(function (t) { seen[t] = 1; });
    var want = texts.length > 3 ? 3 : 2, order = rng.shuffle(texts.map(function (_, i) { return i; }));
    for (var j = 0; j < order.length && out.length < texts.length + want; j++) {
      var v = p.lang === 'ja' ? jaVariant(texts[order[j]]) : enVariant(texts[order[j]], rng);
      if (v && !seen[v]) { seen[v] = 1; out.push({ text: v, k: -1 }); }
    }
    return rng.shuffle(out);
  }
  // tilesBox({ p, pieces, onSubmit(text, picks), onIdk }) → { el, lock }
  function tilesBox(o) {
    var ja = o.p.lang === 'ja', used = [], locked = false;
    var line = h('p.wf-tline' + (ja ? '.ja' : ''), { 'aria-live': 'off', 'aria-label': 'Your answer', lang: ja ? 'ja' : null });
    var grid = h('div.wf-tiles', { role: 'group', 'aria-label': 'Pieces' });
    var btns = o.pieces.map(function (pc, i) {
      var b = h('button.wf-tile', { type: 'button', data: { i: i, k: pc.k }, lang: ja ? 'ja' : null }, pc.text);
      b.addEventListener('click', function () { if (locked || b.disabled) return; used.push(i); b.disabled = true; render(); });
      grid.appendChild(b); return b;
    });
    var back = M.ui.button('⌫', function () { if (locked || !used.length) return; btns[used.pop()].disabled = false; render(); }, { cls: 'wf-back', aria: 'Take back the last piece', data: { act: 'back' } });
    var ok = M.ui.button(T().check, function () { if (locked || !used.length) return; locked = true; if (idk) idk.destroy(); o.onSubmit(text(), used.map(function (i) { return o.pieces[i]; })); }, { cls: 'primary big wf-check', data: { act: 'check' } });
    var idk = o.onIdk ? M.ui.idkButton({ onIdk: function () { if (locked) return; locked = true; o.onIdk(); } }) : null;
    function text() { return used.map(function (i) { return o.pieces[i].text; }).join(ja ? '' : ' '); }
    function render() { line.textContent = text() || ' '; line.classList.toggle('is-empty', !used.length); ok.disabled = !used.length; }
    render();
    return { el: h('div.wf-tilebox', line, grid, h('div.wf-actions', back, ok, idk ? idk.el : null)), lock: function () { locked = true; } };
  }

  // ---------- first letters ----------
  function firstOf(w) { var m = /[\p{L}\p{N}]/u.exec(w); return m ? m[0].toLowerCase() : ''; }
  // lettersBox({ p, onDone({ first, second, given, total, byWord, idk }) }) — English lines only.
  function lettersBox(o) {
    var p = o.p, words = p.words, k = 0, slips = 0, done = false, res = { first: 0, second: 0, given: 0, total: words.length, byWord: [] };
    var starts = {}; (p.chunkWords || []).forEach(function (c) { starts[c[0]] = 1; });
    var line = h('p.wf-slots', { 'aria-live': 'polite' });
    var slots = words.map(function (w, i) { var s = h('span.wf-slot', { data: { i: i } }, '·'); if (i && starts[i]) line.appendChild(h('span.wf-cgap', ' ')); line.appendChild(s); line.appendChild(document.createTextNode(' ')); return s; });
    var inp = h('input.wf-letter', { type: 'text', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'next', 'aria-label': 'First letters, one per word', inputmode: 'text' });
    var idk = M.ui.idkButton({ onIdk: function () { while (k < words.length) show(k, 'given'); finish(true); } });
    function show(i, how) {
      slots[i].textContent = words[i]; slots[i].className = 'wf-slot is-' + how; res.byWord[i] = how;
      if (how === 'ok') res.first++; else if (how === 'near') res.second++; else res.given++;
      k = i + 1; slots.forEach(function (s) { s.classList.remove('is-next'); }); if (slots[k]) slots[k].classList.add('is-next');
    }
    function skipPunct() { while (k < words.length && !firstOf(words[k])) { slots[k].textContent = words[k]; res.byWord[k] = 'ok'; res.first++; k++; } }
    function finish(idkUsed) { if (done) return; done = true; inp.readOnly = true; idk.lock(); idk.destroy(); res.idk = !!idkUsed; o.onDone(res); }
    inp.addEventListener('input', function () {
      var v = inp.value; inp.value = '';
      for (var c = 0; c < v.length && !done; c++) {
        var ch = v.charAt(c).toLowerCase(); if (!/[\p{L}\p{N}]/u.test(ch)) continue;
        skipPunct(); if (k >= words.length) break;
        if (ch === firstOf(words[k])) { show(k, slips ? 'near' : 'ok'); slips = 0; }
        else if (++slips >= 2) { show(k, 'given'); slips = 0; }
        else { slots[k].classList.add('is-nudge'); }
        skipPunct();
      }
      if (k >= words.length) finish(false);
    });
    skipPunct(); if (slots[k]) slots[k].classList.add('is-next');
    var el = h('div.wf-letters', line, h('label.wf-letter-row', h('span.wf-letter-cap', T().lettersAsk), inp), idk.el);
    el.addEventListener('click', function (ev) { if (!ev.target.closest('button')) M.ui.focus(inp); });
    return { el: el, input: inp, focus: function () { M.ui.focus(inp); } };
  }

  // ---------- say it aloud ----------
  // sayBox({ p, listener, onShow(), onDone({ missed: [word index], total, idk }) }): say it, then tap missed words on the revealed line.
  function sayBox(o) {
    var p = o.p, el = h('div.wf-sayb'), missed = {};
    var go = M.ui.button(T().saidIt, reveal, { cls: 'primary big', data: { act: 'said' } });
    var idk = M.ui.idkButton({ onIdk: function () { reveal(true); } });
    el.appendChild(h('p.wf-ask', T().sayAsk.replace('the listener', o.listener || 'the listener'))); el.appendChild(h('div.wf-actions', go, idk.el));
    function reveal(all) {
      idk.destroy(); M.ui.clear(el); if (o.onShow) o.onShow();
      var units = p.lang === 'ja' ? p.toks.map(function (t) { return t.surf; }) : p.words;
      el.appendChild(h('p.wf-ask', T().sayTap));
      var box = h('div.wf-saywords' + (p.lang === 'ja' ? '.ja' : ''), { role: 'group', 'aria-label': 'Words you missed', lang: p.lang === 'ja' ? 'ja' : null });
      units.forEach(function (w, i) {
        var b = h('button.wf-sw', { type: 'button', 'aria-pressed': all ? 'true' : 'false', data: { i: i } }, w);
        if (all) { missed[i] = 1; b.classList.add('is-missed'); }
        b.addEventListener('click', function () { missed[i] = missed[i] ? 0 : 1; b.setAttribute('aria-pressed', missed[i] ? 'true' : 'false'); b.classList.toggle('is-missed', !!missed[i]); });
        box.appendChild(b);
      });
      el.appendChild(box);
      var d = M.ui.button(T().done, function () { d.disabled = true; o.onDone({ missed: Object.keys(missed).filter(function (i) { return missed[i]; }).map(Number), total: units.length, idk: !!all }); }, { cls: 'primary big', data: { act: 'say-done' } });
      el.appendChild(d); M.exu.focusSoon(d);
    }
    return { el: el };
  }

  // ---------- second try: fill only the gaps ----------
  // secondTry({ p, res, idk, onDone({ byTok, hints, given }) }). English and typed Japanese: one field per missed word (token),
  // a Hint button that climbs the ladder for the chunk of the field in focus. Japanese tiles: one choice per missed chunk.
  // The tokens a first try missed (a miss, or no answer at all for the token): the gaps of the second try. A near miss
  // ("trains" for "train") is no gap: it shows as close on the complete line. → { tokIndex: 1 }
  function missTokens(p, res) {
    var missTok = {};
    (res.ops || []).forEach(function (op) { if (op.t >= 0 && op.k === 'miss') missTok[op.t] = 1; });
    p.toks.forEach(function (_, i) { if (!(res.ops || []).some(function (op) { return op.t === i; })) missTok[i] = 1; });
    return missTok;
  }
  function secondTry(o) {
    var p = o.p, res = o.res, ja = p.lang === 'ja', missTok = missTokens(p, res), el = h('div.wf-second', { data: { wf: 'second' } });
    var nearTok = {};
    (res.ops || []).forEach(function (op) { if (op.t >= 0 && op.k === 'near') nearTok[op.t] = op.a || true; });
    var chunkOf = function (ti) { for (var c = 0; c < p.chunks.length; c++) if (ti >= p.chunks[c][0] && ti < p.chunks[c][1]) return c; return 0; };
    // what the first try kept, in display words (English) or pieces (Japanese): why every gap is open, or how many are
    var all = ja ? p.toks.map(function (_, i) { return [i]; }) : p.words.map(function (_, d) { return p.toks.map(function (t, i) { return t.d === d ? i : -1; }).filter(function (i) { return i >= 0; }); });
    var kept = all.filter(function (ts) { return !ts.some(function (i) { return missTok[i]; }); }).length;
    el.appendChild(h('p.wf-ask', h('b', T().secondTitle), ' ', T().secondWhy({ idk: !!o.idk, kept: o.idk ? 0 : kept, total: all.length })));
    if (ja && o.tiles) return jaChoices();
    var line = h('p.wf-gapline' + (ja ? '.ja' : ''), { lang: ja ? 'ja' : null }), fields = [], hintLv = {}, hints = 0, focusC = null;
    var units = ja ? p.toks.map(function (t, i) { return { text: t.surf, toks: [i] }; }) : p.words.map(function (w, d) { return { text: w, toks: p.toks.map(function (t, i) { return t.d === d ? i : -1; }).filter(function (i) { return i >= 0; }) }; });
    units.forEach(function (u, ui) {
      var miss = u.toks.filter(function (i) { return missTok[i]; });
      // a word that was close keeps its mark here too (fix round 1, fresh players: every word looked the same)
      var nearW = u.toks.filter(function (i) { return nearTok[i]; });
      if (!miss.length && nearW.length) { var sp = h('span.wf-w.is-near', { title: 'you wrote: ' + nearW.map(function (i) { return nearTok[i]; }).join(' ') }, u.text); line.appendChild(sp); }
      else if (!miss.length) { line.appendChild(h('span.wf-w.is-ok', u.text)); }
      else {
        var target = ja ? miss.map(function (i) { return p.toks[i].kana; }).join('') : u.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
        var inp = h('input.wf-gap', { type: 'text', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', size: 6,
          'aria-label': 'missing word ' + (fields.length + 1), lang: ja ? 'ja' : null });
        var f = { inp: inp, toks: miss, target: target, c: chunkOf(miss[0]), given: false };
        inp.addEventListener('focus', function () { focusC = f.c; });
        inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); var nx = fields[fields.indexOf(f) + 1]; if (nx) M.ui.focus(nx.inp); else check(); } });
        fields.push(f); line.appendChild(inp);
      }
      if (!ja && ui < units.length - 1) line.appendChild(document.createTextNode(' '));
    });
    el.appendChild(line);
    var hintBtn = M.ui.button(T().hint, function () {
      var f0 = fields.filter(function (f) { return !f.given && (focusC == null || f.c === focusC); })[0] || fields.filter(function (f) { return !f.given; })[0];
      if (!f0) return;
      var c = f0.c, lv = hintLv[c] = Math.min(4, (hintLv[c] || 0) + 1); hints++;
      fields.filter(function (f) { return f.c === c; }).forEach(function (f, j) {
        if (lv >= 4) { f.inp.value = f.target; f.inp.readOnly = true; f.given = true; f.inp.classList.add('is-given'); return; }
        var ws = f.target.split(' ');
        if (lv === 1 && j > 0) return;
        f.inp.placeholder = lv <= 2 ? ws.map(function (w) { return Array.from(w)[0] + '…'; }).join(' ') : ws.map(function (w) { return Array.from(w).map(function (ch, i) { return i % 2 === 0 ? ch : '_'; }).join(''); }).join(' ');
      });
      var nx = fields.filter(function (f) { return !f.given; })[0]; if (nx) M.ui.focus(nx.inp);
    }, { cls: 'wf-hint', data: { act: 'hint' } });
    var ok = M.ui.button(T().check, check, { cls: 'primary big wf-check', data: { act: 'check2' } });
    el.appendChild(h('div.wf-actions', hintBtn, ok));
    var sent = false;
    function check() {
      if (sent) return; sent = true;
      var byTok = {}, given = 0;
      fields.forEach(function (f) {
        var v = f.inp.value.trim(), how;
        if (f.given) how = 'given';
        else if (ja) { var kana = M.match && M.match.romajiToKana ? M.match.romajiToKana(v.replace(/\s+/g, '')) : v; how = M.wfwScore.jaNorm(kana) === M.wfwScore.jaNorm(f.target) ? 'ok' : 'given'; }
        else {
          var a = M.wfwScore.enNorm(v).join(' '), t = M.wfwScore.enNorm(f.target).join(' ');
          how = a === t ? 'ok' : (a && t.indexOf(' ') < 0 && a.indexOf(' ') < 0 && M.wfwScore.enNear(t, a, M.wfwScore.lexOf({}))) ? 'near' : 'given';
        }
        if (how === 'given') given++;
        f.toks.forEach(function (i) { byTok[i] = how; });
      });
      o.onDone({ byTok: byTok, hints: hints, given: given });
    }
    setTimeout(function () { if (fields[0] && fields[0].inp.isConnected) M.ui.focus(fields[0].inp); }, 0);
    return { el: el };
    // Japanese with tiles: each missed chunk in turn, the right piece among two look-alikes
    function jaChoices() {
      var missC = [], byTok = {}, given = 0;
      p.chunks.forEach(function (c, ci) { for (var i = c[0]; i < c[1]; i++) if (missTok[i]) { missC.push(ci); return; } });
      var rng = M.rng.make('wf2/' + p.id), box = h('div.wf-jach'), step = 0;
      el.appendChild(box);
      function ask() {
        M.ui.clear(box);
        if (step >= missC.length) { o.onDone({ byTok: byTok, hints: 0, given: given }); return; }
        var ci = missC[step], c = p.chunks[ci], right = p.toks.slice(c[0], c[1]).map(function (t) { return t.surf; }).join('');
        var opts = [right], v = jaVariant(right); if (v) opts.push(v);
        var other = p.chunks.map(function (cc) { return p.toks.slice(cc[0], cc[1]).map(function (t) { return t.surf; }).join(''); }).filter(function (x) { return opts.indexOf(x) < 0; });
        if (other.length) opts.push(other[rng.int(other.length)]);
        opts = rng.shuffle(opts);
        box.appendChild(h('p.wf-ask', 'Gap ' + (step + 1) + ' of ' + missC.length + ': which piece goes here?'));
        var ch = M.ui.choice({ options: opts, onPick: function (i) {
          ch.lock(); ch.destroy();
          var ok = opts[i] === right; if (!ok) given++;
          for (var t = c[0]; t < c[1]; t++) if (missTok[t]) byTok[t] = ok ? 'ok' : 'given';
          step++; ask();
        } });
        box.appendChild(ch.el);
      }
      ask();
      return { el: el };
    }
  }
  M.exWfwIn = { typeBox: typeBox, tilesBox: tilesBox, lettersBox: lettersBox, sayBox: sayBox, secondTry: secondTry, missTokens: missTokens, pieces: pieces, enVariant: enVariant, jaVariant: jaVariant, firstOf: firstOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
