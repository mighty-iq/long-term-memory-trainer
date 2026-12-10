// Story reader: read while listening (O2 Q1, W16). The lines before the prediction point are on screen from the start, so
// the eyes may read ahead of the audio; the audio plays line by line and marks the line it is on (a static mark, nothing
// moves). Tap a word for its meaning (unknown targets first get a three-option guess, then the meaning), ▶ replays a line,
// "English" shows the translation under the lines. At the prediction point the audio stops for one guess, then the
// rest of the story appears. Used by the Story exercise and by Drift's story radio (opts.radio: audio only, text on request).
// mount(el, { story, content, host, trial, mc, pred, radio, tut, onState(evt), onEnd(out) }) → controller
(function (M) { 'use strict';
  var GAP_MS = 450, READ_MS_PER_CHAR = 140, READ_MIN_MS = 1600;
  var timing = [];

  function people(content) { var o = {}; (content.people || []).forEach(function (p) { o[p.id] = p; }); return o; }
  function wordsIx(content) { var o = {}; (content.words || []).forEach(function (w) { o[w.id] = w; }); return o; }
  function secured(wid) {
    var st = M.exu.state(), r = (st.items || {})[wid + '#mean'];
    return !!(r && M.storeSchema && M.storeSchema.isSecured && M.storeSchema.isSecured(r, new Date().getTimezoneOffset()));
  }
  // One line of Japanese: runs of parts with the same word id become one tappable word.
  function lineText(line, o) {
    var h = M.ui.h, p = h('p.sr-jp', { lang: 'ja' }), cur = null, curW = null;
    (line.parts || []).forEach(function (pt) {
      var node;
      if (pt.r) {
        var mode = M.exu.readMode(pt.w);
        node = mode === 'hide' ? document.createTextNode(pt.t) : h('ruby', pt.t, h('rp', '('), h('rt', pt.r), h('rp', ')'));
      } else node = document.createTextNode(pt.t);
      if (pt.w) {
        if (curW !== pt.w) {
          curW = pt.w;
          cur = h('span.sr-w', { role: 'button', tabindex: '0', data: { w: pt.w }, 'aria-label': 'Meaning' });
          if (o.targets[pt.w] && !secured(pt.w)) cur.classList.add('is-target');
          p.appendChild(cur);
        }
        cur.appendChild(node);
      } else { curW = null; cur = null; p.appendChild(node); }
    });
    return p;
  }

  function mount(el, o) {
    var h = M.ui.h, U = M.exu, st = o.story, lines = st.lines || [], ppl = people(o.content), wix = wordsIx(o.content);
    var targets = {}; (st.targets || []).forEach(function (w) { targets[w] = 1; });
    var predAt = o.pred && !o.radio ? lines.findIndex(function (l) { return l.id === o.pred.after; }) : -1;
    if (predAt >= lines.length - 1) predAt = -1;
    var shown = predAt >= 0 ? predAt + 1 : lines.length, played = -1, playing = false, token = 0, ended = false;
    var out = { seen: 0, done: false, pred: null, gl: 0, en: 0, mc: {} };
    var predDone = predAt < 0;
    // lines without a clip (the single file has none for the echo stories; review P1) get no ▶; a story with no clip at all
    // shows no ▶ Play, its tip says read rather than listen, and its lines are paced by their length (a held session then
    // resumes the pacing by itself, as there is no Play to tap). Without any way to tell, everything stays as it was.
    var hasFn = o.host && o.host.audio && o.host.audio.has ? function (k) { return o.host.audio.has(k); } : (M.audio && M.audio.has ? function (k) { return M.audio.has(k); } : null);
    var clipOf = function (l) { return !hasFn || !!(l.audio && hasFn(l.audio)); };
    var silent = !!hasFn && !lines.some(function (l) { return l.audio && hasFn(l.audio); });

    var title = h('h2.sr-title', { lang: 'ja' });
    if (st.title && Array.isArray(st.title.parts) && st.title.parts.length) st.title.parts.forEach(function (pt) {
      title.appendChild(pt.r && M.exu.readMode(pt.w) !== 'hide' ? h('ruby', pt.t, h('rp', '('), h('rt', pt.r), h('rp', ')')) : document.createTextNode(pt.t));
    });
    else title.textContent = (st.title && st.title.jp) || '';
    var head = h('div.sr-head', h('p.sr-series.label', o.radio ? 'Story radio' : (o.seriesLabel || 'Story')), title, h('p.sr-title-en', (st.title && st.title.en) || ''));
    var playBtn = M.ui.button('▶ Play', function () { if (playing) pause(); else { if (played >= shown - 1 && shown === lines.length) played = -1; go(played + 1); } }, { cls: 'sr-playall', data: { act: 'play' } });
    playBtn.setAttribute('data-rt-ignore', '1');
    var enBtn = M.ui.button(o.radio ? 'Show text' : 'English', function () { toggleEn(); }, { cls: 'quiet sr-enbtn', data: { act: 'en' } });
    enBtn.setAttribute('aria-pressed', 'false');
    var gloss = h('div.sr-gloss', { role: 'status', 'aria-live': 'polite' });
    var top = h('div.ex-top.sr-top', head, h('div.sr-ctl', silent ? null : playBtn, enBtn), gloss);
    var box = h('div.sr-lines', { role: 'list' });
    var foot = h('div.sr-foot');
    el.classList.add('srd');
    if (o.radio) el.classList.add('srd-radio');
    el.appendChild(top); el.appendChild(box); el.appendChild(foot);

    var rows = lines.map(function (l, i) {
      var who = l.who ? ppl[l.who] : null;
      var b = clipOf(l) ? M.ui.button('▶', function () { replay(i); }, { cls: 'small sr-play', aria: 'Play line ' + (i + 1), data: { line: String(i) } }) : null;
      if (b) b.setAttribute('data-rt-ignore', '1');
      var row = h('div.sr-line' + (b ? '' : '.no-clip'), { role: 'listitem', data: { i: String(i) } }, b,
        h('div.sr-body', who ? h('span.sr-who', { style: { '--hue': String(who.hue != null ? who.hue : 200) } }, who.en) : null, lineText(l, { targets: targets }), h('p.sr-en.hidden', l.en || '')));
      row.hidden = i >= shown;
      box.appendChild(row);
      return row;
    });
    function updSeen() { out.seen = Math.max(out.seen, shown); }
    updSeen();

    function note(text, cls) { M.ui.clear(gloss); if (text) gloss.appendChild(h('p' + (cls ? '.' + cls : ''), text)); }
    if (o.tut) note(o.radio ? 'Story radio: listen to a story you have read. Text on request.' : silent ? 'Read at your own pace. Tap a word for its meaning.' : 'Listen and read along. Tap a word for its meaning; ▶ plays a line again.', 'sr-tip');

    function mark(i) {
      rows.forEach(function (r, k) { r.classList.toggle('is-cur', k === i); });
      var r = rows[i];
      if (r && !r.hidden) { var top0 = r.offsetTop - box.offsetTop; if (top0 < box.scrollTop || top0 + r.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top0 - 6); }
    }
    function setPlaying(v) { playing = v; playBtn.textContent = v ? '‖ Pause' : (played >= lines.length - 1 ? '▶ Again' : '▶ Play'); playBtn.setAttribute('aria-pressed', v ? 'true' : 'false'); }
    // play line i, then the next ones while auto-play lasts
    function go(i) {
      if (ended) return;
      if (i >= shown) { setPlaying(false); mark(-1); reachEdge(); return; }
      var my = ++token, l = lines[i], t0 = performance.now();
      setPlaying(true); mark(i);
      var rec = { i: i, key: l.audio, start: t0, end: null, full: false };
      timing.push(rec);
      if (o.onState) o.onState({ type: 'line', i: i });
      var next = function (full) {
        rec.end = performance.now(); rec.full = !!full;
        if (my !== token || ended) return;
        played = Math.max(played, i);
        // a paused session (or a hidden page) stops the reading where it is; ▶ Play goes on from there
        if (held()) {
          setPlaying(false);
          if (silent) { var wait = function () { if (my !== token || ended) return; if (held()) setTimeout(wait, 600); else go(i + 1); }; setTimeout(wait, 600); }
          return;
        }
        setTimeout(function () { if (my === token && !ended && playing) go(i + 1); }, GAP_MS);
      };
      var has = o.host && o.host.audio && o.host.audio.has ? o.host.audio.has(l.audio) : !!(M.audio && M.audio.has && M.audio.has(l.audio));
      if (has) o.host.audio.play(l.audio).then(function (ok) {
        if (ok) next(true);
        else { var rest = Math.max(0, readMs(l) - (performance.now() - t0)); setTimeout(function () { next(false); }, rest); }
      });
      else setTimeout(function () { next(false); }, readMs(l));
    }
    function held() { return document.hidden || !!(el.closest && el.closest('.session.paused')); }
    function readMs(l) { var n = (l.parts || []).reduce(function (s, p) { return s + Array.from(p.t || '').length; }, 0); return Math.max(READ_MIN_MS, n * READ_MS_PER_CHAR); }
    function pause() { token++; setPlaying(false); try { M.audio.stop(); } catch (e) { /* ignore */ } }
    function replay(i) {
      token++; setPlaying(false);
      var my = token; mark(i);
      timing.push({ i: i, key: lines[i].audio, start: performance.now(), end: null, full: false, replay: true });
      o.host.audio.play(lines[i].audio).then(function () { if (my === token) mark(-1); });
    }
    function toggleEn() {
      var on = !box.classList.contains('en-on');
      box.classList.toggle('en-on', on);
      enBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      Array.prototype.forEach.call(box.querySelectorAll('.sr-en'), function (e) { e.classList.toggle('hidden', !on); });
      if (on) out.en++;
    }
    // the audio (or the reader) reached the last visible line
    function reachEdge() {
      if (!predDone) { askPred(); return; }
      if (shown === lines.length) showEnd();
    }
    function askPred() {
      if (foot.querySelector('.sr-pred')) return;
      M.ui.clear(foot);
      var p = o.pred, box2 = h('div.sr-pred', { data: { pred: '1' } });
      box2.appendChild(h('p.sr-pred-q', h('span.label', 'Before the end · '), p.q));
      if (o.tut) note('Guess what happens next. A guess helps the ending stay with you; nothing is scored.', 'sr-tip');
      var ch = M.ui.choice({ options: p.options, label: 'Your guess', onPick: function (i) {
        ch.lock(); ch.mark(i, 'picked'); ch.destroy();
        out.pred = { i: i, ok: i === p.answerIdx };
        predDone = true;
        M.ui.clear(foot);
        foot.appendChild(h('p.sr-guess', 'Your guess: ', h('b', p.options[i])));
        shown = lines.length; updSeen();
        rows.forEach(function (r) { r.hidden = false; });
        go(predAt + 1);
      } });
      box2.appendChild(ch.el);
      foot.appendChild(box2);
      if (o.onState) o.onState({ type: 'pred' });
    }
    var endBtn = null;
    function showEnd() {
      if (endBtn) return;
      // the prediction's outcome, once the line after it has been heard or read
      var g = foot.querySelector('.sr-guess');
      if (g && out.pred) g.appendChild(document.createTextNode(out.pred.ok ? ' · as you guessed.' : ' · not what you guessed (the story said: ' + o.pred.answer + ').'));
      endBtn = M.ui.button(o.radio ? 'Done' : 'Continue', function () { finish(); }, { cls: 'primary big sr-end', data: { act: 'story-end' } });
      foot.appendChild(endBtn);
      U.focusSoon(endBtn);
      if (o.onState) o.onState({ type: 'end' });
    }
    function finish() {
      if (ended) return;
      ended = true; token++; try { M.audio.stop(); } catch (e) { /* ignore */ }
      out.done = shown === lines.length;
      if (o.onEnd) o.onEnd(out);
    }
    // word taps: a meaning (or a three-option guess for a new target), the word's audio
    function onWord(ev) {
      var w = ev.target && ev.target.closest ? ev.target.closest('.sr-w') : null;
      if (!w || (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ')) return;
      ev.preventDefault();
      var wid = w.getAttribute('data-w'), it = wix[wid];
      if (!it) return;
      out.gl++;
      Array.prototype.forEach.call(box.querySelectorAll('.sr-w.is-on'), function (x) { x.classList.remove('is-on'); });
      w.classList.add('is-on');
      M.ui.clear(gloss);
      var mc = o.mc && o.mc[wid];
      if (mc && out.mc[wid] == null) {
        gloss.appendChild(h('p.sr-mcq', 'New word: what might ', U.word(it, { cls: 'sr-gw' }), ' mean here?'));
        var c = M.ui.choice({ options: mc.options, label: 'Guess the meaning', onPick: function (i) {
          c.lock(); c.mark(i, i === mc.answerIdx ? 'right' : 'wrong'); c.mark(mc.answerIdx, 'right'); c.destroy();
          out.mc[wid] = i === mc.answerIdx;
          M.ui.clear(gloss); glossLine(it, i === mc.answerIdx ? '✓ ' : 'It means: ');
        } });
        c.el.classList.add('sr-mc');
        gloss.appendChild(c.el);
        return;
      }
      glossLine(it, '');
    }
    function glossLine(it, pre) {
      var b = U.playBtn('▶', function () { o.host.audio.play(it.audio); }, { aria: 'Play the word', data: { act: 'word-audio' } });
      gloss.appendChild(h('p.sr-gl', b, U.word(it, { cls: 'sr-gw' }), h('span.sr-gm', pre + (it.gloss || []).slice(0, 2).join('; '))));
    }
    box.addEventListener('click', onWord);
    box.addEventListener('keydown', onWord);
    if (o.radio) box.classList.add('sr-hide');
    // start: the first line plays at once (the session's tap unlocked audio)
    setTimeout(function () { if (!ended) go(0); }, 300);
    if (o.radio) enBtn.addEventListener('click', function () { box.classList.toggle('sr-hide', !box.classList.contains('en-on')); });

    return {
      out: out, pause: pause, finish: finish, go: go, rows: rows,
      state: function () { return { shown: shown, played: played, playing: playing, predDone: predDone, ended: ended }; },
      destroy: function () { ended = true; token++; box.removeEventListener('click', onWord); box.removeEventListener('keydown', onWord); }
    };
  }

  M.exStoryReader = { mount: mount, timing: timing, GAP_MS: GAP_MS, lineText: lineText };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
