// Word for word: screen parts shared by the exercises (src/ex/wfw/*): which line is asked (field and topic), the line in its
// phrase groups, what became of each word, the complete line with the exact words lit, the listener's reaction. Nothing
// here moves while a line is on screen.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  // Japanese parts with furigana over kanji while their word's reading is not secured (the exercises' common rule).
  function jaText(parts, cls) {
    var el = h('span' + (cls ? '.' + cls : ''), { lang: 'ja' });
    (parts || []).forEach(function (p) {
      var mode = p.w && M.exu && M.exu.readMode ? M.exu.readMode(p.w) : 'show';
      if (p.r && mode !== 'hide') el.appendChild(h('ruby', p.t, h('rp', '('), h('rt', p.r), h('rp', ')')));
      else el.appendChild(document.createTextNode(p.t));
    });
    return el;
  }
  // ---------- what every step of a rehearsal shares ----------
  function topicOf(p) { return (p && (p.topic || p.cue)) || ''; }
  // Display units of a line: words (English), scoring words (Japanese). → [{ text, toks: [token index], g: group }]
  function unitsOf(p) {
    if (p.lang === 'ja') return p.toks.map(function (t, i) { return { text: t.surf, toks: [i], g: groupOf(p.chunks, i) }; });
    var by = p.words.map(function (w, d) { return { text: w, toks: [], g: groupOf(p.chunkWords, d) }; });
    p.toks.forEach(function (t, i) { if (by[t.d]) by[t.d].toks.push(i); });
    return by;
  }
  function groupOf(ranges, i) { for (var c = 0; c < (ranges || []).length; c++) if (i >= ranges[c][0] && i < ranges[c][1]) return c; return 0; }
  function nWords(p) { return p.lang === 'ja' ? p.toks.length : p.nWords || p.words.length; }
  // The line itself. Phrase groups by spacing only, and only for lines over 12 words; Japanese with its readings.
  function lineText(p, o) {
    o = o || {};
    if (p.lang === 'ja') return h('p.wf-line.ja', { lang: 'ja', data: { wf: 'text' } }, jaText(p.parts));
    var el = h('p.wf-line' + (p.words.length > 26 ? '.is-long' : ''), { data: { wf: 'text' } });
    if (p.words.length <= 12 || !p.chunkWords || p.chunkWords.length < 2) { el.appendChild(document.createTextNode(p.text)); return el; }
    p.chunkWords.forEach(function (c, i) { if (i) el.appendChild(document.createTextNode(' ')); el.appendChild(h('span.wf-grp', p.words.slice(c[0], c[1]).join(' '))); });
    return el;
  }
  // Which line is asked: its field and topic (a Piece: its title and the line before; the Shelf: its source).
  // o: { big: the title of the step (Cold open), sub: one short line under it, gist: node }
  function head(t, p, o) {
    o = o || {};
    var f = t.frame || {}, S = M.exWfwStrip, field = f.piece ? 'pieces' : f.mat ? 'shelf' : p.pack || t.field || (p.lang === 'ja' ? 'jsent' : 'town'), name, topic = topicOf(p);
    if (t.step === 'cup') { name = T().cup(t); topic = ''; field = 'town'; }
    else if (f.piece) { name = T().pieceOf(f); topic = ''; }
    else if (f.mat) { name = T().fromText(f); topic = ''; }
    else name = S.fieldName(field);
    var box = h('div.wf-head', { data: { wf: 'frame' } },
      o.big ? h('p.wf-big', o.big) : null,
      h('p.wf-prompt', S.icon(field, 20), h('span', h('b', name), topic ? ' · ' : '', topic ? h('span.wf-topic', topic) : null)));
    var prev = o.noPrev ? null : t.prev || f.prev;
    if (prev) box.appendChild(h('p.wf-prev', h('span.label', T().prev + ' '), prev));
    else if (f.mat && f.mat.first && o.ask) box.appendChild(h('p.wf-prev', T().matStart(f)));
    return box;
  }
  // A one-line note above a trial (a twist with its reason): shown before the line, never over it.
  function note(text, cls) { return h('p.wf-note' + (cls ? '.' + cls : ''), { role: 'note' }, text); }

  // Classes of display words from the first try, the second try and the help given:
  // 'ok' exact on the first try, 'near' close on the first try, 'second' right on the second try, 'given' filled in.
  // res: first-try score; second: { byTok: { tokIndex: 'ok'|'near'|'given' } }
  function wordClasses(p, res, second) {
    var byTok = {};
    (res && res.ops || []).forEach(function (o) { if (o.t >= 0) byTok[o.t] = o.k === 'exact' ? 'ok' : o.k === 'near' ? 'near' : 'miss'; });
    var near = {};
    (res && res.ops || []).forEach(function (o) { if (o.t >= 0 && o.k === 'near') near[o.t] = o.a; });
    var sec = (second && second.byTok) || {};
    var cls = p.toks.map(function (tk, i) {
      var c = byTok[i] || 'miss';
      if (c === 'miss') c = sec[i] === 'ok' || sec[i] === 'near' ? 'second' : 'given';
      return c;
    });
    if (p.lang === 'ja') return { units: p.toks.map(function (tk, i) { return { text: tk.surf, kana: tk.kana, cls: cls[i], wrote: near[i] || null }; }) };
    var rank = { given: 3, second: 2, near: 1, ok: 0 }, units = p.words.map(function (w) { return { text: w, cls: null, wrote: null }; });
    p.toks.forEach(function (tk, i) {
      var u = units[tk.d];
      if (!u) return;
      if (u.cls == null || rank[cls[i]] > rank[u.cls]) u.cls = cls[i];
      if (near[i]) u.wrote = (u.wrote ? u.wrote + ' ' : '') + near[i];
    });
    units.forEach(function (u) { if (!u.cls) u.cls = 'ok'; }); // punctuation-only words
    return { units: units };
  }
  // The complete line, every word shown: lit, amber (what you wrote in a small label), teal, dotted. Never red, never struck.
  function finalLine(p, wc) {
    var line = h('p.wf-final' + (p.lang === 'ja' ? '.ja' : ''), { data: { wf: 'final' }, lang: p.lang === 'ja' ? 'ja' : null });
    wc.units.forEach(function (u, i) {
      var s = h('span.wf-w.is-' + u.cls, { data: { cls: u.cls } }, u.text);
      if (u.wrote) { s.setAttribute('title', 'you wrote: ' + u.wrote); s.appendChild(h('small.wf-wrote', u.wrote)); }
      line.appendChild(s);
      if (p.lang !== 'ja' && i < wc.units.length - 1) line.appendChild(document.createTextNode(' '));
    });
    return line;
  }
  // What became of every display unit: 'ok' exact, 'spell' exact with another spelling, 'near' or 'miss' (with the player's
  // own word when there is one), 'gave' a word that was given. score.ops as M.wfwScore makes them; prompts: token indices.
  function verdicts(p, score, prompts) {
    var op = {}, gave = {};
    (score && score.ops || []).forEach(function (o) { if (o.t >= 0) op[o.t] = o; });
    (prompts || []).forEach(function (i) { gave[i] = 1; });
    var rank = { ok: 0, spell: 1, near: 2, miss: 3, gave: 4 };
    return unitsOf(p).map(function (u) {
      var how = 'ok', wrote = [];
      u.toks.forEach(function (i) {
        var o = op[i], k = gave[i] ? 'gave' : !o ? 'miss' : o.k === 'exact' ? (o.sp || o.why === 'spell' ? 'spell' : 'ok') : o.k === 'spell' ? 'spell' : o.k === 'near' ? 'near' : 'miss';
        if (rank[k] > rank[how]) how = k;
        if (k !== 'ok' && k !== 'gave' && o && typeof o.a === 'string') wrote.push(o.a);
      });
      return { text: u.text, how: how, wrote: how === 'ok' || how === 'gave' ? null : wrote.join(p.lang === 'ja' ? '' : ' ') || null, g: u.g, toks: u.toks };
    });
  }
  // The complete line: exact words lit, the player's own word beside the right one, missing words dotted. Never red.
  function litLine(p, vs) {
    var ja = p.lang === 'ja', el = h('p.wf-final' + (ja ? '.ja' : '') + (vs.length > 26 ? '.is-long' : ''), { data: { wf: 'final' }, lang: ja ? 'ja' : null });
    var CLS = { ok: 'ok', spell: 'ok', near: 'near', miss: 'given', gave: 'gave' };
    vs.forEach(function (v, i) {
      var s = h('span.wf-w.is-' + CLS[v.how] + (v.how === 'spell' ? '.is-spell' : ''), { data: { cls: CLS[v.how] } }, v.text);
      el.appendChild(s);
      if (v.wrote && v.how !== 'spell') el.appendChild(h('small.wf-wrote', T().you, h('span', { lang: ja ? 'ja' : null }, v.wrote)));
      else if (v.how === 'spell' && v.wrote) el.appendChild(h('small.wf-wrote.is-quiet', T().spell + ': ', v.wrote));
      if (!ja && i < vs.length - 1) el.appendChild(document.createTextNode(' '));
    });
    return el;
  }
  // The listener reacts (the companion, Yuki, as the listener; her face only, a line in English).
  function react(r) {
    var box = h('div.wf-react', { data: { mood: r.mood } });
    if (M.ui.companion && M.ui.companion.figure) { try { box.appendChild(h('span.wf-fig', M.ui.companion.figure(r.mood))); } catch (e) { /* no figure */ } }
    box.appendChild(h('p.wf-say', r.text));
    return box;
  }
  // A timer that counts only while the session runs (not paused, page visible): exposures never end behind the pause sheet.
  function paused() { return !!document.querySelector('.session.paused') || document.hidden || !!(M.ui.dialog && M.ui.dialog.count && M.ui.dialog.count()); }
  function timer(ms, fn) {
    var left = ms, last = Date.now(), done = false;
    var iv = setInterval(function () {
      var now = Date.now(), dt = now - last; last = now;
      if (!paused()) left -= dt;
      if (left <= 0 && !done) { done = true; clearInterval(iv); fn(); }
    }, 100);
    return { stop: function () { done = true; clearInterval(iv); } };
  }
  M.exWfwParts = { timer: timer, paused: paused, jaText: jaText, note: note, wordClasses: wordClasses, finalLine: finalLine, react: react,
    topicOf: topicOf, unitsOf: unitsOf, nWords: nWords, lineText: lineText, head: head, verdicts: verdicts, litLine: litLine };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
