// Twins intro (two-minute start): a demo of each call (pair, old, similar, new), then four practice trials that do
// not count (a pair, then a new / similar / old run on a different lookalike set), then the scoring rule.
// Shown once (flag ex:twins-intro) before the first Twins trial of any kind. Nothing here is timed.
(function (M) { 'use strict';
  function kanaSets(content) {
    var K = (content.kana || []).filter(function (k) { return k.script === 'k' && k.kind === 'basic' && k.audio; });
    var by = {}; K.forEach(function (k) { by[k.id] = k; });
    var pairs = [];
    K.forEach(function (k) { (k.twins || []).forEach(function (id) { var o = by[id]; if (o && o.romaji !== k.romaji && pairs.every(function (p) { return !(p[0] === o && p[1] === k); })) pairs.push([k, o]); }); });
    return { K: K, pairs: pairs };
  }
  // Two disjoint lookalike pairs (demo and practice) and a kana that is a lookalike of neither.
  function choose(content) {
    var s = kanaSets(content), pairs = s.pairs;
    if (pairs.length < 2) return null;
    var pre = pairs.filter(function (p) { return p[0].ch === 'シ' && p[1].ch === 'ツ'; })[0];
    var a = pre || pairs[0];
    var near = {}; [a[0], a[1]].forEach(function (k) { near[k.id] = 1; (k.twins || []).forEach(function (t) { near[t] = 1; }); });
    var b = pairs.filter(function (p) { return !near[p[0].id] && !near[p[1].id] && !(p[0].twins || []).some(function (t) { return t === a[0].id || t === a[1].id; }); })[0];
    var tw = {}; [a[0], a[1], b && b[0], b && b[1]].forEach(function (k) { if (k) { tw[k.id] = 1; (k.twins || []).forEach(function (t) { tw[t] = 1; }); } });
    var fresh = s.K.filter(function (k) { return !tw[k.id]; })[0];
    return b && fresh ? { a: a, b: b, fresh: fresh } : null;
  }

  function intro(host, onDone) {
    var h = M.ui.h, el = host.el, U = M.exu, T = M.exTwins, sel = choose(host.content), rng = host.rng;
    if (!sel) { U.mark('twins-intro'); onDone(); return; }
    var steps = 8, at = 0;
    function frame(label, caption) {
      M.ui.clear(el);
      el.classList.add('is-prac');
      var head = h('div.ex-prac-head', h('p.ex-prac-tag.label', label), U.caption(caption));
      el.appendChild(head);
      return head;
    }
    function nextBtn(label, fn) { var b = M.ui.button(label, fn, { cls: 'primary big', data: { prac: 'continue' } }); U.focusSoon(b); return b; }
    // the example's answer is marked; tapping it moves on like Next (fix round 3: a tap that did nothing read as broken),
    // another option is marked as not this one
    function demoChoice(options, rightIdx, next) {
      var ch = M.ui.choice({ options: options, label: 'Example answers', onPick: function (i) { if (i === rightIdx) { ch.lock(); next(); } else ch.mark(i, 'wrong'); } });
      ch.mark(rightIdx, 'right');
      return h('div.tw-demo', ch.el);
    }
    var A = sel.a[0], A2 = sel.a[1], B = sel.b[0], B2 = sel.b[1], F = sel.fresh;
    var demos = [
      { label: 'How Twins works · 1 of 4: a pair', cap: A.ch + ' and ' + A2.ch + ' are easy to mix up, so Twins trains you to tell such pairs apart. The cue is the sound “' + A.romaji + '”: look closely. The answer is ' + A.ch + ', not ' + A2.ch + '.',
        body: function (next) { return [h('div.tw-cue', h('p.tw-kind', 'Sound'), M.ui.stim(A.romaji, { size: 'xl' })), demoChoice([A2.ch, A.ch], 1, next)]; } },
      { label: 'How Twins works · 2 of 4: old', cap: 'In this kind of round, items pass one at a time. ' + A.ch + ' came up a few items ago and here it is again, exactly the same: tap Old.',
        body: function (next) { return [h('div.tw-cue', M.ui.stim(A.ch, { size: 'xl' }), h('p.tw-kind', 'earlier: ' + A.ch + ' … now: ' + A.ch)), demoChoice(['Old', 'Similar', 'New'], 0, next)]; } },
      { label: 'How Twins works · 3 of 4: similar', cap: A.ch + ' was shown earlier. Now ' + A2.ch + ' appears: not the same, but the one people often mix it up with. Tap Similar.',
        body: function (next) { return [h('div.tw-cue', M.ui.stim(A2.ch, { size: 'xl' }), h('p.tw-kind', 'earlier: ' + A.ch + ' … now: ' + A2.ch)), demoChoice(['Old', 'Similar', 'New'], 1, next)]; } },
      { label: 'How Twins works · 4 of 4: new', cap: F.ch + ' has not been shown in this round, and nothing easily mixed up with it has either. Tap New.',
        body: function (next) { return [h('div.tw-cue', M.ui.stim(F.ch, { size: 'xl' }), h('p.tw-kind', 'nothing like it earlier')), demoChoice(['Old', 'Similar', 'New'], 2, next)]; } }
    ];
    function demo(i) {
      if (i >= demos.length) { practice(0); return; }
      var d = demos[i], head = frame(d.label, d.cap);
      var top = h('div.ex-top'); top.appendChild(head); d.body(function () { demo(i + 1); }).forEach(function (n) { top.appendChild(n); });
      el.appendChild(top);
      el.appendChild(nextBtn(i === demos.length - 1 ? 'Now four practice trials' : 'Next', function () { demo(i + 1); }));
    }
    // practice trials (nothing recorded)
    var slot = rng.int(2);
    var P = [
      { kind: 'pair', t: { tw: 'pair', kind: 'kana', cue: { type: 'romaji', text: B2.romaji }, options: slot ? [B.ch, B2.ch] : [B2.ch, B.ch], answerIdx: slot ? 1 : 0, answer: B2.ch, item: B2, twinItem: B }, why: 'The sound “' + B2.romaji + '” is ' + B2.ch + '.' },
      { kind: 'osn', t: { tw: 'osn', kind: 'kana', label: B.ch, answer: 'new', lag: 0, item: B, refLabel: null }, why: 'It was New: ' + B.ch + ' has not appeared yet.' },
      { kind: 'osn', t: { tw: 'osn', kind: 'kana', label: B2.ch, answer: 'similar', lag: 0, item: B2, refLabel: B.ch }, why: 'It was Similar: ' + B2.ch + ' is easily mixed up with ' + B.ch + ', the item just before.' },
      { kind: 'osn', t: { tw: 'osn', kind: 'kana', label: B.ch, answer: 'old', lag: 1, item: B, refLabel: B.ch }, why: 'It was Old: ' + B.ch + ' is the very one from two items ago.' }
    ];
    function practice(i) {
      if (i >= P.length) { rule(); return; }
      var p = P[i], tag = 'Practice ' + (i + 1) + ' of 4 · this one does not count';
      var cap = p.kind === 'pair' ? 'Tap the right answer for the cue.' : 'Old, Similar or New? (' + (i === 1 ? 'the first item of a round is always New' : 'think back over the last few items') + ')';
      var head = frame(tag, cap);
      var body = h('div.ex-top'); body.appendChild(head); el.appendChild(body);
      el.setAttribute('data-prac-ans', String(p.kind === 'pair' ? p.t.answerIdx : ['old', 'similar', 'new'].indexOf(p.t.answer))); // test hook
      var tmpHost = Object.assign({}, host, { isDone: function () { return false; } });
      var draw = p.kind === 'pair' ? T.drawPair : T.drawOsn;
      // draw into a scratch container so the head stays on top
      var scratch = h('div');
      draw(Object.assign({}, p.t), scratch, tmpHost, function (res) {
        if (res.ctl && res.ctl.mark) { if (!res.correct && res.idx >= 0) res.ctl.mark(res.idx, 'wrong'); res.ctl.mark(p.kind === 'pair' ? p.t.answerIdx : ['old', 'similar', 'new'].indexOf(p.t.answer), 'right'); }
        var box = h('div.ex-prac-end', { role: 'status' }, h('p.ex-prac-verdict', res.correct ? '✓ That’s it. ' + p.why : res.idk ? 'Here it is. ' + p.why : 'Not that one. ' + p.why));
        var go = nextBtn(i === P.length - 1 ? 'Continue' : 'Next practice', function () { practice(i + 1); });
        box.appendChild(go); el.appendChild(box);
      });
      Array.prototype.slice.call(scratch.children).forEach(function (c) { (c.classList.contains('ex-top') ? body : el).appendChild(c); });
    }
    function rule() {
      var head = frame('Before your first scored answer', 'Mixed-up pairs are what Twins trains, so the answers sit close together on purpose.');
      var box = h('div.ex-prac-end');
      box.appendChild(h('p.ex-rule', (M.plain && M.plain.span && M.plain.span('twins') ? 'A round takes ' + M.plain.span('twins') + '. ' : '') + 'From here on answers count. Get most right and the pairs get harder to tell apart; after misses, Machi eases off, and it tells you each change and why. Pairs also appear inside your reviews.'));
      box.appendChild(nextBtn('Start', function () { U.mark('twins-intro'); el.classList.remove('is-prac'); el.removeAttribute('data-prac-ans'); onDone(); }));
      el.appendChild(box);
    }
    demo(0);
  }
  M.exTwins = M.exTwins || {};
  M.exTwins.intro = intro; M.exTwins._choose = choose;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
