// Share cards (v2.0; PLAN-v2 §10; CONTRACTS-5 §2): one helper for every card a player can post. Each card is a few lines
// of plain text with numbers, never pasted text, never answers, no name except a nickname the player typed, and always the
// Chimera link (fixed rule). Kinds:
//   'known-by-heart' { title, by, lines }   a Piece known by heart (Pieces are public-domain texts or lines written for
//                                           Machi, so the title may show)
//   'holdout'        { day, trained: [ok, n], held: [ok, n] }   the Shelf's memory check: trained ideas against the ideas
//                                           set aside, numbers only (never the source's title, which is the player's own)
//   'line-best'      { words, code, field, topic }   v2.1: the longest line yet for a distance (over, three, week, cold,
//                                           far), with its field and topic, never its wording (replaces 'longest-line')
//   'week-line'      { week, words, code, field, topic }   v2.1: the line of the week and how far it came
// The Weekly Cup keeps its own grid (src/engine/cup.js share). M.share.text(kind, data) → string or null;
// M.share.button(kind, data, o) → a button with its status line (copy, or a text box to select where copying is
// blocked); M.share.copy(text, msgEl) → Promise<bool>.
(function (M) { 'use strict';
  var LINK = 'https://discord.gg/chmr';
  function nick() {
    var st = M.store && M.store.state, n = st && st.profile && st.profile.nickname ? String(st.profile.nickname).replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    return n;
  }
  var int = function (x) { return typeof x === 'number' && isFinite(x) ? Math.max(0, Math.round(x)) : 0; };
  var pair = function (p) { return Array.isArray(p) && p.length === 2 ? [int(p[0]), int(p[1])] : [0, 0]; };
  var pct = function (p) { return p[1] ? Math.round(100 * p[0] / p[1]) + '%' : '—'; };
  // one line of a Piece's facts, kept short and free of anything typed
  var clip = function (s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  var FAR = { over: 'overnight', three: 'three days later', week: 'a week later', cold: 'known cold', far: 'three weeks later' };
  var KINDS = {
    'known-by-heart': function (d) {
      if (!d || !d.title) return null;
      return ['Machi · known by heart' + (nick() ? ' · ' + nick() : ''),
        '“' + clip(d.title, 80) + '”' + (d.by ? ' by ' + clip(d.by, 60) : '') + (int(d.lines) ? ' · ' + int(d.lines) + (int(d.lines) === 1 ? ' line' : ' lines') : '') + ', told back word for word a week after the last look',
        'Learn by heart with the Chimera community: ' + LINK];
    },
    holdout: function (d) {
      if (!d) return null;
      var t = pair(d.trained), h = pair(d.held), day = int(d.day) || 7;
      if (!t[1] || !h[1]) return null;
      return ['Machi · my memory check after ' + day + ' days' + (nick() ? ' · ' + nick() : ''),
        'Ideas I trained: ' + t[0] + ' of ' + t[1] + ' (' + pct(t) + ') · ideas held back: ' + h[0] + ' of ' + h[1] + ' (' + pct(h) + ')',
        'Test your own memory with the Chimera community: ' + LINK];
    },
    'line-best': function (d) {
      var n = d ? int(d.words) : 0, far = d && FAR[d.code];
      if (!n || !far) return null;
      return ['Machi · Word for word' + (nick() ? ' · ' + nick() : ''),
        n + (n === 1 ? ' word' : ' words') + ', ' + far + ', word for word.' + (d.field ? ' ' + clip(d.field, 40) + (d.topic ? ': ' + clip(d.topic, 60) : '') + '.' : ''),
        'Carry a line that far with the Chimera community: ' + LINK];
    },
    'week-line': function (d) {
      var n = d ? int(d.words) : 0, far = d && FAR[d.code];
      if (!n || !far || !d.week) return null;
      return ['Machi · line of the week ' + clip(d.week, 10) + (nick() ? ' · ' + nick() : ''),
        n + ' words, ' + far + ', word for word.' + (d.field ? ' ' + clip(d.field, 40) + (d.topic ? ': ' + clip(d.topic, 60) : '') + '.' : ''),
        'The same line for everyone this week. Take it with the Chimera community: ' + LINK];
    }
  };
  function text(kind, data) { var f = KINDS[kind]; if (!f) return null; var l = f(data || {}); return l ? l.join('\n') : null; }
  function copy(t, msg) {
    var h = M.ui.h;
    var done = function (ok) {
      if (!msg) return ok;
      M.ui.clear(msg);
      if (ok) { msg.appendChild(h('span', 'Copied. Paste it in the Chimera Discord: ')); msg.appendChild(M.app.chimera.link('discord.gg/chmr')); }
      else { msg.appendChild(h('span', 'Copying is blocked here; select the card below.')); msg.appendChild(h('textarea.pt-text', { rows: 4, readonly: true, 'aria-label': 'Share card' }, t)); }
      return ok;
    };
    var p = M.save && M.save.copy ? M.save.copy(t) : Promise.resolve(false);
    return p.then(done, function () { return done(false); });
  }
  // button(kind, data, { label, cls }) → an element with the button and its status line, or null when the card is empty
  function button(kind, data, o) {
    o = o || {};
    var t = text(kind, data);
    if (!t) return null;
    var h = M.ui.h, msg = h('p.label.msg', { role: 'status' });
    var b = M.ui.button(o.label || 'Copy the card', function () { copy(t, msg); }, { cls: o.cls || 'small', data: { act: 'share-' + kind } });
    return h('div.share-box', { data: { share: kind } }, b, msg);
  }
  M.share = { LINK: LINK, FAR: FAR, KINDS: Object.keys(KINDS), text: text, copy: copy, button: button };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
