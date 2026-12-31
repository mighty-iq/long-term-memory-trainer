// Word for word: a look at a line (read) or hearing it once. Reading: the coaching or habit sentence of the round, the
// meaning when there is one, new words with their gloss (Japanese), the line, Hide it. A heavy line gets two looks with
// "Say it back in your head" between them. Hearing: a speaker and the topic, nothing else; the clip plays once.
// Nothing here is typed, there is no countdown and nothing moves.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function sv() { return M.ui.svg.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function speaker() {
    return sv('svg', { viewBox: '0 0 64 48', class: 'wf-speaker', 'aria-hidden': 'true' }, sv('path', { d: 'M6 17H16L30 6V42L16 31H6Z', class: 'wf-spk' }), sv('path', { d: 'M38 16Q43 24 38 32M46 10Q55 24 46 38', class: 'wf-spk-w' }));
  }
  function glossOf(t) {
    var g = (t.gloss || []).filter(function (x) { return x && x.length >= 2; });
    if (!g.length) return null;
    return h('p.wf-gloss', h('span.label', T().newWords + ' '), g.slice(0, 4).map(function (x, i) { return [i ? ' · ' : '', h('b', { lang: 'ja' }, x[0]), ' ' + x[1]]; }));
  }
  // look(F, t, p, host, o, onEnd(out))
  function look(F, t, p, host, o, onEnd) {
    var S = M.exWfwFrame, watch = S.stopwatch(), looks = Math.max(1, t.looks || 1), k = 0, again = 0, by = t.by === 'heard' ? 'heard' : 'read', toRead = false, ended = false;
    var clip = t.audio && host.audio && host.audio.has(t.audio) ? t.audio : null;
    var meaning = p.gist || (p.lang === 'ja' ? p.en : null), coach = o.coach || (t.habit ? T().habit[t.habit] : null), note = S.note(t);
    if (by === 'heard' && !clip) by = 'read';
    F.own(watch.stop);
    function end(knew) { if (ended) return; ended = true; if (M.audio && by === 'heard') M.audio.stop(); onEnd({ ms: watch.stop(), looks: Math.max(1, k), by: by, again: again, knew: !!knew, toRead: toRead }); }
    // it takes the line out of every number, for good: asked once more, on the same button
    function knewBtn() {
      var sure = false;
      return o.v1 ? null : { label: T().knew, act: 'knew', onClick: function (ev) { if (sure) { end(true); return; } sure = true; ev.currentTarget.textContent = T().knewSure; } };
    }
    function step() { return { step: 'look', note: k <= 1 ? note : null, coach: k <= 1 ? coach : null }; }
    // ---- reading ----
    function read(failed) {
      k++;
      var body = [P().head(t, p, { ask: false })];
      if (failed) body.push(h('p.wf-sub', { role: 'status' }, T().noSound));
      if ((t.gist || p.lang === 'ja') && meaning) body.push(h('p.wf-gist', { data: { wf: 'gist' } }, meaning));
      var g = glossOf(t); if (g) body.push(g);
      body.push(h('div.wf-paper', { data: { wf: 'line' } }, P().lineText(p)));
      var hear = clip && p.lang === 'ja' ? M.exu.playBtn(T().hear, function () { host.audio.play(clip, { rate: t.rate || 1 }); }, { data: { act: 'hear' } }) : null;
      if (hear) body.push(h('div.wf-hear', hear));
      M.exWfw._cur.shown = true;
      F.show(Object.assign(step(), { body: body, cls: 's-look', main: { label: T().hide, act: 'hide', onClick: hide }, quiet: k === 1 ? [knewBtn()] : [] }));
    }
    function hide() { M.exWfw._cur.shown = false; if (k < looks) between(); else end(false); }
    function between() {
      F.show({ step: 'look', cls: 's-between', body: [P().head(t, p, {}), h('div.wf-mid', h('p.wf-big', T().sayBack), h('p.wf-sub', T().sayBackSub))],
        main: { label: by === 'heard' ? T().hearAgain : T().lookAgain, act: 'look-again', onClick: function () { if (by === 'heard') hear(true); else read(); } } });
    }
    // ---- hearing ----
    function hear(now) {
      k++;
      var sub = h('p.wf-sub', T().listenSub), playing = false, n = 0, ui = null;
      var body = [P().head(t, p, { noPrev: false }), h('div.wf-mid', { data: { wf: 'listen' } }, speaker(), sub)];
      var first = !now && !M.exu.seen('wfw-heard');
      ui = F.show(Object.assign(step(), { body: body, cls: 's-hear', main: { label: first ? T().play : T().playing, act: 'play', disabled: !first, onClick: press },
        quiet: [{ label: T().hearAgain, act: 'hear-again', disabled: true, onClick: function () { again++; play(); } }, { label: T().readInstead, act: 'read-instead', onClick: function () { toRead = true; by = 'read'; if (M.audio) M.audio.stop(); k = Math.max(0, k - 1); read(); } }] }));
      var heard = false;
      function press() { if (playing) return; if (heard) { if (k < looks) between(); else end(false); return; } play(); }
      function play() {
        var id = ++n; playing = true;
        ui.main.disabled = true; ui.main.textContent = T().playing; ui.quiet[0].disabled = true;
        Promise.resolve(host.audio.play(clip, { rate: t.rate || 1 })).then(done, function () { done(false); });
        // a test build shows captions by itself: this line is to be heard (a player who switched captions on keeps them)
        if (M.ui.captions && !M.store.settings().captions) M.ui.captions.clear();
        function done(ok) {
          if (id !== n || !ui.main.isConnected) return;
          playing = false;
          if (!ok && !heard) { by = 'read'; k = Math.max(0, k - 1); read(true); return; }
          if (!heard) M.exu.mark('wfw-heard');
          heard = true; ui.main.disabled = false; ui.main.textContent = T().gotIt; ui.main.setAttribute('data-act', 'got'); ui.quiet[0].disabled = false;
          M.ui.focus(ui.main);
        }
      }
      if (!first) setTimeout(function () { if (ui.main.isConnected && !playing && !heard) play(); }, 250);
    }
    if (by === 'heard') hear(false); else read();
  }
  M.exWfwLook = { look: look, speaker: speaker };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
