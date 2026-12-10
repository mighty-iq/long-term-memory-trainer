// Drift exercise (PLAN §3, §5 Calm): calm, untimed, no verdicts. Three steps the engine (src/engine/drift.js) sends:
//   reveal — a secure word or kana; think of it, reveal when ready, say how it came (straight to mind / took a moment /
//            did not come). Writes trial.out.self.
//   radio  — story radio: a story already read, audio first, the text on request (src/ex/story/reader.js).
//   pops   — Drift watch, about a minute: tap Target when all four marks stand upright; everyday phrases drift by below.
//            If a Japanese word comes to mind by itself, tap and type it (verified against words you have met).
//            Exploratory (O1 Q6 probe 5): low attentional load is when words come to mind unbidden (A11).
(function (M) { 'use strict';
  var CSS = [
    '.dr-card { display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }',
    '.dr-card p { margin: 0; }',
    '.dr-item { font-size: clamp(36px, 10vw, 52px); font-weight: 600; line-height: 1.3; }',
    '.dr-item ruby rt { font-size: 0.4em; font-weight: 400; }',
    '.dr-ans { font-size: 20px; font-weight: 600; }',
    '.dr-sub { color: var(--ink-2); }',
    '.dr-self { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; width: 100%; }',
    '.dr-self .btn { min-height: 50px; }',
    '.trial[data-ex="drift"] { border-top: 1.5px dotted var(--rule); }',
    '.dw-stage { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 8px 0; }',
    '.dw-marks { font-size: 44px; letter-spacing: 0.35em; line-height: 1; min-height: 52px; font-family: ui-monospace, monospace; }',
    '.dw-phrase { min-height: 44px; font-size: 17px; color: var(--ink-2); font-style: italic; text-align: center; max-width: 32em; }',
    '.dw-btns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; width: 100%; }',
    '.dw-btns .btn { min-height: 56px; }',
    '.dw-pop { display: flex; flex-direction: column; gap: 8px; width: 100%; }',
    '.dw-pop p { margin: 0; }',
    '@media (orientation: landscape) and (max-height: 520px) { .dr-item { font-size: 34px; } .dr-self { grid-template-columns: repeat(3, minmax(0, 1fr)); } .dr-self .btn { min-height: var(--tap); font-size: 14px; } .dw-marks { font-size: 34px; min-height: 40px; } .dw-btns .btn { min-height: var(--tap); } .dw-stage { gap: 8px; } }'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('drift', CSS);
  var MARKS = ['│', '─', '╱', '╲'], TICK_MS = 2500, PHRASE_MS = 6000, TARGET_P = 0.14;

  // Where the player is in the calm block: reveals in a row since the last story or watch (the engine sends params.block
  // of them, then a story, then another set). The count restarts after a story or a watch, or after a long gap.
  var seq = { n: 0, at: 0 };
  function bump(step) {
    var now = Date.now();
    if (step !== 'reveal' || now - seq.at > 180000) seq.n = 0;
    if (step === 'reveal') seq.n++;
    seq.at = now;
    return seq.n;
  }
  function reveal(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el, it = t.item || {}, kana = t.facet === 'kana';
    var n = bump('reveal'), B = (M.drift && M.drift.params.block) || 5;
    if (t.setN) { n = t.setN; B = t.setOf || B; }
    var top = h('div.ex-top.dr-card');
    if (n <= B) top.appendChild(h('p.label.dr-prog', { data: { prog: n + '/' + B } }, 'Calm recall ' + n + ' of ' + B));
    if (!U.seen('drift-first')) top.appendChild(U.caption('Drift: calm recall. Think of it, reveal when you are ready, then say how it came. Nothing is timed.'));
    top.appendChild(h('div.dr-item', kana ? M.ui.ja(it.ch) : U.word(it, { furigana: U.readMode(it.id) === 'hide' ? 'hide' : 'show' })));
    if (it.audio) top.appendChild(h('div.ex-plays', U.playBtn('▶ Hear it', function () { host.audio.play(it.audio); }, { data: { act: 'hear' } })));
    el.appendChild(top);
    var go = M.ui.button('Reveal', function () { show(); }, { cls: 'primary big', data: { act: 'reveal' } });
    el.appendChild(go);
    U.focusSoon(go);
    M.exDrift._cur = { step: 'reveal' };
    function show() {
      el.removeChild(go);
      top.appendChild(h('p.dr-ans', kana ? (it.romaji || '') : (it.gloss || []).slice(0, 2).join('; ')));
      if (!kana && it.lemma !== it.kana) top.appendChild(h('p.dr-sub', { lang: 'ja' }, it.kana));
      var row = h('div.dr-self', { role: 'group', 'aria-label': 'How did it come?' });
      [['yes', 'Came straight to mind'], ['slow', 'Took a moment'], ['no', 'Did not come']].forEach(function (x) {
        row.appendChild(M.ui.button(x[1], function () { done(x[0]); }, { data: { self: x[0] } }));
      });
      el.appendChild(row);
      U.focusSoon(row.firstChild);
      M.exDrift._cur = { step: 'self' };
    }
    function done(self) {
      if (host.isDone()) return;
      t.out = { self: self };
      U.mark('drift-first');
      M.exDrift._cur = null;
      host.done({ correct: self !== 'no', skipFeedback: true });
    }
  }

  // A story with no clip for any line cannot be a radio story (the single file has no audio for the echo stories; review
  // P1): the radio then takes the read story heard least that has audio, in the engine's order (src/engine/drift.js
  // radioPick: fewest radio plays, then the least recent, then the id), or leaves the step out when there is none.
  // Without any way to tell, the engine's pick stays.
  function audible(st, host) {
    var has = host.audio && host.audio.has ? function (k) { return host.audio.has(k); } : (M.audio && M.audio.has ? function (k) { return M.audio.has(k); } : null);
    return !!st && (!has || (st.lines || []).some(function (l) { return l.audio && has(l.audio); }));
  }
  function radioStory(t, host) {
    var ix = M.stories ? M.stories.index(host.content) : null, st = ix ? ix.stories[t.story] : null;
    if (!st || audible(st, host)) return st;
    var S = M.exu.state() || {}, best = null;
    (host.content.stories || []).forEach(function (s) {
      var r = S.game && S.game['story:' + s.id];
      if (!r || !(r.done > 0) || !audible(s, host)) return;
      var k = [r.radio || 0, r.rlast || 0, s.id];
      if (!best || k[0] < best.k[0] || (k[0] === best.k[0] && (k[1] < best.k[1] || (k[1] === best.k[1] && k[2] < best.k[2])))) best = { s: s, k: k };
    });
    return best ? best.s : null;
  }
  function radio(t, host) {
    var st = radioStory(t, host);
    if (!st) { t.out = { heard: false }; host.done({ correct: true, skipFeedback: true }); return; }
    t.story = st.id;   // the engine notes the story actually heard
    bump('radio');
    M.exDrift._cur = { step: 'radio' };
    M.exStoryReader.mount(host.el, { story: st, content: host.content, host: host, trial: t, radio: true, tut: !M.exu.seen('radio-first'),
      onEnd: function (out) { M.exu.mark('radio-first'); t.out = { heard: true, en: out.en }; M.exDrift._cur = null; host.done({ correct: true, skipFeedback: true }); } });
    // one line, so the switch from recalling to listening is never a surprise
    var n = (st.lines || []).length;
    var note = M.ui.h('p.label.dr-note', { data: { note: 'radio' } }, 'Story radio: a story you have read, ' + n + (n === 1 ? ' line' : ' lines') + ' to listen to again. The words come back while you listen.');
    host.el.insertBefore(note, host.el.firstChild);
  }

  // Drift watch. Seeded marks so a test can know the targets; the phrases come from scenes the player has met.
  function pops(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el, rng = M.rng.make('dw:' + (t.seed || 1));
    bump('pops');
    var out = { ms: 0, pops: 0, un: 0, ws: [], tg: [0, 0], fa: 0 };
    if (t.first && !U.seen('drift-watch')) {
      var go = M.ui.button('Start', function () { U.mark('drift-watch'); M.ui.clear(el); run(); }, { cls: 'primary big', data: { act: 'dw-start' } });
      el.appendChild(h('div.ex-top.dr-card', h('p.ex-prac-tag.label', 'Drift watch · about a minute'),
        h('p', 'Watch the four marks. Tap Target when all four stand upright: ', h('b', '││││'), '.'),
        h('p', 'Phrases pass by underneath; let them pass. If a Japanese word comes to mind by itself at any point, tap “A word came to mind” and type it.'),
        h('p.dr-sub', 'Nothing here is scored. Machi counts how often words come up on their own.')));
      el.appendChild(go); U.focusSoon(go);
      M.exDrift._cur = { step: 'pops-intro' };
      return;
    }
    run();
    function run() {
      var marks = h('div.dw-marks', { 'aria-live': 'off', lang: 'en' }, ' ');
      var phrase = h('p.dw-phrase', ' ');
      var tgtBtn = M.ui.button('Target', function () { onTarget(); }, { cls: 'primary', data: { act: 'dw-target' } });
      var popBtn = M.ui.button('A word came to mind', function () { onPop(); }, { data: { act: 'dw-pop' } });
      var area = h('div.dw-stage', marks, phrase, h('div.dw-btns', tgtBtn, popBtn));
      el.appendChild(h('div.ex-top.dr-card', h('p.ex-prac-tag.label', 'Drift watch'), area));
      var isTarget = false, tapped = false, elapsed = 0, last = performance.now(), sincePhrase = PHRASE_MS, pi = 0, paused = false, timer = null, stopped = false, cut = false;
      M.exDrift._cur = { step: 'pops', target: function () { return isTarget; } };
      function tick() {
        var now = performance.now(), dt = now - last; last = now;
        var hold = paused || document.hidden || !!el.closest('.session.paused');
        if (!hold) elapsed += dt;
        if (elapsed >= t.ms || cut) { finish(); return; }
        if (!hold) {
          if (isTarget && !tapped) { /* a target passed untapped */ }
          isTarget = rng.next() < TARGET_P; tapped = false;
          if (isTarget) out.tg[1]++;
          marks.textContent = isTarget ? '││││' : (function () { var s = ''; var any = false; for (var i = 0; i < 4; i++) { var m = MARKS[rng.int(4)]; if (m !== '│') any = true; s += m; } return any ? s : '│─││'; })();
          sincePhrase += dt;
          if (sincePhrase >= PHRASE_MS && (t.phrases || []).length) { sincePhrase = 0; phrase.textContent = t.phrases[pi++ % t.phrases.length]; }
          M.exDrift._cur.isTarget = isTarget;
        }
        timer = setTimeout(tick, TICK_MS);
      }
      function onTarget() { if (paused || stopped) return; if (isTarget && !tapped) { out.tg[0]++; tapped = true; } else if (!isTarget) out.fa++; }
      function onPop() {
        if (paused || stopped) return;
        paused = true;
        var box = h('div.dw-pop');
        var note = h('p.dr-sub', { role: 'status' });
        var inp = M.ui.romaji({ mode: 'text', label: 'The word that came to mind', placeholder: 'romaji, kana or English', onSubmit: function (v) {
          var wid = M.drift.verify(M.exu.state(), host.content, v);
          if (wid) { out.pops++; out.ws.push(wid); back(); }
          else note.textContent = 'Not one of the words you have met. Try another spelling, or skip.';
        } });
        var skip = M.ui.button('Cannot write it', function () { out.un++; back(); }, { cls: 'quiet', data: { act: 'dw-skip' } });
        box.appendChild(h('p', 'Which word came to mind?'));
        box.appendChild(inp.el); box.appendChild(note); box.appendChild(skip);
        area.style.display = 'none';
        area.parentNode.appendChild(box);
        inp.focus();
        M.exDrift._cur.step = 'pops-type';
        function back() { box.parentNode.removeChild(box); area.style.display = ''; paused = false; last = performance.now(); M.exDrift._cur.step = 'pops'; }
      }
      function finish() {
        if (stopped) return;
        stopped = true; clearTimeout(timer);
        out.ms = Math.round(Math.min(elapsed, t.ms));
        M.ui.clear(el);
        el.appendChild(h('div.ex-top.dr-card', h('p.ex-prac-tag.label', 'Drift watch'),
          h('p.dr-ans', out.pops ? out.pops + (out.pops === 1 ? ' word' : ' words') + ' came to mind by themselves.' : 'No word came up this time. That is fine: it is a calm minute, not a test.')));
        var go2 = M.ui.button('Continue', function () { if (host.isDone()) return; t.out = out; M.exDrift._cur = null; host.done({ correct: true, skipFeedback: true }); }, { cls: 'primary big', data: { act: 'dw-done' } });
        el.appendChild(go2); U.focusSoon(go2);
        M.exDrift._cur = { step: 'pops-end' };
      }
      tick();
      // test hook: end the watch at the next tick, recording the time actually spent
      M.exDrift._stop = function () { cut = true; clearTimeout(timer); tick(); };
    }
  }

  function render(t, host) {
    if (t.step === 'radio') radio(t, host);
    else if (t.step === 'pops') pops(t, host);
    else reveal(t, host);
  }
  M.exDrift = { render: render, _cur: null, _stop: null };
  M.ex.register('drift', { title: 'Drift', tag: 'relaxed and spontaneous retrieval', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
