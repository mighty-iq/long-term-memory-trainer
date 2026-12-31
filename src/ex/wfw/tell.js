// Word for word: telling a line back. The prompt names the field and the topic; the answer is typed in full, given by first
// letters (hard words whole), put together from tiles, or said and checked by the player (quick-check.js). Line! gives the
// next word when he is stuck; "What was it about?" shows the meaning (free); "Show me" is "I do not know it".
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function meaningOf(p) { return p.gist || (p.lang === 'ja' ? p.en : null) || null; }
  function modeOf(t, p) {
    if (t.force) return t.force;
    if (t.ask === 'type' || t.ask === 'quick' || t.ask === 'letters' || t.ask === 'tiles') return t.ask;
    return M.exWfw.pref(p.lang);
  }
  // tell(F, t, p, host, o, onEnd(out)) — o: { v1, repair, preview, tz, coach }
  function tell(F, t, p, host, o, onEnd) {
    var J = M.exWfwJudge, S = M.exWfwFrame, watch = S.stopwatch(), beat = S.rhythm(watch), mode = modeOf(t, p), prompts = [], gistSeen = false, over = false, note = S.note(t), heard = J.heardOf(t, p);
    var free = !t.force && (t.ask === 'own' || t.ask == null) && !t.tut && mode !== 'quick', cur = M.exWfw._cur;
    cur.ask = t.ask || null; F.own(watch.stop);

    function headNode() {
      var big = t.step === 'open' ? T().openAsk : null, sub = h('p.wf-sub.wf-about', { data: { wf: 'about' } });
      var el = P().head(t, p, { big: big, ask: true });
      var says = [t.recital ? (t.fresh ? T().reciteFirst : T().recite) : t.frame && t.frame.piece ? T().pieceNext : null, T().word, t.step === 'cup' ? null : T().ago(t.gap)].filter(Boolean).join(' ');
      sub.textContent = gistSeen ? meaningOf(p) : says;
      if (t.recital || t.frame && t.frame.piece) sub.classList.add('is-task'); // says what to do: stays when the keyboard takes the room
      el.appendChild(sub);
      var ways = M.exWfw.MODES[p.lang] || M.exWfw.MODES.en;
      if (free && ways.length > 1) {
        var nx = ways[(ways.indexOf(mode) + 1) % ways.length];
        el.classList.add('has-way');
        el.appendChild(M.ui.button([T().ways[mode], h('span', { 'aria-hidden': 'true' }, ' ⇄')], function () { M.exWfw.setPref(p.lang, nx); mode = nx; prompts = []; ask(); }, { cls: 'quiet small wf-way', aria: T().way(mode, nx), data: { act: 'way', mode: mode } }));
      }
      return { el: el, sub: sub };
    }
    function aboutBtn(hd) {
      if (!meaningOf(p) || gistSeen || t.step === 'cup') return null;
      return { label: T().about, act: 'about', onClick: function (ev) {
        gistSeen = true; hd.sub.textContent = meaningOf(p); hd.sub.setAttribute('role', 'status'); hd.sub.classList.add('is-gist');
        var b = ev.currentTarget; b.style.visibility = 'hidden'; b.disabled = true; F.fit();
      } };
    }
    function finish(a) {
      if (over) return; over = true;
      a = Object.assign({ mode: mode, prompts: prompts, ms: watch.stop(), pause: mode === 'type' || mode === 'letters' ? beat.pause() : null, gistSeen: gistSeen, ctx: t.frame && t.frame.listener }, a);
      var out = J.outcome(p, a);
      M.exWfwFeedback.feedback(F, t, p, host, o, { out: out, heard: heard, score: a.score, text: a.text == null ? null : a.text }, function () { onEnd(out); });
    }
    function idk(text) { finish({ score: J.typed(p, ''), idk: true, text: text }); }

    function ask() {
      cur.mode = mode; cur.stage = 'ask'; cur.shown = false;
      var hd = headNode(), coach = o.coach && typeof o.coach === 'object' ? o.coach[mode] || o.coach.type : o.coach || (t.lastFirst ? T().last : null);
      // "Show me" is "I do not know it"; once something is there it is "that is all I have", and what he has counts
      var has = null, showMe = { label: T().show, act: 'idk', onClick: function () { if (has && has()) return; idk(null); } };
      if (mode === 'quick') {
        M.exWfwQuickCheck.ask(F, t, p, o, { head: hd.el, note: note, coach: coach, quiet: [aboutBtn(hd), showMe],
          onDone: function (r) { finish({ score: J.marked(p, r.missed), marked: Object.keys(r.missed).map(Number) }); } });
        return;
      }
      has = mode === 'tiles' ? tiles(hd, coach, showMe) : mode === 'letters' ? letters(hd, coach, showMe) : typed(hd, coach, showMe);
    }
    function typed(hd, coach, showMe) {
      var f = M.exWfwIn.typeField({ p: p, onInput: function () { beat.key(); sync(); }, onSubmit: send });
      var ui = F.show({ step: t.step, cls: 's-type', note: note, coach: coach, entry: f.input, body: [hd.el, f.el],
        side: { label: T().line, act: 'line', aria: T().lineAria, cls: 'wf-linebtn', onClick: give }, main: { label: T().done, act: 'check', disabled: true, onClick: send }, quiet: [aboutBtn(hd), showMe] });
      // which word comes next is worked out only when he asks for it: on every key it would slow down the typing of a recital
      function sync() { ui.main.disabled = !f.raw().trim(); ui.side.disabled = false; F.keepSeen(); }
      function give() { var n = M.wfw.promptAt(p, f.value()); if (!n) { ui.side.disabled = true; f.focus(); return; } if (prompts.indexOf(n.tok) < 0) prompts.push(n.tok); f.give(p.lang === 'ja' ? n.kana || n.word : n.word, n.cut || 0); if (n.tok >= p.toks.length - 1) ui.side.disabled = true; f.focus(); }
      function send() { if (!f.raw().trim()) return false; f.lock(); finish({ score: J.typed(p, f.value(), heard), text: f.value(), sugg: f.sugg() }); return true; }
      return send;
    }
    function letters(hd, coach, showMe) {
      var hard = {}, cup = t.step === 'cup'; if (!cup) (p.hard || []).forEach(function (i) { hard[i] = 1; });
      // first rehearsal: the one sentence of coaching changes when a word is to be typed whole
      function say(k) { if (t.tut && ui && ui.coach) ui.coach.textContent = !hard[k] ? coach || T().lettersCup : M.exWfwIn.asDigits(p.words[k]) ? T().tut.digits : T().tut.whole; }
      var lb = M.exWfwIn.lettersBox({ p: p, hard: hard, ask: coach && t.tut ? null : cup ? T().lettersCup : M.exWfw.rehearsals() < 4 ? T().lettersAsk : null, onKey: beat.key, onMove: function (k) { if (ui) { ui.main.disabled = !lb.started(); say(k); F.keepSeen(); } },
        onDone: function (r) {
          r.given.forEach(function (d) { p.toks.forEach(function (tk, i) { if (tk.d === d) prompts.push(i); }); });
          if (r.idk) { idk(null); return; }
          finish({ score: J.letters(p, r, heard), sugg: r.sugg });
        } });
      var ui = F.show({ step: t.step, cls: 's-letters', note: note, coach: coach, entry: lb.input, body: [hd.el, lb.el],
        side: cup ? null : { label: T().line, act: 'line', aria: T().lineAria, cls: 'wf-linebtn', onClick: function () { lb.give(); if (lb.input.isConnected) lb.focus(); } },
        main: { label: T().done, act: 'check', disabled: true, onClick: function () { lb.end(false); } }, quiet: [aboutBtn(hd), showMe] });
      lb.input.addEventListener('input', function () { if (ui.main.isConnected) ui.main.disabled = !lb.started(); });
      say(lb.k());
      return function () { if (!lb.started()) return false; lb.end(false); return true; };
    }
    function tiles(hd, coach, showMe) {
      var ui = null, tb = M.exWfwIn.tilesBox({ p: p, pieces: M.exWfwIn.pieces(p, M.rng.make('wf/' + (t.id || 'p') + '/' + p.id + '/tiles')), onChange: function () { if (ui) { ui.main.disabled = !tb.n(); ui.side.disabled = !tb.n(); } } });
      ui = F.show({ step: t.step, cls: 's-tiles', note: note, coach: coach, body: [hd.el, h('p.wf-letter-cap', T().tilesAsk), tb.el],
        side: { label: T().back1, act: 'back', aria: T().back1Aria, cls: 'wf-back', disabled: true, onClick: function () { tb.back(); } },
        main: { label: T().done, act: 'check', disabled: true, onClick: send }, quiet: [aboutBtn(hd), showMe], focus: tb.el.querySelector('.wf-tile') });
      function send() { if (!tb.n()) return false; tb.lock(); finish({ score: J.typed(p, tb.text()), text: tb.text() }); return true; }
      return send;
    }
    ask();
  }
  M.exWfwTell = { tell: tell, modeOf: modeOf };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
