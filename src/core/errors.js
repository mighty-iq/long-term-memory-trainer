// Early error collector: loads right after audio-pack.js so it also catches errors in later scripts.
// The playtest report reads M.errors.list. Nothing here stops the browser's own console output.
(function (M) { 'use strict';
  var MAX = 60;
  var list = [];
  var subs = [];
  function add(kind, msg, where) {
    var e = { kind: kind, msg: String(msg || '').slice(0, 300), where: String(where || '').slice(0, 160), at: Date.now() };
    if (list.length >= MAX) list.shift();
    list.push(e);
    for (var i = 0; i < subs.length; i++) { try { subs[i](e); } catch (x) { /* a listener must not break the collector */ } }
    return e;
  }
  M.errors = { list: list, add: add, on: function (fn) { subs.push(fn); } };
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('error', function (ev) {
      if (!ev) return;
      var where = ev.filename ? String(ev.filename).split('/').pop() + ':' + ev.lineno + ':' + ev.colno : '';
      add('error', ev.message || (ev.target && ev.target.tagName ? 'resource failed: ' + ev.target.tagName : 'error'), where);
    }, true);
    window.addEventListener('unhandledrejection', function (ev) {
      var r = ev && ev.reason;
      add('rejection', r && r.message ? r.message : String(r), r && r.stack ? String(r.stack).split('\n')[1] : '');
    });
  }
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
