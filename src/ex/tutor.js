// Inline tutorial (two-minute start). The first time an answer layout appears, the trial opens with a practice
// round on another item: a one-line caption names what to do and the answer, the practice answer sits in a
// different slot from the real one (and from the last practice), and nothing is recorded. The very first practice
// ends with the scoring rule. Then the real trial renders and its onset is stamped again (host.restamp()), so the
// practice never touches the counted response time.
(function (M) { 'use strict';
  // The scoring rule, as the engine grades (M.fsrs.grade): wrong → again; hint, near miss or very slow → hard; right → good.
  var RULE = 'From here on, answers count. Right: the item waits longer before it comes back. ' +
    'A hint, a near miss or a long pause: it comes back sooner. A miss: you enter the answer once and meet it again soon.';
  var cur = null;
  var api = { RULE: RULE, lastSlot: null };

  function needs(key) { return !!key && !M.exu.seen('lay:' + key); }

  // run(host, spec, onDone). spec: { key, caption, answerIdx, answer, build(el, finish) } or null (no practice item:
  // only the scoring rule is shown, if it has not been). build renders .ex-top and the controls into el and calls
  // finish({ correct, rightIdx }) once.
  function run(host, spec, onDone) {
    var h = M.ui.h, el = host.el, U = M.exu;
    var showRule = !U.seen('rule');
    if (!spec && !showRule) { onDone(); return; }
    M.ui.clear(el);
    el.classList.add('is-prac');
    var head = h('div.ex-prac-head', h('p.ex-prac-tag.label', spec ? 'Practice · this one does not count' : 'Before the first answer that counts'));
    el.appendChild(head);
    var ended = false;
    function cont() {
      cur = null;
      if (spec) U.mark('lay:' + spec.key);
      U.mark('rule');
      el.classList.remove('is-prac');
      el.classList.remove('ex-solo');
      M.ui.clear(el);
      onDone();
    }
    function end(res) {
      if (ended) return;
      ended = true;
      if (head.parentNode !== el) el.insertBefore(head, el.firstChild);
      Array.prototype.slice.call(el.children).forEach(function (c) { if (c !== head) el.removeChild(c); });
      Array.prototype.slice.call(head.children).forEach(function (c) { if (!c.classList.contains('ex-prac-tag')) head.removeChild(c); });
      el.classList.add('ex-solo');
      var box = h('div.ex-prac-end', { role: 'status' });
      if (spec) box.appendChild(h('p.ex-prac-verdict', res && res.correct ? '✓ That’s it.' : 'That one was not it: the answer was “' + spec.answer + '”. Now you know how it works.'));
      if (showRule) box.appendChild(h('p.ex-rule', RULE));
      else box.appendChild(h('p.ex-prac-next', 'Next: one that counts.'));
      var go = M.ui.button(showRule ? 'Got it' : 'Continue', cont, { cls: 'primary big', data: { prac: 'continue' } });
      box.appendChild(go);
      el.appendChild(box);
      U.focusSoon(go);
    }
    if (!spec) { end(null); return; }
    head.appendChild(U.caption(spec.caption));
    cur = { key: spec.key, answerIdx: spec.answerIdx, answer: spec.answer, tiles: spec.tiles || null, typed: spec.typed || null };
    if (spec.answerIdx != null) api.lastSlot = spec.answerIdx;
    try {
      spec.build(el, function (res) { end(res || {}); });
      // the practice label and caption go with the stimulus (left column on sideways phones)
      var top = el.querySelector(':scope > .ex-top');
      if (top && !ended) top.insertBefore(head, top.firstChild);
    } catch (e) { if (M.errors) M.errors.add('ex.practice', spec.key + ': ' + e.message); end({ correct: false }); }
  }

  // wrap(host, key, makeSpec, render): render the real trial, after a practice round if this layout is new.
  function wrap(host, key, makeSpec, render) {
    if (!needs(key) && M.exu.seen('rule')) { render(); return; }
    var spec = null;
    if (needs(key)) { try { spec = makeSpec(); } catch (e) { if (M.errors) M.errors.add('ex.practice', key + ': ' + e.message); spec = null; } }
    if (!spec && !needs(key) && M.exu.seen('rule')) { render(); return; }
    if (!spec && needs(key)) M.exu.mark('lay:' + key);
    run(host, spec, function () { render(); host.restamp(); });
  }

  // The tutorial ends with the first session: its results sheet carries the Chimera invite, once (REQUESTS: a
  // results hook from the shell would replace this wrapper).
  function firstEnd() {
    var scr = M.app && M.app.screens && M.app.screens.results;
    if (!scr || scr._exFirst) return;
    var orig = scr.render;
    scr.render = function (root, r) {
      var out = orig.apply(this, arguments);
      try {
        if (r && r.head && r.answers > 0 && !M.exu.seen('first-end')) {
          var h = M.ui.h, sheet = root.querySelector('.results'), back = root.querySelector('.res-back');
          if (sheet) {
            sheet.insertBefore(h('div.ex-first', { data: { first: 'end' } },
              h('p', h('b', 'First session done. '), 'Machi plans when each item comes back, so return whenever it suits you.'),
              M.app.chimera.invite('Questions, ideas or results to share? Join the Chimera community on Discord')), back || null);
            M.exu.mark('first-end');
            M.store.save('first-end');
          }
        }
      } catch (e) { if (M.errors) M.errors.add('ex.first-end', e.message); }
      return out;
    };
    scr._exFirst = true;
  }
  firstEnd();

  api.needs = needs; api.run = run; api.wrap = wrap;
  api.current = function () { return cur; };
  M.exTutor = api;
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
