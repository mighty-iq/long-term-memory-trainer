// Captions: the text and speaker of every clip M.audio.play() starts, in one small line, cleared at each trial start.
// On in test builds (fresh-player agents cannot hear) and through a hidden setting (settings.captions, or `captions=1`
// in the address); off otherwise, because a caption turns a listening trial into a reading one.
(function (M) { 'use strict';
  var el = null, forced = null, index = null, indexFor = null;
  var VARIANT = { slow: 'slow', hi: 'higher voice' };

  function enabled() {
    if (forced != null) return forced;
    var B = typeof window !== 'undefined' ? window.MACHI_BUILD : null;
    if (B && B.test) return true;
    try { if (/[?&#]captions=1\b/.test(String(location.search) + String(location.hash))) return true; } catch (e) { /* no location */ }
    try { return !!(M.store && M.store.state && M.store.settings().captions); } catch (e) { return false; }
  }
  function text(parts) { return (parts || []).map(function (p) { return p.t || ''; }).join(''); }
  function build() {
    var C = M.content || {}, ix = {}, people = {};
    (C.people || []).forEach(function (p) { people[p.id] = p.en || p.id; });
    var put = function (key, t, who) { if (key && !ix[key]) ix[key] = { text: t, who: who || null }; };
    (C.kana || []).forEach(function (k) { put(k.audio, k.ch + (k.romaji ? ' (' + k.romaji + ')' : '')); });
    (C.words || []).forEach(function (w) { put(w.audio, w.lemma + (w.kana && w.kana !== w.lemma ? ' (' + w.kana + ')' : '')); });
    (C.sents || []).forEach(function (s) { put(s.audio, text(s.parts), people[s.who] || null); });
    (C.stories || []).forEach(function (st) { (st.lines || []).forEach(function (l) { put(l.audio, text(l.parts), l.who ? people[l.who] || l.who : null); }); });
    (C.ear || []).forEach(function (e) { ['a', 'b'].forEach(function (m) { var x = e[m]; if (x) put(x.audio, x.jp + (x.kana && x.kana !== x.jp ? ' (' + x.kana + ')' : '')); }); });
    (C.probeWords || []).forEach(function (p) { put(p.audio, p.jp + (p.kana && p.kana !== p.jp ? ' (' + p.kana + ')' : '')); });
    // Word for word's English clips ('en:<line id>', voice variants fall back to the base key in lookup) show the line's words
    if (M.wfw && typeof M.wfw.index === 'function' && C.wfw) {
      try {
        var wx = M.wfw.index(C) || {};
        var put2 = function (p) { if (p && p.local) put('en:' + p.local, p.text, p.who ? (people[p.who] || p.who.charAt(0).toUpperCase() + p.who.slice(1)) : null); };
        (wx.lines || []).forEach(put2); (wx.pieces || []).forEach(function (pc) { (pc.lines || []).forEach(put2); }); (wx.over || []).forEach(put2);
      } catch (e) { /* captions are a test aid: never break a session */ }
    }
    index = ix; indexFor = C;
  }
  // lookup(key) -> { text, who, variant }
  function lookup(key) {
    key = String(key || '');
    if (!index || indexFor !== M.content) build();
    var at = key.indexOf('@'), base = at > 0 ? key.slice(0, at) : key, v = at > 0 ? key.slice(at + 1) : null;
    var hit = index[key] || index[base];
    return { text: hit ? hit.text : key, who: hit ? hit.who : null, variant: v ? VARIANT[v] || v : null };
  }
  function node() {
    if (!el) { el = M.ui.h('p.caption', { 'aria-hidden': 'true', data: { caption: '1' } }); el.hidden = true; }
    return el;
  }
  function show(key) {
    if (!enabled() || typeof document === 'undefined') return;
    var c = lookup(key), n = node(), h = M.ui.h;
    M.ui.clear(n);
    n.appendChild(h('span.cap-tag', 'Audio' + (c.variant ? ' · ' + c.variant : '') + (c.who ? ' · ' + c.who : '') + ': '));
    n.appendChild(M.ui.txt(c.text, 'cap-text'));
    n.setAttribute('data-key', key);
    n.hidden = false;
  }
  function clear() { if (el) { M.ui.clear(el); el.removeAttribute('data-key'); el.hidden = true; } }

  M.ui = M.ui || {};
  M.ui.captions = { enabled: enabled, show: show, clear: clear, lookup: lookup, el: node, force: function (v) { forced = v == null ? null : !!v; } };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
