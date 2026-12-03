// Dialogs and sheets: focus trap, Escape closes only the top one, focus returns where it was.
// Listeners (the session clock) hear how many are open: a sheet or modal pauses active time.
(function (M) { 'use strict';
  var stack = [], subs = [], keyBound = false, seq = 0;
  var FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function notify() { subs.forEach(function (fn) { try { fn(stack.length); } catch (e) { /* ignore */ } }); }
  function focusables(el) { return Array.prototype.filter.call(el.querySelectorAll(FOCUSABLE), function (x) { return x.offsetParent !== null || x === document.activeElement; }); }
  function onKey(ev) {
    var top = stack[stack.length - 1];
    if (!top) return;
    if (ev.key === 'Escape') { if (top.dismiss) { ev.preventDefault(); ev.stopPropagation(); top.close(null); } return; }
    if (ev.key === 'Tab') {
      var f = focusables(top.el);
      if (!f.length) { ev.preventDefault(); top.el.focus(); return; }
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && (document.activeElement === first || !top.el.contains(document.activeElement))) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && (document.activeElement === last || !top.el.contains(document.activeElement))) { ev.preventDefault(); first.focus(); }
    }
  }

  // open({ title, body: Node | (el) => void, actions: [{ label, kind, onClick(close), keep }], sheet, dismiss, onClose, cls, label })
  function open(o) {
    o = o || {};
    var h = M.ui.h;
    if (!keyBound) { document.addEventListener('keydown', onKey, true); keyBound = true; }
    var id = 'dlg-t-' + (++seq);
    var prev = document.activeElement;
    var box = h('div.dlg' + (o.sheet ? '.sheet' : '') + M.ui.cls(o.cls),
      { role: o.role || 'dialog', 'aria-modal': 'true', tabindex: '-1', 'aria-labelledby': o.title ? id : null, 'aria-label': o.title ? null : (o.label || 'Dialog') });
    var back = h('div.dlg-back' + (o.sheet ? '.sheet' : ''), box);
    if (o.title) box.appendChild(h('h2.dlg-title', { id: id }, o.title));
    var body = h('div.dlg-body');
    box.appendChild(body);
    if (typeof o.body === 'function') o.body(body); else if (o.body) body.appendChild(o.body);
    var api = { el: box, body: body, dismiss: o.dismiss !== false, closed: false };
    if (o.actions && o.actions.length) {
      var row = h('div.dlg-actions');
      o.actions.forEach(function (a) {
        var b = M.ui.button(a.label, function () { if (a.onClick) a.onClick(api.close); if (!a.keep) api.close(a.value != null ? a.value : a.label); }, { cls: a.kind || '' });
        if (a.id) b.id = a.id;
        row.appendChild(b);
      });
      box.appendChild(row);
    }
    back.addEventListener('click', function (ev) { if (ev.target === back && api.dismiss) api.close(null); });
    api.close = function (result) {
      if (api.closed) return;
      api.closed = true;
      var i = stack.indexOf(api);
      if (i >= 0) stack.splice(i, 1);
      if (back.parentNode) back.parentNode.removeChild(back);
      notify();
      if (prev && prev.focus && document.contains(prev)) { try { prev.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      if (o.onClose) o.onClose(result);
    };
    (o.root || document.body).appendChild(back);
    stack.push(api);
    notify();
    var f = focusables(box);
    var target = o.focus ? box.querySelector(o.focus) : (f.length ? f[f.length - 1] : box);
    try { (target || box).focus({ preventScroll: true }); } catch (e) { box.focus(); }
    return api;
  }

  M.ui = M.ui || {};
  M.ui.dialog = open;
  M.ui.dialog.count = function () { return stack.length; };
  M.ui.dialog.top = function () { return stack[stack.length - 1] || null; };
  M.ui.dialog.onChange = function (fn) { subs.push(fn); return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; };
  M.ui.dialog.closeAll = function () { stack.slice().reverse().forEach(function (d) { d.close(null); }); };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
