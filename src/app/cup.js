// Weekly Cup screens: the two small exercises of the fresh-words part ('cup-study': meet a word; 'cup-test': recall its
// meaning among four), the Home panel (play, the three-day recall, the result and the share text), and the results
// lines after a Cup run. The share text goes through the copy helper and never carries answers.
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
    var names = { twins: 'Twins', story: 'Story', words: 'Fresh words', words3: 'three days on' }, bits = [];
    ['twins', 'story', 'words', 'words3'].forEach(function (p) { var x = r.parts[p]; if (x) bits.push(names[p] + ' ' + x.ok + '/' + x.n); });
    return bits.join(' · ');
  }
  M.app.home.panel('cup', { order: 15, render: function (el) {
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
    if (!r || !r.playedAt) {
      var twin = sp.parts.some(function (p) { return p.id === 'twins'; }), story = sp.parts.some(function (p) { return p.id === 'story'; });
      var mins = Math.max(1, Math.round(sp.parts.reduce(function (a, p) { return a + (p.ms || 0); }, 0) / 60000));
      var what = [twin ? 'a Twins round' : null, story ? 'a short story with a few questions' : null, 'six fresh words'].filter(Boolean);
      var list = what.length > 1 ? what.slice(0, -1).join(', ') + ' and ' + what[what.length - 1] : what[0];
      // a card: title, length, one-line promise, one button (R6 §2 #20)
      el.appendChild(h('h3', 'Weekly Cup \u00b7 group ' + sp.tier, h('span.label', ' \u00b7 about ' + mins + ' min')));
      el.appendChild(h('p', 'The same set for everyone in your group this week (' + GROUP[sp.tier] + '): ' + list + '. The words come back three days later.' + (twin ? ' In the Twins round the kind of question changes partway.' : '')));
      el.appendChild(M.ui.button('Play the Cup', start(sp), { cls: 'small primary', data: { act: 'cup-play' } }));
      return;
    }
    el.appendChild(h('p', h('b', 'Your Cup ' + sp.week + ': '), resultLine(r) + (r.retestAt ? '.' : '. Your fresh words come back three days after you played.')));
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
