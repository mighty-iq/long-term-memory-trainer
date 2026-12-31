// Word for word: the steps between lines. Two cards before a new line; one line for next time (the pocket) and how it will
// go; what the lines should be about and whether sound is fine (after the first and before the third rehearsal).
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  var SLIDE_MS = 240;
  function still() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function marks(n) {
    n = Math.max(1, Math.min(4, n | 0 || 1));
    var el = h('span.wf-marks4', { role: 'img', 'aria-label': T().weight(n) }); for (var i = 0; i < 4; i++) el.appendChild(h('i' + (i < n ? '.on' : '')));
    return el;
  }
  // Two cards side by side; keys 1 and 2 take them. onTake(card, index)
  function pair(list, content, label, onTake) {
    var S = M.exWfwStrip, taken = false;
    var row = h('div.wf-cards', { role: 'group', 'aria-label': label, data: { wf: 'cards' } }), btns = list.map(function (c, i) {
      var name = c.name || S.fieldName(c.field, content);
      var b = h('button.wf-pick' + (c.heavy ? '.is-heavy' : ''), { type: 'button', data: { i: i, pid: c.pid, act: 'card' } },
        h('span.wf-pick-ico', S.icon(c.field, 34)), h('span.wf-pick-name', name), h('span.wf-pick-topic', c.topic || ''),
        h('span.wf-pick-foot', c.marks ? marks(c.marks) : null, h('span', T().words(c.words || 0)), c.heavy ? h('span.wf-pick-heavy', T().heavy) : null));
      b.addEventListener('click', function () { take(i); });
      row.appendChild(b); return b;
    });
    function take(i) {
      if (taken || !btns[i]) return; taken = true;
      document.removeEventListener('keydown', key);
      btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); if (j === i) b.classList.add('is-taken'); else b.classList.add('is-gone'); });
      if (still()) onTake(list[i], i); else setTimeout(function () { onTake(list[i], i); }, SLIDE_MS);
    }
    var was = false;
    function key(ev) {
      if (!row.isConnected) { if (was) document.removeEventListener('keydown', key); return; }
      was = true;
      if (M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey || M.ui.dialog && M.ui.dialog.count()) return;
      var k = parseInt(ev.key, 10); if (k >= 1 && k <= list.length) { ev.preventDefault(); take(k - 1); }
    }
    document.addEventListener('keydown', key);
    return { el: row, buttons: btns, stop: function () { document.removeEventListener('keydown', key); } };
  }
  function cards(F, t, host, o, onEnd) {
    var pr = pair(t.cards || [], host.content, T().cardsAsk, function (c) { onEnd({ pick: c.pid, auto: false }); });
    F.show({ step: 'cards', cls: 's-cards', note: M.exWfwFrame.note(t), body: [h('p.wf-big', T().cardsAsk), pr.el],
      main: { label: T().auto, act: 'auto', plain: true, onClick: function () { pr.stop(); var l = t.cards || [], c = l.filter(function (x) { return !x.heavy; })[0] || l[0]; onEnd({ pick: c ? c.pid : null, auto: true }); } }, say: M.app && M.app.screens && M.app.screens.fields ? T().autoSub : null, focus: pr.buttons[0] });
  }
  function pocket(F, t, host, o, onEnd) {
    var pr = pair((t.options || []).map(function (x) { return Object.assign({ heavy: false }, x); }), host.content, T().pocketTitle, call);
    F.show({ step: 'pocket', cls: 's-cards', note: M.exWfwFrame.note(t), body: [h('p.wf-big', T().pocketTitle), h('p.wf-sub', o.coach || T().pocketSub), pr.el],
      quiet: [{ label: T().notToday, act: 'not-today', onClick: function () { pr.stop(); onEnd({ pid: null, call: null }); } }], focus: pr.buttons[0] });
    function call(c) {
      var S = M.exWfwStrip, row = h('div.wf-calls', { role: 'group', 'aria-label': T().callAsk }, T().calls.map(function (x) {
        return M.ui.button(x[1], function () { onEnd({ pid: c.pid, call: x[0] }); }, { cls: 'big', data: { act: 'call', call: x[0] } });
      }));
      F.show({ step: 'pocket', cls: 's-call', body: [h('p.wf-prompt', S.icon(c.field, 20), h('span', h('b', c.name || S.fieldName(c.field, host.content)), c.topic ? ' · ' : '', c.topic || '')), h('p.wf-big', T().callAsk), row], quiet: [{ label: T().notToday, act: 'not-today', onClick: function () { onEnd({ pid: null, call: null }); } }], focus: row.firstChild });
    }
  }
  function setup(F, t, host, o, onEnd) {
    if (t.q === 'sound') {
      F.show({ step: 'setup', cls: 's-setup', note: M.exWfwFrame.note(t), body: [h('div.wf-mid', M.exWfwLook.speaker(), h('p.wf-big', T().soundAsk), h('p.wf-sub', T().soundSub))],
        main: { label: T().soundYes, act: 'sound-yes', onClick: function () { onEnd({ sound: true }); } }, quiet: [{ label: T().soundNo, act: 'sound-no', onClick: function () { onEnd({ sound: false }); } }] });
      return;
    }
    var on = {}, S = M.exWfwStrip, list = t.fields || [], say = h('p.wf-sub.wf-blurb', { role: 'status' }, T().fieldsSub);
    var grid = h('div.wf-fields', { role: 'group', 'aria-label': T().fieldsAsk });
    var any = h('button.wf-field.is-any', { type: 'button', 'aria-pressed': 'true', data: { act: 'surprise' } }, h('span', T().surprise));
    any.addEventListener('click', function () { on = {}; paint(null); });
    grid.appendChild(any);
    var btns = list.map(function (f) {
      var b = h('button.wf-field', { type: 'button', 'aria-pressed': 'false', data: { act: 'field', id: f.id } }, S.icon(f.id, 22), h('span', f.name));
      b.addEventListener('click', function () { if (on[f.id]) delete on[f.id]; else on[f.id] = 1; paint(f); });
      grid.appendChild(b); return b;
    });
    function n() { return Object.keys(on).length; }
    function paint(f) {
      list.forEach(function (x, i) { btns[i].setAttribute('aria-pressed', on[x.id] ? 'true' : 'false'); });
      any.setAttribute('aria-pressed', n() ? 'false' : 'true');
      say.textContent = f && f.blurb ? f.blurb : T().fieldsSub;
      ui.main.textContent = T().fieldsGo(n());
    }
    var ui = F.show({ step: 'setup', cls: 's-setup', note: M.exWfwFrame.note(t), body: [h('p.wf-big', T().fieldsAsk), say, grid],
      main: { label: T().fieldsGo(0), act: 'fields-go', onClick: function () { onEnd({ fields: list.filter(function (x) { return on[x.id]; }).map(function (x) { return x.id; }) }); } }, focus: any });
  }
  M.exWfwCards = { cards: cards, pocket: pocket, setup: setup, marks: marks, pair: pair };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
