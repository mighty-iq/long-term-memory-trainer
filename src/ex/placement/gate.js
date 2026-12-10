// Placement kana gate: sound → kana, 60 seconds in all, no feedback per item. Original items drawn from
// M.content.kana with a seeded generator: 12 hiragana, then 6 katakana when the player says they read some.
// Each item has 4 options in two lookalike pairs; no two options share a sound (を, ぢ, づ, ヲ, ヂ, ヅ are left out).
// Time runs only while the page is visible.
(function (M) { 'use strict';
  var P = { limitMs: 60000, nH: 12, nK: 6, passH: 10, passK: 5, nOpt: 4 };

  // One kana per clip within a script (katakana reuse the hiragana clips; を, ぢ, づ and ヲ, ヂ, ヅ share theirs with
  // お, じ, ず and オ, ジ, ズ): the first in teaching order keeps the sound.
  function pool(content, script) {
    var seen = {};
    return (content.kana || []).filter(function (k) {
      if (k.script !== script || !k.audio || !(k.kind === 'basic' || k.kind === 'dakuten' || k.kind === 'handakuten')) return false;
      if (seen[k.audio]) return false;
      seen[k.audio] = 1;
      return true;
    });
  }
  // items(content, rng, withKata) → [{ kana, options:[ch], ids:[id], answerIdx, script }]
  function items(content, rng, withKata) {
    var U = M.exu, out = [];
    [['h', P.nH], ['k', withKata ? P.nK : 0]].forEach(function (pair) {
      var list = pool(content, pair[0]);
      U.shuffle(rng, list).slice(0, pair[1]).forEach(function (k) {
        // balanced lookalikes: the answer and one of its twins, another kana and one of its twins, so that every
        // option has one lookalike in the set and "the one most like the others" is no cue
        var foils = [];
        var ok = function (c) { return c && c.id !== k.id && c.romaji !== k.romaji && foils.indexOf(c) < 0 && list.indexOf(c) >= 0; };
        var twinOf = function (x) { return U.shuffle(rng, (x.twins || []).map(function (id) { return U.byId(content, id); })).filter(ok)[0] || null; };
        var notTwin = function (c) { return (k.twins || []).indexOf(c.id) < 0 && (c.twins || []).indexOf(k.id) < 0; };
        var tA = twinOf(k);
        if (tA) foils.push(tA);
        var rest = U.shuffle(rng, list);
        for (var i = 0; i < rest.length && foils.length < P.nOpt - 1; i++) {
          var b = rest[i];
          if (!ok(b) || !notTwin(b) || (tA && ((tA.twins || []).indexOf(b.id) >= 0 || (b.twins || []).indexOf(tA.id) >= 0))) continue;
          foils.push(b);
          var tB = foils.length < P.nOpt - 1 ? twinOf(b) : null;
          if (tB && notTwin(tB) && !(tA && ((tA.twins || []).indexOf(tB.id) >= 0 || (tB.twins || []).indexOf(tA.id) >= 0))) foils.push(tB);
        }
        U.shuffle(rng, list).forEach(function (c) { if (foils.length < P.nOpt - 1 && ok(c)) foils.push(c); });
        var s = rng.int(foils.length + 1), opts = foils.slice(0, s).concat([k], foils.slice(s));
        out.push({ kana: k, options: opts.map(function (c) { return c.ch; }), ids: opts.map(function (c) { return c.id; }), answerIdx: s, script: pair[0] });
      });
    });
    return out;
  }

  // Is a script's pass still possible? Not once more items were not correct (wrong or "I don't know") than the pass
  // allows: 3 of 12 hiragana, 2 of 6 katakana (R7 §7.2). Pure.
  function passOpen(n, pass, notOk) { return notOk <= n - pass; }

  var cur = null;
  // run(el, { content, rng, withKata }, onEnd(result)): result { h:{ n, ok, w, idk, seen }, k:{ …same }|null, ms, done,
  // early: 'h'|'k'|null, rows:[[kanaId, 'ok'|'no'|'idk', ms]] }. "I don't know" counts as not correct; a script's part
  // ends as soon as its pass is impossible, and the katakana part is skipped when hiragana fails (placement uses the
  // katakana result only after a hiragana pass), so a non-reader is done in seconds. No mark during the check.
  function run(el, o, onEnd) {
    var U = M.exu, h = M.ui.h, list = items(o.content, o.rng, o.withKata);
    var tally = { h: { ok: 0, w: 0, idk: 0, seen: 0 }, k: { ok: 0, w: 0, idk: 0, seen: 0 } }, rows = [];
    var i = 0, ended = false, early = null, acc = 0, seg = performance.now(), hidden = document.hidden, shownAt = 0;
    if (hidden) seg = null;
    function now() { return acc + (seg != null ? performance.now() - seg : 0); }
    function onVis() {
      if (document.hidden && seg != null) { acc += performance.now() - seg; seg = null; }
      else if (!document.hidden && seg == null) seg = performance.now();
    }
    document.addEventListener('visibilitychange', onVis);
    var fill = h('span.gate-fill'), count = h('span.label.num');
    var stage = h('div.gate-stage.trial');
    M.ui.clear(el);
    el.appendChild(h('div.gate-top', h('p.label', 'Tap the kana you hear'), count));
    el.appendChild(h('div.gate-bar', { role: 'progressbar', 'aria-label': 'Time', 'aria-valuemin': '0', 'aria-valuemax': '60' }, fill));
    el.appendChild(stage);
    var choice = null;
    var sizeOf = function (script) { return script === 'k' ? list.filter(function (x) { return x.script === 'k'; }).length : list.filter(function (x) { return x.script === 'h'; }).length; };
    function answer(it, r) {
      var tl = tally[it.script];
      tl.seen++; tl[r === 'ok' ? 'ok' : r === 'idk' ? 'idk' : 'w']++;
      rows.push([it.kana.id, r, Math.round(now() - shownAt)]);
      i++;
      var pass = it.script === 'k' ? P.passK : P.passH;
      if (!passOpen(sizeOf(it.script), pass, tl.w + tl.idk)) { early = it.script; end(); return; }
      if (i >= list.length) end(); else show();
    }
    function show() {
      var it = list[i];
      M.ui.clear(stage);
      if (choice) { choice.destroy(); choice = null; }
      count.textContent = (i + 1) + ' of ' + list.length;
      var again = M.ui.button('▶ Play again', function () { M.audio.play(it.kana.audio, {}); }, { cls: 'kn-hearbtn', data: { act: 'play' } });
      stage.appendChild(h('div.ex-top', h('div.kn-hear', again)));
      choice = M.ui.choice({ options: it.options, label: 'Kana', onPick: function (j) {
        if (ended) return;
        choice.lock();
        answer(it, j === it.answerIdx ? 'ok' : 'no');
      }, idk: true, onIdk: function () {
        if (ended) return;
        choice.lock();
        answer(it, 'idk');
      } });
      stage.appendChild(choice.el);
      cur = { answerIdx: it.answerIdx, i: i, n: list.length, script: it.script };
      shownAt = now();
      M.audio.play(it.kana.audio, {});
    }
    var timer = setInterval(function () {
      var t = now();
      fill.style.setProperty('--p', String(Math.min(1, t / P.limitMs)));
      if (t >= P.limitMs) end();
    }, 250);
    function part(script) { var x = tally[script]; return { n: sizeOf(script), ok: x.ok, w: x.w, idk: x.idk, seen: x.seen }; }
    function end() {
      if (ended) return;
      ended = true; cur = null;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      if (choice) choice.destroy();
      // katakana: null when the check had none or never reached them (skipped after a hiragana fail, or out of time)
      var kReached = sizeOf('k') && tally.k.seen > 0;
      onEnd({ h: part('h'), k: kReached ? part('k') : null, ms: Math.round(Math.min(P.limitMs, now())), done: i >= list.length || early != null, early: early, rows: rows });
    }
    show();
    return { end: end, stop: function () { if (!ended) { ended = true; cur = null; clearInterval(timer); document.removeEventListener('visibilitychange', onVis); if (choice) choice.destroy(); } } };
  }

  M.exGate = { params: P, items: items, run: run, passOpen: passOpen, current: function () { return cur; } };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
