// Exercise registry and the trial host (CONTRACTS §5). An exercise renders one trial into host.el and calls
// host.done(result) once. The host stamps onset (the frame that shows the trial), measures the response time
// (to the answer for choices, to the first input for built or typed answers), voids it when the frame was late or
// the trial was paused, and offers the default "reproduce the answer" step after an error. A result with idk:true
// ("I don't know", CONTRACTS-3 §2) becomes { correct: false, idk: true, rtMs: null } with meta { given: null, idk: true }.
(function (M) { 'use strict';
  var defs = {};
  var BUILT = { tiles: 1, type: 1, audio: 1 };

  function register(id, def) {
    if (!id || !def || typeof def.render !== 'function') throw new Error('M.ex.register needs an id and a render(trial, host)');
    defs[id] = { id: id, title: def.title || id, render: def.render, reproduce: def.reproduce || null, tag: def.tag || null, def: def };
    return defs[id];
  }
  function get(id) { return defs[id] || null; }

  // host(trial, { el, content, rng, onDone(result, meta) })
  function host(trial, env) {
    var st = { done: false, hint: false, onsetT: null, late: false, first: null, voided: false, onsetReq: null };
    var el = env.el;
    function stamp() {
      // env.onStamp: the shell's last touch to the trial's own screen (the Stakes header), before the onset frame
      if (env.onStamp && !el.classList.contains('is-prac')) { try { env.onStamp(el); } catch (e) { if (M.errors) M.errors.add('ex.onStamp', e.message); } }
      if (st.onsetReq) st.onsetReq.cancel();
      st.onsetT = null; st.first = null;
      st.onsetReq = M.ui.onset(el, function (t, info) { st.onsetT = t; st.late = !!info.late; });
    }
    function firstInput(ev) {
      if (st.done || st.first != null || st.onsetT == null) return;
      var t = ev.target;
      if (t && t.closest && t.closest('[data-rt-ignore]')) return;
      st.first = ev.timeStamp || performance.now();
    }
    el.addEventListener('pointerdown', firstInput, true);
    el.addEventListener('keydown', firstInput, true);
    el.addEventListener('input', firstInput, true);
    var h = {
      el: el, trial: trial, content: env.content || M.content || {}, ui: M.ui, rng: env.rng,
      audio: { play: function (key, opts) { return M.audio.play(key, opts); }, has: function (key) { return M.audio.has(key); } },
      now: function () { return Date.now(); },
      hint: function () { st.hint = true; },
      restamp: stamp,
      voidRt: function () { st.voided = true; },
      isDone: function () { return st.done; },
      done: function (res) {
        if (st.done) { M.errors && M.errors.add('ex', 'host.done called twice for ' + trial.id); return false; }
        st.done = true;
        res = res || {};
        var tAns = (res.ev && res.ev.timeStamp) || performance.now();
        var tEnd = (BUILT[trial.fmt] && st.first != null) ? st.first : tAns;
        var rt = st.onsetT == null || st.voided || st.late ? null : Math.round(tEnd - st.onsetT);
        if (rt != null && rt < 0) rt = null;
        if (res.rtMs !== undefined) rt = res.rtMs;
        var idk = !!res.idk; // "I don't know" (CONTRACTS-3 §2): never correct, no response time, no given answer
        if (idk) rt = null;
        var full = { id: trial.id, key: trial.key, correct: !idk && !!res.correct, near: !idk && !!res.near, diag: idk ? null : res.diag || null, rtMs: rt,
          hint: st.hint || !!res.hint, ctxId: (trial.ctx && trial.ctx.id) || res.ctxId || null, at: Date.now() };
        if (res.conf != null) full.conf = res.conf;
        if (res.x && typeof res.x === 'object') { // v2: an exercise's measurement fields (scalars only) reach the log (CONTRACTS-4 §6)
          var x = {}; Object.keys(res.x).forEach(function (k) { var v = res.x[k]; if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') x[k] = v; });
          full.x = x;
        }
        if (idk) full.idk = true;
        var meta = { given: idk ? null : res.given, show: res.show || null, late: st.late, voided: st.voided || rt == null, skipFeedback: !!res.skipFeedback || trial.fmt === 'study' };
        if (idk) meta.idk = true;
        el.removeEventListener('pointerdown', firstInput, true);
        el.removeEventListener('keydown', firstInput, true);
        el.removeEventListener('input', firstInput, true);
        if (st.onsetReq) st.onsetReq.cancel();
        env.onDone(full, meta);
        return true;
      }
    };
    return { host: h, stamp: stamp, state: st };
  }

  // Default reproduce step after an error or "I don't know": the right answer stays on screen and the player enters it
  // once ("Now pick it yourself:" / "Now enter it yourself:", R6 §3.5). reproduce(trial, el, { content, rng, touch, onDone })
  function reproduce(trial, el, o) {
    var h = M.ui.h, W = (M.plain && M.plain.words) || {};
    var answer = String(trial.answer == null ? '' : trial.answer);
    var note = h('p.repro-note', { role: 'status' });
    var pick = Array.isArray(trial.options) && trial.options.length;
    var box = h('div.repro', h('p.repro-ask', pick ? (W.reproPick || 'Now pick it yourself:') : (W.reproEnter || 'Now enter it yourself:')));
    var finish = function () { box.classList.add('done'); o.onDone(); };
    if (Array.isArray(trial.options) && trial.options.length) {
      var ans = trial.answerIdx != null ? trial.answerIdx : trial.options.indexOf(answer);
      var ch = M.ui.choice({ options: trial.options, label: 'Tap the right answer', onPick: function (i) {
        if (i === ans) { ch.lock(); ch.mark(i, 'right'); finish(); }
        else { note.textContent = 'Not that one: tap “' + answer + '”.'; }
      } });
      box.appendChild(ch.el);
    } else {
      var isKana = (trial.check && trial.check.kind === 'kana') || M.ui.isJa(answer);
      var kata = /[ァ-ヺ]/.test(answer + (trial.check && typeof trial.check.target === 'string' ? trial.check.target : ''));
      var accept = function (v) {
        if (!v) return false;
        if (trial.check && M.match && M.match.check) {
          try { return !!M.match.check(v, trial.check.target, trial.check.kind, trial.check.opts).ok; } catch (e) { /* fall back */ }
        }
        return String(v).trim().toLowerCase() === answer.trim().toLowerCase();
      };
      var w;
      var submit = function (v) {
        if (accept(v)) { w.lock(); finish(); }
        else { note.textContent = 'Not quite: copy “' + answer + '”.'; if (w.clear) w.clear(); }
      };
      if (isKana && (trial.fmt === 'tiles' || (o.touch && trial.fmt !== 'type'))) w = M.ui.tiles({ answer: answer, tiles: trial.tiles, content: o.content, rng: o.rng, onSubmit: submit });
      else w = M.ui.romaji({ mode: isKana ? 'kana' : 'text', katakana: kata, onSubmit: submit });
      box.appendChild(w.el);
      if (w.focus) setTimeout(function () { w.focus(); }, 0);
    }
    box.appendChild(note);
    el.appendChild(box);
    return box;
  }

  // Shown when a trial names an exercise that is not built yet: never a dead end.
  function missing(trial, el, onSkip) {
    var h = M.ui.h;
    el.appendChild(h('div.panel.missing', h('h2', 'Exercise not built yet'),
      h('p.muted', 'This build has no “' + (trial.ex || '?') + '” exercise yet. Skip this item; nothing is counted.'),
      M.ui.button('Skip', onSkip, { cls: 'primary big' })));
  }

  M.ex = { register: register, get: get, ids: function () { return Object.keys(defs); }, host: host, reproduce: reproduce, missing: missing, _defs: defs };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
