// Session runner: drives the session plan (M.plan.create, CONTRACTS-2 §2; M.session alone as a fallback) and the
// exercises (§5). Before the set starts the lazy audio packs it may draw on are loaded (never mid-set). One trial at a
// time: render, stamp onset, take the answer, record it in the engine, save, then feedback (and the reproduce step after
// an error). The focal-cue button shows while a trial has cueBtn; captions show what each clip says (test builds and a
// hidden setting). Pause on request or when the page is hidden; save on every answer and keep a sessionStorage mirror;
// an interrupted session is recovered once at boot. Active time comes from the one clock (M.clock).
// v1.1 (CONTRACTS-3 §3, §5): the bar line reads "Step n of m · x min left" from the plan; answers are grouped in blocks
// (a plan-step change, or 10 scored answers in a core step) and the game layer is called through guarded hooks: M.game
// (snapshot, tier, commit) per answer, M.juice.verdict on a right answer, M.juice.blockEnd between blocks (the clock
// paused with reason 'wrap' until it resolves; none in Calm, Exam, the Cup, Drift or probes), M.juice.reset at start.
(function (M) { 'use strict';
  var R = null;            // the running session
  var interrupted = null;  // a run from this tab that was cut off (offered on Home)
  var AUTO_NEXT_MS = 1200, CAP_GRACE_MS = 150000, LOADING_NOTE_MS = 400;
  var BLOCK_MAX = 10, WRAP_MIN = 4, WRAP_CAP_MS = 12000; // a block: ≤ 10 scored answers in a core step; a wrap needs ≥ 4
  var DIAG = {
    'long-vowel': 'Long vowel: the length changes the word.', sokuon: 'Small っ: a short stop before the consonant.',
    n: 'ん: check the n.', dakuten: 'Voicing marks: か and が are different sounds.',
    particle: 'Particle spelling: は is read wa, を is read o, へ is read e.', typo: 'Close: a small slip.'
  };

  function ready() { return !!(M.session && M.session.create && M.content && M.content.kana && M.content.words); }
  function touch() { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function rid() { return 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function fallbackRng(seed) {
    var s = 0; for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
    var r = { next: function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } };
    r.int = function (n) { return Math.floor(r.next() * n); }; r.pick = function (a) { return a[r.int(a.length)]; };
    r.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = r.int(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    r.fork = function (l) { return fallbackRng(seed + '/' + l); };
    return r;
  }

  // The engine for a run: the plan (modes, segments) when it exists, else the core composer alone.
  function makeEngine(run, now, rng, set, left) {
    var opts = { minutes: left, retention: set.retention, tz: new Date().getTimezoneOffset(), mode: run.mode || set.mode, pick: run.pick || null, cup: run.cup || null, part: run.part || null,
      has: M.audio && M.audio.has ? M.audio.has : null };
    if (M.plan && M.plan.create) return M.plan.create(M.store.state, M.content, now, rng.fork('session'), opts);
    return M.session.create(M.store.state, M.content, now, rng.fork('session'), opts);
  }
  // start({ mode, pick, cup, part, minutes, resume }) — part: a district's own block in Free play (Word for word's Quick lines)
  function start(o) {
    o = o || {};
    if (M.app.chimera) M.app.chimera.closeLight();
    if (!ready()) { M.app.go('session', { missing: true }); return false; }
    var now = Date.now(), set = M.store.settings();
    var run = o.resume || { id: rid(), start: now, last: now, activeMs: 0, n: 0, scored: 0, correct: 0, newN: 0, minutes: o.minutes || set.minutes, eng: [],
      mode: o.mode || set.mode || 'guided', pick: o.pick || null, cup: o.cup || null, part: o.part || null };
    run.seed = run.seed || (M.store.state.profile.id + ':' + run.id);
    var rng = M.rng && M.rng.make ? M.rng.make(run.seed + ':' + run.eng.length) : fallbackRng(run.seed + ':' + run.eng.length);
    var left = Math.max(1, (run.minutes * 60000 - run.activeMs) / 60000);
    var engine;
    try { engine = makeEngine(run, now, rng, set, left); }
    catch (e) { M.errors.add('session.create', e.message); M.app.go('session', { failed: true }); return false; }
    if (engine.id && run.eng.indexOf(engine.id) < 0) run.eng.push(engine.id);
    interrupted = null;
    R = { run: run, engine: engine, rng: rng, clock: M.clock.create(), trial: null, ctl: null, phase: 'idle', touched: [], exCount: {}, rated: {},
      lastEx: null, timer: null, fb: null, ui: null, ended: false, totals0: M.store.totals(now), offDlg: null, base: run.activeMs || 0,
      capMs: left * 60000 + CAP_GRACE_MS, loading: true, cueTap: false, block: null, quiet: null, lastGame: null, pendingGo: null, stakeRun: { n: 0, of: 0 } };
    R.clock.add(run.activeMs).start();
    juice('reset');
    setQuiet(run.mode === 'calm');
    R.offDlg = M.ui.dialog.onChange(function (n) {
      if (!R) return;
      if (n) { R.clock.pause('modal'); if (R.phase === 'trial' && R.ctl) R.ctl.host.voidRt(); } // a sheet over an open trial spoils its RT
      else R.clock.resume('modal');
    });
    hookAudio();
    M.store.runPut(run); saveNow('run-start'); M.store.mirror(run, []);
    M.app.go('session');
    // lazy audio: every pack this set may draw on, loaded before the first trial (the single file has them all inline)
    var mine = R, keys = [];
    try { keys = M.audio.keysFor ? M.audio.keysFor(M.store.state, M.content, engine) : []; } catch (e) { M.errors.add('audio.keys', e.message); }
    R.clock.pause('loading');
    var loaded = function () { if (R !== mine || !R.loading) return; R.loading = false; R.clock.resume('loading'); if (R.ui) R.ui.stage.removeAttribute('data-loading'); kick(); };
    var p = M.audio.ensure ? M.audio.ensure(keys) : null;
    if (p && p.then) { p.then(loaded, loaded); setTimeout(function () { if (R === mine && R.loading && R.ui) R.ui.stage.setAttribute('data-loading', '1'); }, LOADING_NOTE_MS); }
    else loaded();
    return true;
  }

  function stage() { return R && R.ui ? R.ui.stage : null; }
  // The first trial, once: after the screen exists and the audio is in.
  function kick() { if (R && R.ui && !R.loading && !R.kicked && !R.ended) { R.kicked = true; nextTrial(); } }
  // the pause sheet counts scored answers only (not study cards or memory-check steps); run.n keeps counting every step
  function scoredN() { return R.run.scored == null ? R.run.n : R.run.scored; }
  // Where the plan is: { i, n, id, role, core } for the step issuing trials now (steps it skipped do not count), or null.
  function stepNow() {
    var E = R && R.engine;
    if (!E) return null;
    if (typeof E.where === 'function') { try { return E.where(); } catch (e) { return null; } }
    var steps = E._debug && E._debug.steps;
    if (!Array.isArray(steps) || !steps.length) return null;
    var live = [], cur = -1;
    steps.forEach(function (st) {
      if (st.started && st.done && !st.ms) return; // skipped: no room left, or nothing to play
      live.push(st);
      if (cur < 0 && st.started && !st.done) cur = live.length - 1;
    });
    if (cur < 0) return null;
    var x = live[cur];
    return { i: cur, n: live.length, id: x.kind === 'core' ? 'core:' + x.part : x.id, role: x.role, core: x.kind === 'core' };
  }
  function minutesLeft() {
    var left = R.run.minutes * 60000 - R.clock.read();
    return left >= 60000 ? Math.ceil(left / 60000) + ' min left' : left > 0 ? 'last minute' : 'almost done';
  }
  // The goal in view (R6 §2 #8): a bar toward the planned minutes and "Step n of m · x min left". Every line fits the
  // label's width on a 360 px phone (about 22 characters; review P3), so nothing is cut off.
  function progress() {
    if (!R || !R.ui) return;
    var f = Math.min(1, R.clock.read() / (R.run.minutes * 60000));
    R.ui.bar.style.setProperty('--p', String(f));
    R.ui.bar.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    var chk = R.trial && R.trial.ex === 'probe' && R.phase === 'trial', sc = scoredN(), step = stepNow();
    var text = chk ? 'Memory check: not scored' : (sc === 0 && R.trial && R.trial.ex === 'wayfind' && R.phase === 'trial') ? 'Scored at the route\u2019s end'
      // a Weekly Cup run says so (fresh players began the Cup unawares), within the bar's ~22 characters
      : R.run.mode === 'cup' ? (step && step.n > 1 ? 'Cup \u00b7 step ' + (step.i + 1) + ' of ' + step.n : 'Weekly Cup \u00b7 ' + minutesLeft())
      // the review the plan adds when its steps leave time over is not another step (fp2-ret: "Step 6 of 6" became "Step 7 of 7")
      : step && step.id === 'core:tail' ? 'Review \u00b7 ' + minutesLeft()
      : (step && step.n > 1 ? 'Step ' + (step.i + 1) + ' of ' + step.n + ' \u00b7 ' : '') + minutesLeft();
    R.ui.count.textContent = text;
    R.ui.bar.setAttribute('aria-valuetext', text);
  }

  // ---- the game layer (g11): every call guarded; nothing here may stop a session ----
  function juice(fn) {
    if (!M.juice || typeof M.juice[fn] !== 'function') return undefined;
    try { return M.juice[fn].apply(M.juice, Array.prototype.slice.call(arguments, 1)); } catch (e) { M.errors.add('juice.' + fn, e.message); return undefined; }
  }
  function game(fn) {
    if (!M.game || typeof M.game[fn] !== 'function') return undefined;
    try { return M.game[fn].apply(M.game, Array.prototype.slice.call(arguments, 1)); } catch (e) { M.errors.add('game.' + fn, e.message); return undefined; }
  }
  function setQuiet(q) { q = !!q; if (R.quiet === q) return; R.quiet = q; juice('quiet', q); }
  // answers the game layer sees: not study cards, memory checks or Sparks (CONTRACTS-3 §3: no juice, no points there)
  function gameTrial(t) { return !!t && t.fmt !== 'study' && t.ex !== 'probe' && t.ex !== 'spark'; }
  function noWraps() { var m = R.run.mode; return m === 'calm' || m === 'cup' || m === 'exam'; }
  function newBlock(key, info) {
    return { key: key, seg: info ? info.id : null, core: !!(info && info.core), scored: 0, right: 0, tiers: [0, 0, 0, 0, 0], keys: [], points: 0, ids: [], drift: false };
  }
  // Before a trial shows: has the block ended (a plan-step change, or 10 scored answers in a core step: never inside a
  // segment's own sequence such as a story or a Twins stream)? Then the wrap, if the block earned one, and go on.
  function blockCheck(t, go) {
    var info = stepNow(), key = info ? info.i + ':' + info.id : 'seg:' + (t.seg || t.ex || '?');
    setQuiet(R.run.mode === 'calm' || (info && info.id === 'drift') || t.ex === 'drift');
    var b = R.block;
    if (!b) { R.block = newBlock(key, info); go(); return; }
    var change = b.key !== key, full = !change && b.core && b.scored >= BLOCK_MAX;
    if (!change && !full) { go(); return; }
    R.block = newBlock(key, info);
    wrap(b, go);
  }
  function wrap(b, go) {
    var ok = b.scored >= WRAP_MIN && !noWraps() && !b.drift && b.seg !== 'drift' && M.juice && typeof M.juice.blockEnd === 'function';
    if (!ok) { go(); return; }
    var st = stage(), mine = R, settled = false, cap = null;
    if (R.fb) { R.fb.remove(); R.fb = null; }
    if (M.ui.captions) M.ui.captions.clear();
    M.ui.clear(st);
    var box = M.ui.h('div.wrap-stage', { data: { wrap: b.seg || '' } });
    st.appendChild(box);
    R.phase = 'wrap'; R.trial = null;
    R.clock.pause('wrap');
    var fin = function () {
      if (settled) return;
      settled = true; clearTimeout(cap);
      if (R !== mine || R.ended) return;
      R.clock.resume('wrap');
      R.phase = 'idle';
      if (R.paused) { R.pendingGo = go; return; } // the player paused during the wrap: the next trial waits for Resume
      go();
    };
    cap = setTimeout(fin, WRAP_CAP_MS); // never stuck: a wrap that does not resolve ends anyway
    var sum = { scored: b.scored, right: b.right, tiers: b.tiers.slice(), keys: b.keys.slice(), points: b.points, seg: b.seg, sid: R.engine && R.engine.id || null, ids: b.ids.slice() };
    var p = juice('blockEnd', box, sum);
    if (p && typeof p.then === 'function') p.then(fin, fin); else fin();
  }

  function nextTrial() {
    if (!R || R.ended || !R.ui || R.loading) return;
    clearTimeout(R.timer);
    if (R.fb) { R.fb.remove(); R.fb = null; }
    var active = R.clock.read() - R.base;
    if (active >= R.capMs) return finish(false);
    var t = null;
    try { t = R.engine.next(Date.now(), active); } catch (e) { M.errors.add('session.next', e.message); }
    if (!t) return finish(false);
    blockCheck(t, function () {
      if (!R || R.ended) return;
      if (R.lastEx && t.ex !== R.lastEx && (R.exCount[R.lastEx] || 0) >= 3 && !R.rated[R.lastEx] && M.app.playtest.on()) {
        var ex = R.lastEx; R.rated[ex] = true;
        M.app.playtest.rate(ex, exTitle(ex), function () { show(t); });
        return;
      }
      show(t);
    });
  }
  function exTitle(id) { var d = M.ex.get(id); return d ? d.title : id; }

  // The focal-cue button (CONTRACTS-2 §2): shown while the trial has cueBtn or the plan keeps a cue active.
  function cueShow(t) {
    var b = R && R.ui && R.ui.cue;
    if (!b) return;
    var on = !!(t && t.cueBtn) || !!(R.engine.cueActive && R.engine.cueActive());
    b.hidden = !on;
    b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-tapped');
    if (on) { b.textContent = (t && t.cueLabel) || '◇'; b.setAttribute('aria-label', (t && t.cueAria) || 'Cue spotted'); }
  }
  function onCue() {
    if (!R || R.ended || !R.trial || R.loading) return;
    var b = R.ui && R.ui.cue;
    if (R.phase === 'trial') { if (!R.trial.cueBtn) return; R.cueTap = true; }
    else if (R.trial.cueBtn && R.engine.cueTap) { try { R.engine.cueTap(R.trial.id); } catch (e) { M.errors.add('session.cueTap', e.message); } }
    else return;
    if (b) { b.setAttribute('aria-pressed', 'true'); b.classList.add('is-tapped'); }
  }

  // Saves land with each answer but off the critical path: after the feedback frame is painted, or right before the next
  // trial renders if that comes first, so no save runs while a timed stimulus is on screen. The session mirror (the run
  // and the records it touched) is still written at once.
  var pendingSave = null;
  function flushSave() { if (!pendingSave) return; var why = pendingSave; pendingSave = null; M.store.save(why); }
  function saveSoon(why) {
    if (pendingSave) return;
    pendingSave = why;
    var later = function () { setTimeout(flushSave, 0); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(later); else later();
  }
  function saveNow(why) { pendingSave = null; M.store.save(why); }
  // Audio counts as activity for the active-time clock: stories, Ear and the Drift radio play without taps.
  function hookAudio() {
    if (!M.audio || typeof M.audio.play !== 'function' || M.audio.play.clockHooked || !M.clock.activity) return;
    var play0 = M.audio.play, tick = function () { M.clock.activity(); };
    var play = function () { tick(); var p = play0.apply(this, arguments); if (p && p.then) p.then(tick, tick); return p; };
    play.clockHooked = true;
    M.audio.play = play;
  }

  function show(t) {
    if (!R || R.ended) return;
    flushSave();
    R.trial = t; R.phase = 'trial'; R.lastEx = t.ex; R.cueTap = false;
    if (M.ui.captions) M.ui.captions.clear();
    if (M.ui.announce && M.ui.announce.clear) M.ui.announce.clear();
    cueShow(t);
    var st = stage(), h = M.ui.h;
    M.ui.clear(st);
    var el = h('div.trial', { data: { ex: t.ex || '', fmt: t.fmt || '', phase: t.phase || '', key: t.key || '' } });
    st.appendChild(el);
    progress();
    var def = M.ex.get(t.ex);
    var skip = function () { R.phase = 'idle'; nextTrial(); };
    if (!def) { M.ex.missing(t, el, skip); return; }
    // a Stakes run's header on every trial of the run, drawn on the trial's own screen (not over a practice round)
    var stakeHead = function (box) { if (M.exStakes && M.exStakes.header) { var s = stepNow(); M.exStakes.header(t, box, R.stakeRun, !s || s.core); } };
    R.ctl = M.ex.host(t, { el: el, content: M.content, rng: R.rng.fork('t' + t.id), onDone: onAnswer, onStamp: stakeHead });
    try { def.render(t, R.ctl.host); }
    catch (e) { M.errors.add('ex.render', (t.ex || '?') + ': ' + e.message); M.ui.clear(el); M.ex.missing(t, el, skip); return; }
    R.ctl.stamp();
  }

  function onAnswer(res, meta) {
    if (!R || R.ended) return;
    var t = R.trial, run = R.run;
    if (res.idk) meta.idk = true; // the host built it: never correct, no response time, no given answer
    R.phase = 'answered';
    // a Stakes header gives way to the feedback on a short screen (layout.css)
    var sh = stage() && stage().querySelector('.stk-ahead'); if (sh) sh.classList.add('is-done');
    if (R.cueTap) res.cueTap = true;
    var g = gameTrial(t), before = g ? game('snapshot', t) : null;
    try { R.engine.record(res, meta); } catch (e) { M.errors.add('session.record', e.message); }
    var tier = 0, pts = 0;
    if (g) {
      var gt = game('tier', t, res, before);
      tier = typeof gt === 'number' ? Math.max(0, Math.min(4, gt | 0)) : res.correct ? 1 : 0;
      pts = +game('commit', t, res, before) || 0;
    }
    R.lastGame = { t: t, tier: tier, before: before, pts: pts };
    var b = R.block;
    if (b) {
      b.points += pts;
      if (t.ex === 'drift') b.drift = true;
      if (g && !meta.skipFeedback && !t.skipFeedback) { b.scored++; if (res.correct) b.right++; b.tiers[tier]++; b.keys.push(t.key); b.ids.push(t.id); }
    }
    run.n++; if (t.fmt !== 'study' && t.ex !== 'probe') run.scored = (run.scored == null ? 0 : run.scored) + 1;
    if (t.fmt !== 'study' && res.correct) run.correct++; if (t.isNew) run.newN++;
    run.last = Date.now(); run.activeMs = R.clock.read();
    if (R.touched.indexOf(t.key) < 0) R.touched.push(t.key);
    R.exCount[t.ex] = (R.exCount[t.ex] || 0) + 1;
    M.store.runPut(run); M.store.mirror(run, R.touched); saveSoon('answer');
    progress();
    if (meta.skipFeedback) { if (!R.leaving) nextTrial(); return; }
    feedback(t, res, meta);
  }

  // What the feedback shows by default (an exercise may pass result.show instead).
  function defaultShow(t) {
    var it = t.item || {}, word = it.lemma && it.lemma !== it.kana ? it.lemma + ' ' : '';
    var gloss = (it.gloss || []).slice(0, 2).join('; ');
    if (t.facet === 'kana') return { answer: it.ch || t.answer, sub: it.romaji || null };
    if (t.facet === 'mean' || t.facet === 'listen') return { answer: gloss || t.answer, sub: (word + (it.kana || '')).trim() || null };
    if (t.facet === 'form' || t.facet === 'read') return { answer: it.lemma && t.facet === 'form' ? it.lemma : (it.kana || t.answer), sub: (t.facet === 'form' ? (it.lemma !== it.kana ? it.kana + ' · ' : '') + gloss : it.lemma) || null };
    return { answer: t.answer, sub: null };
  }

  // v2: an exercise may hand the feedback panel one element of its own (the Shelf's free, reversible "This question is wrong")
  function fbNode(show) { try { if (show && show.node && show.node.nodeType === 1 && R && R.fb && R.fb.el) R.fb.el.appendChild(show.node); } catch (e) { M.errors.add('runner.fbNode', e.message); } }

  function feedback(t, res, meta) {
    var idk = !!res.idk;
    var verdict = idk ? 'info' : res.correct ? 'right' : res.near ? 'near' : 'wrong';
    var show = meta.show || defaultShow(t);
    // the diagnosis, the exercise's own detail and an extra line (Stakes, Ear) can all show; after "I don't know" only
    // the answer and the exercise's own lines ("Here it is": no ✕, no red, no "Your answer:", no sound)
    var diag = idk ? null : DIAG[res.diag] || null;
    var detail = diag || show.detail || (!idk && !res.correct && meta.given != null && meta.given !== '' ? 'Your answer: ' + meta.given : null);
    var more = [diag && show.detail ? show.detail : null, show.extra || null].filter(Boolean);
    var o = { verdict: verdict, answer: { text: show.answer != null ? show.answer : t.answer, sub: show.sub || null }, detail: detail,
      extra: more.length ? M.ui.h('div.fb-more', more.map(function (x) { return M.ui.h('p.fb-detail', M.ui.txt(x)); })) : null };
    if (idk) o.title = (M.plain && M.plain.words && M.plain.words.hereItIs) || 'Here it is';
    R.phase = 'feedback';
    if (M.app.flushBanners) M.app.flushBanners();
    if (res.correct) {
      var right = t.answerIdx != null && stage() ? stage().querySelector('.trial .opt[data-i="' + t.answerIdx + '"]') : null;
      if (right) right.classList.add('is-right');
      o.next = { label: 'Next', onClick: advance };
      R.fb = M.ui.feedback(R.ui.fb, o);
      fbNode(show);
      R.fb.focusNext();
      // the answer pop (g11): after the verdict and the is-right mark are painted, on the answer, never the stimulus
      var lg = R.lastGame;
      if (lg && lg.t === t && gameTrial(t) && M.juice && typeof M.juice.verdict === 'function') {
        if (M.audio && typeof M.audio.defer === 'function') M.audio.defer(400); // g11, review S6: the pop and its note before the answer's clip
        var payload = { el: right || null, t: t, res: res, tier: lg.tier, before: lg.before };
        var later = function () { if (R && R.phase === 'feedback' && R.trial === t) juice('verdict', payload); };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { requestAnimationFrame(later); }); else setTimeout(later, 16);
      }
      if (!show.stay) { // v2: feedback that quotes the player's text needs reading time, so it waits for Next (CONTRACTS-4 §6)
        R.timer = setTimeout(function () { if (R && R.phase === 'feedback' && !R.clock.paused()) advance(); }, AUTO_NEXT_MS);
        R.fb.el.addEventListener('pointerdown', function () { clearTimeout(R.timer); });
      }
      return;
    }
    R.phase = 'repro';
    R.fb = M.ui.feedback(R.ui.fb, o);
    fbNode(show);
    var el = stage().querySelector('.trial');
    M.ui.clear(el);
    var def = M.ex.get(t.ex);
    var done = function () {
      if (!R || R.phase !== 'repro') return;
      R.phase = 'feedback';
      var b = M.ui.button('Next', advance, { cls: 'primary big fb-next' });
      R.fb.el.appendChild(b);
      M.ui.focus(b);
    };
    if (def && def.reproduce) { try { def.reproduce(t, { el: el, content: M.content, rng: R.rng, ui: M.ui, audio: M.audio }, done); reproAsk(el); return; } catch (e) { M.errors.add('ex.reproduce', e.message); M.ui.clear(el); } }
    M.ex.reproduce(t, el, { content: M.content, rng: R.rng.fork('repro' + t.id), touch: touch(), onDone: done });
    reproAsk(el);
  }
  // The reproduce step's prompt in plain words (R6 §3.5): "Now pick it yourself:" / "Now enter it yourself:", never
  // "Counted as a miss" (the verdict above already says what happened; after "I don't know" nothing was missed).
  function reproAsk(el) {
    var ask = el && el.querySelector('.repro-ask'), W = (M.plain && M.plain.words) || {};
    if (!ask) return;
    var s = ask.textContent, m = /^Counted as a miss\.\s*/.exec(s);
    if (!m) return;
    var pick = !!el.querySelector('.repro .choice, .repro .aopts');
    ask.textContent = s.slice(m[0].length).replace(/^Enter it once:/, pick ? (W.reproPick || 'Now pick it yourself:') : (W.reproEnter || 'Now enter it yourself:'));
  }

  function advance() { if (!R || (R.phase !== 'feedback')) return; clearTimeout(R.timer); R.phase = 'idle'; nextTrial(); }

  // After an answer, Enter and Space go to the next item whatever has focus (not while typing or in a dialog).
  function onKey(ev) {
    if (!R || R.ended || R.phase !== 'feedback' || M.ui.dialog.count()) return;
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var a = document.activeElement;
    if (a && a.tagName === 'TEXTAREA') return;
    ev.preventDefault(); advance();
  }
  function onInput() { if (R && !R.ended) R.clock.input(); }

  function pause(reason) {
    if (!R || R.ended || R.paused) return;
    R.paused = true;
    R.clock.pause('user');
    if (R.ui) R.ui.stage.parentNode.classList.add('paused'); // the item is hidden while paused
    clearTimeout(R.timer);
    if (R.phase === 'trial' && R.ctl) R.ctl.host.voidRt(); // the response time now spans a pause
    M.store.runPut(R.run); R.run.activeMs = R.clock.read(); saveNow('pause'); M.store.mirror(R.run, R.touched);
    if (M.app.flushBanners) M.app.flushBanners();
    var h = M.ui.h;
    R.pauseDlg = M.ui.dialog({ title: 'Paused', cls: 'pause', sheet: true, dismiss: true,
      body: function (b) {
        b.appendChild(h('p.muted', (R.trial && R.trial.ex === 'probe' ? 'You are in a memory check: it has no scored answers, and it only counts when you finish it. ' : '') + scoredN() + (scoredN() === 1 ? ' answer' : ' answers') + ' · ' + M.ui.fmtMs(R.clock.read()) + ' practised. Your progress is saved after every answer.'));
        if (M.app.playtest.on()) b.appendChild(h('div.row', M.app.playtest.button()));
      },
      actions: [{ label: 'End session', kind: 'quiet', id: 'pause-end', value: 'end' }, { label: 'Resume', kind: 'primary', id: 'pause-resume', value: 'resume' }],
      onClose: function (v) { R && (R.pauseDlg = null); if (v === 'end') finish(true); else resume(); }
    });
    if (M.app.back) M.app.back.changed(); // a paused session is one step of Back less than a running one
  }
  function resume() {
    if (!R || R.ended || !R.paused) return;
    if (R.pauseDlg) { R.pauseDlg.close('resume'); return; } // asked from outside the sheet: closing it goes on
    R.paused = false;
    if (M.app.back) M.app.back.changed();
    R.clock.resume('user');
    if (R.ui) R.ui.stage.parentNode.classList.remove('paused');
    if (R.phase === 'feedback' && R.fb) R.fb.focusNext();
    if (R.pendingGo) { var go = R.pendingGo; R.pendingGo = null; go(); }
  }
  function onVisibility() {
    if (!R || R.ended) return;
    if (document.hidden) {
      R.clock.pause('hidden');
      R.run.activeMs = R.clock.read(); M.store.runPut(R.run); saveNow('hidden'); M.store.mirror(R.run, R.touched);
      if (!R.paused) pause('hidden');
    } else R.clock.resume('hidden');
  }

  function finish(early) {
    if (!R || R.ended) return;
    // an answer whose feedback is still on the screen is given: a trial that ends only with Next hands it over (host.leave)
    var open = early && R.phase === 'trial' && R.ctl && R.ctl.host && !R.ctl.host.isDone() ? R.ctl.host.leave : null;
    if (typeof open === 'function') { R.leaving = true; try { open(); } catch (e) { M.errors.add('ex.leave', e.message); } }
    R.ended = true;
    clearTimeout(R.timer);
    if (R.pauseDlg) { var d = R.pauseDlg; R.pauseDlg = null; d.close('x'); }
    var sum = null;
    try { sum = R.engine.summary(); } catch (e) { M.errors.add('session.summary', e.message); }
    if (sum && sum.errors && !sum.errorsReported) sum.errors.forEach(function (x) { M.errors.add('plan', x); }); // the plan reports its own as they happen
    R.run.activeMs = R.clock.read(); R.clock.stop();
    if (R.offDlg) R.offDlg();
    var run = R.run, totals0 = R.totals0;
    var row = M.store.finalizeRun(run.id), plateau = [];
    // plateau check once per finished session, outside any block (never for the Weekly Cup's fixed set)
    if (row && M.plateau && run.mode !== 'cup') {
      try { plateau = M.plateau.afterSession(M.store.state, { sid: run.eng[run.eng.length - 1], activeMs: run.activeMs, n: run.n }, Date.now(), new Date().getTimezoneOffset(), M.content); }
      catch (e) { M.errors.add('plateau', e.message); }
    }
    // readouts that never reset and milestones (once each), from this session's own answers
    var mile = [], tNow = Date.now();
    if (row && M.readouts && run.mode !== 'cup') {
      try {
        var ro = M.readouts.afterSession(M.store.state, run.eng[run.eng.length - 1], tNow);
        var after = M.town && M.content.words ? M.town.build(M.store.state, M.content, tNow, {}) : null;
        var surveyed = after ? after.districts.filter(function (d) { return d.surveyed; }) : [];
        var tot = M.store.totals(tNow);
        mile = M.readouts.milestones(M.store.state, { now: tNow, secured: tot.secured, rooted: after ? after.totals.rooted : 0, districtRooted: !!(after && after.districts.some(function (d) { return d.rooted; })),
          deep: M.store.state.game.readouts.deep, bests: ro.bests, surveyed: surveyed });
      } catch (e) { M.errors.add('readouts', e.message); }
    }
    if (run.mode === 'cup' && run.cup && M.cup && sum) { try { M.cup.save(M.store.state, run.cup, sum, tNow); } catch (e) { M.errors.add('cup', e.message); } }
    saveNow('finish'); M.store.mirrorClear();
    var results = M.app.results.compute(run, sum, totals0, M.store.totals(tNow), { early: early, counted: !!row, rated: R.rated, exCount: R.exCount, plateau: plateau, milestones: mile });
    R = null;
    M.app.go('results', results);
  }

  // Once at boot: fold this tab's mirror back in, close stale runs from closed tabs, offer this tab's own run.
  function recover() {
    var mir = M.store.mirrorGet(), mine = mir && mir.run ? mir.run.id : null, rows = [];
    if (mir) M.store.absorb(mir);
    M.store.staleRuns(Date.now(), mine).forEach(function (id) { var row = M.store.finalizeRun(id); if (row) rows.push(row); });
    var run = mine ? M.store.state.runs[mine] : null;
    if (run && run.ended) run = null;
    if (run && run.n >= 1 && run.activeMs < run.minutes * 60000) interrupted = run;
    else if (run) { var row = M.store.finalizeRun(mine); if (row) rows.push(row); M.store.mirrorClear(); }
    if (mir || rows.length) M.store.save('recover');
    if (rows.length) {
      var n = rows.reduce(function (a, r) { return a + r.n; }, 0);
      M.app.notice('recovered', { cls: 'info', text: 'Saved an unfinished session (' + n + (n === 1 ? ' answer' : ' answers') + ').' });
    }
    return interrupted;
  }
  function endInterrupted() {
    if (!interrupted) return;
    M.store.finalizeRun(interrupted.id); M.store.mirrorClear(); interrupted = null; M.store.save('end-interrupted');
  }

  // ---- the session screen ----
  M.app.screens.session = {
    render: function (root, params) {
      var h = M.ui.h;
      if (params.missing || params.failed || !R) {
        root.appendChild(h('div.panel.missing',
          h('h2', params.failed ? 'The session could not start' : 'Content not built yet'),
          h('p.muted', params.failed ? 'Something went wrong while planning the session. Your progress is safe.' : 'This build does not include the Japanese content or the session engine yet, so there is nothing to practise.'),
          M.app.link('home', 'Back to the town', 'btn primary big')));
        return null;
      }
      var pauseBtn = M.ui.button('‖ Pause', function () { pause('user'); }, { cls: 'small quiet pause-btn', aria: 'Pause the session' });
      pauseBtn.setAttribute('data-rt-ignore', '1');
      var bar = h('div.sbar', { role: 'progressbar', 'aria-label': 'Session time', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('span.sbar-fill'));
      var count = h('span.scount.label');
      var cue = h('button.btn.small.cue-btn', { type: 'button', hidden: true, 'aria-pressed': 'false' }, '◇');
      cue.setAttribute('data-rt-ignore', '1');
      cue.addEventListener('click', onCue);
      var top = h('div.stop', pauseBtn, h('div.sprog', bar, count), cue);
      var st = h('div.stage', { role: 'main' });
      var fb = h('div.fbzone');
      var cap = M.ui.captions && M.ui.captions.enabled() ? M.ui.captions.el() : null;
      root.appendChild(h('div.session', top, st, fb, cap));
      R.ui = { stage: st, fb: fb, bar: bar, count: count, cue: cue };
      if (R.loading) st.appendChild(h('p.label.loading-note', 'Loading sounds…'));
      document.addEventListener('keydown', onKey, true);
      document.addEventListener('pointerdown', onInput, true);
      document.addEventListener('keydown', onInput, true);
      document.addEventListener('visibilitychange', onVisibility);
      setTimeout(kick, 0);
      return function () {
        document.removeEventListener('keydown', onKey, true);
        document.removeEventListener('pointerdown', onInput, true);
        document.removeEventListener('keydown', onInput, true);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    },
    canLeave: function (to) { if (R && !R.ended && to !== 'results') { pause('leave'); return false; } return true; },
    // Back pauses a running session and ends a paused one: its results show and its answers are kept. trail: the steps
    // from Today to here that the router counts (results, the pause, the running session). Forward from the pause goes on.
    onBack: function () { if (!R || R.ended) M.app.go('home'); else if (R.pauseDlg) R.pauseDlg.close('end'); else pause('back'); },
    onForward: function () { resume(); },
    trail: function () { return !R || R.ended ? ['session'] : R.paused ? ['results', 'session'] : ['results', 'session', 'session']; }
  };

  M.app.runner = {
    start: start, finish: finish, pause: pause, resume: resume, recover: recover, ready: ready,
    interrupted: function () { return interrupted; }, endInterrupted: endInterrupted,
    running: function () { return !!R && !R.ended; },
    inTrial: function () { return !!R && !R.ended && !R.paused && R.phase === 'trial'; },
    flushSave: flushSave,
    activeMs: function () { return R ? R.clock.read() : 0; },
    engine: function () { return R ? R.engine : null; },
    where: function () { return R && R.trial ? { n: R.run.n, ex: R.trial.ex, fmt: R.trial.fmt, phase: R.phase } : null; },
    step: function () { return R ? stepNow() : null; },
    block: function () { return R && R.block ? Object.assign({}, R.block) : null; },
    _R: function () { return R; }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
