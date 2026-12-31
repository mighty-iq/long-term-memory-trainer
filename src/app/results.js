// Session results (≤ 30 s): the headline is delayed retention ("From yesterday: 9 of 11 came back today"), never
// practice accuracy (PLAN §5). v1.1 (CONTRACTS-3 §5; R6 §2 #14): g11's finale at the top, three headline numbers about
// memory, what changes after a stall, milestones, lines other owners add through M.app.results.extras.push(fn(sheet, r))
// (CONTRACTS-2 §6), the engine's lines under "See details", and one next step pinned in the lower band.
// v2.0 (CONTRACTS-5 §3): a session with Word for word or the Shelf gets M.measure.headline (comebacks across districts) and
// one line per district; a Japanese-only session keeps the v1.1 headline exactly.
(function (M) { 'use strict';
  var DAY = 86400000;
  function dayOf(t) { return Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY); }

  // "2 words, 1 line and 3 ideas came back by themselves for the first time" (a Piece known by heart counts as a Piece)
  function byDistrict(fg) {
    var bits = [], add = function (n, one, many) { if (n > 0) bits.push(n + ' ' + (n === 1 ? one : many)); };
    add(fg.ja.words + fg.ja.kana + fg.ja.other, 'word', 'words'); add(fg.wfw.lines, 'line', 'lines'); add(fg.wfw.pieces, 'Piece', 'Pieces'); add(fg.mat.ideas, 'idea', 'ideas');
    var many = fg.total > 1, list = bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1] : bits[0];
    return list + (many ? ' came back by themselves for the first time' : ' came back by itself for the first time');
  }
  // compute(run, engineSummary, totalsBefore, totalsAfter, { early, counted, rated, exCount })
  function compute(run, sum, t0, t1, o) {
    o = o || {};
    var st = M.store.state, eng = run.eng || [];
    var mine = (st.log || []).filter(function (e) { return e.id && eng.some(function (id) { return String(e.id).indexOf(id + '-') === 0; }); });
    var firsts = {}, today = dayOf(run.start), y = { n: 0, ok: 0 }, older = { n: 0, ok: 0 };
    mine.forEach(function (e) {
      if (e.fmt === 'study' || firsts[e.key]) return;
      firsts[e.key] = 1;
      var rec = st.items[e.key];
      if (!rec || typeof rec.first !== 'number' || rec.first >= run.start) return;
      var g = dayOf(rec.first) === today - 1 ? y : dayOf(rec.first) < today ? older : null;
      if (!g) return;
      g.n++; if (e.correct) g.ok++;
    });
    // the headline is delayed retention, never practice accuracy (PLAN §5); new organic memories come next to it
    // new things met: the finale's count (M.measure.metSince: one per item, first met since the session began), here
    // Japanese only like the two numbers beside it, named as the finale names them (g2, fix round 3)
    var ms = M.measure && M.measure.metSince && typeof run.start === 'number' ? M.measure.metSince(st, run.start) : null;
    var newN = ms ? (ms.by.ja || 0) : run.newN || 0, newWord = ms ? (newN === 1 ? 'word or kana' : 'words and kana') : (newN === 1 ? 'item' : 'items'), head, subs = [];
    // first times from the game's record of first comebacks (v11.got: item → when it first came back by itself; the
    // finale reads the same set), so an item that regains the status, or one lost elsewhere, does not change the count
    // (review S12); without that record, the net change as in v1
    var got = st.game && st.game.v11 && st.game.v11.got, start = typeof run.start === 'number' ? run.start : Infinity;
    var orgGain = got && typeof got === 'object' ? Object.keys(got).filter(function (id) { return typeof got[id] === 'number' && got[id] >= start; }).length
      : Math.max(0, (t1.organic || 0) - (t0.organic || 0));
    var secGain = Math.max(0, (t1.secured || 0) - (t0.secured || 0));
    if (y.n) head = 'Yesterday’s words: ' + y.ok + ' of ' + y.n + ' came back today';
    else if (older.n) head = 'Words from earlier sessions: ' + older.ok + ' of ' + older.n + ' came back today';
    else if (newN) head = newN + ' new ' + newWord + ' met. Tomorrow shows what stayed';
    else head = run.n ? 'Session saved' : 'No answers this time';
    // a Cup ended before its fresh words were all recalled is not stored and stays open to play this week (M.cup.complete)
    var cupDone = !(M.cup && M.cup.complete) || M.cup.complete(sum);
    // a Cup left before its first answer was never started (g2, fp2-shelf 076: players opened it unawares)
    if (run.mode === 'cup' && run.cup) head = !(run.n > 0) ? 'Weekly Cup not started: it stays open to play this week' : 'Weekly Cup ' + run.cup.week + (!cupDone ? ' not finished: it stays open to play this week' : run.cup.parts.some(function (p) { return p.phase === 'test3'; }) ? ': three days on' : ' played');
    if (y.n && older.n) subs.push('From earlier sessions: ' + older.ok + ' of ' + older.n);
    // first comebacks by district (g2's M.game.firsts): Japanese-only sessions keep the v1.1 words
    var fg = M.game && M.game.firsts && typeof run.start === 'number' ? M.game.firsts(st, run.start) : null;
    var firstsLine = fg && (fg.wfw.lines + fg.wfw.pieces + fg.mat.ideas) > 0 ? byDistrict(fg) : null;
    var firstsText = firstsLine || orgGain + (orgGain === 1 ? ' word came back by itself for the first time' : ' words came back by themselves for the first time');
    if (orgGain > 0 && (y.n || older.n)) subs.push(firstsText);
    var sub = subs.length ? subs.join(' · ') : null;
    // a session with other districts (Word for word, the Shelf): the headline counts every district's comebacks and each
    // district gets its own line (M.measure.headline; a Japanese-only session keeps the headline above exactly)
    var dh = null;
    if (M.measure && M.measure.headline && run.mode !== 'cup') {
      try { dh = M.measure.headline(st, Date.now(), { id: eng[0], eng: eng, start: run.start, tz: new Date(run.start || Date.now()).getTimezoneOffset() }); } catch (e) { if (M.errors) M.errors.add('measure.headline', e.message); dh = null; }
    }
    if (dh && dh.text) { head = dh.text; sub = orgGain > 0 ? firstsText : null; }
    var SK = { 'mean:word': 'Meaning', 'form:word': 'Saying it in Japanese', 'listen:word': 'Listening', 'read:word': 'Kanji reading', 'kana:h': 'Hiragana', 'kana:k': 'Katakana' };
    var events = ((sum && sum.events) || []).filter(function (e) { return e && e.reason; }).map(function (e) { return (SK[e.skill] || e.skill || 'Practice') + ': ' + (M.plain ? M.plain.change(e.reason) : e.reason); });
    var milestone = null;
    if (!t0.organic && t1.organic) milestone = 'Your first word that came back by itself';
    else if (t0.met < 50 && t1.met >= 50) milestone = '50 items met';
    var segs = ((sum && sum.segs) || []).filter(function (x) { return x && (x.n > 0 || (x.lines && x.lines.length)); })
      .map(function (x) { return { id: x.id, title: x.title || x.id, lines: (x.lines || []).slice(0, 3).map(function (l) { return M.plain ? M.plain.line(l) : l; }), n: x.n || 0, correct: x.correct || 0, role: x.role }; });
    // answers: the ones each part of the session counts (its own line says "N answers"), never study cards or check steps,
    // so the number agrees with the lines under it (fp2-shelf item 4)
    var answersShown = sum && typeof sum.n === 'number' ? sum.n + ((sum.segs || []).reduce(function (a, x) { return a + (x && x.n > 0 ? x.n : 0); }, 0)) : run.n || 0;
    return { head: head, sub: sub, answersShown: answersShown, securedTotal: t1.secured || 0, districts: dh ? dh.parts : null, jaRows: !dh || dh.parts.some(function (p) { return p.track === 'ja'; }), organic: orgGain, organicTotal: t1.organic || 0, secured: secGain, newN: newN, newWord: newWord, answers: run.n || 0,
      activeMs: run.activeMs || 0, events: events.slice(-4), early: !!o.early, counted: !!o.counted, milestone: milestone,
      segs: segs, mode: (sum && sum.mode) || run.mode || 'guided', run: { id: run.id, start: run.start, eng: (run.eng || []).slice() },
      plateau: (o.plateau || []).map(function (f) { return M.plateau ? M.plateau.text(f) : null; }).filter(Boolean),
      milestones: (o.milestones || []).slice(0, 4), cupWeek: run.cup ? run.cup.week : null,
      exs: Object.keys(o.exCount || {}).filter(function (k) { return !(o.rated || {})[k]; }) };
  }

  M.app.results = Object.assign(M.app.results || {}, { compute: compute });
  M.app.results.extras = M.app.results.extras || [];
  // The town card for the finale's share button (g11 shows it when given a function).
  function share() { if (M.app.townView) M.app.townView.shareCopy(M.app.townView.shareText(), null); }
  M.app.screens.results = {
    render: function (root, r) {
      var h = M.ui.h;
      if (!r || !r.head) { M.app.go('home'); return null; }
      var sheet = h('div.results');
      // the headline first, so it is in view without scrolling at every size (fp3-shelf: below the finale it sat behind
      // the pinned "Back to Today" on a 1366x768 screen)
      sheet.appendChild(h('p.label', r.early ? 'Session ended early' : 'Session complete'));
      sheet.appendChild(h('h1.res-head', r.head));
      if (r.sub) sheet.appendChild(h('p.muted', r.sub));
      var headEnd = sheet.lastChild;
      // then the session finale (g11): the town lighting up, the session's numbers, at most one card; results stay
      // usable without it, if it fails, or while it plays (it is skippable and capped by g11). Its own copy of the
      // district headline stays hidden here (the headline is right above it).
      if (r.counted && r.answers > 0 && r.mode !== 'cup' && M.juice && typeof M.juice.finale === 'function') {
        var fin = h('section.res-finale', { 'aria-label': 'Session finale' });
        sheet.appendChild(fin);
        try {
          var p = M.juice.finale(fin, { sids: (r.run && r.run.eng) || [], start: r.run && r.run.start, end: Date.now(), mode: r.mode, early: r.early, counted: r.counted, share: share });
          if (p && typeof p.then === 'function') p.then(null, function (e) { if (M.errors) M.errors.add('juice.finale', e && e.message ? e.message : String(e)); });
        } catch (e) { if (M.errors) M.errors.add('juice.finale', e.message); }
      }
      if (r.early && r.answers > 0) sheet.appendChild(h('p.muted.res-early', 'Every answer up to here is saved.'));
      // a memory check that was not finished does not count: say so where it can be seen (R6 §2 #14)
      var unfinished = (r.segs || []).some(function (x) { return /^probe-/.test(x.id) && x.lines.some(function (l) { return /^No check was finished/.test(l); }); });
      if (unfinished) sheet.appendChild(h('p.muted.res-check', { data: { check: 'unfinished' } }, 'The memory check was not finished, so it does not count this time; it comes back another day.'));
      // what this session did in each district (sessions with Word for word or the Shelf)
      if (r.districts && r.districts.length) {
        sheet.appendChild(h('ul.res-districts', r.districts.map(function (d) { return h('li', { data: { track: d.track } }, h('b', d.title), h('span.muted', ' \u00b7 ' + d.text)); })));
      }
      // three headline numbers, all about memory (never practice accuracy); they count Japanese, so a session without it
      // shows the district lines above instead
      if (r.mode !== 'cup' && r.jaRows !== false) {
        sheet.appendChild(h('dl.res-three',
          h('div', h('dt', 'new'), h('dd.num', String(r.newN)), h('span.res-help', (r.newWord || (r.newN === 1 ? 'item' : 'items')) + ' met')),
          // a session that newly kept nothing shows the total kept, like the column beside it (fp2-ret: "0 kept" read as lost)
          h('div', h('dt', 'kept'), h('dd.num', String(r.secured > 0 ? r.secured : r.securedTotal || 0)), h('span.res-help', r.secured > 0 ? 'now kept for 3+ days' : (r.securedTotal || 0) > 0 ? 'kept for 3+ days in all' : 'kept once recalled on 3 later days')),
          h('div', { data: { k: 'organic' } }, h('dt', 'by themselves'), h('dd.num', String(r.organic > 0 ? r.organic : r.organicTotal)),
            h('span.res-help', r.organic > 0 ? 'came back by themselves for the first time' : r.organicTotal > 0 ? 'come back by themselves in all' : 'come after a week or more'))));
      }
      // what Machi changed after a stall is never hidden (plateau-breaking)
      if (r.plateau && r.plateau.length) {
        sheet.appendChild(h('div.res-plateau', h('h2.res-sub', 'What changes next time'), h('ul.res-events', r.plateau.map(function (e) { return h('li', e); })),
          M.app.chimera.invite('Curious what others changed at this point? Talk it over with the Chimera community on Discord')));
      }
      // milestones (first 100 secured, first building rooted, first long-gap recall, personal bests, new districts): the big
      // ones carry the Chimera invite, once per sheet
      var miles = (r.milestone ? [{ text: r.milestone + '.', invite: true }] : []).concat(r.milestones || []);
      if (miles.length) {
        var box = h('div.res-mile', miles.map(function (m) { return h('p', { data: { mile: m.id || 'organic' } }, h('b', m.text)); }));
        if (miles.some(function (m) { return m.invite; })) box.appendChild(M.app.chimera.invite('Share it with the Chimera community on Discord'));
        sheet.appendChild(box);
      }
      if (M.app.playtest.on()) {
        M.app.playtest.saveDb();
        var row = h('div.pt-res', h('p.label', 'Playtest'));
        r.exs.forEach(function (ex) {
          var d = M.ex.get(ex);
          var b = M.ui.button('Rate ' + (d ? d.title : ex), function () { M.app.playtest.rate(ex, d ? d.title : ex, function (x) { if (x) b.disabled = true; }); }, { cls: 'small' });
          row.appendChild(b);
        });
        row.appendChild(M.app.playtest.button());
        sheet.appendChild(row);
      }
      M.app.results.extras.forEach(function (fn) {
        try { fn(sheet, r); } catch (e) { if (M.errors) M.errors.add('results.extra', e.message); }
      });
      // v2.1: after a Word for word round its own lines come first, then a new best with its card (src/app/hall.js)
      if (M.app.hall) { try { sheet.classList.toggle('is-wfw', M.app.hall.arrange(sheet, headEnd, r)); } catch (e) { if (M.errors) M.errors.add('results.wfw', e.message); } }
      // the engine's lines, one tap away: what ran, what changed, the counts
      var det = h('div.res-det');
      det.appendChild(h('dl.res-facts', h('div', h('dt', 'Answers'), h('dd.num', String(r.answersShown != null ? r.answersShown : r.answers))), h('div', h('dt', 'Active time'), h('dd.num', M.ui.fmtMs(r.activeMs)))));
      if (r.segs && r.segs.length) {
        det.appendChild(h('h3.res-sub', 'Also in this session'));
        det.appendChild(h('ul.res-segs', r.segs.map(function (x) {
          return h('li', { data: { seg: x.id } }, h('b', x.title), x.lines.length ? h('span.muted', ' \u00b7 ' + x.lines.join(' \u00b7 ')) : null);
        })));
      }
      if (r.events.length) {
        det.appendChild(h('h3.res-sub', 'What changed'));
        det.appendChild(h('ul.res-events', r.events.map(function (e) { return h('li', e); })));
      }
      sheet.appendChild(h('details.res-more', h('summary', 'See details'), det));
      // the next step, pinned in the lower band
      var back = M.app.link('home', 'Back to Today', 'btn primary big res-back');
      sheet.appendChild(h('div.res-next', back));
      root.appendChild(sheet);
      setTimeout(function () { M.ui.focus(back); }, 0);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
