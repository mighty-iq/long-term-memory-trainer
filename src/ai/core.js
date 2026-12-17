// M.ai, the AI helper (PLAN-v2 §6; CONTRACTS-5 §3; R11). Off by default; a player turns it on, confirms they are an adult
// and picks a route (claude.ai's own Claude when the page has it, else their own key). run(task, input, { signal })
// → Promise of { ok: true, data, route, ms } or { ok: false, code: 'off'|'refused'|'rate'|'budget'|'invalid'|'network'|
// 'aborted', message }: it never throws and never rejects. A call made from a screen stops when the player leaves the
// screen; background work (questions after an import) passes { background: true } and is never started during a session
// (shelf.js queues it). Each task has a time limit; each visit has a budget of calls the player can raise. Messages never
// carry a key: every text that leaves this module passes the scrubber with the keys held in memory. Preferences that are
// not secret (on, adult, route, models, local address) sit in localStorage 'machi:ai:prefs', outside the save.
(function (M) { 'use strict';
  var params = { visitCalls: 120, prefsKey: 'machi:ai:prefs', recentMax: 20 };
  var R = function () { return M.aiRoutes; }, K = function () { return M.aiKeys; }, T = function () { return M.aiTasks; };
  var CODES = { off: 1, refused: 1, rate: 1, budget: 1, invalid: 1, network: 1, aborted: 1 };
  var rt = { prefs: null, used: { calls: 0, ok: 0, in: 0, out: 0 }, extra: 0, subs: [], fg: [], bg: [], recent: [], hooked: false, lastModel: {} };

  function storage() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }
  function blankPrefs() { return { on: false, adult: false, route: null, models: {}, base: '' }; }
  function readPrefs() {
    var p = blankPrefs(), st = storage();
    try { var v = st ? JSON.parse(st.getItem(params.prefsKey) || 'null') : null; if (v && typeof v === 'object') p = Object.assign(p, v); } catch (e) { /* damaged: defaults */ }
    if (!p.models || typeof p.models !== 'object') p.models = {};
    if (p.route && !R().DEF[p.route]) p.route = null;
    p.on = !!p.on; p.adult = !!p.adult; p.base = typeof p.base === 'string' ? p.base.slice(0, 200) : '';
    return p;
  }
  function prefs() { if (!rt.prefs) rt.prefs = readPrefs(); return rt.prefs; }
  function savePrefs() { var st = storage(); if (st) { try { st.setItem(params.prefsKey, JSON.stringify(prefs())); } catch (e) { /* not kept: fine for this visit */ } } }
  function emit(why) { var s = status(); rt.subs.slice().forEach(function (fn) { try { fn(s, why); } catch (e) { /* a listener never breaks the helper */ } }); }
  function onChange(fn) { if (typeof fn === 'function') rt.subs.push(fn); return function () { rt.subs = rt.subs.filter(function (f) { return f !== fn; }); }; }

  // ---- where the page runs ----
  function inClaude() { try { return typeof window !== 'undefined' && !!window.claude && typeof window.claude.use === 'function'; } catch (e) { return false; } }
  function claudeState() { return R()._rt.claude.state; }
  // Is a route usable now? (keys in memory; claude.ai answered; inside claude.ai only Claude can be reached)
  function routeReady(id) {
    var d = R().DEF[id];
    if (!d) return false;
    if (id === 'claude') return claudeState() === 'ready';
    if (inClaude()) return false;
    if (d.adultOnly && !prefs().adult) return false;
    if (d.keyed === true) return K().has(id);
    if (id === 'openai') return R().isLocal(prefs().base) ? !!localModel() : K().has(id);
    return true;
  }
  function label(id) { return (R().DEF[id] && R().DEF[id].label) || ''; }
  // status() → { on, route, ready, label, adult }
  function status() {
    var p = prefs(), on = !!(p.on && p.adult && p.route && R().DEF[p.route]);
    return { on: on, route: on ? p.route : null, ready: on && routeReady(p.route), label: on ? label(p.route) : '', adult: !!p.adult };
  }
  // the routes for the helper screen, recommended first: claude.ai when the page has it, then Anthropic, OpenRouter,
  // Gemini, any OpenAI-compatible endpoint
  function routes() {
    var c = claudeState(), here = inClaude();
    return R().ORDER.map(function (id) {
      var d = R().DEF[id];
      return { id: id, label: d.label, keyed: d.keyed, adultOnly: !!d.adultOnly, ready: routeReady(id),
        available: id === 'claude' ? (c === 'ready' || c === 'pending') : !here, state: id === 'claude' ? c : null };
    }).filter(function (r) { return r.id !== 'claude' || r.available || claudeState() === 'refused'; });
  }
  function recommended() { var c = claudeState(); return c === 'ready' || c === 'pending' ? 'claude' : 'anthropic'; }

  // ---- settings (the helper screen) ----
  function setPrefs(patch) {
    var p = prefs();
    Object.keys(patch || {}).forEach(function (k) {
      if (k === 'models' && patch.models && typeof patch.models === 'object') { Object.keys(patch.models).forEach(function (r) { if (R().DEF[r]) p.models[r] = { small: String((patch.models[r] || {}).small || '').slice(0, 120), mid: String((patch.models[r] || {}).mid || '').slice(0, 120) }; }); }
      else if (k === 'route') p.route = R().DEF[patch.route] ? patch.route : null;
      else if (k === 'base') p.base = String(patch.base || '').trim().slice(0, 200);
      else if (k === 'on' || k === 'adult') p[k] = !!patch[k];
    });
    if (!p.adult) p.on = false;
    savePrefs(); emit('prefs');
    return Object.assign({}, p);
  }
  function turnOn(route) { return setPrefs({ on: true, adult: true, route: route || prefs().route || recommended() }); }
  function turnOff() { abortAll('off'); return setPrefs({ on: false }); }
  // a model on the player's computer has no default name: only the one the player typed (either box; review C8)
  function localModel(tier) { var m = prefs().models.openai || {}; return ((tier && m[tier]) || '').trim() || (m.small || '').trim() || (m.mid || '').trim(); }
  function modelFor(route, tier) {
    var m = prefs().models[route] || {}, d = R().DEF[route];
    if (route === 'openai' && R().isLocal(prefs().base)) return localModel(tier);
    return (m[tier] || '').trim() || (d && d.models[tier]) || '';
  }
  function cap() { return params.visitCalls + rt.extra; }
  // calls: requests sent this visit (answered or not, they count against the budget); ok: those answered
  function usage() { return { calls: rt.used.calls, ok: rt.used.ok, cap: cap(), in: rt.used.in, out: rt.used.out }; }
  function allowMore() { rt.extra += params.visitCalls; emit('budget'); return usage(); }

  // ---- aborting: a screen's calls stop when the player leaves it; everything stops when the page goes ----
  function hook() {
    if (rt.hooked) return;
    rt.hooked = true;
    try { if (M.app && typeof M.app.onScreen === 'function') M.app.onScreen(function () { abortFg('screen'); }); } catch (e) { /* no router: tests */ }
    try { if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', function () { abortAll('page'); }); } catch (e) { /* ignore */ }
  }
  function abortFg(why) { var l = rt.fg; rt.fg = []; l.forEach(function (c) { c.abort(why); }); }
  function abortAll(why) { abortFg(why); var l = rt.bg; rt.bg = []; l.forEach(function (c) { c.abort(why); }); }
  // a controller that joins the caller's signal, the task's time limit and the screen
  function control(opts, ms) {
    var AC = typeof AbortController !== 'undefined' ? AbortController : (globalThis.AbortController || null);
    var ac = AC ? new AC() : null, c = { why: null, signal: ac ? ac.signal : undefined, timer: null };
    c.abort = function (why) { if (c.why) return; c.why = why || 'stop'; clearTimeout(c.timer); if (ac) { try { ac.abort(); } catch (e) { /* ignore */ } } };
    c.done = function () { clearTimeout(c.timer); rt.fg = rt.fg.filter(function (x) { return x !== c; }); rt.bg = rt.bg.filter(function (x) { return x !== c; }); };
    if (ms) c.timer = setTimeout(function () { c.abort('time'); }, ms);
    if (opts.signal) { if (opts.signal.aborted) c.abort('caller'); else if (opts.signal.addEventListener) opts.signal.addEventListener('abort', function () { c.abort('caller'); }); }
    (opts.background ? rt.bg : rt.fg).push(c);
    return c;
  }
  function scrub(s) { return M.aiCheck.scrub(String(s == null ? '' : s), K().all()).slice(0, 400); }
  function no(code, message) { return { ok: false, code: CODES[code] ? code : 'network', message: scrub(message || code) }; }
  function note(task, route, ok, code, ms) {
    rt.recent.push({ task: task, route: route, ok: ok, code: code || null, ms: ms });
    if (rt.recent.length > params.recentMax) rt.recent.shift();
  }
  function rnd() {
    try { var c = globalThis.crypto; if (c && c.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch (e) { /* fall through */ }
    return Math.random();
  }
  var now = function () { return Date.now(); };
  function notReady(route) {
    if (route === 'claude') return claudeState() === 'pending' ? 'Claude is still connecting in this page.' : 'Claude is not available in this view.';
    if (inClaude()) return 'Inside claude.ai only Claude through your plan can be reached.';
    if (route === 'openai' && R().isLocal(prefs().base)) return 'Type the name of the model on your computer (as your model program shows it) on the AI helper screen.';
    return 'The helper needs your key for ' + label(route) + ' (Machi keeps keys only while the page is open).';
  }

  // run(task, input, { signal, background }) → Promise<result> (never rejects)
  function run(task, input, opts) {
    opts = opts || {};
    var t0 = now(), st = null, c = null;
    return Promise.resolve().then(function () {
      hook();
      var rec = T().get(task);
      if (!rec) return no('invalid', 'Unknown task.');
      st = status();
      if (!st.on) return no('off', 'The AI helper is off.');
      if (!st.ready) return no('off', notReady(st.route));
      if (opts.signal && opts.signal.aborted) return no('aborted', 'Stopped.');
      if (rt.used.calls + (rec.calls || 1) > cap()) return no('budget', 'This visit\'s budget of ' + cap() + ' helper calls is used up. You can allow more on the AI helper screen.');
      c = control(opts, rec.timeoutMs);
      var route = st.route;
      var ctx = { rnd: rnd, call: function (req) {
        if (c.why) return Promise.reject(Object.assign(new Error('Stopped.'), { code: 'aborted', ai: true }));
        if (rt.used.calls >= cap()) return Promise.reject(Object.assign(new Error('budget'), { code: 'budget', ai: true }));
        rt.used.calls++;
        var sh = T().shape(rec, req);
        req.tier = req.tier || sh.tier; req.maxOut = req.maxOut || sh.maxOut;
        return R().call(route, req, { key: K().get(route), model: modelFor(route, req.tier), base: route === 'openai' ? prefs().base : '', signal: c.signal }).then(function (r) {
          rt.used.ok++; rt.used.in += (r.usage && r.usage.in) || 0; rt.used.out += (r.usage && r.usage.out) || 0; rt.lastModel[route] = r.model || '';
          emit('usage');
          return r;
        });
      } };
      return rec.run(input || {}, ctx).then(function (data) {
        c.done(); note(task, route, true, null, now() - t0);
        return { ok: true, data: data, route: route, ms: now() - t0 };
      }, function (e) {
        c.done();
        var code = c.why === 'time' ? 'network' : c.why ? 'aborted' : (e && CODES[e.code] ? e.code : (e && e.name === 'AbortError' ? 'aborted' : 'network'));
        var msg = c.why === 'time' ? 'The helper took too long.' : c.why && c.why !== 'caller' ? 'Stopped.' : (e && e.message) || 'Something went wrong.';
        note(task, route, false, code, now() - t0);
        if ((code === 'network' || code === 'invalid') && M.errors && M.errors.add) M.errors.add('ai.' + task, scrub(code + ': ' + msg));
        return no(code, msg);
      });
    }).catch(function (e) {
      if (c) c.done();
      if (M.errors && M.errors.add) M.errors.add('ai.run', scrub(e && e.message));
      return no('network', 'Something went wrong.');
    });
  }
  // a tiny call from a click: checks the route and key, and in claude.ai asks the viewer's consent once
  function test(opts) { return run('test', {}, opts); }

  // the route's model as last reported (for the "AI-made" credit on stored items)
  function modelOf(route) { return rt.lastModel[route] || (route === 'claude' ? 'claude.ai' : modelFor(route, 'mid')); }

  // "Delete everything": the helper forgets every key (memory and device), its preferences and this visit's count, and
  // stops what is running (review C10); the store's reset event calls it
  function reset() {
    abortAll('reset');
    try { K().forget(); } catch (e) { /* no keys module: tests */ }
    rt.prefs = blankPrefs();
    var st = storage();
    if (st) { try { st.removeItem(params.prefsKey); } catch (e) { /* ignore */ } }
    rt.used = { calls: 0, ok: 0, in: 0, out: 0 }; rt.extra = 0; rt.recent = []; rt.lastModel = {};
    emit('reset');
  }
  try { if (M.store && typeof M.store.on === 'function') M.store.on('change', function (e) { if (e && e.from === 'reset') reset(); }); } catch (e) { /* no store: tests */ }

  // two tabs: preferences changed elsewhere arrive here
  try { if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', function (ev) { if (ev && ev.key === params.prefsKey) { rt.prefs = readPrefs(); emit('tab'); } }); } catch (e) { /* ignore */ }
  // a new or forgotten key: an earlier refusal or failed reach of that route no longer describes it
  try { if (M.aiKeys && M.aiKeys.on) M.aiKeys.on(function (route) { rt.recent = route && route !== '*' ? rt.recent.filter(function (x) { return x.route !== route; }) : []; emit('keys'); }); } catch (e) { /* ignore */ }

  M.ai = Object.assign(M.ai || {}, { params: params, status: status, run: run, onChange: onChange, routes: routes, recommended: recommended, prefs: function () { return JSON.parse(JSON.stringify(prefs())); },
    setPrefs: setPrefs, turnOn: turnOn, turnOff: turnOff, modelFor: modelFor, modelOf: modelOf, usage: usage, allowMore: allowMore, test: test, inClaude: inClaude, routeReady: routeReady,
    label: label, recent: function () { return rt.recent.slice(); }, scrub: scrub, abortAll: abortAll, reset: reset,
    _changed: function (why) { emit(why); }, _rt: rt, _reset: function () { rt.prefs = null; rt.used = { calls: 0, ok: 0, in: 0, out: 0 }; rt.extra = 0; rt.recent = []; } });
  // claude.ai's runtime answers later: ask it once, now (the first real call asks the viewer's consent, on a click)
  try { if (typeof window !== 'undefined') R().detect(window); } catch (e) { /* not in a browser */ }
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
