// Probe tutorials (two-minute start): on a probe's first run its instructions show what to do with a worked example
// and a few practice items that do not count (feedback on each), then the scoring rule; later runs get one line.
// M.pbTutor.cur describes the visible practice item (tests).
(function (M) { 'use strict';
  var D = function () { return M.pbDraw; };
  var Tu = M.pbTutor = M.pbTutor || {};
  function frame(host, tag, text) {
    var h = M.ui.h, el = host.el;
    M.ui.clear(el); el.classList.add('is-prac');
    var top = h('div.ex-top', h('p.label.pb-tag', tag), h('p.pb-inst', text));
    el.appendChild(top);
    return top;
  }
  function go(t, host, label, out) {
    var h = M.ui.h, b = D().btn(label || 'Start', function (ev) { Tu.cur = null; host.el.classList.remove('is-prac'); D().finish(t, host, out || {}, ev); }, 'primary big', { act: 'go', prac: 'continue' });
    host.el.appendChild(h('div.pb-go', b)); M.exu.focusSoon(b);
  }
  function nextBtn(host, label, fn) { var h = M.ui.h, b = D().btn(label, fn, 'primary big', { prac: 'continue' }); host.el.appendChild(h('div.pb-go', b)); M.exu.focusSoon(b); return b; }
  var RULE = 'From here on nothing is marked right or wrong: answer as well as you can and keep going.';

  Tu.n2 = {
    short: function (t) { return t.part === 'main' ? 'Read and listen: twelve words, three times each, a few seconds a card. They never come up in training.' : 'Type what each word means (or tap Don\u2019t know), then pick each meaning from four. Nothing is marked during the check.'; },
    full: function (t, host) {
      frame(host, 'Word keeper · how it works', 'You will see twelve Japanese words with their meanings, three times each, a few seconds per card. Just read and listen.');
      host.el.appendChild(M.ui.h('ul.pb-list', M.ui.h('li', 'They never come up in training.'), M.ui.h('li', 'Tomorrow: type what each word means, then pick it from four.'), M.ui.h('li', 'In a week: the same once more.')));
      go(t, host, 'Start the cards');
    }
  };

  Tu.m1 = {
    short: function (t) { return t.part === 't1' ? 'Each sign from yesterday: pick what it meant. Nothing is marked during the check.' : 'A card shows each new sign with its meaning; when a sign comes back, pick its meaning. About a minute and a half.'; },
    full: function (t, host) {
      var h = M.ui.h, rng = host.rng || M.rng.make('tut-m1'), g = M.glyphs.key(M.glyphs.make(rng)), opts = ['ribbon', 'pillow', 'ladder', 'button'], right = rng.int(4);
      var mean = opts[right];
      var top = frame(host, 'New script · how it works · 1 of 2', 'Signs from a script nobody uses, each with a meaning. First a card shows a sign and what it means:');
      top.appendChild(h('div.pb-card.pb-sign', D().glyph(g, { cls: 'pb-g-big' }), h('p.pb-mean', mean)));
      nextBtn(host, 'Next', function () {
        var top2 = frame(host, 'New script · how it works · 2 of 2', 'Later the sign comes back on its own: pick its meaning. A wrong pick shows the right one. Try it:');
        top2.appendChild(h('div.pb-card.pb-sign', D().glyph(g, { cls: 'pb-g-big' })));
        var ch = M.ui.choice({ options: opts, label: 'Meanings', onPick: function (j) {
          ch.lock(); ch.mark(right, 'right'); if (j !== right) ch.mark(j, 'wrong'); Tu.cur = null;
          host.el.appendChild(h('p.pb-verdict', { role: 'status' }, j === right ? '✓ Right. ' : 'That one was “' + mean + '”. ', 'The real signs repeat until they stick: about a minute and a half. Tomorrow a short check asks for them again.'));
          go(t, host, 'Start learning', { prac: [[0, j === right ? 1 : 0]] });
        } });
        host.el.appendChild(ch.el);
        host.el.setAttribute('data-prac-ans', String(right));
        Tu.cur = { answerIdx: right };
      });
    }
  };

  Tu.m2 = {
    short: function () { return 'Objects pass one at a time. Old: exactly one you saw. Similar: like one you saw, but changed. New: not seen before.'; },
    full: function (t, host) {
      var h = M.ui.h, rng = host.rng || M.rng.make('tut-m2'), A = M.lures.make(rng), A2 = M.lures.lure(A, 3, rng), Bn = M.lures.fresh(rng, [A, A2]);
      var demo = [
        [A, 'First you see an object. Nothing to compare yet, so it is New.', 2],
        [A, 'The very same object again, nothing changed: Old.', 0],
        [A2, 'Like the first one, but something changed (here more than one detail; often it is just one): Similar.', 1],
        [Bn, 'Nothing like anything before: New.', 2]];
      var names = ['Old', 'Similar', 'New'];
      function showDemo(i) {
        if (i >= demo.length) return practice();
        var top = frame(host, 'Lookalikes · how it works · ' + (i + 1) + ' of 4', demo[i][1]);
        top.appendChild(h('div.pb-card.pb-objbox', D().object(demo[i][0])));
        top.appendChild(h('p.pb-demo-ans', 'Answer: ', h('b', names[demo[i][2]])));
        nextBtn(host, i === demo.length - 1 ? 'Try six' : 'Next', function () { showDemo(i + 1); });
      }
      function practice() {
        var C = M.lures.make(rng), D2 = M.lures.fresh(rng, [A, A2, Bn, C]), C2 = M.lures.lure(C, 2, rng), E = M.lures.fresh(rng, [A, A2, Bn, C, D2, C2]);
        var seq = [[C, 2], [D2, 2], [C2, 1], [E, 2], [D2, 0], [M.lures.lure(E, 4, rng), 1]];
        var j = 0, prac = [];
        function item() {
          if (j >= seq.length) { frame(host, 'Lookalikes · ready', RULE + ' Sixty objects, about two minutes.'); go(t, host, 'Start', { prac: prac }); return; }
          var top = frame(host, 'Practice ' + (j + 1) + ' of 6 · does not count', 'Old, Similar or New?');
          top.appendChild(h('div.pb-card.pb-objbox', D().object(seq[j][0])));
          var row = h('div.pb-osn'); host.el.appendChild(row);
          host.el.setAttribute('data-prac-ans', String(seq[j][1])); Tu.cur = { ans: seq[j][1] };
          names.forEach(function (nm, i) {
            row.appendChild(D().btn(h('span', h('b', nm)), function () {
              Array.prototype.forEach.call(row.children, function (b) { b.disabled = true; });
              var ok = i === seq[j][1]; prac.push([j, ok ? 1 : 0]); Tu.cur = null;
              host.el.appendChild(h('p.pb-verdict', { role: 'status' }, ok ? '✓ ' + names[i] + '.' : 'It was ' + names[seq[j][1]] + '.'));
              j++; nextBtn(host, 'Next', item);
            }, 'pb-osn-b', { i: i }));
          });
        }
        item();
      }
      showDemo(0);
    }
  };

  Tu.f1 = {
    short: function () { return 'Two signs: Same or Different? Answer quickly and accurately. A second task joins halfway.'; },
    full: function (t, host) {
      var h = M.ui.h, rng = host.rng || M.rng.make('tut-f1'), prac = [], j = 0;
      var items = [], s0 = rng.int(2);
      for (var i = 0; i < 4; i++) { var a = M.glyphs.make(rng), same = (i + s0) % 2 === 0, b = same ? a : (M.glyphs.variant(a, rng, 1) || M.glyphs.make(rng)); items.push([M.glyphs.key(a), M.glyphs.key(b), M.glyphs.key(a) === M.glyphs.key(b) ? 0 : 1]); }
      function item() {
        if (j >= items.length) { frame(host, 'Sign watch · ready', RULE + ' First a block of pairs, then a second task joins.'); go(t, host, 'Start', { prac: prac }); return; }
        var top = frame(host, 'Practice ' + (j + 1) + ' of 4 · does not count', 'Are the two signs exactly the same? Differences can be one small line.');
        top.appendChild(h('div.pb-card.pb-pair', D().glyph(items[j][0], { cls: 'pb-g-pair' }), D().glyph(items[j][1], { cls: 'pb-g-pair' })));
        var row = h('div.pb-sd'); host.el.appendChild(row);
        host.el.setAttribute('data-prac-ans', String(items[j][2])); Tu.cur = { ans: items[j][2] };
        ['Same', 'Different'].forEach(function (nm, i) {
          row.appendChild(D().btn(nm, function () {
            Array.prototype.forEach.call(row.children, function (b) { b.disabled = true; });
            var ok = i === items[j][2]; prac.push([j, ok ? 1 : 0]); Tu.cur = null;
            host.el.appendChild(h('p.pb-verdict', { role: 'status' }, ok ? '✓ ' + nm + '.' : 'They were ' + (items[j][2] ? 'different' : 'the same') + '.'));
            j++; nextBtn(host, 'Next', item);
          }, 'pb-sd-b', { i: i }));
        });
      }
      item();
    }
  };

  Tu.f2 = {
    short: function () { return 'Four objects on a town map: look for five seconds, answer three quick odd-or-even numbers, then tap where each object was.'; },
    full: function (t, host) {
      var h = M.ui.h, rng = host.rng || M.rng.make('tut-f2');
      frame(host, 'Map spots · how it works', 'Objects sit on a town map for five seconds. Then the map hides for three quick odd-or-even numbers. Then tap the block where each object was. A practice map with two objects:');
      nextBtn(host, 'Practice map', function () {
        M.ui.clear(host.el);
        var objs = M.lures.distinct(rng, 2), cells = rng.shuffle(Array.from({ length: 25 }, function (_, i) { return i; })).slice(0, 2);
        var pt = { map: { objs: objs, cells: cells, ask: [1, 0], fill: [7 + 2 * rng.int(40)] }, mapIdx: 0, maps: 1, cols: 5, rows: 5, studyMs: 4000 };
        M.pbMap.run(pt, host, function (c) { Tu.cur = c; }, { practice: true, onEnd: function (ok, n) {
          host.el.appendChild(h('p.pb-verdict', { role: 'status' }, ok === n ? '✓ Both right. ' : ok + ' of ' + n + ' right: the map shows where they were. ', 'Close counts too: the check measures how far off each tap is.'));
          nextBtn(host, 'Next', function () { frame(host, 'Map spots · ready', RULE + ' Four maps of four objects.'); go(t, host, 'Start', { prac: [[0, ok]] }); });
        } });
      });
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
