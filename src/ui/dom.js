// DOM helpers. Data values only ever become text nodes or attributes (never innerHTML).
(function (M) { 'use strict';
  var JA = /[぀-ヿ㐀-鿿豈-﫿ｦ-ﾟ々〆]/;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isJa(s) { return JA.test(String(s || '')); }

  function addKids(el, kids) {
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k == null || k === false) continue;
      if (Array.isArray(k)) { addKids(el, k); continue; }
      el.appendChild(typeof k === 'object' && k.nodeType ? k : document.createTextNode(String(k)));
    }
  }
  function setAttrs(el, attrs, isSvg) {
    if (!attrs) return;
    for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'on') { for (var ev in v) el.addEventListener(ev, v[ev]); }
      else if (k === 'text') el.textContent = String(v);
      else if (k === 'class') { if (isSvg) el.setAttribute('class', v); else el.className += (el.className ? ' ' : '') + v; }
      else if (k === 'data') { for (var d in v) el.setAttribute('data-' + d, String(v[d])); }
      else if (k === 'style' && typeof v === 'object') { for (var s in v) el.style.setProperty(s, v[s]); }
      else if (k === 'html') throw new Error('html attribute is not allowed');
      else if (!isSvg && (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden')) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  // h('button.btn.primary#go', { type: 'button', on: { click: fn } }, 'Start')
  function h(spec, attrs) {
    spec = String(spec).replace(/[.#]+$/, '').replace(/\.{2,}/g, '.');
    var m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(spec);
    if (!m) throw new Error('bad element spec: ' + spec);
    var el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, function (_, t, n) { if (t === '.') el.classList.add(n); else el.id = n; return ''; });
    var kids = Array.prototype.slice.call(arguments, 2);
    if (attrs && (typeof attrs !== 'object' || attrs.nodeType || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    setAttrs(el, attrs, false);
    addKids(el, kids);
    return el;
  }
  function svg(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    setAttrs(el, attrs, true);
    addKids(el, Array.prototype.slice.call(arguments, 2));
    return el;
  }
  // Japanese text in its own span so the system picks Japanese glyph shapes.
  function ja(text, cls) { return h('span' + (cls ? '.' + cls : ''), { lang: 'ja' }, String(text == null ? '' : text)); }
  // Text that may be Japanese or English.
  function txt(text, cls) { return isJa(text) ? ja(text, cls) : h('span' + (cls ? '.' + cls : ''), String(text == null ? '' : text)); }
  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); return el; }
  function cls(c) { var a = String(c || '').split(/\s+/).filter(Boolean); return a.length ? '.' + a.join('.') : ''; }
  function button(label, onClick, opts) {
    opts = opts || {};
    var b = h('button.btn' + cls(opts.cls), { type: 'button', 'aria-label': opts.aria || null, data: opts.data || null }, label);
    if (onClick) b.addEventListener('click', function (ev) { if (!b.disabled) onClick(ev); });
    return b;
  }
  // External link that opens in a new tab.
  function ext(href, label, c) {
    return h('a.ext' + cls(c), { href: href, target: '_blank', rel: 'noopener noreferrer' }, label);
  }
  function on(el, ev, fn, opts) { el.addEventListener(ev, fn, opts); return function () { el.removeEventListener(ev, fn, opts); }; }
  // Is focus in a text field? (keyboard shortcuts must not steal typing)
  function typing() {
    var a = document.activeElement;
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable);
  }
  // Programmatic focus, skipped where the frame forbids focus without a user gesture (sandboxed previews log an
  // error otherwise). Tab-key moves inside dialogs are user gestures and stay allowed.
  function canFocus() {
    try {
      var pp = document.permissionsPolicy || document.featurePolicy;
      if (pp && pp.allowsFeature && !pp.allowsFeature('focus-without-user-activation')) return !!(navigator.userActivation && navigator.userActivation.isActive);
    } catch (e) { /* no policy API: allowed */ }
    return true;
  }
  function focus(el) {
    if (!el || !el.focus || !canFocus()) return false;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { return false; } }
    return true;
  }
  function fmtMs(ms) {
    var s = Math.round((ms || 0) / 1000), m = Math.floor(s / 60);
    return m ? m + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '') : s + ' s';
  }

  M.ui = M.ui || {};
  M.ui.esc = esc; M.ui.isJa = isJa; M.ui.h = h; M.ui.svg = svg; M.ui.ja = ja; M.ui.txt = txt; M.ui.clear = clear;
  M.ui.cls = cls; M.ui.focus = focus; M.ui.canFocus = canFocus; M.ui.button = button; M.ui.ext = ext; M.ui.on = on; M.ui.typing = typing; M.ui.fmtMs = fmtMs;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
