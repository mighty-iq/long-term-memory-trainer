// Weekly Cup screens: the two small exercises of the fresh-words part ('cup-study': meet a word; 'cup-test': recall its
// meaning among four), the Home panel (play, the three-day recall, the result and the share text), and the results
// lines after a Cup run. The share text goes through the copy helper and never carries answers.
// v2.0: the panel is the week's challenge board: every challenge of the week's run in one list (the Japanese parts and,
// for a player who follows Word for word, its round), each with its result once played, one button to play them all.
(function (M) { 'use strict';
  function wordBlock(t) {
    var h = M.ui.h, w = t.item || {}, tier1 = t.tier === 1;
    return h('div.ex-top.cup-word',
      h('p.label', 'Weekly Cup · fresh word' + (t.of ? ' ' + t.n + ' of ' + t.of : '')),
      h('p.cup-jp', { lang: 'ja' }, w.lemma || w.kana || ''),
      w.lemma && w.kana && w.kana !== w.lemma ? h('p.cup-kana', { lang: 'ja' }, w.kana) : null,
      tier1 && w.romaji ? h('p.cup-rom', w.romaji) : null);
  }
  function playBtn(host, w) {
    if (!w || !w.audio || !host.audio.has(w.audio)) return null;
    var b = M.ui.button('▶ Play', function () { host.audio.play(w.audio); }, { cls: 'small quiet', aria: 'Play the word' });
    b.setAttribute('data-rt-ignore', '1');
    return b;
  }
  M.ex.register('cup-study', { title: 'Weekly Cup: fresh words', render: function (t, host) {
    var h = M.ui.h, w = t.item || {};
    host.el.appendChild(wordBlock(t));
    host.el.appendChild(h('p.cup-gloss', (w.gloss || []).slice(0, 2).join('; ')));
    var row = h('div.row.cup-row', playBtn(host, w), M.ui.button('Got it', function () { host.done({ correct: true }); }, { cls: 'primary big', data: { act: 'cup-next' } }));
    host.el.appendChild(row);
    if (w.audio && host.audio.has(w.audio)) host.audio.play(w.audio);
  } });
  M.ex.register('cup-test', { title: 'Weekly Cup: fresh words', render: function (t, host) {
    var h = M.ui.h;
    host.el.appendChild(wordBlock(t));
    host.el.appendChild(h('p.ex-ask', 'What does it mean?'));
    var ch = M.ui.choice({ options: t.options, label: 'Meaning', onPick: function (i, ev) { ch.lock(); host.done({ correct: i === t.answerIdx, ev: ev, given: t.options[i] }); },
      idk: true, onIdk: function (ev) { ch.lock(); host.done(M.ui.idkResult({ ev: ev })); } });
    host.el.appendChild(ch.el);
  } });

  function tz() { return new Date().getTimezoneOffset(); }
  // the Cup's groups by words known (M.cup.params.tiers: 50, 250, 750), in plain words
  var GROUP = { 1: 'under 50 words', 2: '50 to 250 words', 3: '250 to 750 words', 4: '750 words or more' };
  function shareBox(wk) {
    var h = M.ui.h, msg = h('p.label.msg', { role: 'status' });
    var b = M.ui.button('Copy my Cup card', function () {
      var text = M.cup.share(M.store.state, wk);
      M.save.copy(text).then(function (ok) {
        M.ui.clear(msg);
        if (ok) msg.appendChild(h('span', 'Copied. Paste it in the Chimera Discord: ')); else { msg.appendChild(h('span', 'Copying is blocked here; select the card below.')); msg.appendChild(h('textarea.pt-text', { rows: 5, readonly: true, 'aria-label': 'Cup card' }, text)); }
        if (ok) msg.appendChild(M.app.chimera.link('discord.gg/chmr'));
      });
    }, { cls: 'small', data: { act: 'cup-share' } });
    return h('div.cup-share', b, msg);
  }
  function resultLine(r) {
    var names = { twins: 'Twins', story: 'Story', words: 'Fresh words', wfw: 'Word for word', words3: 'three days on' }, bits = [];
    ['twins', 'story', 'words', 'wfw', 'words3'].forEach(function (p) { var x = r.parts[p]; if (x) bits.push(names[p] + ' ' + x.ok + '/' + x.n); });
    return bits.join(' · ');
  }
  // the board's rows: one per challenge of the run, in its order, with the result once played
  var PART = {
    twins: ['Twins round', 'Tell similar words apart. Partway, the kind of question changes.', 'twins'],
    story: ['A short story', 'Read it, then answer a few questions.', 'story'],
    'cup-words': ['Six fresh words', 'Learn them now. They come back three days later.', 'words'],
    wfw: ['Word for word', null, 'wfw']
  };
  function partLine(p) { return p.id === 'wfw' ? (p.fixed && p.fixed.n ? p.fixed.n : 5) + ' short lines, the same for everyone this week. Read each once, then tell it back.' : PART[p.id] ? PART[p.id][1] : ''; }
  function grid(x) {
    if (!x) return null;
    var sq = x.marks && x.marks.length === x.n ? x.marks.map(M.cup.square).join('') : '';
    return M.ui.h('span.cup-row-res', { 'aria-label': x.ok + ' of ' + x.n }, sq ? M.ui.h('span.cup-grid', { 'aria-hidden': 'true' }, sq) : null, M.ui.h('b.num', x.ok + '/' + x.n));
  }
  // full: each challenge with its line (Play); else the names only (Today keeps its cards short)
  function board(sp, r, full) {
    var h = M.ui.h;
    return h('ul.cup-board' + (full ? '' : '.is-compact'), sp.parts.map(function (p) {
      var d = PART[p.id] || [p.id, ''], x = r && r.parts ? r.parts[d[2]] : null;
      return h('li.cup-row' + (x ? '.is-done' : ''), { data: { part: p.id } }, h('div.cup-row-t', h('b', d[0]), full ? h('span.muted', partLine(p)) : null), grid(x));
    }));
  }
  M.app.home.panel('cup', { order: 15, render: function (el, ctx) {
    if (!M.cup || !M.content || !M.content.words) return;
    var h = M.ui.h, st = M.store.state, now = Date.now();
    if (!(st.sessions || []).length) return; // after the first session
    var due = M.cup.retestDue(st, now), sp = M.cup.spec(st, M.content, now), r = M.cup.record(st, sp.week);
    var start = function (cup) { return function () { M.app.runner.start({ mode: 'cup', cup: cup, minutes: 6 }); }; };
    if (due) {
      var cupR = M.cup.retestSpec(st, M.content, now); cupR.week = due; var rr = M.cup.record(st, due);
      cupR.tier = rr.tier; cupR.seed = 'cup/' + due + '/' + ((M.content.meta && M.content.meta.version) || '0') + '/' + rr.tier;
      el.appendChild(h('p', h('b', 'Weekly Cup, three days on. '), 'Recall the six fresh words from ' + due + ' without seeing them again first.'));
      el.appendChild(M.ui.button('Recall them', start(cupR), { cls: 'small primary', data: { act: 'cup-retest' } }));
      return;
    }
    if (!sp.parts.length) return;
    var jaOn = sp.parts.some(function (p) { return p.id === 'cup-words'; });
    if (!r || !r.playedAt) {
      var mins = Math.max(1, Math.round(sp.parts.reduce(function (a, p) { return a + (p.ms || 0); }, 0) / 60000));
      // a card: title, length, one-line promise, the week's challenges, one button (R6 §2 #20)
      el.appendChild(h('h3', 'Weekly Cup \u00b7 ' + sp.week, h('span.label', ' \u00b7 about ' + mins + ' min')));
      el.appendChild(h('p', jaOn ? 'The same set for everyone in your group this week (group ' + sp.tier + ', ' + GROUP[sp.tier] + '), in one go:' : 'The same set for everyone this week:'));
      el.appendChild(board(sp, null, !!(ctx && ctx.where === 'play')));
      // "Start", not "Play": next to the Play tab, "Play the Cup" was tapped for the tab and began the Cup unawares
      // (fix round 1: fp2-shelf, fp2-wfw, fp2-ret)
      el.appendChild(M.ui.button('Start the Cup', start(sp), { cls: 'small primary', data: { act: 'cup-play' } }));
      return;
    }
    el.appendChild(h('h3', 'Your Cup \u00b7 ' + sp.week));
    el.appendChild(board(sp, r, !!(ctx && ctx.where === 'play')));
    if (jaOn && !r.retestAt) el.appendChild(h('p.label', 'Your fresh words come back three days after you played.'));
    el.appendChild(shareBox(sp.week));
  } });
  // results after a Cup run: the stored result, the share button and the invite
  M.app.results.extras.push(function (sheet, r) {
    if (!r || r.mode !== 'cup' || !M.cup) return;
    var h = M.ui.h, wk = r.cupWeek, rec = wk ? M.cup.record(M.store.state, wk) : null;
    if (!rec) return;
    sheet.appendChild(h('div.cup-res', h('p', h('b', 'Weekly Cup ' + wk + ' \u00b7 group ' + rec.tier + ': '), resultLine(rec)), shareBox(wk),
      M.app.chimera.invite('Compare your Cup with the Chimera community on Discord')));
  });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
