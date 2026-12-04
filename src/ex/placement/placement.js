// Placement-lite (PLAN §6): an onboarding screen before the first session. Three taps of self-report (hiragana,
// katakana, words known), then — only if hiragana is claimed — the 60-second kana gate (placement/gate.js). Sets
// profile.stage (0 = learn hiragana first, 1 = reads hiragana) and profile.placement (claims, gate scores, kana known
// or not, a word-band prior). Total beginners reach their first kana in three taps; "Start from zero" skips it all.
// Hook: the first Start (no items, no sessions, no placement yet) opens this screen instead of the session, through
// the shell's M.app.onboard(start) (CONTRACTS-2 §6; V3 switched X's runner wrapper to it).
(function (M) { 'use strict';
  var Q = [
    { id: 'h', q: 'Can you read hiragana?', ja: 'あ い う え お', a: [['no', 'No'], ['some', 'Some'], ['yes', 'Yes']] },
    { id: 'k', q: 'Can you read katakana?', ja: 'ア イ ウ エ オ', a: [['no', 'No'], ['some', 'Some'], ['yes', 'Yes']] },
    { id: 'words', q: 'About how many Japanese words do you know?', ja: null, a: [['0', 'None yet'], ['lt100', 'Under 100'], ['100-500', '100–500'], ['500+', 'More']] }
  ];
  var BAND = { '0': 0, lt100: 1, '100-500': 2, '500+': 3 };
  var gateRun = null;

  function needs() {
    var st = M.store && M.store.state;
    if (!st || M.store.hasFlag('placement')) return false;
    if (Object.keys(st.items || {}).length || (st.sessions || []).length) return false;
    var pl = st.profile && st.profile.placement;
    return !(pl && Object.keys(pl).length);
  }

  function save(pl, stage) {
    M.store.setProfile({ stage: stage, placement: pl });
    M.store.flag('placement');
  }

  M.app.screens.placement = {
    render: function (root, params) {
      var h = M.ui.h, U = M.exu, ans = {};
      var page = h('div.plc');
      root.appendChild(page);
      var startFn = params && typeof params.start === 'function' ? params.start : null;
      function begin() { if (startFn) startFn(); else M.app.runner.start({ placed: true }); }
      function zero() {
        if (gateRun) { gateRun.stop(); gateRun = null; }
        save({ v: 1, h: ans.h || null, k: ans.k || null, words: ans.words || null, band: BAND[ans.words] || 0, kana: false, gate: null, skipped: true, at: Date.now() }, 0);
        begin();
      }
      function top(label, skip) {
        return h('div.plc-top', h('p.plc-prog.label', label), skip ? M.ui.button('Start from zero', zero, { cls: 'quiet small', data: { act: 'zero' } }) : null);
      }
      function ask(i) {
        var q = Q[i];
        M.ui.clear(page);
        page.appendChild(top((i + 1) + ' of 3', true));
        if (i === 0) page.appendChild(h('h1', 'Before your first session'));
        page.appendChild(h('p.plc-q', q.q, q.ja ? h('span', ' ', M.ui.ja(q.ja)) : null));
        var ch = M.ui.choice({ options: q.a.map(function (x) { return x[1]; }), label: q.q, onPick: function (j) {
          ch.lock(); ch.mark(j, 'picked'); ch.destroy();
          ans[q.id] = q.a[j][0];
          setTimeout(function () { if (i < Q.length - 1) ask(i + 1); else afterClaims(); }, 0);
        } });
        page.appendChild(ch.el);
        if (i === 0) page.appendChild(h('p.label', 'Three taps set where you start. Machi keeps adjusting as you play.'));
        M.exPlacement._step = 'q' + i;
      }
      function afterClaims() {
        if (ans.h === 'no') {
          save({ v: 1, h: 'no', k: ans.k, words: ans.words, band: BAND[ans.words] || 0, kana: false, gate: null, at: Date.now() }, 0);
          begin();
          return;
        }
        var withKata = ans.k === 'some' || ans.k === 'yes';
        M.ui.clear(page);
        page.appendChild(top('Quick check', false));
        page.appendChild(h('h1', 'A 60-second kana check'));
        page.appendChild(h('p', 'You will hear ' + (withKata ? '12 hiragana, then 6 katakana' : '12 hiragana') + '. Tap the kana you hear. Answers are not shown during the check.'));
        var go = M.ui.button('Start the check', function () { gate(withKata); }, { cls: 'primary big', data: { act: 'gate' } });
        page.appendChild(go);
        page.appendChild(M.ui.button('Skip: start from zero', zero, { cls: 'quiet', data: { act: 'zero' } }));
        U.focusSoon(go);
        M.exPlacement._step = 'gate-intro';
      }
      function gate(withKata) {
        M.ui.clear(page);
        var box = h('div.gate');
        page.appendChild(box);
        var seed = ((M.store.state.profile && M.store.state.profile.id) || 'p') + ':placement';
        var rng = M.rng && M.rng.make ? M.rng.make(seed) : null;
        M.exPlacement._step = 'gate';
        gateRun = M.exGate.run(box, { content: M.content, rng: rng, withKata: withKata }, function (r) { gateRun = null; result(r); });
      }
      function result(r) {
        var P = M.exGate.params, hOk = r.h.ok >= P.passH, kOk = !!r.k && r.k.ok >= P.passK;
        var pl = { v: 1, h: ans.h, k: ans.k, words: ans.words, band: BAND[ans.words] || 0, kana: hOk && kOk, gate: { h: r.h, k: r.k, ms: r.ms, done: r.done }, at: Date.now() };
        save(pl, hOk ? 1 : 0);
        M.ui.clear(page);
        page.appendChild(top('Your start', false));
        var res = h('div.plc-res', { role: 'status' });
        res.appendChild(h('p.label', 'Hiragana'));
        res.appendChild(h('p.plc-score.num', r.h.ok + ' of ' + r.h.n));
        res.appendChild(h('p.muted', 'in ' + Math.round(r.ms / 1000) + ' s' + (r.k ? ' · katakana ' + r.k.ok + ' of ' + r.k.n : '')));
        var msg = !hOk ? 'Machi starts with hiragana. The ones you already know will move fast.'
          : kOk ? 'You read both scripts: Machi skips the kana lessons and starts with words.'
          : 'You read hiragana: Machi skips those lessons and starts with words' + (r.k ? ', and teaches katakana as you go.' : ' and katakana.');
        res.appendChild(h('p', msg));
        page.appendChild(res);
        var go = M.ui.button('Start session', begin, { cls: 'primary big', data: { act: 'start' } });
        page.appendChild(go);
        U.focusSoon(go);
        M.exPlacement._step = 'result';
      }
      ask(0);
      return function () { if (gateRun) { gateRun.stop(); gateRun = null; } };
    },
    onBack: function () { M.app.go('home', null, { fromPop: true }); }
  };

  // The first Start goes through placement (Home's Start calls M.app.onboard; a resumed session never does).
  M.app.onboard = function (start) {
    if (needs()) { M.app.go('placement', { start: start }); return true; }
    start();
    return false;
  };

  M.exPlacement = { needs: needs, questions: Q, band: BAND, _step: null };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
