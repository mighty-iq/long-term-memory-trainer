// Word for word: the string of lanterns (one small still row at the top: one lantern per line that is out, its field's icon
// inside) and the field icons. States: 0 only looked at (outline), 1 a minute (dim), 2 five minutes (bright), 3 overnight
// or longer (bright with a ring); the line in question has a mark under it. Nothing here moves while a line is shown,
// heard or told back; light() plays once after a right answer (under 600 ms; colour only with reduced motion).
// With the keyboard open on a small screen the same row shows as dots (styles/wfw.css).
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function sv() { return M.ui.svg.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  // 24 x 24 line drawings, one per field (paths, then circles as [cx, cy, r]); drawn for Machi
  var ICONS = {
    law: ['M12 4V20M7 20H17M4 8L12 6L20 8M4 8L1.8 14H6.2ZM20 8L17.8 14H22.2Z'],
    med: ['M9.5 4H14.5V9.5H20V14.5H14.5V20H9.5V14.5H4V9.5H9.5Z'],
    phys: ['M3 12C3 8.5 21 8.5 21 12S3 15.5 3 12Z', 'M7.5 4.2C10.5 2.5 19.5 18 16.5 19.8S4.5 6 7.5 4.2Z', [12, 12, 1.6]],
    math: ['M3 13H6L9.5 20L14 4H21', 'M14.5 12L19.5 18M19.5 12L14.5 18'],
    phil: ['M8.5 8.500C8.5 3.5 16 3.8 15.8 8.500C15.6 11.5 12 11.5 12 15', [12, 19.5, 0.9]],
    hist: ['M4 20H20M5 17H19M4 8H20L12 3.500ZM7 8V17M12 8V17M17 8V17'],
    wild: ['M5 19C4 9 10 4 20 4C20.5 14 15 20 7 17M4 21C6 15 10 11 15 9'],
    sea: ['M3 9C6 5.5 9 5.5 12 9S18 12.5 21 9M3 16C6 12.5 9 12.5 12 16S18 19.5 21 16'],
    craft: ['M4 11H18V16C18 18.5 16.5 20 14 20H8C5.5 20 4 18.5 4 16ZM18 12.500H20.500V15.500H18M8 7.500C7 6 9 5 8 3.500M12.5 7.500C11.5 6 13.5 5 12.5 3.5'],
    code: ['M8 6L2.5 12L8 18M16 6L21.5 12L16 18M13.5 4.500L10.5 19.5'],
    old: ['M12 7C9.5 5 6 4.8 3 5.500V18.500C6 17.8 9.5 18 12 20C14.5 18 18 17.8 21 18.500V5.500C18 4.8 14.5 5 12 7ZM12 7V20'],
    odd: ['M12 12C12 10.5 14.5 10.5 14.5 12.500C14.5 15.5 9 15.5 9 12C9 7.5 17.5 7.5 17.5 13C17.5 19 6 19.5 6 11.500C6 7 9 4 13 4'],
    ear: ['M7.5 13.5C5.5 11.5 5.5 4 12 4S18.5 10 15.5 13C13.5 15 14.5 19.5 11 19.5C9 19.5 8 18 8 16.5M9.5 10C9.5 7.5 14 7.5 14 10C14 11.5 12 11.5 12 13'],
    spot: ['M4 7H14M4 12H11M4 17H9', [16, 15, 3.6], 'M18.7 17.7L21.5 20.5'],
    town: ['M3 11L12 4L21 11M5.5 10V20H18.500V10M10 20V14H14V20'],
    pieces: ['M5 21L7 15L18 3.500L20.5 6L9.5 17L5 21M7 15L9.5 17M12 20.500H20'],
    shelf: ['M4 4H8V18H4ZM9.5 6H13V18H9.500ZM15 6.500L18.5 5.500L21 17L17.5 18ZM3 20.500H21'],
    jtrip: ['M12 21V4M12 5H18.500L21 7.500L18.5 10H12M12 11.500H5.500L3 14L5.5 16.500H12'],
    jsky: ['M7 17.500C2.5 17.5 2.5 11.5 7 11.500C7.5 6.5 15.5 6 16.5 11C21.5 11 21.5 17.5 17 17.500ZM9 20.500V21.500M14 20.500V21.5'],
    jkit: ['M3 11H21C21 16 17.5 19 12 19S3 16 3 11ZM8 21H16M14 8L21 3M11.5 8L18 2.5'],
    jland: ['M3 6C8 7.5 16 7.5 21 6M5 10.500H19M7.5 7V20.500M16.5 7V20.5'],
    jbasic: ['M9.5 3.500H14.500M10.5 3.500V9.500L4.5 19.500H19.500L13.5 9.500V3.500M7.5 15H16.5'],
    jsent: ['M4 5H20V16H11L6.5 20V16H4ZM8 9H16M8 12.5H13'],
    jold: ['M7 4H19V17M7 4C4.5 4 4.5 8 7 8H15M7 8V20H17C20 20 19.5 16.5 17 16.500H11C9 16.5 9 20 11 20']
  };
  ICONS.piece = ICONS.pieces; ICONS.mat = ICONS.shelf;
  function icon(field, size, cls) {
    var root = sv('svg', { viewBox: '0 0 24 24', width: size || 24, height: size || 24, class: 'wf-ico' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' });
    (ICONS[field] || [[12, 12, 4]]).forEach(function (d) {
      root.appendChild(typeof d === 'string' ? sv('path', { d: d }) : sv('circle', { cx: d[0], cy: d[1], r: d[2] }));
    });
    return root;
  }
  // The name of a field (a pack of lines), a Piece or the Shelf.
  function fieldName(id, content) {
    var ix = null; try { ix = M.wfw.index(content || M.content); } catch (e) { ix = null; }
    var pk = ix && ix.packs && ix.packs[id];
    return pk && pk.name ? pk.name : id === 'town' || !id ? T().town : id === 'piece' || id === 'pieces' ? T().pieces : id === 'mat' || id === 'shelf' ? T().shelf : id;
  }
  // One lantern (30 x 38): hook, body, foot; the icon inside.
  function lantern(field, lit) {
    var g = sv('svg', { viewBox: '0 0 30 40', width: 30, height: 40, class: 'wf-lan', 'aria-hidden': 'true' });
    g.appendChild(sv('path', { d: 'M15 0V6', class: 'wf-lan-cord' }));
    if (lit >= 3) g.appendChild(sv('rect', { x: 1.2, y: 6.7, width: 27.6, height: 28.6, rx: 11, class: 'wf-lan-ring' }));
    g.appendChild(sv('rect', { x: 4, y: 9.5, width: 22, height: 23, rx: 8, class: 'wf-lan-body' }));
    g.appendChild(sv('path', { d: 'M10.5 7.500H19.500M10.5 34.500H19.5', class: 'wf-lan-cap' }));
    var ic = icon(field, 14); ic.setAttribute('x', 8); ic.setAttribute('y', 14);
    g.appendChild(ic);
    return g;
  }
  function cell(s) {
    var lit = Math.max(0, Math.min(3, s.lit | 0));
    return h('span.wf-lan-c.lit' + lit + (s.now ? '.is-now' : ''), { data: { pid: s.pid || '', lit: lit } }, lantern(s.field, lit));
  }
  // strip(list) → { el, light(pid, lit) }; null for a trial without a string (the Cup, the Shelf, recitals)
  function strip(list, content) {
    var cells = {}, items = (list || []).slice(0, 12);
    var words = items.map(function (s) { return fieldName(s.field, content) + ', ' + (s.topic || '') + ' (' + T().strip.lit[Math.max(0, Math.min(3, s.lit | 0))] + (s.now ? ', ' + T().strip.now : '') + ')'; });
    var row = h('div.wf-lans', items.map(function (s) { var c = cell(s); cells[s.pid] = { el: c, s: s }; return c; }));
    var cord = sv('svg', { viewBox: '0 0 100 10', preserveAspectRatio: 'none', class: 'wf-cord', 'aria-hidden': 'true' }, sv('path', { d: 'M0 1Q50 9 100 1' }));
    var el = h('div.wf-strip' + (items.length > 8 ? '.is-many' : ''), { role: 'img', 'aria-label': items.length ? T().strip.out(items.length) + words.join('; ') + '.' : T().strip.none, data: { wf: 'strip', n: items.length } }, cord, row);
    return { el: el,
      light: function (pid, lit) {
        var c = cells[pid]; if (!c) return null;
        c.s.lit = Math.max(c.s.lit | 0, lit | 0); // the list keeps it for the next step
        var n = cell(c.s);
        n.classList.add('is-lighting'); c.el.replaceWith(n); c.el = n;
        return n;
      } };
  }
  // The string of the running round, for steps that carry none of their own (an Overheard line, Spot the original): the same
  // lanterns, none marked, so that nothing jumps between two steps. Forgotten when another session starts.
  var kept = { run: null, list: null };
  function run() { try { return M.app.runner.engine(); } catch (e) { return null; } }
  function keep(list) { kept = { run: run(), list: list }; }
  function recall() { return kept.list && kept.run && kept.run === run() ? kept.list.map(function (s) { return Object.assign({}, s, { now: 0 }); }) : null; }
  M.exWfwStrip = { keep: keep, recall: recall, strip: strip, icon: icon, fieldName: fieldName, ICONS: ICONS };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
