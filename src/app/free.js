// Play (v1.1; CONTRACTS-3 §5; R6 §2 #5): the player picks what to play. One recommended row first (reviews that are
// due, else a full session) with the only filled button; then every exercise registered for Free play
// (M.plan.listFor), grouped by what it trains, with a plain name, one line, its length and the exercise's own name as a
// tag; then the Weekly Cup. An exercise that cannot run yet says why. The screen keeps its v1 name 'free' ('play' is
// an alias). v2.0 (CONTRACTS-5 §4 g2): a review row for every followed district with something ready to come back
// (Japanese reviews with nothing new; Word for word and the Shelf, their segments, which deal what is ready first), and
// no due count anywhere: the rows say what comes back, never how many. Fix round 1 (fp2-shelf, fp2-wfw, fp2-ret): every
// district is on Play, followed or not, always with a way in: a round when it has something to deal, else the Shelf's
// own page, else the honest reason; Word for word's entry lists its parts (Quick lines, Spot the original, Pieces) with
// where each stands. Fix round 2 (fp3-wfw): the districts the player follows come right after the recommended row, as
// "Your districts" (a district with something ready says so there and offers Review); every round started here (and
// from Today's district rows and Town's quarters, through M.app.round) lasts what its exercise lasts, as its row
// states, not the session's minutes; a district played before but not yet today opens with one line on what its
// round is.
(function (M) { 'use strict';
  function minLabel(ms) { var m = Math.max(1, Math.round(ms / 60000)); return 'about ' + m + ' min'; }
  // ---- a round outside a session (fix round 2) ----
  var TRACK_OF = { wfw: 'wfw', shelf: 'mat' };
  var INTRO = {
    wfw: 'You read or hear a line, then tell it back exactly, every word in its place.',
    shelf: 'Ideas from your own texts come back as short questions in new forms; a new part may come to read.'
  };
  // the exercise's own upper bound, capped by the session length (ms); the minutes a round started here runs for; the
  // length its row states (the exercise's span when it is shorter than a session)
  function roundMs(seg, set) { var d = M.plan && M.plan.segments && M.plan.segments[seg], T = set.minutes * 60000; return Math.min(T, (d && d.maxMs) || T); }
  function roundMinutes(seg, set) { return Math.max(1, Math.ceil(roundMs(seg, set) / 60000)); }
  function roundLen(seg, set) {
    var d = M.plan && M.plan.segments && M.plan.segments[seg], T = set.minutes * 60000, span = M.plain && M.plain.span ? M.plain.span(seg) : null;
    return d && d.maxMs && d.maxMs < T && span ? span : minLabel(roundMs(seg, set));
  }
  // round(seg, o): start a round of one exercise in Free play (o.minutes, o.len: a stated length, e.g. a 2-minute try;
  // o.part: Word for word's Quick lines). A district played before but not yet today first says what its round is.
  function round(seg, o) {
    o = o || {};
    var set = M.store.settings(), minutes = o.minutes || roundMinutes(seg, set), t = TRACK_OF[seg];
    var go = function () { M.app.runner.start(Object.assign({ mode: 'free', pick: seg, minutes: minutes }, o.part ? { part: o.part } : null)); };
    var now = Date.now(), tz = new Date().getTimezoneOffset(), last = null;
    try { last = t && M.track && M.track.lastPlayed ? M.track.lastPlayed(M.store.state, t) : null; } catch (e) { last = null; }
    // never played (its own first-time intro runs inside the round) or already played today: straight in
    if (!t || !INTRO[seg] || last == null || M.util.dayIndex(last, tz) === M.util.dayIndex(now, tz)) { go(); return; }
    var def = M.track.get(t), len = o.len || roundLen(seg, set), h = M.ui.h;
    M.ui.dialog({ title: (def && def.title) || seg, cls: 'round-intro', sheet: true, dismiss: true,
      body: function (b) { b.appendChild(h('p', INTRO[seg])); b.appendChild(h('p.label', len.charAt(0).toUpperCase() + len.slice(1) + '; the round ends when it is done.')); },
      actions: [{ label: 'Start', kind: 'primary', keep: true, onClick: function (close) { close(); go(); } }, { label: 'Not now' }] });
  }
  M.app.round = round;
  function card(o) {
    var h = M.ui.h;
    var b = M.ui.button(o.label || 'Play', o.onGo, { cls: 'small' + (o.primary ? ' primary' : ''), data: { pick: o.id }, aria: (o.label || 'Play') + ': ' + o.title });
    if (o.notYet) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    var li = h('li.free-card' + (o.notYet ? '.not-yet' : '') + (o.primary ? '.is-rec' : '') + (o.parts && o.parts.length ? '.has-parts' : ''), { data: { card: o.id } },
      h('div.free-t', h('b', o.title, o.tag ? h('span.free-tag', o.tag) : null), o.line ? h('span.muted', o.line) : null,
        o.state ? h('span.label.free-state', o.state) : null,
        h('span.label.free-len', o.notYet ? (o.why || 'Not yet: it opens as you meet more words, or when something to practise is due.') : o.len || '')), b);
    // v2: a district's parts with where each stands (Word for word: Quick lines, Spot the original, Pieces)
    if (o.parts && o.parts.length) li.appendChild(h('ul.free-parts', { 'aria-label': o.title + ': its parts' }, o.parts.map(function (p) {
      return h('li', { data: { part: p.id } }, h('div.free-part-t', h('b', p.name), h('span.muted', p.line)), p.go ? M.ui.button(p.label || 'Start', p.go, { cls: 'small quiet', data: { pick: o.id + ':' + p.id } }) : null);
    })));
    return li;
  }
  // ---- v2: the districts on Play (fix round 1) ----
  var SEG = { wfw: 'wfw', mat: 'shelf' };
  function shelfHasDocs(st) { var d = st && st.mat && st.mat.docs; return !!d && Object.keys(d).some(function (id) { return d[id] && !d[id].gone; }); }
  // Word for word's parts, read from its records without changing them
  function wfwParts(st, now, go) {
    var items = st.items || {}, w = st.profile && st.profile.wfw, DAY = 86400000, met = 0, earlier = 0, today = M.util && M.util.dayIndex ? M.util.dayIndex(now, new Date().getTimezoneOffset()) : 0;
    Object.keys(items).forEach(function (k) {
      if (k.slice(-3) !== '#vb' || (M.track && M.track.rowOf(k) !== 'wfw')) return;
      var r = items[k]; if (!r || typeof r.first !== 'number') return;
      met++; if (M.util && M.util.dayIndex && M.util.dayIndex(r.first, new Date().getTimezoneOffset()) < today) earlier++;
    });
    var Q = M.wfwQuick, qp = Q ? Q.params : { everyDays: 3 }, qb = w && w.quick && w.quick.blocks, last = qb && qb.length ? qb[qb.length - 1] : null, out = [];
    var qline = met < 4 ? 'A five-minute block of short lines, some coming back unannounced. It opens after your first 4 lines.'
      : last && now - last.at < qp.everyDays * DAY ? 'A five-minute block of short lines, some coming back unannounced. The next one comes in ' + Math.max(1, Math.ceil((last.at + qp.everyDays * DAY - now) / DAY)) + (Math.ceil((last.at + qp.everyDays * DAY - now) / DAY) > 1 ? ' days.' : ' day.')
        : 'A five-minute block of short lines, some coming back unannounced. Ready: it comes in a round soon.';
    var quickGo = met >= 4 && !(last && now - last.at < qp.everyDays * DAY) && M.plan && M.plan.parts ? function () { round('wfw', { part: 'quick', minutes: 5, len: 'about 5 minutes' }); } : null;
    out.push({ id: 'quick', name: 'Quick lines', line: qline, go: quickGo, label: 'Start Quick lines' });
    out.push({ id: 'spot', name: 'Spot the original', line: earlier ? 'Find the line you learned among close copies: it comes in your rounds.' : 'Find the line you learned among close copies. It comes in your rounds once you have lines from an earlier day.' });
    var ix = null; try { ix = M.wfw && M.wfw.index ? M.wfw.index(M.content) : null; } catch (e) { ix = null; }
    var pcs = ix && ix.pieces ? ix.pieces : [], pr = (w && w.pieces) || {}, cur = pcs.filter(function (pc) { return pr[pc.id] && !pr[pc.id].done; })[0], done = pcs.filter(function (pc) { return pr[pc.id] && pr[pc.id].done; }).length;
    var pline;
    if (cur) { var n = cur.lines.filter(function (l) { return items[l.id + '#vb']; }).length; pline = '\u201c' + cur.title + '\u201d' + (cur.by ? ' by ' + cur.by : '') + (n ? ': line ' + Math.min(cur.lines.length, n) + ' of ' + cur.lines.length + ', one new line a day in your rounds.' : ': its first line comes in a round soon, then one new line a day.'); }
    else if (met < ((M.wfwSeg && M.wfwSeg.params.pieceAfter) || 6)) pline = 'A poem or a speech learned line by line, ending in a recital. The first one starts after ' + ((M.wfwSeg && M.wfwSeg.params.pieceAfter) || 6) + ' lines.';
    else pline = done ? done + (done === 1 ? ' Piece' : ' Pieces') + ' known by heart. The next one starts in a round soon.' : 'A poem or a speech learned line by line: the first one starts in a round soon.';
    out.push({ id: 'pieces', name: 'Pieces', line: pline });
    return out;
  }
  // a district not in the player's sessions: a 2-minute round, as Districts' "Try a short round"
  // a first try: two minutes, or a whole first rehearsal of Word for word (three lines and their last call, about four)
  function tryLen(seg) { return seg === 'wfw' ? { minutes: 5, len: '4 minutes' } : { minutes: 2, len: '2 minutes' }; }
  function tryGo(seg) { return function () { round(seg, tryLen(seg)); }; }
  function playGo(seg) { return function () { round(seg); }; }
  // ready: { <track>: true } for the followed districts with something ready to come back (Today's helper)
  function districtRows(rows, byId, now, set, go, P, ready) {
    if (!M.track || !M.track.list || !M.plan || !M.plan.segments) return;
    var st = M.store.state, tz = new Date().getTimezoneOffset();
    M.track.list().forEach(function (t) {
      var seg = SEG[t.id];
      if (!seg || !M.plan.segments[seg]) return;
      var on = M.track.follows(st, t.id), rest = !on && !!M.track.block(st, t.id);
      var can = on ? !!(byId[seg] && byId[seg].ok !== false) : !!(M.plan.canRun && M.plan.canRun(st, M.content, now, tz, seg, 'free'));
      var plain = P[seg] || [t.title, t.blurb];
      var row = { id: seg, title: plain[0], tag: plain[0] !== t.title ? t.title : null, line: plain[1], role: 'district', len: roundLen(seg, set), track: t.id, on: on };
      if (!on) row.state = rest ? 'Resting. A round here does not change that.' : 'Not in your sessions yet.';
      // something ready to come back: this card is the district's review (it deals what is ready first)
      var rv = on && can && ready && ready[t.id];
      if (rv) row.state = t.id === 'mat' ? 'Ready now: ideas from your texts that are ready come first.' : 'Ready now: lines that are ready to tell back come first.';
      if (t.id === 'mat') {
        if (can) { row.onGo = on ? playGo(seg) : tryGo(seg); row.label = rv ? 'Review' : on ? 'Play' : 'Try a round'; if (!on) row.len = tryLen(seg).len; }
        else { row.onGo = function () { M.app.go('shelf'); }; row.label = 'Open the Shelf'; row.len = shelfHasDocs(st) ? 'Nothing to review right now: read a new part or add a text on the Shelf.' : 'Add a text, or start with a short one from the starter shelf.'; }
      } else {
        if (can) { row.onGo = on ? playGo(seg) : tryGo(seg); row.label = rv ? 'Review' : on ? 'Play' : 'Try a round'; if (!on) row.len = tryLen(seg).len; }
        else { row.notYet = true; row.why = 'Nothing ready right now: your lines come back on a later day.'; }
        try { row.parts = wfwParts(st, now, go); } catch (e) { if (M.errors) M.errors.add('play.wfwParts', e.message); }
      }
      rows[seg] = row;
    });
  }
  M.app.screens.free = {
    render: function (root) {
      var h = M.ui.h, page = h('div.page.free'), now = Date.now(), set = M.store.settings();
      var P = (M.plain && M.plain.play) || {}, G = (M.plain && M.plain.playGroups) || [];
      page.appendChild(h('header.page-head', h('h1', 'Play')));
      page.appendChild(h('p.muted', 'Pick what to play. Reviews that are due come first: recalling them now is what keeps them.'));
      var due = M.store.totals(now).due;
      var go = function (pick, mode) { return function () { M.app.runner.start({ mode: mode || 'free', pick: pick }); }; };
      // v2: what the other followed districts have ready (in words, from Today's helper)
      var dn = M.app.home && M.app.home.districtNext ? M.app.home.districtNext(M.store.state, now) : [];
      var ready = {}; dn.forEach(function (x) { if (x.ready) ready[x.id] = true; });
      var segs = M.plan && M.plan.listFor ? M.plan.listFor(M.store.state, M.content, now, new Date().getTimezoneOffset(), 'free') : (M.plan && M.plan.list ? M.plan.list('free') : []);
      var byId = {}; segs.forEach(function (s) { byId[s.id] = s; });
      var rows = {
        review: due > 0 ? { id: 'review', title: (P.review || [])[0] || 'Due reviews', line: 'Japanese words and kana that are ready for a recall now. Nothing new.', len: minLabel(set.minutes * 60000), onGo: go('review'), label: 'Recall them' } : null,
        guided: { id: 'guided', title: (P.guided || [])[0] || 'A full session', line: (P.guided || [])[1] || 'Reviews, new words and one memory module, as Guided plans it.', len: set.minutes + ' min', onGo: go(null, 'guided'), label: 'Start' }
      };
      segs.forEach(function (s) {
        // the same length the exercise's intro names (its plan bounds), or the session's minutes when it can run longer;
        // the round runs for that length (fix round 2: not the session's minutes)
        var plain = P[s.id];
        rows[s.id] = { id: s.id, title: plain ? plain[0] : s.title, tag: plain && plain[0] !== s.title ? s.title : null, line: plain ? plain[1] : s.blurb, len: roundLen(s.id, set), onGo: playGo(s.id), notYet: s.ok === false, role: s.role || null };
      });
      // v2: every district, followed or not, with a way in (replaces the segment rows of Word for word and the Shelf)
      districtRows(rows, byId, now, set, go, P, ready);
      // the recommended row: due reviews, else a full session (the only filled button)
      var rec = rows.review || rows.guided;
      rec.primary = true;
      var top = h('section.free-rec', { 'aria-label': 'Recommended now' }, h('h2.free-h', 'Recommended now'), h('ul.free-list', [card(rec)]));
      page.appendChild(top);
      var used = {}; used[rec.id] = 1;
      // fix round 2 (fp3-wfw: Word for word sat two screens down): the districts the player follows, in their order, right
      // after it; one with something ready says so and offers Review (Free play review for every district, CONTRACTS-5 §4)
      var mine = M.track && M.track.followed ? M.track.followed(M.store.state).map(function (t) { return SEG[t]; }).filter(function (seg) { return seg && rows[seg] && rows[seg].on; }) : [];
      if (mine.length) {
        mine.forEach(function (id) { used[id] = 1; });
        page.appendChild(h('section.free-group.free-mine', { data: { group: 'districts' }, 'aria-label': 'Your districts' }, h('h2.free-h', 'Your districts'), h('ul.free-list', mine.map(function (id) { return card(rows[id]); }))));
      }
      G.forEach(function (g) {
        var items = g[2].filter(function (id) { return rows[id] && !used[id]; });
        if (!items.length) return;
        items.forEach(function (id) { used[id] = 1; });
        // the districts not followed stay under "Other districts" (their own group name, so "districts" is the player's)
        page.appendChild(h('section.free-group', { data: { group: g[0] === 'districts' ? 'other-districts' : g[0] } }, h('h2.free-h', g[1]), h('ul.free-list', items.map(function (id) { return card(rows[id]); }))));
      });
      var more = Object.keys(rows).filter(function (id) { return rows[id] && !used[id]; });
      if (more.length) page.appendChild(h('section.free-group', { data: { group: 'more' } }, h('h2.free-h', 'More'), h('ul.free-list', more.map(function (id) { return card(rows[id]); }))));
      if (!segs.length) page.appendChild(h('p.label', 'More exercises appear here as Machi grows.'));
      // the Weekly Cup (its own card renders nothing before the first session)
      var cup = M.app.home.renderPanels(Object.assign(M.app.home.ctx(), { where: 'play' }), { only: ['cup'], label: 'Weekly Cup' });
      if (cup) page.appendChild(h('section.free-group.free-cup', { data: { group: 'cup' } }, h('h2.free-h', 'Weekly Cup'), cup));
      // the link on a line of its own: a 44 px target (review P2)
      page.appendChild(h('div.free-foot', h('p.label', 'Want Start to open this page every time? Choose Free play as your mode.'), M.app.link('settings', 'You › Training', 'tap-link')));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
