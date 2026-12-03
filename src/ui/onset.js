// Stimulus onset = the timestamp of the animation frame that shows it (performance.now() timebase, the same as
// input events' timeStamp). A late or dropped frame (the next frame came > LATE_MS after it) makes the onset
// uncertain: the trial's response time is then voided and never charged to the player.
(function (M) { 'use strict';
  var LATE_MS = 50;
  function onset(el, cb) {
    var cancelled = false;
    var raf = (typeof requestAnimationFrame === 'function') ? requestAnimationFrame : function (f) { return setTimeout(function () { f(performance.now()); }, 16); };
    raf(function (t1) {
      if (cancelled) return;
      raf(function (t2) {
        if (cancelled) return;
        var gone = !!el && el.isConnected === false;
        cb(gone ? null : t1, { late: gone || (t2 - t1) > LATE_MS, gap: t2 - t1, gone: gone });
      });
    });
    return { cancel: function () { cancelled = true; } };
  }
  M.ui = M.ui || {};
  M.ui.onset = onset;
  M.ui.onset.LATE_MS = LATE_MS;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
