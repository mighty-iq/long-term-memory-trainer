// The companion (v1.1; CONTRACTS-3 §3; R7 mechanic 9, P11): Yuki, from the first story series, drawn flat in 2D with six
// expressions (2D agents with faces raised self-efficacy and interest, R7 C1–C2). She appears at block wraps and the
// session finale with at most one short line per block, in Japanese with its English gloss. She never appears in
// reminders (there are none), never mentions a miss, an "I don't know" or time away, and never sounds sad.
// Lines are listed in the g11 notes for a native-level review.
(function (M) { 'use strict';
  var HUE = 32;
  // id → [Japanese, gloss, mood]
  var LINES = {
    great: ['すごい！', 'Amazing!', 'wow'],
    kept: ['よく覚えてたね！', 'You remembered that well!', 'grin'],
    itself: ['自然に出てきたね！', 'It came to you by itself!', 'wow'],
    apart: ['ちゃんと見分けたね！', 'You told them apart!', 'wink'],
    nice: ['いいね！', 'Nice!', 'smile'],
    onward: ['その調子！', 'Keep it up!', 'grin'],
    done: ['やったね！', 'You did it!', 'grin'],
    level: ['レベルアップ！', 'Level up!', 'wow'],
    card: ['新しいカードだよ！', 'A new card!', 'smile'],
    rest: ['ひと休みしよう', 'Let’s take a breather.', 'calm'],
    bye: ['おつかれさま！', 'Good work today!', 'smile'],
    sofar: ['ここまでおつかれさま！', 'Thanks for practising this far!', 'smile'],
    next: ['また今度ね！', 'See you next time!', 'wink'],
    hello: ['よろしくね！', 'Nice to meet you!', 'smile']
  };
  var MOODS = ['smile', 'grin', 'wow', 'think', 'wink', 'calm'];

  function face(sv, g, mood) {
    var ink = 'cp-ink';
    var eye = function (x) { return sv('ellipse', { cx: x, cy: 34, rx: 2.1, ry: 2.6, class: ink }); };
    var arcUp = function (x) { return sv('path', { d: 'M' + (x - 3) + ' 35 Q' + x + ' 31 ' + (x + 3) + ' 35', class: 'cp-line' }); };
    var arcDown = function (x) { return sv('path', { d: 'M' + (x - 3) + ' 33 Q' + x + ' 36 ' + (x + 3) + ' 33', class: 'cp-line' }); };
    if (mood === 'grin') { g.appendChild(arcUp(25)); g.appendChild(arcUp(39)); g.appendChild(sv('path', { d: 'M26 42 Q32 49 38 42 Z', class: 'cp-mouth' })); }
    else if (mood === 'wow') {
      [25, 39].forEach(function (x) { g.appendChild(sv('ellipse', { cx: x, cy: 34, rx: 2.8, ry: 3.4, class: ink })); g.appendChild(sv('circle', { cx: x + 0.9, cy: 33, r: 0.9, class: 'cp-shine' })); });
      g.appendChild(sv('ellipse', { cx: 32, cy: 44, rx: 2.4, ry: 2.8, class: 'cp-mouth' }));
    } else if (mood === 'think') {
      g.appendChild(sv('ellipse', { cx: 26.5, cy: 34, rx: 2, ry: 2.5, class: ink })); g.appendChild(sv('ellipse', { cx: 40.5, cy: 34, rx: 2, ry: 2.5, class: ink }));
      g.appendChild(sv('path', { d: 'M36 28 Q39.5 26 43 27.5', class: 'cp-line' })); g.appendChild(sv('path', { d: 'M29 44 H35', class: 'cp-line' }));
    } else if (mood === 'wink') { g.appendChild(eye(25)); g.appendChild(arcUp(39)); g.appendChild(sv('path', { d: 'M27 42 Q32 46.5 37 42', class: 'cp-line' })); }
    else if (mood === 'calm') { g.appendChild(arcDown(25)); g.appendChild(arcDown(39)); g.appendChild(sv('path', { d: 'M28.5 43 Q32 45.5 35.5 43', class: 'cp-line' })); }
    else { g.appendChild(eye(25)); g.appendChild(eye(39)); g.appendChild(sv('path', { d: 'M27 42 Q32 46.5 37 42', class: 'cp-line' })); }
    if (mood !== 'think') { g.appendChild(sv('ellipse', { cx: 21, cy: 40, rx: 2.6, ry: 1.5, class: 'cp-cheek' })); g.appendChild(sv('ellipse', { cx: 43, cy: 40, rx: 2.6, ry: 1.5, class: 'cp-cheek' })); }
  }
  // figure(mood) → <svg> (64 × 64): head, short hair with a fringe, an amber hair clip, a scarf.
  function figure(mood) {
    var sv = M.ui.svg;
    mood = MOODS.indexOf(mood) >= 0 ? mood : 'smile';
    var root = sv('svg', { viewBox: '0 0 64 64', class: 'cp-fig', 'aria-hidden': 'true', style: { '--cp-hue': String(HUE) } });
    root.appendChild(sv('path', { d: 'M14 64 Q16 52 32 51 Q48 52 50 64 Z', class: 'cp-coat' }));
    root.appendChild(sv('path', { d: 'M20 53 Q32 59 44 53 L43 57 Q32 62 21 57 Z', class: 'cp-scarf' }));
    root.appendChild(sv('path', { d: 'M12 34 Q11 12 32 11 Q53 12 52 34 L52 44 Q47 40 46 30 L18 30 Q17 40 12 44 Z', class: 'cp-hair' }));
    root.appendChild(sv('ellipse', { cx: 32, cy: 36, rx: 17, ry: 16, class: 'cp-skin' }));
    root.appendChild(sv('path', { d: 'M15 31 Q17 16 32 16 Q47 16 49 31 Q44 24 37 25 Q35 21 31 25 Q22 23 15 31 Z', class: 'cp-hair' }));
    root.appendChild(sv('rect', { x: 41, y: 19, width: 8, height: 3.2, rx: 1.6, transform: 'rotate(-20 45 20.6)', class: 'cp-clip' }));
    var g = sv('g', { class: 'cp-face' });
    face(sv, g, mood);
    root.appendChild(g);
    return root;
  }
  // el(lineId | null, opts) → <div.cp> with the figure and, when a line is given, a speech bubble (Japanese + gloss).
  function el(lineId, o) {
    o = o || {};
    var h = M.ui.h, L = lineId && LINES[lineId] ? LINES[lineId] : null, mood = o.mood || (L ? L[2] : 'smile');
    var box = h('div.cp' + (o.small ? '.cp-small' : ''), { data: { mood: mood, line: lineId || '' } }, figure(mood));
    if (L) box.appendChild(h('p.cp-say', h('span.cp-ja', { lang: 'ja' }, L[0]), h('span.cp-gloss', L[1])));
    return box;
  }
  // The line for a block or a finale: the biggest memory event wins; null keeps her quiet (at most one line per block).
  function pick(ev) {
    ev = ev || {};
    if (ev.level) return 'level';
    if (ev.organic) return 'itself';
    if (ev.t3) return 'great';
    if (ev.t2) return 'kept';
    if (ev.pairs) return 'apart';
    if (ev.card) return 'card';
    if (ev.finale) return ev.early ? 'sofar' : 'bye';
    if (ev.first) return 'hello';
    if (ev.right >= 3) return ev.n % 2 ? 'nice' : 'onward';
    return null;
  }
  M.ui = M.ui || {};
  M.ui.companion = { LINES: LINES, MOODS: MOODS, figure: figure, el: el, pick: pick, name: 'Yuki', jp: 'ユキ' };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
