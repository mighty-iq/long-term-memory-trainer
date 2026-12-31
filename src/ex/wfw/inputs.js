// Word for word: the answer widgets (src/ex/wfw/*). typeField (the whole line, typed; Line! writes the next word in),
// lettersBox (first letters, hard words whole), tilesBox (chunk tiles with almost-right pieces: endings, articles, particles),
// typeBox (a typed answer with its own buttons, for Overheard and Quick lines), piece builders.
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
  // tilesBox({ p, pieces, onChange() }) → { el, text(), n(), back(), lock() }; the frame's foot holds its buttons
  function tilesBox(o) {
    var ja = o.p.lang === 'ja', used = [], locked = false;
    var line = h('p.wf-tline' + (ja ? '.ja' : ''), { role: 'status', 'aria-label': 'Your answer', lang: ja ? 'ja' : null });
    var grid = h('div.wf-tiles', { role: 'group', 'aria-label': 'Pieces' });
    var btns = o.pieces.map(function (pc, i) {
      var b = h('button.wf-tile', { type: 'button', data: { i: i, k: pc.k }, lang: ja ? 'ja' : null }, pc.text);
      b.addEventListener('click', function () { if (locked || b.disabled) return; used.push(i); b.disabled = true; render(); });
      grid.appendChild(b); return b;
    });
    function text() { return used.map(function (i) { return o.pieces[i].text; }).join(ja ? '' : ' '); }
    function render() { line.textContent = text() || ' '; line.classList.toggle('is-empty', !used.length); if (o.onChange) o.onChange(); }
    line.textContent = ' ';
    return { el: h('div.wf-tilebox', line, grid), text: text, n: function () { return used.length; },
      back: function () { if (locked || !used.length) return; btns[used.pop()].disabled = false; render(); }, lock: function () { locked = true; } };
  }

  // ---------- the whole line, typed ----------
  // typeField({ p, onInput(), onSubmit(ev) }) → { el, input, raw(), value(), focus(), give(word, cut), lock(), sugg() }
  // The field grows with the text (a copy of the text behind it sets its height); a word written in by Line! shows in
  // another colour on that copy, and stays marked while the player types around it.
  function typeField(o) {
    var ja = o.p.lang === 'ja', composing = false, lastCompEnd = -1e9, locked = false, prev = '', sugg = false, marks = [];
    var ta = h('textarea.wf-in.wf-grow-in', { rows: 1, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done',
      'aria-label': ja ? T().jaLabel : T().typeLabel, placeholder: ja ? T().jaHint : T().typeHint });
    var ghost = h('div.wf-in.wf-ghost', { 'aria-hidden': 'true' });
    var kana = ja ? h('p.wf-kana', { lang: 'ja', 'aria-hidden': 'true' }, ' ') : null;
    var el = h('div.wf-type', kana, h('div.wf-grow', ghost, ta));
    function value() { var raw = ta.value.trim(); return ja && M.match && M.match.romajiToKana ? M.match.romajiToKana(raw.replace(/\s+/g, '')) : raw; }
    function paint() {
      var v = ta.value, at = 0;
      M.ui.clear(ghost);
      marks.forEach(function (m) { ghost.appendChild(document.createTextNode(v.slice(at, m[0]))); ghost.appendChild(h('span.wf-gave', v.slice(m[0], m[1]))); at = m[1]; });
      ghost.appendChild(document.createTextNode(v.slice(at) + '\u200b'));
      ta.classList.toggle('has-gave', marks.length > 0);
      if (kana) kana.textContent = value() || ' ';
    }
    // the marked ranges follow an edit: moved when it lies before them, dropped when it touches them
    function track(v) {
      var a = 0, b = 0, m = Math.min(prev.length, v.length);
      while (a < m && prev[a] === v[a]) a++;
      while (b < m - a && prev[prev.length - 1 - b] === v[v.length - 1 - b]) b++;
      var end = prev.length - b, d = v.length - prev.length;
      marks = marks.map(function (k) { return k[1] <= a ? k : k[0] >= end ? [k[0] + d, k[1] + d] : null; }).filter(Boolean);
      prev = v;
    }
    ta.addEventListener('compositionstart', function () { composing = true; });
    ta.addEventListener('compositionend', function () { composing = false; lastCompEnd = performance.now(); });
    ta.addEventListener('input', function (ev) {
      var it = ev.inputType || '', grow = ta.value.length - prev.length;
      if (/insertReplacementText|insertFromPaste|insertFromDrop|insertFromYank/.test(it)) sugg = true;
      else if (!ja && grow >= BIG_JUMP) sugg = true;
      track(ta.value); paint();
      if (o.onInput) o.onInput();
    });
    ta.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.shiftKey) return;
      ev.preventDefault();
      if (locked || ev.isComposing || ev.keyCode === 229 || composing || performance.now() - lastCompEnd < 50) return;
      o.onSubmit(ev);
    });
    paint();
    return { el: el, input: ta, raw: function () { return ta.value; }, value: value, focus: function () { return M.ui.focus(ta); }, sugg: function () { return sugg; },
      // the next word is written in at the end; cut: letters there that belong to a word he only started (replaced)
      give: function (word, cut) {
        var v = ja ? value() : ta.value;
        if (cut) v = v.slice(0, Math.max(0, v.length - cut));
        v = v.replace(/\s+$/, ''); if (v && !ja) v += ' ';
        track(v); marks = marks.filter(function (k) { return k[1] <= v.length; }); marks.push([v.length, v.length + word.length]);
        ta.value = v + word + (ja ? '' : ' '); prev = ta.value;
        try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) { /* not focused */ }
        paint(); if (o.onInput) o.onInput();
      },
      lock: function () { locked = true; ta.readOnly = true; } };
  }

  // ---------- first letters ----------
  function firstOf(w) { var m = /[\p{L}\p{N}]/u.exec(w); return m ? m[0].toLowerCase() : ''; }
  // lettersBox({ p, hard: { word index: 1 }, ask, onDone(result), onKey(), onMove() }) → { el, input, focus(), give(), end(idk), k() }
  // English only. An ordinary word takes its first letter (a wrong one gets one more chance, the second gives the word); a
  // hard word or figure is typed whole into its slot and goes on with space or the keyboard's Next key, right or wrong.
  // result: { byWord: ['ok' first letter | 'near' second try | 'given' | 'typed' | 'left'], typed: { word index: text }, given: [word index from give()], idk, sugg }
  // The field itself is invisible and lies over the slots: what it holds is only read forward, so a keyboard that composes
  // or corrects cannot answer twice.
  function lettersBox(o) {
    var p = o.p, words = p.words, hard = o.hard || {}, N = words.length, k = 0, slips = 0, done = false, base = 0, seen = '', cur = '', sugg = false;
    var res = { byWord: [], typed: {}, given: [], idk: false, sugg: false };
    var line = h('p.wf-slots' + (N > 26 ? '.is-long' : ''), { 'aria-hidden': 'true' }), grp = null;
    var starts = {}; (p.chunkWords || []).forEach(function (c) { starts[c[0]] = 1; });
    var slots = words.map(function (w, i) {
      if (!grp || starts[i]) { grp = h('span.wf-sgrp'); if (i) line.appendChild(document.createTextNode(' ')); line.appendChild(grp); } else grp.appendChild(document.createTextNode(' '));
      var s = h('span.wf-slot' + (hard[i] ? '.is-hard' : ''), { data: { i: i } }, hard[i] ? h('i', /\d/.test(w) ? T().wholeNo : T().whole) : '·');
      grp.appendChild(s); return s;
    });
    var inp = h('input.wf-letter', { type: 'text', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'next', inputmode: 'text' });
    var live = h('span.sr', { 'aria-live': 'polite' }), tap = h('p.wf-tap', T().tapHere);
    var el = h('div.wf-letters', o.ask ? h('p.wf-letter-cap', o.ask) : null, h('div.wf-slotbox', line, inp, tap), live);
    function label(said) {
      var t = k < N ? T().slot(k + 1, N, !!hard[k]) : '';
      inp.setAttribute('aria-label', t || T().typeLabel); live.textContent = (said ? said + '. ' : '') + t;
    }
    function mark() { slots.forEach(function (s) { s.classList.remove('is-next'); }); if (slots[k]) slots[k].classList.add('is-next'); if (o.onMove) o.onMove(k); }
    function put(i, how, text) { slots[i].textContent = text == null ? words[i] : text; slots[i].className = 'wf-slot is-' + how; res.byWord[i] = how; }
    function go(how, text) { var i = k; put(i, how, text); k++; slips = 0; cur = ''; skip(); mark(); label(text == null ? words[i] : text); }
    function skip() { while (k < N && !firstOf(words[k])) { put(k, 'ok'); k++; } }
    function commit() { if (k < N && hard[k] && cur) { res.typed[k] = cur; go('typed', cur); return true; } return false; }
    function drawCur() { slots[k].textContent = cur; slots[k].classList.toggle('is-open', !!cur); if (!cur) slots[k].appendChild(h('i', /\d/.test(words[k]) ? T().wholeNo : T().whole)); }
    function finish() { if (done) return; done = true; inp.readOnly = true; for (var i = 0; i < N; i++) if (!res.byWord[i]) res.byWord[i] = 'left'; res.sugg = sugg; o.onDone(res); }
    function take(ch) {
      if (k >= N) return;
      if (hard[k]) {
        if (/\s/.test(ch)) { if (cur) { commit(); base = pos; } else base = pos; return; }
        cur += ch; drawCur(); return;
      }
      base = pos;
      var c = ch.toLowerCase(); if (!/[\p{L}\p{N}]/u.test(c)) return;
      if (c === firstOf(words[k])) go(slips ? 'near' : 'ok');
      else if (++slips >= 2) go('given'); else slots[k].classList.add('is-nudge');
    }
    var pos = 0; // how much of the field has been read
    inp.addEventListener('input', function (ev) {
      if (done) return;
      var v = inp.value, it = ev.inputType || '';
      if (/insertReplacementText|insertFromPaste|insertFromDrop|insertFromYank/.test(it) || v.length - seen.length >= BIG_JUMP) sugg = true;
      if (o.onKey) o.onKey();
      // a word typed whole may be edited: read its part again
      if (k < N && hard[k] && v.length >= base && v.slice(0, base) === seen.slice(0, base)) {
        var part = v.slice(base); pos = base; cur = '';
        for (var j = 0; j < part.length && !done; j++) { pos++; take(part.charAt(j)); }
        if (k < N && hard[k]) drawCur();
      } else {
        if (v.length < seen.length) { base = pos = v.length; if (k < N && hard[k]) { cur = ''; drawCur(); } }
        else for (pos = seen.length; pos < v.length && !done;) { var ch = v.charAt(pos); pos++; take(ch); }
      }
      seen = v;
      if (k >= N) finish();
    });
    inp.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229) return;
      ev.preventDefault();
      if (commit()) { base = pos = inp.value.length; seen = inp.value; if (k >= N) finish(); }
    });
    // the keyboard may put the caret anywhere: always read on at the end
    inp.addEventListener('focus', function () { el.classList.add('has-focus'); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* fine */ } });
    inp.addEventListener('blur', function () { el.classList.remove('has-focus'); });
    skip(); mark(); label('');
    return { el: el, input: inp, k: function () { return k; }, focus: function () { return M.ui.focus(inp); }, started: function () { return k > 0 || !!cur; },
      // Line!: the word he is at is written in
      give: function () { if (done || k >= N) return; res.given.push(k); go('given'); base = pos = inp.value.length; seen = inp.value; if (k >= N) finish(); },
      end: function (idk) { if (done) return; res.idk = !!idk; if (!idk) commit(); finish(); } };
  }
  // the tokens an answer missed (a miss, or no answer for the token at all); only a unit test of v2.0 still reads it
  function missTokens(p, res) {
    var hit = {}, miss = {};
    (res.ops || []).forEach(function (op) { if (op.t >= 0 && op.k !== 'miss') hit[op.t] = 1; });
    p.toks.forEach(function (_, i) { if (!hit[i]) miss[i] = 1; });
    return miss;
  }
  M.exWfwIn = { missTokens: missTokens, typeBox: typeBox, typeField: typeField, tilesBox: tilesBox, lettersBox: lettersBox, pieces: pieces, enVariant: enVariant, jaVariant: jaVariant, firstOf: firstOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
