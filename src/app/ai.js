// You → AI helper (PLAN-v2 §6; CONTRACTS-5 §1, §3; R11 §2–§6). Off by default. The screen says what leaves the device and
// under whose account, lists the routes with the recommended one first (Claude in claude.ai when the page has it, then
// the player's own key: Anthropic, OpenRouter, Gemini, any OpenAI-compatible endpoint), and turns the helper on with one
// tap that also confirms the player is an adult (Gemini's terms; Anthropic's guidance for products minors may use).
// Inside claude.ai: You → AI helper → "Turn on" (two taps); the same tap makes a tiny test call, which is when claude.ai
// asks the viewer's consent. Keys: typed into a password field, kept in memory, the field emptied at once; "Remember the
// key on this device" locks it with a password the player chooses (src/ai/keys.js); "Forget" clears both. Every text here
// is plain (textContent). A fresh player's run (fp2-ai) asked for plain words, a reply to every tap and a disclosure
// that stays open: the key field says when nothing was taken, the count says sent and answered, and a redraw keeps what
// was open.
(function (M) { 'use strict';
  var C = M.aiCopy = {
    title: 'AI helper',
    off: 'Off', on: 'On', ready: 'ready', needsKey: 'needs your key', needsModel: 'needs a model name', connecting: 'connecting',
    unreached: 'not reached yet: check the connection, then press Test', keyRefused: 'the service refused the key: check it, then press Test',
    intro: 'Optional. With the helper on, Machi writes application questions from the texts on your Shelf, grades answers you write in your own words, and explains mistakes. Everything else in Machi works without it.',
    leaveH: 'What leaves your device',
    leave: 'Only when the helper works: the part of your text a question is about (never your whole shelf unless you ask), your answer, and the instructions Machi writes for the model go to the service you choose, under your own account there (your key or your claude.ai plan). No save, no other texts, no name. Everything the helper makes is marked AI-made, and you can mark any of it wrong.',
    pick: 'Choose how Machi reaches a model', recommended: 'Recommended',
    routes: {
      claude: 'No key needed: it uses your claude.ai plan. claude.ai asks you once before the first answer.',
      anthropic: 'Your own Anthropic API key. Pay as you go: about $1–3 a month for daily use. Put a small amount of credit on your Anthropic account and keep automatic refills switched off: then the key can never spend more than that amount.',
      openrouter: 'One key for many models. When you make the key on OpenRouter, set the most it may ever spend and a date after which it stops working.',
      gemini: 'Adults only, by Google\'s terms. On Google\'s free plan, what you send may be used to improve its products and read by people there; a paid key keeps it out of that.',
      openai: 'OpenAI with your key, or a model running on your own computer (free programs such as Ollama or LM Studio run one; no key needed).'
    },
    claudeLooking: 'Looking for Claude in this page…', claudeRefused: 'claude.ai did not allow Claude for this page. You can still use your own key in the web version.',
    insideClaude: 'Inside claude.ai only Claude through your plan can be reached. Your own keys work in the web version of Machi or the offline file.',
    turnOn: 'Turn on (I am 18 or older)', adultLine: 'Turning it on confirms you are 18 or older, as the providers\' terms ask.',
    turnOff: 'Turn off', change: 'Change how Machi reaches a model', use: 'Use this',
    keyLabel: 'API key', keyPh: 'paste your key', keySave: 'Use this key',
    keyIn: function (h) { return 'Machi holds your key' + (h ? ' (it ends in ' + h + ')' : '') + ' only while this page is open: closing Machi forgets it.'; },
    keyNone: 'No key yet. Paste it into the field below and press "Use this key". Machi keeps it only while this page is open.',
    keyEmpty: 'No key was taken: the field was empty. Tap the field, paste your key, then press "Use this key".',
    keyTaken: function (h) { return 'Key taken' + (h ? ': it ends in ' + h : '') + '. Press Test to check that it works.'; },
    forget: 'Forget the key',
    rememberH: 'Remember the key on this device', rememberLine: 'Machi locks the key with a password you choose and never stores that password. After you close Machi, you type the password to use the key again; without it nobody on this browser can use the key.',
    passLabel: 'Password for the key (8 characters or more)', remember: 'Lock and remember', unlock: 'Unlock', remembered: 'Remembered on this device, locked with your password.',
    rememberNo: 'This browser view cannot store a locked key: Machi keeps the key only while this page is open.',
    why: { short: 'The password needs 8 characters or more.', wrong: 'That password does not unlock the saved key.', unsupported: 'This browser view cannot lock keys.', failed: 'The key could not be stored.', 'no-key': 'Add a key first.', none: 'No key is saved on this device.' },
    test: 'Test', testing: 'Asking…', testOk: function (ms) { return 'It answered in ' + (ms / 1000).toFixed(1) + ' s. The helper is ready.'; },
    baseLabel: 'Address', basePh: 'https://api.openai.com/v1', baseNote: 'Machi can reach OpenAI, OpenRouter, Anthropic, Gemini and a model on this computer (http://localhost…). Reach other providers through OpenRouter.',
    local: 'Only for a model running on your computer. Ollama: set OLLAMA_ORIGINS to allow this page (or *) and restart Ollama; address http://localhost:11434/v1. LM Studio: switch on CORS in its local server settings; address http://localhost:1234/v1. Your browser may ask to let this page reach your computer.',
    modelsH: 'Models', modelMid: 'For writing questions', modelSmall: 'For grading and explaining', modelNote: 'Leave empty for Machi\'s choice.',
    localModel: 'Model name', localModelPh: 'for example llama3.2', localModelNote: 'A model on your computer has no default: type its name as your model program lists it (in Ollama: ollama list). Machi uses it for every task.',
    usage: function (u) { return 'This visit Machi has asked the AI service ' + u.calls + (u.calls === 1 ? ' time' : ' times') + ' and got ' + u.ok + (u.ok === 1 ? ' reply' : ' replies') + ' (up to ' + u.cap + ' a visit).'; }, more: 'Allow more this visit',
    fromShelf: 'To make application questions for your book, turn the helper on here (and add your key), then go back to the book.', backBook: 'Back to the book',
    fromShelfReady: 'The helper is ready: go back to the book and press its button again.',
    withoutH: 'Without the helper', where: 'Where it shows up: on a book of your Shelf ("Make application questions with the AI helper"), after you recall a part ("Grade my answer"), and after a miss in Word for word or on the Shelf ("Explain").',
    aiMade: 'AI-made', codes: { off: 'The helper is off.', refused: 'Refused', rate: 'Too many requests for now', budget: 'Budget used up', invalid: 'An unexpected answer', network: 'Could not reach it', aborted: 'Stopped' }
  };
  var A = function () { return M.ai; }, K = function () { return M.aiKeys; };

  // what a route still needs, in two or three words (null when it is ready)
  var localNoModel = function (s) { return s.route === 'openai' && M.aiRoutes.isLocal(A().prefs().base) && !A().modelFor('openai', 'mid'); };
  function needs(s) { return s.ready ? null : s.route === 'claude' ? C.connecting : localNoModel(s) ? C.needsModel : C.needsKey; }
  // a ready route whose last call could not reach the service, or had its key refused, says so (fp3-ai: "ready" after a
  // failed test); an untested key reads "ready", and the next answered call clears it
  function lastFail(route) {
    var r = A().recent ? A().recent() : [];
    for (var i = r.length - 1; i >= 0; i--) if (r[i].route === route) return r[i].ok ? null : r[i].code;
    return null;
  }
  function word(s) {
    if (!s.ready) return needs(s);
    var f = lastFail(s.route);
    return f === 'network' ? C.unreached : f === 'refused' ? C.keyRefused : C.ready;
  }
  function summary() {
    if (!A()) return null;
    var s = A().status();
    if (!s.on) return C.off;
    var w = word(s);
    return C.on + ' · ' + s.label + (w === C.ready ? '' : ' · ' + w);
  }
  function field(id, label, attrs) {
    var h = M.ui.h, i = h('input#' + id, Object.assign({ type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }, attrs || {}));
    return { el: h('label.ai-field', { for: id }, h('span.label', label), i), input: i };
  }
  function say(msg, text, ok) { msg.textContent = text || ''; if (ok == null) msg.removeAttribute('data-ok'); else msg.setAttribute('data-ok', ok ? '1' : '0'); }
  // one tiny call from a click: it checks the route and the key (and asks claude.ai's consent the first time)
  function testNow(msg, btn, after) {
    btn.disabled = true; btn.textContent = C.test === btn.textContent ? C.testing : btn.textContent;
    say(msg, C.testing);
    return A().test().then(function (r) {
      btn.disabled = false; btn.textContent = C.test;
      say(msg, r.ok ? C.testOk(r.ms) : (C.codes[r.code] || r.code) + (r.message ? ': ' + r.message : ''), r.ok);
      if (after) after(r);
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
  // a disclosure that a redraw leaves as the player left it (fp2-ai: "Models" seemed not to reopen)
  function more(opened, k, title) {
    var h = M.ui.h, d = h('details.ai-more', { data: { k: k } }, h('summary', title));
    if (opened[k]) d.open = true;
    d.addEventListener('toggle', function () { opened[k] = d.open; });
    for (var i = 3; i < arguments.length; i++) if (arguments[i]) d.appendChild(arguments[i]);
    return d;
  }

  function keyBlock(route, msg, redraw) {
    var h = M.ui.h, box = h('div.ai-key');
    if (route === 'claude') return null;
    var has = K().has(route), rem = K().remembered(route);
    box.appendChild(h('p.ai-line', { data: { k: 'key-state' } }, has ? C.keyIn(K().hint(route)) : C.keyNone));
    if (!has && rem) {
      var up = field('ai-unlock', C.passLabel, { type: 'password', autocomplete: 'current-password' });
      box.appendChild(h('p.ai-line', C.remembered));
      box.appendChild(up.el);
      var go = M.ui.button(C.unlock, function () {
        var p = up.input.value; up.input.value = '';
        K().unlock(route, p).then(function (r) { say(msg, r.ok ? '' : C.why[r.why] || r.why, r.ok ? null : false); redraw(); });
      }, { cls: 'primary', data: { act: 'ai-unlock' } });
      up.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
      box.appendChild(h('div.ai-row', go, M.ui.button(C.forget, function () { K().forget(route); say(msg, ''); redraw(); }, { cls: 'quiet small', data: { act: 'ai-forget' } })));
      return box;
    }
    var kf = field('ai-key', C.keyLabel, { type: 'password', autocomplete: 'off', placeholder: C.keyPh });
    box.appendChild(kf.el);
    var row = h('div.ai-row');
    var save = M.ui.button(C.keySave, function () {
      var v = kf.input.value; kf.input.value = ''; // the field never keeps the key
      if (!String(v || '').trim()) { say(msg, C.keyEmpty, false); kf.input.focus(); return; }
      K().set(route, v);
      say(msg, C.keyTaken(K().hint(route)), true);
      redraw();
    }, { cls: 'primary', data: { act: 'ai-key-save' } });
    kf.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save.click(); } });
    row.appendChild(save);
    if (has) row.appendChild(M.ui.button(C.forget, function () { K().forget(route); say(msg, ''); redraw(); }, { cls: 'quiet small', data: { act: 'ai-forget' } }));
    box.appendChild(row);
    return box;
  }
  // "Remember the key on this device": below the models, so the screen above does not move when a key comes in
  function rememberBlock(route, msg, redraw, opened) {
    var h = M.ui.h;
    if (route === 'claude' || !K().has(route)) return null;
    if (K().remembered(route)) return h('p.ai-line.muted', C.remembered);
    if (!K().canRemember()) return h('p.ai-line.muted', C.rememberNo);
    var pf = field('ai-pass', C.passLabel, { type: 'password', autocomplete: 'new-password' });
    var go = M.ui.button(C.remember, function () {
      var p = pf.input.value; pf.input.value = '';
      K().remember(route, p).then(function (r) { say(msg, r.ok ? C.remembered : C.why[r.why] || r.why, r.ok); redraw(); });
    }, { cls: '', data: { act: 'ai-remember' } });
    pf.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
    return more(opened, 'remember', C.rememberH, h('p.ai-line', C.rememberLine), pf.el, h('div.ai-row', go));
  }
  function openaiBlock(redraw) {
    var h = M.ui.h, p = A().prefs(), bf = field('ai-base', C.baseLabel, { type: 'url', placeholder: C.basePh, value: p.base || '' });
    bf.input.addEventListener('change', function () {
      var was = M.aiRoutes.isLocal(A().prefs().base);
      A().setPrefs({ base: bf.input.value });
      if (was !== M.aiRoutes.isLocal(A().prefs().base)) redraw(); // only a switch between this computer and a provider changes the screen
    });
    return h('div.ai-openai', bf.el, h('p.ai-line.muted', C.baseNote), h('p.ai-line.muted', C.local));
  }
  function modelsBlock(route, redraw, opened) {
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
    return more(opened, 'models', C.modelsH, mid.el, small.el, h('p.ai-line.muted', C.modelNote));
  }

  function render(root, params) {
    params = params || {};
    var h = M.ui.h, page = h('div.page.ai-page'), off = [];
    var tabs = M.app.tabs && M.app.tabs.visible && M.app.tabs.unlocked();
    page.appendChild(h('header.page-head', tabs ? M.app.link('you', '← You', 'btn quiet small back') : M.app.link('home', '← Today', 'btn quiet small back'), h('h1', C.title)));
    var body = h('div.ai-body'), msg = h('p.ai-msg', { role: 'status', 'aria-live': 'polite' });
    var use = h('p.ai-line.muted', { data: { k: 'usage' } }), state = h('p.ai-state');
    // the status line, redrawn after every call the screen sees
    function drawState() {
      var s = A().status();
      M.ui.clear(state);
      state.setAttribute('data-on', s.on ? '1' : '0'); state.setAttribute('data-ready', s.ready ? '1' : '0');
      state.appendChild(h('span.ai-pill' + (s.on ? '.is-on' : ''), s.on ? C.on : C.off));
      if (s.on) state.appendChild(document.createTextNode(' ' + s.label + ' · ' + word(s)));
    }
    var picked = null, changing = false, opened = {};
    // the count of this visit's requests, redrawn after every call the screen sees
    function drawUsage() {
      M.ui.clear(use);
      var u = A().usage();
      use.appendChild(document.createTextNode(C.usage(u)));
      if (u.calls >= u.cap * 0.8) { use.appendChild(document.createTextNode(' ')); use.appendChild(M.ui.button(C.more, function () { A().allowMore(); drawUsage(); }, { cls: 'quiet small', data: { act: 'ai-more' } })); }
    }
    function afterCall() { drawUsage(); drawState(); }
    function redraw() {
      M.ui.clear(body);
      var s = A().status(), p = A().prefs(), here = A().inClaude();
      if (params.from === 'shelf') { // the way back to the book stays, before and after the helper is on (fp3-ai)
        body.appendChild(h('div.ai-from', h('p.ai-line', s.ready ? C.fromShelfReady : C.fromShelf), params.doc ? M.ui.button(C.backBook, function () { M.app.go('shelf', { view: 'book', id: params.doc }); }, { cls: s.ready ? 'small primary' : 'quiet small', data: { act: 'ai-back-book' } }) : null));
      }
      drawState(); body.appendChild(state);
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
            if (route === 'claude' && A().status().ready) { var tb = body.querySelector('[data-act="ai-test"]'); if (tb) testNow(msg, tb, afterCall); }
            // an own-key route: the key field is the next step, so it gets the focus (fp2-ai: typing went nowhere once)
            var kf = body.querySelector('#ai-key'); if (kf) kf.focus();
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
        var local = r === 'openai' && M.aiRoutes.isLocal(p.base);
        if (local) body.appendChild(modelsBlock(r, redraw, opened));
        var tb = M.ui.button(C.test, function () { testNow(msg, tb, afterCall); }, { cls: '', data: { act: 'ai-test' } });
        tb.disabled = !s.ready;
        body.appendChild(h('div.ai-row', tb, changing ? null : M.ui.button(C.change, function () { changing = true; redraw(); }, { cls: 'quiet small', data: { act: 'ai-change' } })));
        body.appendChild(msg);
        drawUsage(); body.appendChild(use);
        if (!local) { var mb = modelsBlock(r, redraw, opened); if (mb) body.appendChild(mb); }
        var rb = rememberBlock(r, msg, redraw, opened);
        if (rb) body.appendChild(rb);
        body.appendChild(h('div.ai-row', M.ui.button(C.turnOff, function () { A().turnOff(); picked = null; changing = false; say(msg, ''); redraw(); }, { cls: 'quiet', data: { act: 'ai-off' } })));
      } else body.appendChild(msg);
      body.appendChild(h('section.ai-without', h('h2', C.withoutH), h('p', C.where),
        h('ul', ['questions', 'grade', 'explain'].map(function (t) { return h('li', M.aiTasks.TASKS[t].fallback); }))));
    }
    redraw();
    off.push(A().onChange(function (s, why) { if (why === 'claude' || why === 'tab') redraw(); else if (why === 'usage' || why === 'budget') afterCall(); }));
    page.appendChild(body);
    root.appendChild(page);
    return function () { off.forEach(function (f) { f(); }); };
  }

  M.app = M.app || {};
  M.app.ai = { summary: summary, copy: C };
  if (M.app.screens) M.app.screens.ai = { render: render, onBack: function () { M.app.go(M.app.tabs && M.app.tabs.unlocked() ? 'you' : 'home', null, { fromPop: true }); } };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
