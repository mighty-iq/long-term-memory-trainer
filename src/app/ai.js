// You → AI helper (PLAN-v2 §6; CONTRACTS-5 §1, §3; R11 §2–§6). Off by default. The screen says what leaves the device and
// under whose account, lists the routes with the recommended one first (Claude in claude.ai when the page has it, then
// the player's own key: Anthropic, OpenRouter, Gemini, any OpenAI-compatible endpoint), and turns the helper on with one
// tap that also confirms the player is an adult (Gemini's terms; Anthropic's guidance for products minors may use).
// Inside claude.ai: You → AI helper → "Turn on" (two taps); the same tap makes a tiny test call, which is when claude.ai
// asks the viewer's consent. Keys: typed into a password field, kept in memory, the field emptied at once; "Remember on
// this device" encrypts with a passphrase (src/ai/keys.js); "Forget" clears both. Every text here is plain (textContent).
(function (M) { 'use strict';
  var C = M.aiCopy = {
    title: 'AI helper',
    off: 'Off', on: 'On', ready: 'ready', needsKey: 'needs your key', needsModel: 'needs a model name', connecting: 'connecting',
    intro: 'Optional. With the helper on, Machi writes application questions from the texts on your Shelf, grades answers you write in your own words, and explains mistakes. Everything else in Machi works without it.',
    leaveH: 'What leaves your device',
    leave: 'Only when the helper works: the part of your text a question is about (never your whole shelf unless you ask), your answer, and Machi\'s instructions go to the service you choose, under your own account. No save, no other texts, no name. Everything the helper makes is marked AI-made, and you can mark any of it wrong.',
    pick: 'Choose how Machi reaches a model', recommended: 'Recommended',
    routes: {
      claude: 'No key needed: it uses your claude.ai plan. claude.ai asks you once before the first answer.',
      anthropic: 'Your own Anthropic API key. Pay as you go: about $1–3 a month for daily use. Buy a small credit and leave auto-reload off; that caps what the key can spend.',
      openrouter: 'One key for many models. When you make the key, give it a spending limit and an expiry.',
      gemini: 'Adults only, by Google\'s terms. On Google\'s free plan, what you send may be used to improve its products and read by people there; a paid key keeps it out of that.',
      openai: 'OpenAI with your key, or a model running on this computer (Ollama or LM Studio).'
    },
    claudeLooking: 'Looking for Claude in this page…', claudeRefused: 'claude.ai did not allow Claude for this page. You can still use your own key in the web version.',
    insideClaude: 'Inside claude.ai only Claude through your plan can be reached. Your own keys work in the web version of Machi or the offline file.',
    turnOn: 'Turn on (I am 18 or older)', adultLine: 'Turning it on confirms you are 18 or older, as the providers\' terms ask.',
    turnOff: 'Turn off', change: 'Change how Machi reaches a model', use: 'Use this',
    keyLabel: 'API key', keyPh: 'paste your key', keySave: 'Use this key', keyIn: function (h) { return (h ? 'Your key ending in ' + h : 'Your key') + ' is in memory until you close Machi.'; },
    keyNone: 'No key yet. It stays in this tab\'s memory until you close Machi.', forget: 'Forget the key',
    rememberH: 'Remember on this device', rememberLine: 'Encrypted with a passphrase that only you know (it is never stored). Anyone who uses this browser still needs the passphrase.',
    passLabel: 'Passphrase (8 characters or more)', remember: 'Remember', unlock: 'Unlock', remembered: 'Remembered on this device, encrypted.',
    rememberNo: 'This browser view cannot store an encrypted key: the key stays in memory only.',
    why: { short: 'The passphrase needs 8 characters or more.', wrong: 'That passphrase does not open the saved key.', unsupported: 'This browser view cannot encrypt keys.', failed: 'The key could not be stored.', 'no-key': 'Add a key first.', none: 'No key is saved on this device.' },
    test: 'Test', testing: 'Asking…', testOk: function (ms) { return 'It answered in ' + (ms / 1000).toFixed(1) + ' s. The helper is ready.'; },
    baseLabel: 'Address', basePh: 'https://api.openai.com/v1', baseNote: 'Machi can reach OpenAI, OpenRouter, Anthropic, Gemini and a model on this computer (http://localhost…). Reach other providers through OpenRouter.',
    local: 'A model on this computer: Ollama: set OLLAMA_ORIGINS to allow this page (or *) and restart Ollama; address http://localhost:11434/v1. LM Studio: switch on CORS in its local server settings; address http://localhost:1234/v1. Your browser may ask to let this page reach your computer.',
    modelsH: 'Models', modelMid: 'For writing questions', modelSmall: 'For grading and explaining', modelNote: 'Leave empty for Machi\'s choice.',
    localModel: 'Model name', localModelPh: 'for example llama3.2', localModelNote: 'A model on your computer has no default: type its name as your model program lists it (in Ollama: ollama list). Machi uses it for every task.',
    usage: function (u) { return 'This visit: ' + u.calls + ' of ' + u.cap + ' helper calls.'; }, more: 'Allow more this visit',
    withoutH: 'Without the helper', where: 'Where it shows up: on a book of your Shelf ("Make application questions"), after you recall a part ("Grade my answer"), and after a miss in Word for word or on the Shelf ("Explain").',
    aiMade: 'AI-made', codes: { off: 'The helper is off.', refused: 'Refused', rate: 'Too many requests for now', budget: 'Budget used up', invalid: 'An unexpected answer', network: 'Could not reach it', aborted: 'Stopped' }
  };
  var A = function () { return M.ai; }, K = function () { return M.aiKeys; };

  // what a route still needs, in two or three words (null when it is ready)
  var localNoModel = function (s) { return s.route === 'openai' && M.aiRoutes.isLocal(A().prefs().base) && !A().modelFor('openai', 'mid'); };
  function needs(s) { return s.ready ? null : s.route === 'claude' ? C.connecting : localNoModel(s) ? C.needsModel : C.needsKey; }
  function summary() {
    if (!A()) return null;
    var s = A().status();
    if (!s.on) return C.off;
    return C.on + ' · ' + s.label + (s.ready ? '' : ' · ' + needs(s));
  }
  function field(id, label, attrs) {
    var h = M.ui.h, i = h('input#' + id, Object.assign({ type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }, attrs || {}));
    return { el: h('label.ai-field', { for: id }, h('span.label', label), i), input: i };
  }
  // one tiny call from a click: it checks the route and the key (and asks claude.ai's consent the first time)
  function testNow(msg, btn) {
    btn.disabled = true; btn.textContent = C.test === btn.textContent ? C.testing : btn.textContent;
    msg.textContent = C.testing;
    return A().test().then(function (r) {
      btn.disabled = false; btn.textContent = C.test;
      msg.textContent = r.ok ? C.testOk(r.ms) : (C.codes[r.code] || r.code) + (r.message ? ': ' + r.message : '');
      msg.setAttribute('data-ok', r.ok ? '1' : '0');
      return r;
    });
  }

  function routeCard(r, chosen, onPick) {
    var h = M.ui.h, rec = A().recommended() === r.id;
    var note = r.id === 'claude' && r.state === 'pending' ? C.claudeLooking : r.id === 'claude' && r.state === 'refused' ? C.claudeRefused : C.routes[r.id];
    var input = h('input', { type: 'radio', name: 'ai-route', value: r.id, checked: chosen === r.id, disabled: !r.available });
    input.addEventListener('change', function () { if (input.checked) onPick(r.id); });
    return h('label.ai-route' + (chosen === r.id ? '.is-on' : '') + (r.available ? '' : '.is-off'), { data: { route: r.id } }, input,
      h('span.ai-route-t', h('b', A().label(r.id)), rec ? h('span.ai-rec', C.recommended) : null, h('span.ai-route-n', note)));
  }

  function keyBlock(route, msg, redraw) {
    var h = M.ui.h, box = h('div.ai-key'), keyed = route !== 'claude';
    if (!keyed) return null;
    var has = K().has(route), rem = K().remembered(route);
    box.appendChild(h('p.ai-line', { data: { k: 'key-state' } }, has ? C.keyIn(K().hint(route)) : C.keyNone));
    if (!has && rem) {
      var up = field('ai-unlock', C.passLabel, { type: 'password', autocomplete: 'current-password' });
      box.appendChild(h('p.ai-line', C.remembered));
      box.appendChild(up.el);
      box.appendChild(h('div.ai-row', M.ui.button(C.unlock, function () {
        var p = up.input.value; up.input.value = '';
        K().unlock(route, p).then(function (r) { msg.textContent = r.ok ? '' : C.why[r.why] || r.why; redraw(); });
      }, { cls: 'primary', data: { act: 'ai-unlock' } }), M.ui.button(C.forget, function () { K().forget(route); redraw(); }, { cls: 'quiet small', data: { act: 'ai-forget' } })));
      return box;
    }
    var kf = field('ai-key', C.keyLabel, { type: 'password', autocomplete: 'off', placeholder: C.keyPh });
    box.appendChild(kf.el);
    var row = h('div.ai-row');
    row.appendChild(M.ui.button(C.keySave, function () {
      var v = kf.input.value; kf.input.value = ''; // the field never keeps the key
      if (!String(v || '').trim()) return;
      K().set(route, v); redraw();
    }, { cls: 'primary', data: { act: 'ai-key-save' } }));
    if (has) row.appendChild(M.ui.button(C.forget, function () { K().forget(route); redraw(); }, { cls: 'quiet small', data: { act: 'ai-forget' } }));
    box.appendChild(row);
    if (has && !rem) {
      if (K().canRemember()) {
        var pf = field('ai-pass', C.passLabel, { type: 'password', autocomplete: 'new-password' });
        box.appendChild(h('details.ai-more', h('summary', C.rememberH), h('p.ai-line', C.rememberLine), pf.el,
          h('div.ai-row', M.ui.button(C.remember, function () {
            var p = pf.input.value; pf.input.value = '';
            K().remember(route, p).then(function (r) { msg.textContent = r.ok ? C.remembered : C.why[r.why] || r.why; redraw(); });
          }, { cls: '', data: { act: 'ai-remember' } }))));
      } else box.appendChild(h('p.ai-line.muted', C.rememberNo));
    } else if (has && rem) box.appendChild(h('p.ai-line.muted', C.remembered));
    return box;
  }
  function openaiBlock(redraw) {
    var h = M.ui.h, p = A().prefs(), bf = field('ai-base', C.baseLabel, { type: 'url', placeholder: C.basePh, value: p.base || '' });
    bf.input.addEventListener('change', function () { A().setPrefs({ base: bf.input.value }); redraw(); });
    return h('div.ai-openai', bf.el, h('p.ai-line.muted', C.baseNote), h('p.ai-line.muted', C.local));
  }
  function modelsBlock(route, redraw) {
    if (route === 'claude') return null;
    var h = M.ui.h, p = A().prefs(), m = p.models[route] || {}, d = M.aiRoutes.DEF[route];
    if (route === 'openai' && M.aiRoutes.isLocal(p.base)) {
      // a model on this computer: one name, asked for in the open, never a default name (review C8)
      var one = field('ai-m-local', C.localModel, { placeholder: C.localModelPh, value: (m.mid || m.small || '').trim() });
      one.input.addEventListener('change', function () { var v = one.input.value; A().setPrefs({ models: { openai: { mid: v, small: v } } }); redraw(); });
      return h('div.ai-local', one.el, h('p.ai-line.muted', C.localModelNote));
    }
    var mid = field('ai-m-mid', C.modelMid, { placeholder: d.models.mid, value: m.mid || '' }), small = field('ai-m-small', C.modelSmall, { placeholder: d.models.small, value: m.small || '' });
    var save = function () { var o = {}; o[route] = { mid: mid.input.value, small: small.input.value }; A().setPrefs({ models: o }); };
    mid.input.addEventListener('change', save); small.input.addEventListener('change', save);
    return h('details.ai-more', h('summary', C.modelsH), mid.el, small.el, h('p.ai-line.muted', C.modelNote));
  }

  function render(root) {
    var h = M.ui.h, page = h('div.page.ai-page'), off = [];
    var tabs = M.app.tabs && M.app.tabs.visible && M.app.tabs.unlocked();
    page.appendChild(h('header.page-head', tabs ? M.app.link('you', '← You', 'btn quiet small back') : M.app.link('home', '← Today', 'btn quiet small back'), h('h1', C.title)));
    var body = h('div.ai-body'), msg = h('p.ai-msg', { role: 'status', 'aria-live': 'polite' });
    var picked = null, changing = false;
    function redraw() {
      M.ui.clear(body);
      var s = A().status(), p = A().prefs(), here = A().inClaude();
      body.appendChild(h('p.ai-state', { data: { on: s.on ? '1' : '0', ready: s.ready ? '1' : '0' } }, h('span.ai-pill' + (s.on ? '.is-on' : ''), s.on ? C.on : C.off), s.on ? ' ' + s.label + ' · ' + (s.ready ? C.ready : needs(s)) : ''));
      body.appendChild(h('p.ai-intro', C.intro));
      body.appendChild(h('section.ai-leave', h('h2', C.leaveH), h('p', C.leave)));
      var route = picked || p.route || A().recommended();
      if (!s.on || changing) {
        body.appendChild(h('h2.ai-h', C.pick));
        if (here) body.appendChild(h('p.ai-line.muted', C.insideClaude));
        var list = h('div.ai-routes', { role: 'radiogroup', 'aria-label': C.pick });
        A().routes().forEach(function (r) { list.appendChild(routeCard(r, route, function (id) { picked = id; if (s.on) { A().setPrefs({ route: id }); changing = false; } redraw(); })); });
        body.appendChild(list);
        if (!s.on) {
          var go = M.ui.button(C.turnOn, function () {
            A().turnOn(route);
            picked = null; changing = false; redraw();
            // claude.ai: this click is the first call, which asks the viewer's consent
            if (route === 'claude' && A().status().ready) { var tb = body.querySelector('[data-act="ai-test"]'); if (tb) testNow(msg, tb); }
          }, { cls: 'primary big', data: { act: 'ai-on' } });
          body.appendChild(h('div.ai-row', go));
          body.appendChild(h('p.ai-line.muted', C.adultLine));
        }
      }
      if (s.on) {
        var r = s.route;
        body.appendChild(h('h2.ai-h', A().label(r)));
        if (r === 'openai') body.appendChild(openaiBlock(redraw));
        var kb = keyBlock(r, msg, redraw);
        if (kb) body.appendChild(kb);
        var mb = modelsBlock(r, redraw);
        if (mb) body.appendChild(mb);
        var tb = M.ui.button(C.test, function () { testNow(msg, tb); }, { cls: '', data: { act: 'ai-test' } });
        tb.disabled = !s.ready;
        var u = A().usage();
        body.appendChild(h('div.ai-row', tb, changing ? null : M.ui.button(C.change, function () { changing = true; redraw(); }, { cls: 'quiet small', data: { act: 'ai-change' } })));
        body.appendChild(msg);
        body.appendChild(h('p.ai-line.muted', { data: { k: 'usage' } }, C.usage(u), ' ', u.calls >= u.cap * 0.8 ? M.ui.button(C.more, function () { A().allowMore(); redraw(); }, { cls: 'quiet small', data: { act: 'ai-more' } }) : null));
        body.appendChild(h('div.ai-row', M.ui.button(C.turnOff, function () { A().turnOff(); picked = null; changing = false; msg.textContent = ''; redraw(); }, { cls: 'quiet', data: { act: 'ai-off' } })));
      } else body.appendChild(msg);
      body.appendChild(h('section.ai-without', h('h2', C.withoutH), h('p', C.where),
        h('ul', ['questions', 'grade', 'explain'].map(function (t) { return h('li', M.aiTasks.TASKS[t].fallback); }))));
    }
    redraw();
    off.push(A().onChange(function (s, why) { if (why === 'claude' || why === 'tab') redraw(); }));
    page.appendChild(body);
    root.appendChild(page);
    return function () { off.forEach(function (f) { f(); }); };
  }

  M.app = M.app || {};
  M.app.ai = { summary: summary, copy: C };
  if (M.app.screens) M.app.screens.ai = { render: render, onBack: function () { M.app.go(M.app.tabs && M.app.tabs.unlocked() ? 'you' : 'home', null, { fromPop: true }); } };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
