// You → Districts (CONTRACTS-4 §2, v2.0; PLAN-v2 §2): one card per district (registered track: Japanese, Word for
// word practice, the Shelf …) with what it is, how far the player is, and one button to add it to the sessions, rest
// it or follow it again; a short round to try it where it has one. Following and resting are profile.tracks
// (M.track.setFollow), saved at once. The last district a player follows cannot be rested (a session needs one).
// M.app.districts.summary() is the You row's line.
(function (M) { 'use strict';
  var CSS = [
    '.districts .dist-intro { margin: 0 0 12px; color: var(--ink-2); }',
    '.dist-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }',
    '.dist-card { border: 1.5px solid var(--rule); border-radius: var(--r); padding: 14px; display: flex; flex-direction: column; gap: 8px; background: var(--paper); }',
    '.dist-card.is-on { border-color: var(--tide); }',
    '.dist-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }',
    '.dist-card h2 { margin: 0; font-family: var(--display); font-size: var(--s-sub); line-height: 1.2; }',
    '.dist-state { font-size: var(--s-label); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ink-3); }',
    '.dist-card.is-on .dist-state { color: var(--tide-ink); }',
    '.dist-card p { margin: 0; }',
    '.dist-blurb { color: var(--ink); }',
    '.dist-stats { color: var(--ink-2); font-size: 15px; }',
    '.dist-kept { display: flex; flex-direction: column; gap: 8px; }',
    '.dist-fields summary { display: flex; align-items: center; min-height: var(--tap); font-weight: 600; cursor: pointer; }',
    '.dist-acts { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.dist-acts .btn { min-height: var(--tap); }',
    '.dist-msg { min-height: 1.4em; margin: 12px 0 0; color: var(--ink-2); }',
    '.dist-share { margin: 14px 0 0; color: var(--ink-2); font-size: 15px; }',
    /* Today's first-run doors (src/app/home.js) */
    '.today-doors { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 8px; }',
    '.today-doors .btn.quiet { min-height: var(--tap); text-decoration: underline; text-underline-offset: 3px; }',
    '.today-doors .today-all { flex-basis: 100%; text-align: center; justify-content: center; text-decoration: none; color: var(--ink-3); }'
  ].join('\n');
  try { if (typeof document !== 'undefined' && document.head) { var st = document.createElement('style'); st.setAttribute('data-src', 'districts'); st.textContent = CSS; document.head.appendChild(st); } } catch (e) { /* no document: tests */ }

  var STATE = { on: 'In your sessions', rest: 'Resting', none: 'Not added' };
  function now() { return Date.now(); }
  function tzNow() { return new Date().getTimezoneOffset(); }
  // the cards in a fixed order: languages (Japanese first), then practice (Word for word), then material (the Shelf)
  var KIND = { language: 0, practice: 1, material: 2 };
  function tracks() {
    var l = M.track && M.track.list ? M.track.list() : [];
    return l.map(function (t, i) { return { t: t, k: t.id === 'ja' ? -1 : (KIND[t.kind] == null ? 3 : KIND[t.kind]), i: i }; })
      .sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (x) { return x.t; });
  }
  function stateOf(id) {
    var b = M.track.block(M.store.state, id);
    if (!b && id === 'ja') return 'on'; // a v1.1 save: Japanese followed
    return !b ? 'none' : b.active ? 'on' : 'rest';
  }
  // a short round of the district to try now: its own screen (def.route), or its district segment in Free play when that
  // has something to deal (an empty Shelf has not)
  function tryOf(t) {
    if (t.id === 'ja') return null;
    if (t.route && M.app.screens[t.route]) return { label: 'Open ' + t.title.replace(/^The /, 'the '), run: function () { M.app.go(t.route); } };
    var segs = M.plan && M.plan.segments ? Object.keys(M.plan.segments).sort().map(function (k) { return M.plan.segments[k]; }) : [];
    for (var i = 0; i < segs.length; i++) {
      var d = segs[i];
      if (d.role === 'district' && M.plan.trackOfSeg(d) === t.id && d.modes && d.modes.free > 0 && (!M.plan.canRun || M.plan.canRun(M.store.state, M.content, now(), tzNow(), d.id, 'free'))) {
        // Word for word has rounds of its own: a first rehearsal of about four minutes, then a whole one (M.app.round knows)
        var R = M.app.wfwRounds, w = d.id === 'wfw' && R ? (R.isNew(M.store.state) ? R.WFW.first : R.WFW.rehearsal) : null, o = w || { minutes: 2, len: '2 minutes' };
        return { label: w && w.part ? 'Rehearse now (' + w.len.replace('about ', '') + ')' : 'Try a short round (' + o.len.replace('about ', '') + ')',
          run: (function (id, o) { return function () { if (M.app.round) M.app.round(id, o); else M.app.runner.start({ mode: 'free', pick: id, minutes: o.minutes }); }; })(d.id, o) };
      }
    }
    return null;
  }
  function stats(id) {
    try {
      // Word for word counts lines known cold (its organic criterion, the Recital Hall's windows); the store's organic count
      // skips the verbatim facet by design
      var q = id === 'wfw' && M.town && M.town.quarters ? (M.town.quarters(M.store.state, M.content, now(), {}) || {}).wfw : null;
      if (q) return q.met ? q.met + (q.met === 1 ? ' line' : ' lines') + ' met · ' + q.lit + ' known cold' : 'Nothing met yet.';
      var d = M.storeSchema.derive(M.store.state, now(), { track: id, tz: tzNow() });
      if (!d.met) return 'Nothing met yet.';
      return d.met + ' met · ' + d.organic + ' come back by themselves';
    } catch (e) { return ''; }
  }
  // v2.1: what Word for word has kept: words told back on a later day, the longest line for each distance, the fields with
  // their windows (src/app/hall.js); nothing before the first line that came back overnight
  function kept() {
    var H = M.app.hall, st = M.store.state, h = M.ui.h, line = H && H.sentence(st);
    if (!line) return null;
    return h('div.dist-kept', h('p', line), H.bestsEl(st), h('details.dist-fields', h('summary', 'Your fields'), H.fieldsEl(st), M.app.screens.fields ? M.app.link('fields', 'Choose fields', 'tap-link') : null));
  }
  function follow(id, on) {
    M.track.setFollow(M.store.state, id, on, now());
    M.store.save('districts');
  }
  // the You row's line: the districts in the sessions, or what can be added
  function summary() {
    if (!M.track) return null;
    var fol = M.track.followed(M.store.state), names = fol.map(function (id) { return M.track.get(id).title; });
    var more = tracks().filter(function (t) { return fol.indexOf(t.id) < 0; }).length;
    return (names.length ? names.join(' · ') : 'None followed') + (more ? ' · add ' + (more === 1 ? 'one more' : more + ' more') : '');
  }

  function card(t, msg, redraw) {
    var h = M.ui.h, s = stateOf(t.id), fol = M.track.followed(M.store.state), only = s === 'on' && fol.length <= 1;
    var acts = h('div.dist-acts'), tr = s !== 'rest' ? tryOf(t) : null;
    var say = function (text) { msg.textContent = text; };
    if (s === 'none') acts.appendChild(M.ui.button('Add to my sessions', function () { follow(t.id, true); redraw(); say(t.title + ' takes a turn in your next session.'); }, { cls: 'small primary', data: { act: 'follow', track: t.id } }));
    else if (s === 'rest') acts.appendChild(M.ui.button('Follow again', function () { follow(t.id, true); redraw(); say(t.title + ' is back in your sessions. Everything you learned there is still here.'); }, { cls: 'small primary', data: { act: 'follow', track: t.id } }));
    else if (!only) acts.appendChild(M.ui.button('Rest', function () { follow(t.id, false); redraw(); say(t.title + ' is resting. Nothing is lost; follow it again any time.'); }, { cls: 'small', data: { act: 'rest', track: t.id } }));
    if (tr) acts.appendChild(M.ui.button(tr.label, tr.run, { cls: 'small', data: { act: 'try', track: t.id } }));
    return h('li.dist-card' + (s === 'on' ? '.is-on' : ''), { data: { track: t.id, state: s } },
      h('div.dist-top', h('h2', t.title), h('span.dist-state', STATE[s])),
      t.blurb ? h('p.dist-blurb', t.blurb) : null,
      s !== 'none' ? h('p.dist-stats', stats(t.id)) : null,
      t.id === 'wfw' && s !== 'none' ? kept() : null,
      only ? h('p.dist-stats', 'Your only district: add another one to rest this one.') : null,
      acts.childNodes.length ? acts : null);
  }

  M.app.districts = { summary: summary, follow: follow, stateOf: stateOf };
  M.app.screens.districts = {
    render: function (root) {
      var h = M.ui.h, page = h('div.page.districts'), set = M.store.settings();
      var tabs = M.app.tabs && M.app.tabs.visible && M.app.tabs.unlocked();
      page.appendChild(h('header.page-head', tabs ? (M.app.backLink ? M.app.backLink() : M.app.link('you', '← You', 'btn quiet small back')) : M.app.link('home', '← Today', 'btn quiet small back'), h('h1', 'Districts')));
      page.appendChild(h('p.dist-intro', 'Machi is a town of districts. Each one you follow takes a turn in your sessions, Japanese first. Resting a district pauses it; nothing is lost.'));
      var list = h('ul.dist-list'), msg = h('p.dist-msg', { role: 'status' });
      var share = h('p.dist-share');
      function redraw() {
        M.ui.clear(list);
        tracks().forEach(function (t) { list.appendChild(card(t, msg, redraw)); });
        var n = M.track.followed(M.store.state).length;
        share.textContent = n > 1 ? 'Your ' + set.minutes + '-minute sessions are shared between your ' + n + ' districts.' : 'Your sessions are ' + set.minutes + ' minutes; you can change that under Training.';
      }
      redraw();
      page.appendChild(list); page.appendChild(msg); page.appendChild(share);
      root.appendChild(page);
      return null;
    },
    onBack: function () { M.app.go(M.app.tabs && M.app.tabs.unlocked() ? (M.app.backTarget ? M.app.backTarget() : 'you') : 'home', null, { fromPop: true }); }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
