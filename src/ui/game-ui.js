// Game components for the shell (CONTRACTS-3 §5; s11 composes the screens): the level chip, the quest card (Today) and
// board (Town), the memory-card grid, the town-look picker; and the sync that keeps state.game.v11 current after a load,
// a merge or an import (points, levels and card lists are always derived; M.game.sync only fills durable records).
// Every component renders into the element it is given (clearing it first) and returns its root.
(function (M) { 'use strict';
  var dirty = true;
  function st() { return M.store && M.store.state; }
  function err(where, e) { if (M.errors) M.errors.add(where, e && e.message ? e.message : String(e)); }
  function running() { try { var e = M.app && M.app.runner && M.app.runner.engine && M.app.runner.engine(); return e && e.id ? e.id : null; } catch (x) { return null; } }
  function inSession() { try { return !!(M.app && M.app.runner && M.app.runner.running && M.app.runner.running()); } catch (x) { return false; } }
  // The state, synced once after each load or merge (never during a session: the finale syncs at its end).
  function ensure() {
    var s = st();
    if (!s || !M.game) return s || null;
    if (dirty && !inSession()) {
      dirty = false;
      try {
        var now = Date.now(), r = M.game.sync(s, now, { tz: new Date().getTimezoneOffset() });
        var q = M.game.quests.check(s, M.content, now), f = M.game.quests.fill(s, M.content, now);
        if ((r.changed || q.length || f.length) && M.store.mode === 'local') M.store.save('game');
      } catch (e) { err('game.sync', e); }
    }
    return s;
  }
  if (M.store && typeof M.store.on === 'function') M.store.on('change', function () { dirty = true; });
  function put(el, node) { if (el) { M.ui.clear(el); el.appendChild(node); } return node; }
  function go(route) { try { if (M.app && M.app.go) M.app.go(route); } catch (e) { err('game.go', e); } }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // ---------- level ----------
  function chip(el) {
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var t = M.game.totals(s, { running: running() }), nu = M.game.nextUnlock(t.level), pct = t.need ? Math.max(0, Math.min(1, t.into / t.need)) : 0;
    var c = h('div.lv-chip', { role: 'img', 'aria-label': 'Level ' + t.level + ', ' + t.points + ' points; ' + (t.need - t.into) + ' more to level ' + (t.level + 1) + (nu ? '; ' + nu.name + ' at level ' + nu.level : '') },
      h('span.lv-chip-l', 'Level ' + t.level), h('span.lv-chip-bar', h('span.lv-chip-fill', { style: { '--p': String(pct) } })), h('span.lv-chip-n', t.points + ' points'));
    return put(el, c);
  }
  // The town look: every unlocked lantern colour, sky and roof; locked ones show their level.
  function looks(el, o) {
    o = o || {};
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var t = M.game.totals(s), cur = M.game.look(s, t.level), box = h('div.looks');
    var NAMES = { lantern: 'Lanterns', sky: 'Sky', roof: 'Roofs' };
    Object.keys(M.game.LOOKS).forEach(function (kind) {
      var fs = h('fieldset.look-set', h('legend', NAMES[kind] || kind));
      M.game.LOOKS[kind].forEach(function (x) {
        var locked = x.level > t.level, id = 'look-' + kind + '-' + x.id;
        var inp = h('input', { type: 'radio', name: 'look-' + kind, id: id, value: x.id, checked: cur[kind] === x.id, disabled: locked });
        inp.addEventListener('change', function () {
          if (M.game.setLook(s, kind, x.id, t.level, Date.now())) { M.store.save('look'); if (o.onChange) o.onChange(kind, x.id); }
        });
        fs.appendChild(h('label.look-opt' + (locked ? '.look-locked' : ''), { for: id }, inp, h('span', x.name), locked ? h('span.look-lv', 'Level ' + x.level) : null));
      });
      box.appendChild(fs);
    });
    return put(el, box);
  }

  // ---------- quests ----------
  function bar(have, target) {
    var h = M.ui.h, pct = target ? Math.max(0, Math.min(1, have / target)) : 0;
    return h('div.q-bar', { role: 'img', 'aria-label': have + ' of ' + target + ' done' }, h('span.q-fill', { style: { '--p': String(pct) } }), h('span.q-n', have + ' / ' + target));
  }
  function questCard(el, o) {
    o = o || {};
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var list = M.game.quests.list(s).slice().sort(function (a, b) { return b.pct - a.pct; }), q = list[0];
    var c = h('div.gcard.qcard', h('h3.gcard-h', 'Quest'));
    if (!q) c.appendChild(h('p.muted', 'Quests open as your words start coming back after a gap.'));
    else { c.appendChild(h('p.q-text', q.text)); c.appendChild(bar(q.have, q.target)); }
    if (o.link !== false) c.appendChild(M.ui.button(list.length > 1 ? 'All ' + list.length + ' quests' : 'Quest board', function () { go('town'); }, { cls: 'quiet small' }));
    return put(el, c);
  }
  function board(el) {
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var list = M.game.quests.list(s), box = h('div.qboard');
    box.appendChild(h('p.qboard-intro.muted', 'Pick what to chase: swap any quest for another, at any time. Quests never run out.'));
    for (var i = 0; i < M.game.params.slots; i++) {
      var q = list[i];
      if (!q) { box.appendChild(h('div.qslot.qslot-empty', h('p.muted', 'A new quest appears as you learn.'))); continue; }
      (function (q) {
        box.appendChild(h('div.qslot', { data: { kind: q.kind, id: q.id } }, h('p.q-text', q.text), bar(q.have, q.target), h('p.q-why.muted', q.why),
          M.ui.button('Swap', function () { try { M.game.quests.swap(s, M.content, q.id, Date.now()); M.store.save('quest'); board(el); } catch (e) { err('quest.swap', e); } }, { cls: 'quiet small', aria: 'Swap this quest: ' + q.text })));
      })(q);
    }
    var n = M.game.quests.doneCount(s);
    if (n) box.appendChild(h('p.qboard-done.muted', plural(n, 'quest', 'quests') + ' done: each one strings a lantern over your street.'));
    return put(el, box);
  }

  // ---------- memory cards ----------
  function grid(el, o) {
    o = o || {};
    var s = ensure(), h = M.ui.h;
    if (!s || !M.game) return null;
    var list = M.game.cards.list(s, M.content), box = h('div.mcards');
    box.appendChild(h('p.mcards-intro', h('b', plural(list.length, 'memory card', 'memory cards')), ' · one for each word that comes back by itself. A word that comes back after 60 days or more gets a rare finish.'));
    if (!list.length) box.appendChild(h('p.muted.mcards-empty', 'Your first card comes when a word comes back by itself, usually after about two weeks of practice.'));
    var g = h('div.mcards-grid'), fresh = [];
    list.slice(0, o.max || 600).forEach(function (c) {
      var node = M.juice && M.juice.cardEl ? M.juice.cardEl(c, false) : h('div.mcard', c.jp);
      if (!c.revealed) { node.appendChild(h('span.mcard-new', 'New')); fresh.push(c.id); }
      g.appendChild(node);
    });
    box.appendChild(g);
    if (fresh.length) { try { M.game.cards.markRevealed(s, fresh, Date.now()); M.store.save('cards'); } catch (e) { err('cards.mark', e); } }
    return put(el, box);
  }

  // ---------- the celebration experiment (src/engine/experiments.js 'wx') on You › Your experiments and at results ----------
  function tz() { return new Date().getTimezoneOffset(); }
  function wxBox(st) {
    var h = M.ui.h, L = M.experiments.LABELS.wx;
    return h('div.xp-result', { data: { xp: 'wx' } }, h('p', h('b', L.name + ': '), M.experiments.text('wx', st)),
      M.app && M.app.chimera && M.app.chimera.invite ? M.app.chimera.invite('Compare your result with others in the Chimera community on Discord') : null);
  }
  function wxReveal() { var st = M.experiments.reveal(M.store.state, 'wx', Date.now(), tz()); if (st) M.store.save('xp-reveal'); return st; }
  function wxPanel(page) {
    if (!M.experiments || !M.experiments.LABELS || M.store.settings().experiments === false) return;
    var h = M.ui.h, st = M.experiments.status(M.store.state, Date.now(), tz()).wx, L = M.experiments.LABELS.wx;
    if (!st || st.phase === 'off') return;
    var box = h('div.xp-wx', { data: { phase: st.phase } });
    if (st.phase === 'revealed') box.appendChild(wxBox(st));
    else if (st.phase === 'ready') {
      box.appendChild(h('p', h('b', 'An experiment result is ready. '), L.ready));
      box.appendChild(M.ui.button('Show my result', function () { var r = wxReveal(); M.ui.clear(box); if (r) box.appendChild(wxBox(r)); }, { cls: 'small primary', data: { act: 'xp-wx' } }));
    } else {
      var a = st.arms, need = st.need || M.experiments.params.wxBlocks, cw = a.wrap.cut | 0, cp = a.pause.cut | 0;
      // review R2: blocks cut short are checked both ways, and their count per arm is on screen
      var cut = cw + cp ? ' You cut short ' + plural(cw, 'celebration', 'celebrations') + ' and ' + plural(cp, 'pause', 'pauses') + ' so far.' : '';
      box.appendChild(h('p', h('b', L.name + ' is running. '), L.running + ' So far ' + plural(a.wrap.n, 'block', 'blocks') + ' after a celebration and ' + a.pause.n + ' after a pause ran to their end and have a result; it shows once each side has ' + need + '.' + cut + ' Machi checks the result with and without blocks cut short, and switches only when both agree.'));
    }
    page.appendChild(box);
  }
  if (M.app) {
    M.app.you = M.app.you || {};
    (M.app.you.experiments = M.app.you.experiments || []).push(wxPanel);
    if (M.app.results && Array.isArray(M.app.results.extras)) M.app.results.extras.push(function (sheet, r) {
      if (!M.experiments || !M.experiments.LABELS || !r || !r.answers || M.store.settings().experiments === false) return;
      if (M.experiments.status(M.store.state, Date.now(), tz()).wx.phase !== 'ready') return;
      var st = wxReveal();
      if (st) sheet.appendChild(wxBox(st));
    });
  }

  M.ui = M.ui || {};
  M.ui.level = { chip: chip, looks: looks };
  M.ui.quests = { card: questCard, board: board };
  M.ui.cards = { grid: grid };
  M.gameUI = { ensure: ensure, markDirty: function () { dirty = true; }, running: running, wxPanel: wxPanel };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
