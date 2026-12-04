// One active-time clock for everything that reports practice time (session end, results, log, playtest).
// It runs only while started and not paused for any reason (user pause, sheet or modal, hidden tab), and its
// reading stops at the idle limit past the last input, because timers fire late after sleep.
// A second pause while paused keeps the first pause's start time. Activity that is not a tap or a key (audio playing in a
// story, Ear or the Drift radio) counts through M.clock.activity(), which every started clock hears.
(function (M) { 'use strict';
  var IDLE_MS = 60000; // one place for the idle limit (an untimed recall can take a long think; 60 s is generous)
  var live = []; // started clocks (activity() reaches them)

  function defaultNow() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function create(opts) {
    opts = opts || {};
    var now = opts.now || defaultNow;
    var idle = opts.idleMs > 0 ? opts.idleMs : IDLE_MS;
    var started = false, acc = 0, segStart = null, lastInput = 0, pausedAt = null;
    var reasons = {};

    function running() { return started && !Object.keys(reasons).length; }
    function segment(t) { return segStart == null ? 0 : Math.max(0, Math.min(t, lastInput + idle) - segStart); }
    function open(t) { segStart = t; lastInput = t; }
    function close(t) { acc += segment(t); segStart = null; }

    var c = {
      start: function () {
        if (started) return c;
        started = true;
        if (live.indexOf(c) < 0) live.push(c);
        if (running()) open(now()); else pausedAt = now();
        return c;
      },
      stop: function () {
        var i = live.indexOf(c);
        if (i >= 0) live.splice(i, 1);
        if (!started) return c;
        if (running()) close(now());
        started = false; segStart = null;
        return c;
      },
      pause: function (reason) {
        reason = reason || 'user';
        if (reasons[reason]) return c;
        var t = now();
        if (running()) { close(t); pausedAt = t; } else if (pausedAt == null) pausedAt = t;
        reasons[reason] = true;
        return c;
      },
      resume: function (reason) {
        reason = reason || 'user';
        if (!reasons[reason]) return c;
        delete reasons[reason];
        if (running()) { open(now()); pausedAt = null; }
        return c;
      },
      // Any player input (tap, key). After an idle gap the time past the limit is dropped.
      input: function () {
        var t = now();
        if (running()) {
          if (t - lastInput > idle) { close(t); open(t); } else lastInput = t;
        }
        return c;
      },
      read: function () { return Math.round(acc + (running() ? segment(now()) : 0)); },
      running: running,
      started: function () { return started; },
      paused: function () { return started && !running(); },
      pausedAt: function () { return pausedAt; },
      reasons: function () { return Object.keys(reasons); },
      // Restore a reading (continuing an interrupted session): adds earlier active time.
      add: function (ms) { if (ms > 0) acc += ms; return c; }
    };
    return c;
  }

  // Something the player is attending to without touching the screen (a clip starts or ends): counts as input.
  function activity() { live.slice().forEach(function (c) { c.input(); }); }

  M.clock = { create: create, IDLE_MS: IDLE_MS, activity: activity };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
