// Word for word: the frame every step of a rehearsal is drawn in. From top to bottom: the string of lanterns, one line of
// coaching or a note, the body, and the foot with the main button (the same place on every step) and one quiet row under
// it. The frame takes the height that is really visible: with the phone keyboard open the foot sits right above it, and
// what does not fit scrolls inside the body, never the page. What the player typed lives in the page's own nodes, so a
// rotation, a pause or the keyboard closing never loses it.
// Also here: the stopwatch (counts only while the session runs) and the rhythm of the keys (longest pause / own median).
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  // px a phone keyboard is assumed to take until the browser says; ms a second tap is ignored; ms the keys that ended an answer
  // (one space or Enter too many) are kept from the button that takes the focus after it
  var KB = 280, GUARD = 260, KEYS = 450;
  function coarse() { return M.exu ? M.exu.touch() : false; }

  // ---------- time ----------
  // stopwatch() → { ms(), stop() }: wall time without the time behind the pause sheet, another dialog or a hidden page
  function stopwatch() {
    var t0 = performance.now(), off = 0, since = null, done = null;
    function check() {
      var p = M.exWfwParts.paused(), now = performance.now();
      if (p && since == null) since = now; else if (!p && since != null) { off += now - since; since = null; }
    }
    var un = M.ui.dialog && M.ui.dialog.onChange ? M.ui.dialog.onChange(function () { setTimeout(check, 0); check(); }) : null;
    document.addEventListener('visibilitychange', check);
    function ms() { if (done != null) return done; check(); return Math.max(0, Math.round((since == null ? performance.now() : since) - t0 - off)); }
    return { ms: ms, stop: function () { if (done == null) { done = ms(); if (typeof un === 'function') un(); document.removeEventListener('visibilitychange', check); } return done; } };
  }
  // rhythm(watch) → { key(), pause() }: the longest gap between two keys over the median gap (null under six keys)
  function rhythm(watch) {
    var last = null, gaps = [];
    return { key: function () { var t = watch.ms(); if (last != null) gaps.push(t - last); last = t; },
      pause: function () {
        if (gaps.length < 5) return null;
        var s = gaps.slice().sort(function (a, b) { return a - b; }), m = s.length >> 1, med = s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
        return Math.round(100 * s[s.length - 1] / Math.max(1, med)) / 100;
      } };
  }

  // ---------- the frame ----------
  // frame(host, t) → { el, strip, show(spec), light(pid, lit), own(fn), destroy() }; own: called when the step ends
  // spec: { step, mark (data-wf of the frame, for tests), coach, note, body: node | [nodes], main: { label, act, onClick, disabled, cls, aria, data }, side: { … }, quiet: [{ label, act, onClick, aria }], say: a muted line in the quiet row,
  //   entry: the text field of the step (its foot moves above the keyboard), focus: node (default: the main button), cls }
  function frame(host, t) {
    var trial = host.el, content = host.content, own = Array.isArray(t.strip) && !t.v1 && (t.strip.length || STRUNG[t.step]) ? t.strip : null, list = own || (t.ex === 'wfw-over' || t.ex === 'wfw-spot' ? M.exWfwStrip.recall() : null), str = list ? M.exWfwStrip.strip(list, content) : null;
    if (own) M.exWfwStrip.keep(own);
    var top = h('div.wf-upper'), body = h('div.wf-body'), foot = h('div.wf-foot'), entry = null, seenKb = false, born = 0, by = null, typedTill = 0, want = null, dead = false, owned = [];
    var el = h('div.wf-frame2' + (str ? '' : '.no-strip'), str ? str.el : null, top, body, foot);
    M.ui.clear(trial); trial.appendChild(el);

    function visible() {
      var H = window.innerHeight, vv = window.visualViewport, zoom = vv && vv.scale > 1.05;
      if (vv && !zoom && H - vv.height > 90) { seenKb = true; return { h: vv.height, kb: true }; }
      var on = entry && document.activeElement === entry && coarse();
      // no word from the browser (an embedded page): a focused field on a touch screen counts as an open keyboard
      if (on && !seenKb && H >= 500) return { h: Math.min(H - KB, Math.round(H * 0.6)), kb: true };
      return { h: H, kb: false };
    }
    function fit() {
      if (dead || !el.isConnected) return;
      // below the frame: the screen's own edge (on a phone without buttons the strip of the home gesture is in it)
      var v = visible(), y = trial.getBoundingClientRect().top + (window.scrollY || 0), pad = v.kb ? 8 : 6 + (scr ? parseFloat(getComputedStyle(scr).paddingBottom) || 10 : 10);
      var room = Math.floor(v.h - y - pad), wide = window.innerWidth >= 700 && window.innerHeight >= 600;
      if (wide && !v.kb) room = Math.min(room, 580);
      // a very small window (a page zoomed four times): the step keeps a readable height and the page scrolls
      el.style.setProperty('height', Math.max(window.innerWidth >= 500 && window.innerWidth > v.h ? 96 : 230, room) + 'px');
      el.classList.toggle('is-kb', v.kb);
      el.classList.toggle('is-low', room < 340);
      el.classList.toggle('is-tiny', room < 190);
      // a body that scrolls can be scrolled with the keys too
      if (body.scrollHeight > body.clientHeight + 1 && !entry) body.setAttribute('tabindex', '0'); else if (want === body) body.setAttribute('tabindex', '-1'); else body.removeAttribute('tabindex');
      keepSeen();
    }
    // the slot or the line being typed stays in view inside the body
    function keepSeen() {
      var x = body.querySelector('.is-next') || (entry && document.activeElement === entry && entry.tagName === 'TEXTAREA' ? entry : null);
      if (!x || body.scrollHeight <= body.clientHeight + 1) return;
      var b = body.getBoundingClientRect(), r = x.getBoundingClientRect();
      if (x === entry) { if (r.bottom > b.bottom) body.scrollTop += r.bottom - b.bottom; return; }
      if (r.bottom > b.bottom - 6) body.scrollTop += r.bottom - b.bottom + 28; else if (r.top < b.top + 6) body.scrollTop -= b.top - r.top + 28;
    }
    var later = function () { if (!el.isConnected) { destroy(); return; } fit(); setTimeout(fit, 60); };
    window.addEventListener('resize', later);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', later);
    // a line that appears above the step (a caption, a notice) takes its room from the body, never from the page
    var ro = null, sess = trial.closest('.session'), scr = trial.closest('.screen');
    if (sess && typeof ResizeObserver === 'function') { ro = new ResizeObserver(function () { if (!el.isConnected) destroy(); else fit(); }); ro.observe(sess); }
    // after the pause sheet (or any other sheet) the step goes on where it stopped: the field, else what had the focus
    var un = M.ui.dialog && M.ui.dialog.onChange ? M.ui.dialog.onChange(function (n) {
      if (!el.isConnected) { setTimeout(destroy, 0); return; }
      if (!n) setTimeout(function () { var f = entry && !entry.readOnly ? entry : want; if (f && f.isConnected && !f.disabled && !M.ui.dialog.count()) { M.ui.focus(f); later(); } }, 0);
    }) : null;

    function btn(o, cls) {
      var b = M.ui.button(o.label, function (ev) {
        // the second half of a double tap or a double click must not answer the next screen (buttons share one place)
        if (ev && ev.detail && (by === 'touch' ? performance.now() - born < GUARD : ev.detail > 1 && performance.now() - born < 500)) return;
        o.onClick(ev);
      }, { cls: cls + (o.cls ? ' ' + o.cls : ''), aria: o.aria || null, data: Object.assign({ act: o.act }, o.data || {}) });
      if (o.disabled) b.disabled = true;
      // a tap on a button must not close the keyboard while the player is typing
      b.addEventListener('mousedown', function (ev) { if (entry && document.activeElement === entry && o.keep !== false) ev.preventDefault(); });
      return b;
    }
    function show(s) {
      born = performance.now(); if (entry) typedTill = born + KEYS;
      entry = s.entry || null;
      M.ui.clear(top); M.ui.clear(body); M.ui.clear(foot);
      el.className = 'wf-frame2' + (str ? '' : ' no-strip') + (s.cls ? ' ' + s.cls : ''); el.setAttribute('data-step', s.step || t.step || ''); if (s.mark) el.setAttribute('data-wf', s.mark); else el.removeAttribute('data-wf');
      if (s.note) top.appendChild(s.note);
      if (s.coach) top.appendChild(h('p.wf-coach', { data: { wf: 'coach' } }, s.coach));
      (Array.isArray(s.body) ? s.body : [s.body]).forEach(function (n) { if (n) body.appendChild(n); });
      body.scrollTop = 0;
      var out = { main: null, side: null, quiet: [], coach: top.querySelector('.wf-coach') };
      var row = h('div.wf-main');
      if (s.side) { out.side = btn(s.side, 'big wf-sidebtn'); row.appendChild(out.side); }
      if (s.main) { out.main = btn(s.main, (s.main.plain ? '' : 'primary ') + 'big wf-mainbtn'); row.appendChild(out.main); }
      var q = h('div.wf-quiet');
      (s.quiet || []).forEach(function (o) { if (!o) return; var b = btn(o, 'quiet small'); out.quiet.push(b); q.appendChild(b); });
      if (s.say) q.appendChild(h('p.wf-sub', s.say));
      foot.appendChild(row); foot.appendChild(q);
      fit();
      // read out with the thing that takes the focus: which line this is; without a field, everything the step says
      // (feedback speaks for itself through the live region)
      var hd = body.querySelector('.wf-head'); if (hd) hd.id = 'wf-which';
      top.id = 'wf-says'; body.id = 'wf-step';
      if (entry) entry.setAttribute('aria-describedby', (hd ? 'wf-which ' : '') + 'wf-says');
      else if (out.main && !s.focus && !/s-done|s-fixed/.test(s.cls || '')) out.main.setAttribute('aria-describedby', 'wf-says wf-step');
      // focus at once (a phone opens its keyboard only inside the tap that led here)
      want = s.focus || entry || out.main;
      if (!want || want.disabled) { want = body; body.setAttribute('tabindex', '-1'); } // nothing to do yet (a line plays or shows): the step itself
      if (want && !(M.ui.dialog && M.ui.dialog.count && M.ui.dialog.count())) M.ui.focus(want);
      fit();
      return out;
    }
    function destroy() {
      if (dead) return; dead = true;
      window.removeEventListener('resize', later); if (window.visualViewport) window.visualViewport.removeEventListener('resize', later);
      if (ro) ro.disconnect();
      if (typeof un === 'function') un();
      owned.forEach(function (f) { try { f(); } catch (e) { /* gone already */ } });
    }
    function onFocus() { setTimeout(fit, 0); setTimeout(fit, 350); }
    el.addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.tagName === 'BUTTON' && (ev.repeat || performance.now() < typedTill)) ev.preventDefault(); }, true);
    el.addEventListener('pointerdown', function (ev) { by = ev.pointerType; }, true); // not every browser says it on the click
    el.addEventListener('focusin', onFocus); el.addEventListener('focusout', onFocus);
    return { el: el, body: body, strip: str, show: show, fit: fit, keepSeen: keepSeen,
      light: function (pid, lit) { return str ? str.light(pid, lit) : null; },
      own: function (fn) { owned.push(fn); }, destroy: destroy };
  }
  // steps that keep the cord even when no lantern hangs on it yet
  var STRUNG = { cards: 1, look: 1, minute: 1, last: 1, again: 1, over: 1, three: 1, week: 1, cold: 1, far: 1, held: 1, held7: 1, twin7: 1, open: 1, knock: 1, pocket: 1 };

  // the note of a trial (one line above the step, once), with Undo when it says so
  function note(t) {
    var n = t.note;
    if (!n && t.welcome) return h('p.wf-note.wf-welcome', { role: 'note', data: { wf: 'note' } }, M.exWfwCopy.welcome(t.welcome.days));
    if (!n || !n.label) return null;
    var box = h('p.wf-note.wf-notice', { role: 'note', data: { wf: 'note' } }, h('span', h('b', n.label + (n.reason ? ' ' : '')), n.reason || null));
    if (n.undo === 'by') {
      var b = M.ui.button(M.exWfwCopy.undo, function () {
        try { M.wfw.setBy(M.store.state, t.lang || 'en', n.back || 'mixed', Date.now()); M.store.save('wfw-by'); } catch (e) { if (M.errors) M.errors.add('wfw.undo', e.message); }
        M.ui.clear(box); box.appendChild(document.createTextNode(M.exWfwCopy.undone));
      }, { cls: 'quiet small wf-undo', data: { act: 'undo' } });
      box.appendChild(b);
    }
    return box;
  }
  M.exWfwFrame = { frame: frame, note: note, stopwatch: stopwatch, rhythm: rhythm };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
