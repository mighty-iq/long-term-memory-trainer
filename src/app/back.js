// The phone's Back (v2.1): one history entry for every step back from where the player is to Today, so each press of Back
// is one step inside Machi and Back on Today leaves in one press. src/app/router.js says how many steps there are and what
// a step does; this file keeps the browser's history in line with that. No DOM in here (it runs in Node for the tests).
//
// A browser's Back steps over entries that a page added without the player's own tap or key press, so an entry is added
// only after one, never in answer to a Back (v2.0.1 did, and the second Back closed the app):
// - Chrome: one entry added without a tap makes it step over ALL entries of the page; after a Back the taps before it no
//   longer count; one new tap lets a page add as many entries as it needs.
// - Safari: steps over an entry whose last tap was more than ten seconds earlier.
// - Firefox: steps over an entry during which nobody tapped, so entries added in one go count as one: one per tap there.
// An entry that is missing and has no tap yet waits for the next one. Entries too many (a tap on "← You", the pause
// button) are left with history.go, which no browser's rule concerns; its popstate is told from a Back by the depth.
// The state on each entry: { machi: <screen>, d: <steps above Today> }.
(function (M) { 'use strict';
  var TAP_MS = 8000;       // how long after a tap entries may be added (Safari's limit is 10 s)
  var CLICK_MS = 350;      // a tap without a click (or a typed letter) still adds what is missing, this much later
  var GIVE_UP_MS = 4000;   // a step of our own that the browser never took

  // Keys that no browser takes as the player acting on the page: modifiers alone, Escape, the browser's own keys.
  var NOT_KEYS = /^(Alt|AltGraph|CapsLock|Control|Fn|FnLock|Hyper|Meta|NumLock|OS|ScrollLock|Shift|Super|Symbol|SymbolLock|Esc|Escape|Browser.*|GoBack|GoHome|Unidentified)$/;
  // Does this event count as the player's own tap or key press? active: navigator.userActivation.isActive (undefined
  // where there is no such thing); false means the browser itself did not count it.
  function counts(ev, active) {
    if (!ev || !ev.isTrusted || active === false) return false;
    switch (ev.type) {
      case 'keydown': return typeof ev.key === 'string' && !NOT_KEYS.test(ev.key) && !ev.altKey && !ev.ctrlKey && !ev.metaKey;
      case 'pointerdown': return ev.pointerType === 'mouse';
      case 'pointerup': return ev.pointerType !== 'mouse';
      case 'mousedown': case 'touchend': case 'click': return true;
      default: return false;
    }
  }
  // Steps above Today of an entry, from its state; null when the entry is not one of ours. v2.0.1 wrote no depth: one
  // entry above Today's at most.
  function depth(s) {
    if (!s || typeof s !== 'object' || typeof s.machi !== 'string') return null;
    return typeof s.d === 'number' && s.d >= 0 ? s.d : s.machi === 'home' ? 0 : 1;
  }

  // o: { history, trail() → the names from Today to here, back(to, from), forward(name, to), hash(name), now(), soon(fn),
  //      later(fn, ms) → id, cancel(id), hidden() → is the page out of sight, onePerTap }
  function create(o) {
    var H = o.history, at = 0, going = null, tap = null, timer = null, queued = false;
    function state() { try { return H.state; } catch (e) { return null; } }
    function write(push, name, d) {
      try {
        var url = '#' + o.hash(name), s = { machi: name, d: d };
        if (push) H.pushState(s, '', url); else H.replaceState(s, '', url);
        return true;
      } catch (e) { return false; } // sandboxed preview: Machi runs without a history of its own
    }
    // leave the entries above the depth `to`: the popstate that lands on it is ours, not the player's Back
    function leave(to) {
      going = to;
      try { H.go(to - at); } catch (e) { going = null; return; }
      timer = o.later(function () {
        // it never came (no such entry any more, or the page around this frame moved instead): this entry is the right
        // one from now on
        timer = null; going = null;
        var d = depth(state()), names = o.trail();
        if (d != null) at = d;
        if (at > names.length - 1) { at = names.length - 1; write(false, names[at], at); }
        sync();
      }, GIVE_UP_MS);
    }
    function sync() {
      queued = false;
      if (going != null) return; // its popstate comes back here
      var names = o.trail(), want = names.length - 1, s;
      if (at > want) { if (!o.hidden()) leave(want); return; } // out of sight the page may be on its way out: later
      while (at < want && tap != null && o.now() - tap <= TAP_MS) {
        if (!write(true, names[at + 1], at + 1)) break;
        at++;
        if (o.onePerTap) tap = null;
      }
      // the entry the player is on carries the name of the screen they are on
      s = state();
      if (depth(s) !== at || s.machi !== names[want]) write(false, names[want], at);
    }
    // the screen, a pause or a sheet changed: once, after everything this tap changes
    function changed() { if (queued) return; queued = true; o.soon(sync); }
    // The player's own tap or key press (see counts). settled: its click, whose handlers have run by the next task.
    function acted(settled) {
      tap = o.now();
      if (at < o.trail().length - 1) o.later(sync, settled ? 0 : CLICK_MS);
    }
    // popstate: our own step arrived, or the player went back or forward (one entry, or several from a long press)
    function popped(s) {
      var from = going != null ? going : at, mine = going != null, to = depth(s);
      if (timer != null) { o.cancel(timer); timer = null; }
      going = null;
      if (to == null) { at = from + 1; tap = null; write(false, o.trail().slice(-1)[0], at); sync(); return; } // an address typed by hand (#…): one entry above, left again
      at = to;
      if (mine && to === from) { sync(); return; }
      tap = null; // the browser no longer counts the taps before it
      if (to < from) o.back(to, from); else if (to > from) o.forward(s.machi, to);
      sync();
    }
    // the page starts, or comes back from the browser's page cache: where its history stands
    function start() { var d = depth(state()); at = d == null ? 0 : d; going = null; tap = null; }
    return { start: start, changed: changed, acted: acted, popped: popped, sync: sync,
      at: function () { return at; }, missing: function () { return Math.max(0, o.trail().length - 1 - at); }, going: function () { return going; } };
  }

  M.back = { create: create, counts: counts, depth: depth, TAP_MS: TAP_MS, CLICK_MS: CLICK_MS, GIVE_UP_MS: GIVE_UP_MS };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
