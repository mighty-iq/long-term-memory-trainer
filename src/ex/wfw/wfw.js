// Word for word (exercise 'wfw'; PLAN-v2 §3; engine src/engine/wfw*.js). One trial = one passage, whole loop on one screen:
// read it (self-paced, a soft cap, no countdown; Japanese also heard) → meaning first (its arm only) → a filled pause (the
// delay dimension) → tell it back in the chosen mode (type, tiles, first letters, say aloud) → a second try that fills only
// the gaps, with the hint ladder → the complete line, exact words lit, two scores, the listener's reaction → Next.
// Retries, reviews and cold checks start from a prompt instead of the line. The outcome goes to t.out (the segment reads
// it) and the trial ends with skipFeedback. First time: an intro and a practice line for the mode; every mode has its own
// practice the first time it is used; the scoring rule comes before the first line that counts.
(function (M) { 'use strict';
  function P() { return M.exWfwParts; }
  function I() { return M.exWfwIn; }
  function T() { return M.exWfwCopy; }
  var DAY = 86400000;
  var MODES = { en: ['type', 'letters', 'tiles', 'say'], ja: ['tiles', 'type', 'say'] };
  // practice lines (never in the pool), one per mode
  var PRACTICE = { type: 'The cat / sleeps / on the {warm} windowsill.', letters: 'Ken found / two red kites / in the park.', tiles: 'The old clock / stopped / at midnight.', say: 'Mika waters / the plants / every Sunday.' };
  var RULE = 'From here on, lines count. Exact words light up; a close word (a small slip or another ending) counts half. Missed words get one more try with hints. Each line comes back tomorrow, then days later with fewer hints, until you can tell it cold: exactly, with no help, a week after you last saw it.';

  function touch() { return M.exu ? M.exu.touch() : false; }
  function profW() { var st = M.store && M.store.state; return st && M.wfw ? M.wfw.prof(st) : { mode: {} }; }
  function pref(lang) {
    var w = profW(), m = w.mode && w.mode[lang];
    if (m && MODES[lang].indexOf(m) >= 0) return m;
    return lang === 'ja' ? 'tiles' : touch() ? 'letters' : 'type';
  }
  function setPref(lang, m) { var w = profW(); w.mode = w.mode || {}; w.mode[lang] = m; w.upd = Date.now(); }
  function modeFor(t) { if (t.force) return t.force; if (t.cue <= 1) return 'tiles'; return pref(t.lang); }

  // first-try result for letters and say (no typed answer): ops from the per-word outcome
  function opsFromWords(p, byWord) {
    var ops = [], ex = 0, nr = 0;
    p.toks.forEach(function (tk, i) {
      var how = byWord(tk.d != null ? tk.d : i);
      var k = how === 'ok' ? 'exact' : how === 'near' ? 'near' : 'miss';
      if (k === 'exact') ex++; else if (k === 'near') nr++;
      ops.push({ k: k, t: i, a: k === 'miss' ? null : tk.n || tk.surf });
    });
    var N = p.toks.length;
    return { ops: ops, total: N, exact: ex, near: nr, miss: N - ex - nr, extra: 0, adj: ex, share: N ? ex / N : 0, wording: N ? (ex + 0.5 * nr) / N : 0, meaning: { kept: 0, of: 0 }, ei: 0, chunks: [] };
  }

  // runLine(el, host, t, p, o, onEnd(out)) — the whole loop for one passage. o: { practice, tz, state }
  function runLine(el, host, t, p, o, onEnd) {
    var h = M.ui.h, rng = M.rng.make('wf/' + (t.id || 'p') + '/' + p.id), mode = modeFor(t), out = { mode: mode, cue: t.cue, ctx: t.frame && t.frame.listener, hints: 0, sugg: false, exposed: false, step: t.step };
    // test hook: what is being asked (read by tests/e2e/ex_wfw.py)
    M.exWfw._cur = { pid: p.id, text: p.text, words: p.words, lang: p.lang, practice: !!o.practice, gist: t.gist || null, step: t.step, cue: t.cue,
      chunks: M.wfw.chunkWordsOf(p).map(function (ws) { return ws.join(p.lang === 'ja' ? '' : ' '); }), kana: p.lang === 'ja' ? p.toks.map(function (x) { return x.kana; }).join('') : null };
    var started = Date.now(), cleanups = [];
    // the clip of this attempt: English, the voice the segment picked (src/audio/wfw-*); Japanese, the line's own clip
    var clip = (!o.practice && (t.audio || p.audioKey)) || null;
    M.exWfw._cur.audio = clip;
    function screen() { cleanups.forEach(function (f) { try { f(); } catch (e) { /* gone */ } }); cleanups = []; M.ui.clear(el); var box = h('div.wf-screen'); el.appendChild(box); return box; }
    function canPlay() { return !!clip && !!host.audio && host.audio.has(clip); }
    function playAudio(rate) { if (canPlay()) { host.audio.play(clip, { rate: rate || t.rate || 1 }); return true; } return false; }
    // ---- read it ----
    function expose(k) {
      var box = screen();
      if (t.welcome && k === 1) box.appendChild(P().note(T().welcome(t.welcome.days), 'wf-welcome'));
      if (t.twist && k === 1) box.appendChild(P().note(t.twist.label + ': ' + t.twist.reason, 'wf-twist')); // one label, plain words (no rule text)
      var fl = k === 1 ? P().frameLine(t, o.practice ? T().practiceFrame : t.step === 'cup' ? T().cupFrame(t) : T().frame(t)) : null;
      if (fl) box.appendChild(fl);
      var hidden = t.mod === 1 && canPlay();
      if (hidden) box.appendChild(h('p.wf-ask', T().listenOnly));
      else box.appendChild(P().lineCard(p, t));
      var heard = false;
      if (canPlay()) {
        var hb = M.exu.playBtn(T().hearAgain, function () { playAudio(); }, { data: { act: 'hear' } });
        box.appendChild(h('div.wf-hear', hb));
        setTimeout(function () { if (el.isConnected && !host.isDone()) heard = playAudio() || heard; }, 150);
      }
      var label = hidden ? (k < t.exp ? T().againHear : T().tellBack) : k < t.exp ? T().again : T().hide;
      // a short reading time first: the button says so while it waits, then shows what it does
      var go = M.ui.button(T().reading, function () { hide(); }, { cls: 'primary big wf-hide', data: { act: 'hide' } });
      go.disabled = true;
      box.appendChild(go);
      if (canPlay() && !hidden && k < t.exp) box.appendChild(h('p.wf-sub.label', T().readHearWhy));
      // the meaning step comes before the answer modes: say so on the last look, before it (fix round 3)
      if (k >= t.exp && t.gist && !o.practice) box.appendChild(h('p.wf-sub.wf-nextsteps.label', T().nextSteps(!t.force && t.cue > 1)));
      var en = setTimeout(function () { go.disabled = false; go.textContent = label; M.exu.focusSoon(go); }, 900);
      // the soft cap: no countdown on screen, and it waits while the session is paused
      var cap = P().timer(t.softCapMs || 15000, hide);
      var gone = false;
      function hide() { if (gone) return; gone = true; cap.stop(); clearTimeout(en); out.readMs = (out.readMs || 0) + (Date.now() - started); if (k < t.exp) expose(k + 1); else afterRead(); }
      cleanups.push(function () { cap.stop(); clearTimeout(en); });
    }
    function afterRead() {
      if (t.gist && !o.practice) { var box = screen(); box.appendChild(P().gist(t.gist, function (g) { out.gist = g.ok ? 1 : 0; afterGist(); })); return; }
      afterGist();
    }
    function afterGist() {
      if (t.delayMs > 0 && !o.practice) { var box = screen(); box.appendChild(P().filler(t.delayMs, rng, answer)); return; }
      answer();
    }
    // ---- tell it back ----
    function answer() {
      var box = screen();
      M.exWfw._cur.mode = mode;
      var days = t.step === 'later' ? 0 : Math.max(1, Math.round((Date.now() - (o.lastExp || Date.now())) / DAY));
      var reading = t.step === 'new' || t.step === 'held' || t.step === 'cup' || o.practice;
      var ask = reading ? null : T().prompt(t, days);
      if (!reading && t.welcome) box.appendChild(P().note(T().welcome(t.welcome.days), 'wf-welcome'));
      if (ask) box.appendChild(P().frameLine(t, ask) || h('span'));
      if (!reading && t.frame && t.frame.prev) box.appendChild(h('p.wf-prev', h('span.label', T().prevLine + ' '), t.frame.prev));
      if (!reading && t.twist) box.appendChild(P().note(t.twist.label + ': ' + t.twist.reason, 'wf-twist'));
      // the mode chips sit above the answer, so a switch never moves them under the finger (fix round 2: the answer
      // widgets differ in height and the row jumped about 60 px); a new mode's one-line explanation comes below them
      var switchable = !t.force && !o.practice && t.cue > 1;
      if (switchable) box.appendChild(P().modeSwitch(mode, MODES[p.lang] || MODES.en, function (m) { setPref(p.lang, m); mode = m; out.mode = m; withTutorial(m, answer); }));
      if (modeNote) { box.appendChild(P().note(modeNote, 'wf-modenote')); modeNote = null; }
      var area = h('div.wf-answer');
      box.appendChild(area);
      var cue = mode === 'type' && t.cue < 4 && t.cue >= 2 ? P().cueLine(p, t.cue) : null;
      if (mode === 'type') {
        if (t.step === 'cold' || t.step === 'held7' || t.step === 'twin7') area.appendChild(h('p.wf-ask', T().typeCold));
        else if (!ask) area.appendChild(h('p.wf-ask', T().typeAsk));
        var tb = I().typeBox({ lang: p.lang, cue: cue, onSubmit: function (text, info) { out.sugg = !!info.sugg; scoreTyped(text); }, onIdk: idk });
        area.appendChild(tb.el); setTimeout(function () { if (tb.input.isConnected) tb.focus(); }, 0);
      } else if (mode === 'tiles') {
        area.appendChild(h('p.wf-ask', T().tilesAsk));
        var tl = I().tilesBox({ p: p, pieces: I().pieces(p, rng.fork ? rng.fork('tiles') : rng), onSubmit: function (text) { scoreTyped(text); }, onIdk: idk });
        area.appendChild(tl.el);
      } else if (mode === 'letters') {
        var lb = I().lettersBox({ p: p, onDone: function (r) {
          if (r.idk) { out.idk = true; }
          var res = opsFromWords(p, function (d) { return r.byWord[d] || 'given'; });
          res.exact = r.first; res.near = r.second; res.share = r.total ? r.first / r.total : 0; res.total = r.total; res.adj = r.first;
          // letters already give each word a second chance (amber): no separate second try
          final(res, null);
        } });
        area.appendChild(lb.el); setTimeout(function () { if (lb.input.isConnected) lb.focus(); }, 0);
      } else {
        var sb = I().sayBox({ p: p, listener: t.frame && t.frame.listener ? T().nameOf(t.frame.listener) : null, onShow: function () { out.exposed = true; }, onDone: function (r) {
          if (r.idk) out.idk = true;
          var miss = {}; r.missed.forEach(function (i) { miss[i] = 1; });
          var res = opsFromWords(p, function (d) { return miss[d] ? 'given' : 'ok'; });
          final(res, null);
        } });
        area.appendChild(sb.el);
      }
      if (switchable) box.appendChild(h('p.wf-modewhy.label', T().modeWhy[mode] || ''));
    }
    function idk() { out.idk = true; var res = M.wfwScore.score(p, '', { lang: p.lang }); res.share = 0; second(res); }
    var typed = null; // the player's own words stay on this screen (the AI helper's Explain may send them, on a tap)
    var modeNote = null; // a mode met for the first time on a scored line: its one-line explanation, shown once
    function scoreTyped(text) {
      typed = String(text || '');
      var res = M.wfwScore.score(p, text, { lang: p.lang });
      out.answer = null; // the player's text stays on the device and out of the log
      if (res.exact === res.total && !res.extra) { final(res, null); return; }
      second(res);
    }
    function second(res) {
      if (t.step === 'held' || t.step === 'cup' || o.noSecond) { final(res, null); return; }
      // nothing missed (only near misses or extra words): no "one more try" with nothing to fill (fix round 1, item 5)
      if (!Object.keys(I().missTokens(p, res)).length) { final(res, null); return; }
      var box = screen();
      var st2 = I().secondTry({ p: p, res: res, tiles: mode === 'tiles', idk: !!out.idk, onDone: function (s) { out.hints = s.hints || 0; final(res, s); } });
      box.appendChild(st2.el);
    }
    // ---- the complete line ----
    function final(res, s) {
      // (out.exposed means the line was on screen before the attempt was judged: say mode only)
      var box = screen(), share = out.idk ? 0 : res.share;
      out.first = { share: share, exact: out.idk ? 0 : res.exact, total: res.total, extra: res.extra || 0, near: res.near || 0, mk: res.meaning ? res.meaning.kept : 0, mo: res.meaning ? res.meaning.of : 0, ei: res.ei || 0 };
      if (s) out.second = { given: s.given, hints: s.hints };
      var at = Date.now(), known = false, coldOk = false;
      if (!o.practice && t.step === 'cold' && M.store && M.store.state) {
        var oo = { at: at, tz: o.tz || 0, step: 'cold', mode: out.mode, cue: t.cue, share: share, exact: out.first.exact, total: res.total, extra: res.extra || 0, hints: out.hints, sugg: out.sugg, idk: !!out.idk, exposed: !!out.exposed, ctx: out.ctx };
        known = M.wfw.wouldKnow(M.store.state, p.id, oo);
        coldOk = !known && M.wfw.cueFree(oo) && share === 1 && !res.extra;
      }
      var f = t.frame || {}, head = f.piece ? T().pieceOf(f) : f.mat ? f.mat.title : (f.speaker || p.who) ? T().nameOf(f.speaker || p.who) : null;
      var wc = P().wordClasses(p, res, s);
      // the line can be heard again from its card (inside it, so the final view keeps its height on a sideways phone)
      var hearIn = canPlay() ? M.exu.playBtn(T().hear, function () { playAudio(1); }, { data: { act: 'hear-final' } }) : null;
      var cap = head ? h('figcaption.wf-who', head) : null;
      box.appendChild(h('figure.wf-card.is-done', { data: { wf: 'done' } }, hearIn ? h('div.wf-card-head', cap || h('span'), hearIn) : cap, P().finalLine(p, wc)));
      box.appendChild(h('p.wf-legend.label', T().legend));
      if (mode === 'type' || mode === 'tiles') box.appendChild(P().scores(res, t.gist && !o.practice));
      var meaningAll = res.meaning && res.meaning.of ? res.meaning.kept >= res.meaning.of : false;
      box.appendChild(P().react(T().react({ known: known, share: share, cold: t.step === 'cold', meaningAll: meaningAll })));
      var notes = [];
      if (known) notes.push(T().knownCold);
      else if (coldOk) notes.push(T().coldOne);
      if (t.step === 'held') notes.push(T().heldNote);
      if (out.sugg && (t.step === 'cold' || t.step === 'held7' || t.step === 'twin7' || t.span)) notes.push(T().sugg);
      if (!o.practice && t.cue === (o.recCue != null ? o.recCue : t.cue) && t.step !== 'new' && t.step !== 'held' && t.step !== 'cup' && !out.idk) {
        if (share >= M.wfw.params.cueUp && t.cue < M.wfw.params.cueMax) notes.push(T().cueUp);
        else if (share < M.wfw.params.cueDown && t.cue > M.wfw.params.cueMin) notes.push(T().cueDown);
      }
      notes.forEach(function (n) { box.appendChild(h('p.wf-note' + (known ? '.is-known' : ''), { role: 'status' }, n)); });
      if (p.lang === 'ja' && p.en) box.appendChild(h('p.wf-en.label', p.en));
      var ex = explainBox(res, share);
      if (ex) box.appendChild(ex);
      var next = M.ui.button(o.practice ? T().next : T().next, function () { next.disabled = true; cleanups.forEach(function (f) { f(); }); onEnd(out, res); }, { cls: 'primary big wf-next', data: { act: 'next' } });
      box.appendChild(next);
      M.exu.focusSoon(next);
    }
    // Explain (CONTRACTS-5 §3): with the AI helper on, a typed attempt that was not exact can ask why; the text comes back
    // labelled as AI-made and shown as plain text; nothing waits on it (Next works at once and cancels the request)
    function explainBox(res, share) {
      var on = false;
      try { on = !!(M.ai && M.ai.status && M.ai.status().on && M.ai.run); } catch (e) { on = false; }
      if (!on || o.practice || typed == null || out.idk || share >= 1 || t.step === 'cup') return null;
      // the scorer's differences in the helper's terms (a2's prompts: { op, a: expected, b: written })
      var WHY = { ending: 'another ending of the same word', order: 'two words swapped', typo: 'a slip of a letter or two', kana: 'a kana slip' };
      var diff = (res.ops || []).filter(function (x) { return x.k !== 'exact'; }).slice(0, 24).map(function (x) {
        var tk = x.t >= 0 ? p.toks[x.t] : null, want = tk ? tk.surf || tk.n || '' : '';
        if (x.k === 'extra') return { op: 'extra', a: '', b: x.a || '' };
        if (!x.a) return { op: 'missing', a: want, b: '' };
        return x.k === 'near' && WHY[x.why] ? 'expected «' + want + '», wrote «' + x.a + '» (' + WHY[x.why] + ')' : { op: 'sub', a: want, b: x.a };
      });
      var bx = h('div.wf-explain', { data: { wf: 'explain' } });
      var btn = M.ui.button(T().explain, function () {
        btn.disabled = true;
        bx.appendChild(h('p.wf-explain-t.label', { role: 'status' }, T().explainWait));
        var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
        cleanups.push(function () { if (ac) ac.abort(); });
        var show = function (r) {
          if (!bx.isConnected) return;
          M.ui.clear(bx);
          if (r && r.ok && r.data && typeof r.data.text === 'string' && r.data.text.trim()) {
            bx.appendChild(h('p.wf-explain-tag.label', T().explainTag));
            bx.appendChild(h('p.wf-explain-t', r.data.text.trim().slice(0, 1200)));
          } else bx.appendChild(h('p.wf-explain-t.label', T().explainFail));
        };
        var inp = { target: p.text, answer: typed.slice(0, 600), diff: diff, lang: p.lang };
        if (p.lang === 'ja' && p.en) inp.source = p.en;
        Promise.resolve().then(function () { return M.ai.run('explain', inp, { signal: ac ? ac.signal : undefined }); }).then(show, function () { show(null); });
      }, { cls: 'quiet small', data: { act: 'explain' } });
      bx.appendChild(btn);
      return bx;
    }
    // start
    if (t.step === 'new' || t.step === 'held' || t.step === 'cup' || o.practice) expose(1); else answer();
    // a mode change in the middle of an attempt starts its tutorial first (only for modes never practised)
    // switching mode on a scored line keeps that line: the new mode is explained in one line above the answer, with no
    // practice line in between (fix round 1: the practice line pushed the line to tell back out of mind)
    function withTutorial(m, then) {
      if (o.practice || M.exu.seen('wfw-mode-' + m)) { then(); return; }
      M.exu.mark('wfw-mode-' + m); modeNote = modeText(m); then();
    }
  }

  // ---------- tutorials ----------
  function practicePassage(m, lang, content) {
    if (lang === 'ja') {
      var j = M.wfw.jaIndex(content || M.content).list.filter(function (q) { return q.chunks.length >= 3 && q.chunks.length <= 4 && q.nKana <= 14; });
      return j.length ? j[0] : null;
    }
    var p = M.wfw.enPassage('practice-' + m, PRACTICE[m] || PRACTICE.type, { band: 1, who: null, kind: 'practice' });
    return p;
  }
  // practiceMode(el, host, mode, lang, then): a card naming the mode, one practice line (not counted), then back.
  function practiceMode(el, host, m, lang, then, first) {
    var h = M.ui.h, p = practicePassage(m, lang, host.content);
    M.exu.mark('wfw-mode-' + m);
    if (!p) { then(); return; }
    M.ui.clear(el); el.classList.add('is-prac');
    var t = { id: 'prac-' + m, step: 'new', exp: 1, cue: 4, lang: lang, force: m, softCapMs: 20000, frame: { listener: 'yuki', speaker: null }, delayMs: 0 };
    var go = M.ui.button(first ? 'Try one' : 'Try it', function () {
      M.ui.clear(el);
      el.appendChild(h('div.ex-prac-head', h('p.ex-prac-tag.label', 'Practice · this one does not count')));
      var holder = h('div'); el.appendChild(holder);
      runLine(holder, host, t, p, { practice: true }, function () { rule(); });
    }, { cls: 'primary big', data: { prac: 'continue' } });
    el.appendChild(h('div.wf-intro', h('p.ex-prac-tag.label', T().title + (first ? '' : ' · ' + T().modes[m])),
      first ? h('p', T().intro) : null, h('p', modeText(m)), first ? h('p.muted', T().introTwo) : null, go));
    M.exu.focusSoon(go);
    function rule() {
      M.ui.clear(el);
      var showRule = !M.exu.seen('wfw-rule');
      var nb = M.ui.button(showRule ? 'Got it' : 'Continue', function () { M.exu.mark('wfw-rule'); el.classList.remove('is-prac'); M.ui.clear(el); then(); }, { cls: 'primary big', data: { prac: 'continue' } });
      el.appendChild(h('div.wf-intro', h('p.ex-prac-tag.label', showRule ? 'Ready' : T().modes[m]), showRule ? h('p.ex-rule', RULE) : h('p', 'Next: one that counts.'), nb));
      M.exu.focusSoon(nb);
    }
  }
  function modeText(m) {
    return { type: 'Type the line back exactly. Hints, when there are any, show first letters.', letters: 'Type only the first letter of each word, in order; each word appears when its letter is right. A wrong letter gets one more chance.',
      tiles: 'Tap the pieces of the line in order. A few extra pieces are almost right, with another ending or a small word changed.', say: 'Say the line out loud, then tap the words you missed. You are the judge here.' }[m];
  }

  function render(t, host) {
    var p = t.passage || M.wfw.passage(host.content, t.pid); // a Weekly Cup line travels with its trial
    if (!p) { t.out = { skipped: true }; host.done({ correct: false, skipFeedback: true, rtMs: null }); return; }
    var st = M.store && M.store.state, r = st && !t.cup ? M.wfw.rec(st, p.id) : null;
    var go = function () {
      M.ui.clear(host.el);
      runLine(host.el, host, t, p, { tz: new Date().getTimezoneOffset(), lastExp: r && r.lastExp, recCue: r ? r.cue : null }, function (out) {
        t.out = out;
        var f = out.first || { share: 0 };
        var x = { sh: Math.round((f.share || 0) * 100), md: out.mode, cu: out.cue, st: t.step, arm: t.arm || null, sg: out.sugg ? 1 : 0, hn: out.hints || 0, lg: t.lang, wm: t.span ? 1 : 0, ex: f.exact || 0, of: f.total || 0 };
        host.done({ correct: !out.idk && f.share === 1, near: !out.idk && f.share >= 0.6 && f.share < 1, idk: !!out.idk, skipFeedback: true, rtMs: null, x: x });
      });
      host.restamp();
    };
    var mode = modeFor(t), first = !M.exu.seen('wfw-intro');
    if (first) { M.exu.mark('wfw-intro'); practiceMode(host.el, host, mode, t.lang, go, true); return; }
    if (!M.exu.seen('wfw-mode-' + mode)) { practiceMode(host.el, host, mode, t.lang, go); return; }
    go();
  }
  // The results sheet: a Word for word round says what it did in its own words (lines, not words and kana).
  function resultsExtra() {
    var R = M.app && M.app.results;
    if (!R || !R.extras || R._wfw) return;
    R.extras.push(function (sheet, r) {
      var seg = (r && r.segs || []).filter(function (x) { return x.id === 'wfw'; })[0];
      if (!seg || !(seg.lines && seg.lines.length)) return;
      var h = M.ui.h, st = M.store && M.store.state;
      var box = h('div.wf-res', { data: { res: 'wfw' } }, h('h2.res-sub', seg.title || T().title),
        h('ul.res-events', seg.lines.map(function (l) { return h('li', l); })),
        h('p.muted', 'Each line comes back on its own schedule, with fewer hints, until you can tell it cold a week later.'));
      // a round from the first-run door: one tap keeps the lines coming back in every session (the district is followed)
      var T2 = M.track;
      if (st && T2 && T2.follows && T2.setFollow && T2.get && T2.get('wfw') && !T2.follows(st, 'wfw')) {
        var row = h('div.wf-follow', { data: { act: 'wfw-follow-offer' } }, h('p', h('b', 'Keep these lines coming back? '), 'Follow Word for word and it gets a few minutes of every session. You can rest it any time in You › Districts.'));
        var yes = M.ui.button('Follow Word for word', function () {
          try { T2.setFollow(st, 'wfw', true, Date.now()); M.store.save('district-follow'); } catch (e) { if (M.errors) M.errors.add('wfw.follow', e.message); }
          M.ui.clear(row); row.appendChild(h('p', { role: 'status' }, '✓ Following Word for word. Your lines come back from tomorrow.'));
        }, { cls: 'primary', data: { act: 'wfw-follow' } });
        row.appendChild(yes);
        box.appendChild(row);
      }
      sheet.appendChild(box);
    });
    R._wfw = true;
  }
  resultsExtra();
  M.exWfw = { runLine: runLine, practiceMode: practiceMode, modeFor: modeFor, pref: pref, setPref: setPref, MODES: MODES, PRACTICE: PRACTICE, RULE: RULE,
    start: function () { if (M.app && M.app.runner) M.app.runner.start({ mode: 'free', pick: 'wfw' }); } };
  M.ex.register('wfw', { title: 'Word for word', tag: 'verbatim memory: delayed, cue-fading reproduction', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
