// Placement (PLAN §6; R3 Q3), the onboarding screen before the first session (Home's Start calls M.app.onboard).
// Three taps of self-report set a prior only. Total beginners (no hiragana) start at once and meet their first kana
// within 30 seconds. Readers take the 60-second kana gate (gate.js); those who also claim 100 words or more go on to
// the vocabulary test, about two minutes adaptive over the 250-word bands with made-up words mixed in, then meaning
// checks on their "yes" words, a listen-and-fill-one-kana task (the audio check) and kanji for the band reached
// (steps.js, engine M.placement). Everything after the three taps is skippable and the whole test stays under five
// minutes. Sets profile.stage (0 learn hiragana first, 1 reads hiragana) and profile.placement (claims, gate, vocab
// estimate with its 90% interval and reliability, checks, our own level name, the careful start in teaching order).
(function (M) { 'use strict';
  var Q = [
    { id: 'h', q: 'Can you read hiragana?', ja: 'あ い う え お', a: [['no', 'No'], ['some', 'Some'], ['yes', 'Yes']] },
    { id: 'k', q: 'Can you read katakana?', ja: 'ア イ ウ エ オ', a: [['no', 'No'], ['some', 'Some'], ['yes', 'Yes']] },
    { id: 'words', q: 'About how many Japanese words do you know?', ja: null, a: [['0', 'None yet'], ['lt100', 'Under 100'], ['100-500', '100–500'], ['500+', 'More']] }
  ];
  var BAND = { '0': 0, lt100: 1, '100-500': 2, '500+': 3 };
  var LIMIT_MS = 300000;
  var run = null;

  function needs() {
    var st = M.store && M.store.state;
    if (!st || M.store.hasFlag('placement')) return false;
    if (Object.keys(st.items || {}).length || (st.sessions || []).length) return false;
    var pl = st.profile && st.profile.placement;
    return !(pl && Object.keys(pl).length);
  }
  function save(pl, stage) { M.store.setProfile({ stage: stage, placement: pl }); M.store.flag('placement'); }
  // a second run uses the other parallel pool (placement as a check)
  function formFor() { var pl = M.store.state.profile.placement || {}; return pl.vocab && pl.vocab.form === 'A' ? 'B' : 'A'; }

  M.app.screens.placement = {
    render: function (root, params) {
      var h = M.ui.h, U = M.exu, ans = {}, t0 = Date.now(), P = M.exPlacement;
      var page = h('div.plc');
      root.appendChild(page);
      var startFn = params && typeof params.start === 'function' ? params.start : null;
      var rng = M.rng && M.rng.make ? M.rng.make(((M.store.state.profile && M.store.state.profile.id) || 'p') + ':placement') : null;
      var gateRes = null, out = { v: 2 };
      function begin() { if (startFn) startFn(); else M.app.runner.start({ placed: true }); }
      function zero() {
        stop();
        save({ v: 2, h: ans.h || null, k: ans.k || null, words: ans.words || null, claims: Object.assign({}, ans), band: BAND[ans.words] || 0, kana: false, gate: null, skipped: true, level: M.placement.level(0, false), at: Date.now() }, 0);
        begin();
      }
      function stop() { if (run && run.stop) run.stop(); run = null; }
      function topRow(label, skip) {
        return h('div.plc-top', h('p.plc-prog.label', label), skip ? M.ui.button('Start from zero', zero, { cls: 'quiet small', data: { act: 'zero' } }) : null);
      }
      function ask(i) {
        var q = Q[i];
        M.ui.clear(page);
        page.appendChild(topRow((i + 1) + ' of 3', true));
        if (i === 0) page.appendChild(h('h1', 'Before your first session'));
        page.appendChild(h('p.plc-q', q.q, q.ja ? h('span', ' ', M.ui.ja(q.ja)) : null));
        var ch = M.ui.choice({ options: q.a.map(function (x) { return x[1]; }), label: q.q, onPick: function (j) {
          ch.lock(); ch.mark(j, 'picked'); ch.destroy();
          ans[q.id] = q.a[j][0];
          setTimeout(function () { if (i < Q.length - 1) ask(i + 1); else afterClaims(); }, 0);
        } });
        page.appendChild(ch.el);
        if (i === 0) page.appendChild(h('p.label', 'Three taps set where you start. Machi keeps adjusting as you play.'));
        P._step = 'q' + i;
      }
      function afterClaims() {
        out.claims = Object.assign({}, ans);
        if (ans.h === 'no') {
          save({ v: 2, h: 'no', k: ans.k, words: ans.words, claims: out.claims, band: BAND[ans.words] || 0, kana: false, gate: null, level: M.placement.level(0, false), at: Date.now() }, 0);
          begin();
          return;
        }
        var withKata = ans.k === 'some' || ans.k === 'yes';
        M.ui.clear(page);
        page.appendChild(topRow('Quick check', false));
        page.appendChild(h('h1', 'A 60-second kana check'));
        page.appendChild(h('p', 'You will hear ' + (withKata ? '12 hiragana, then 6 katakana' : '12 hiragana') + '. Tap the kana you hear. Answers are not shown during the check.'));
        page.appendChild(h('p.muted', (M.plain && M.plain.words && M.plain.words.gateIdk) || 'Don\u2019t know one? Tap \u201cI don\u2019t know\u201d.'));
        var go = M.ui.button('Start the check', function () { gate(withKata); }, { cls: 'primary big', data: { act: 'gate' } });
        page.appendChild(go);
        page.appendChild(M.ui.button('Skip: start from zero', zero, { cls: 'quiet', data: { act: 'zero' } }));
        U.focusSoon(go);
        P._step = 'gate-intro';
      }
      function gate(withKata) {
        M.ui.clear(page);
        var box = h('div.gate');
        page.appendChild(box);
        P._step = 'gate';
        run = M.exGate.run(box, { content: M.content, rng: rng, withKata: withKata }, function (r) { run = null; afterGate(r); });
      }
      function afterGate(r) {
        var G = M.exGate.params, hOk = r.h.ok >= G.passH, kOk = !!r.k && r.k.ok >= G.passK;
        gateRes = { r: r, hOk: hOk, kOk: kOk };
        out.gate = { h: r.h, k: r.k, ms: r.ms, done: r.done, early: r.early || null, rows: r.rows || [] };
        if (hOk && (ans.words === '100-500' || ans.words === '500+') && M.placement) return vocabIntro();
        result();
      }
      function vocabIntro() {
        M.ui.clear(page);
        page.appendChild(h('div.plc-top', h('p.plc-prog.label', 'Words'), M.ui.button('Skip: use my answers', function () { result(); }, { cls: 'quiet small', data: { act: 'skip-rest' } })));
        page.appendChild(h('h1', 'Now the words you know'));
        page.appendChild(h('p', 'About two minutes: words appear one at a time, some real and some made up. Tap “I know it” only when you know what it means; meanings are checked next, then a few sounds and kanji.'));
        var go = M.ui.button('Start', function () { vocab(); }, { cls: 'primary big', data: { act: 'vocab' } });
        page.appendChild(go); U.focusSoon(go);
        P._step = 'vocab-intro';
      }
      function over() { return Date.now() - t0 > LIMIT_MS; }
      function vocab() {
        P._step = 'vocab';
        run = M.exPlcSteps.vocab(page, { rng: rng.fork('vocab'), claim: ans.words, form: formFor() }, function (v) {
          run = null;
          out.vocab = Object.assign({ form: v.form, items: v.n, skipped: !!v.skipped }, v.res);
          if (v.skipped || over()) return result();
          var items = M.placement.verifyItems(M.content, rng.fork('verify'), v.yesIds, M.placement.params.verify);
          if (items.length < 4) return listen();
          P._step = 'verify';
          M.exPlcSteps.verify(page, { items: items }, function (x) {
            out.verify = M.placement.tally(x.r); // n, ok, w, idk: right, wrong and "I don't know" kept apart
            Object.assign(out.vocab, M.placement.rescale(out.vocab, out.verify));
            if (x.skipped || over()) return result();
            listen();
          });
        });
      }
      function listen() {
        var items = M.placement.listenItems(M.content, rng.fork('listen'), M.placement.params.listen, M.audio && M.audio.has ? M.audio.has : null);
        if (!items.length) return kanji();
        P._step = 'listen';
        M.exPlcSteps.listen(page, { items: items }, function (x) {
          out.listen = Object.assign(M.placement.tally(x.r), { audio: x.noAudio ? false : true });
          if ((x.skipped && !x.noAudio) || over()) return result();
          kanji();
        });
      }
      function kanji() {
        var band = Math.max(1, (out.vocab && out.vocab.top) || 1), items = M.placement.kanjiItems(M.content, rng.fork('kanji'), band, M.placement.params.kanji);
        if (!items.length) return result();
        P._step = 'kanji';
        M.exPlcSteps.kanji(page, { items: items }, function (x) {
          out.kanji = Object.assign({ band: band }, M.placement.tally(x.r), { none: !!x.noAudio });
          result();
        });
      }
      function result() {
        stop(); page.classList.remove('plc-step');
        var g = gateRes || { r: { h: { n: 0, ok: 0 }, k: null, ms: 0 }, hOk: false, kOk: false };
        var est = out.vocab && out.vocab.est != null ? out.vocab.est : null;
        var lvl = M.placement.level(est != null ? est : BAND[ans.words] >= 1 ? 0 : 0, g.hOk);
        var pl = Object.assign({ v: 2, h: ans.h, k: ans.k, words: ans.words, band: BAND[ans.words] || 0, kana: g.hOk && g.kOk, level: lvl,
          start: out.vocab && out.vocab.lo != null && out.vocab.reliable ? M.placement.startAt(out.vocab) : 0, at: Date.now(), ms: Date.now() - t0 }, out);
        save(pl, g.hOk ? 1 : 0);
        M.ui.clear(page);
        page.appendChild(topRow('Your start', false));
        var res = h('div.plc-res', { role: 'status' });
        res.appendChild(h('p.label', 'Starting level'));
        res.appendChild(h('p.plc-level', lvl.name));
        res.appendChild(h('p.muted', lvl.what));
        // a part that ended early (its pass was out of reach) reports the items it showed; nothing says how many were "I don't know"
        var shown = function (x, script) { return x.ok + ' of ' + (g.r.early === script && x.seen != null ? x.seen : x.n); };
        if (gateRes) res.appendChild(h('p', 'Hiragana ' + shown(g.r.h, 'h') + (g.r.k ? ' · katakana ' + shown(g.r.k, 'k') : '') + ' in ' + Math.round(g.r.ms / 1000) + ' s'));
        if (est != null) {
          res.appendChild(h('p', 'Words: about ' + est + (out.vocab.lo != null ? ' (likely between ' + out.vocab.lo + ' and ' + out.vocab.hi + ')' : '') + '.'));
          if (!out.vocab.reliable) res.appendChild(h('p.muted', 'Several made-up words got a yes, so this estimate is rough. Training data will settle it within a few sessions.'));
        }
        if (out.listen && out.listen.audio === false) res.appendChild(h('p.muted', 'No sound? Check the volume or silent switch; captions are in Settings for test builds.'));
        var msg = !g.hOk ? 'Machi starts with hiragana. The ones you already know will move fast.'
          : g.kOk ? 'You read both scripts: Machi skips the kana lessons and starts with words.'
          : 'You read hiragana: Machi skips those lessons and starts with words' + (g.r.k ? ', and teaches katakana as you go.' : ' and katakana.');
        res.appendChild(h('p', msg));
        page.appendChild(res);
        var go = M.ui.button('Start session', begin, { cls: 'primary big', data: { act: 'start' } });
        page.appendChild(go);
        U.focusSoon(go);
        P._step = 'result';
      }
      ask(0);
      return function () { stop(); };
    },
    onBack: function () { M.app.go('home', null, { fromPop: true }); }
  };

  // The first Start goes through placement (Home's Start calls M.app.onboard; a resumed session never does).
  M.app.onboard = function (start) {
    if (needs()) { M.app.go('placement', { start: start }); return true; }
    start();
    return false;
  };

  M.exPlacement = { needs: needs, questions: Q, band: BAND, _step: null, _cur: null, limitMs: LIMIT_MS };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
