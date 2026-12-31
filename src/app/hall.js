// What Word for word has kept, in words (v2.1; PLAN-v2.1 §6, §7): the words told back exactly on a later day (they only
// grow), the longest line for each distance as a small table ("a week: 14 words"), and the fields, each with one window for
// a line met, lit once that line is known cold. Shown on the Districts card and in the Recital Hall's sheet (Town).
// Reads the save without changing it (M.wfw.totals, bests, fieldsOf: CONTRACTS-6 §6).
(function (M) { 'use strict';
  var CODES = ['over', 'three', 'week', 'cold', 'far'];
  var WORDS = { over: 'overnight', three: 'three days', week: 'a week', cold: 'known cold', far: 'a month and more' };
  var MAX_WIN = 40;
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function guard(where, f, d) { try { return f(); } catch (e) { if (M.errors) M.errors.add('hall.' + where, e.message); return d; } }
  // "148 words told back exactly on a later day, in 12 lines." or null before the first one
  function sentence(state) {
    var t = M.wfw && M.wfw.totals ? guard('totals', function () { return M.wfw.totals(state); }, null) : null;
    return t && t.words ? plural(t.words, 'word') + ' told back exactly on a later day, in ' + plural(t.lines, 'line') + '.' : null;
  }
  // [{ code, name, words }] for every distance from overnight on that a line has reached, the nearest first
  function bests(state) {
    var b = M.wfw && M.wfw.bests ? guard('bests', function () { return M.wfw.bests(state); }, {}) : {};
    return CODES.filter(function (c) { return b[c] > 0; }).map(function (c) { return { code: c, name: WORDS[c], words: b[c] }; });
  }
  // the fields with a line met: [{ id, name, met, known }], English ones first
  function fields(state) {
    if (!M.wfw || !M.wfw.fieldsOf) return [];
    return ['en', 'ja'].reduce(function (a, l) { return a.concat(guard('fields', function () { return M.wfw.fieldsOf(state, l); }, [])); }, [])
      .filter(function (f) { return f.met > 0; });
  }
  function bestsEl(state) {
    var h = M.ui.h, l = bests(state);
    if (!l.length) return null;
    return h('table.hall-bests', h('caption', 'Your longest line for each distance'), h('tbody', l.map(function (x) {
      return h('tr', { data: { code: x.code } }, h('th', { scope: 'row' }, x.name), h('td.num', plural(x.words, 'word')));
    })));
  }
  function fieldsEl(state) {
    var h = M.ui.h, l = fields(state);
    if (!l.length) return null;
    return h('ul.hall-fields', { 'aria-label': 'Your fields and their lines' }, l.map(function (f) {
      var n = Math.min(MAX_WIN, f.met), k = Math.min(n, f.known), win = h('span.hall-wins', { 'aria-hidden': 'true' });
      for (var i = 0; i < n; i++) win.appendChild(h('i' + (i < k ? '.on' : '')));
      return h('li', { data: { field: f.id } }, M.exWfwStrip ? M.exWfwStrip.icon(f.id, 20) : null, h('span.hall-name', f.name), win,
        h('span.hall-n', f.met + ' met' + (f.known ? ', ' + f.known + ' known cold' : '')));
    }));
  }
  // ---- results: a new best at overnight or longer, with a card to share ----
  // The round's farthest new best (M.wfwRound.last().events, this tab's last round), or null: { code, words, first, field, topic }
  function newBest(r) {
    var last = M.wfwRound && M.wfwRound.last ? guard('last', function () { return M.wfwRound.last(); }, null) : null, eng = (r && r.run && r.run.eng) || [];
    if (!last || eng.indexOf(last.sid) < 0 || !Array.isArray(last.events)) return null;
    var e = last.events.filter(function (x) { return (x.kind === 'first' || x.kind === 'best') && CODES.indexOf(x.code) >= 0 && x.words > 0; })
      .sort(function (a, b) { return CODES.indexOf(b.code) - CODES.indexOf(a.code) || b.words - a.words; })[0];
    if (!e) return null;
    // the topic of a sentence or of a Shelf idea would give its wording or the player's own title away
    return { code: e.code, words: e.words, first: e.kind === 'first', field: M.exWfwStrip ? M.exWfwStrip.fieldName(e.field) : null, topic: e.field === 'jsent' || e.field === 'mat' ? null : e.topic || null };
  }
  // The first line back overnight and the first one back after a week carry the Chimera invitation, once each
  function inviteFor(code) {
    var i = CODES.indexOf(code), S = M.store, w = null;
    if (i < 0 || !S || !S.flag) return null;
    if (i >= 2 && !S.hasFlag('wfw-inv-week')) { w = 'Your first line back after a week. Tell the Chimera community on Discord'; S.flag('wfw-inv-week', true); S.flag('wfw-inv-over'); }
    else if (!S.hasFlag('wfw-inv-over')) { w = 'Your first line back overnight. Tell the Chimera community on Discord'; S.flag('wfw-inv-over'); }
    return w;
  }
  function bestEl(r) {
    var h = M.ui.h, b = newBest(r), far = b && M.share && M.share.FAR[b.code];
    if (!far) return null;
    var inv = inviteFor(b.code), say = b.first ? 'The first line you carried that far.' : 'Your longest line yet for that distance.';
    return h('div.moment.hall-best', { data: { best: b.code } }, h('p.moment-h', plural(b.words, 'word') + ', ' + far), h('p.moment-line', say),
      M.share.button('line-best', b, { label: 'Copy the card' }), inv ? M.app.chimera.invite(inv) : null);
  }
  // A Word for word round leads its results with its own lines (the box is src/ex/wfw/results.js), a new best right after
  // it; in a session with other districts both stay among their lines. head: the last element of the headline
  function arrange(sheet, head, r) {
    var box = sheet.querySelector('[data-res="wfw"]'), best = r && r.mode !== 'cup' ? bestEl(r) : null;
    var only = r && r.mode !== 'cup' && (r.segs || []).length > 0 && r.segs.every(function (x) { return x.id === 'wfw'; }) && r.jaRows === false;
    if (box && only && head) head.insertAdjacentElement('afterend', box);
    if (best) { if (box) box.insertAdjacentElement('afterend', best); else sheet.appendChild(best); }
    return !!(box && only);
  }
  M.app = M.app || {};
  M.app.hall = { WORDS: WORDS, sentence: sentence, bests: bests, fields: fields, bestsEl: bestsEl, fieldsEl: fieldsEl, newBest: newBest, arrange: arrange };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
