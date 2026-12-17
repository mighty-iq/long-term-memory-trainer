// The AI helper's routes (PLAN-v2 §6; CONTRACTS-5 §2–§3; R11 §1, §5). A route turns one request { task, system, user,
// schema, maxOut, tier: 'small'|'mid' } into a parsed JSON answer, or fails with { code, status, message }:
//   claude      claude.ai's `sample` (only inside a claude.ai page that declares it; the viewer's own plan, no key)
//   anthropic   the Messages API with the browser direct-access header and the player's key; JSON schema output
//   openrouter  one key for many models (OpenAI-compatible); the key carries its own spending limit
//   gemini      the Gemini Developer API with the player's key in a header (never in the address); adults only (terms)
//   openai      any OpenAI-compatible endpoint: OpenAI itself, or a model on the player's computer (Ollama, LM Studio)
// Keys travel only in the request header to the provider the player chose. Provider text is passed up for scrubbing
// (core.js) and never shown raw. A provider that refuses the schema field is asked again without it, once, and
// remembered for the visit. Network calls go through one transport (fetch by default; tests put a fake in its place).
(function (M) { 'use strict';
  var A = function () { return M.aiCheck; };
  var rt = { noSchema: {}, claude: { state: 'none', api: null, why: null } };
  // claudeMs: one claude.ai call may take this long before it counts as failed (the task's own time-out still applies)
  var params = { claudeMs: 120000 };

  var DEF = {
    claude: { label: 'Claude in claude.ai', keyed: false, models: { small: 'quick', mid: 'default' } },
    anthropic: { label: 'Anthropic (your key)', keyed: true, host: 'https://api.anthropic.com', models: { small: 'claude-haiku-5-5', mid: 'claude-sonnet-5-5' } },
    openrouter: { label: 'OpenRouter (your key)', keyed: true, host: 'https://openrouter.ai/api/v1', models: { small: 'anthropic/claude-haiku-5.5', mid: 'anthropic/claude-sonnet-5.5' } },
    gemini: { label: 'Google Gemini (your key)', keyed: true, adultOnly: true, host: 'https://generativelanguage.googleapis.com', models: { small: 'gemini-3.1-flash-lite', mid: 'gemini-3.5-flash' } },
    openai: { label: 'OpenAI or a model on your computer', keyed: 'optional', host: 'https://api.openai.com/v1', models: { small: 'gpt-6-luna', mid: 'gpt-6.2-sol' } }
  };
  var ORDER = ['claude', 'anthropic', 'openrouter', 'gemini', 'openai'];
  // Machi's security policy (the CSP meta in src/app.html) lets the page reach only these hosts and this computer
  // (http://localhost, http://127.0.0.1): other addresses go through OpenRouter
  var HOSTS = ['https://api.anthropic.com', 'https://openrouter.ai', 'https://generativelanguage.googleapis.com', 'https://api.openai.com'];
  function allowedBase(base) {
    var b = String(base || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(b)) return false;
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(b)) return true;
    return HOSTS.some(function (h) { return b === h || b.indexOf(h + '/') === 0; });
  }
  var isLocal = function (base) { return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(String(base || '')); };

  function fail(code, message, status) { var e = new Error(message || code); e.code = code; e.status = status || 0; e.ai = true; return e; }
  function byStatus(status, msg, host) {
    if (status === 401 || status === 403) return fail('refused', 'The key was not accepted' + (msg ? ': ' + msg : '.'), status);
    if (status === 402) return fail('refused', 'The account has no credit left' + (msg ? ': ' + msg : '.'), status);
    if (status === 404) return fail('invalid', 'Model or address not found' + (msg ? ': ' + msg : '.'), status);
    if (status === 408 || status === 504) return fail('network', 'The service took too long.', status);
    if (status === 413) return fail('invalid', 'The request was too large.', status);
    if (status === 429) return fail('rate', 'The service asks to slow down' + (msg ? ': ' + msg : '.'), status);
    if (status === 529 || status === 503) return fail('rate', 'The service is busy right now.', status);
    if (status >= 500) return fail('network', 'The service had an error (' + status + ').', status);
    return fail('invalid', 'The request was refused (' + status + ')' + (msg ? ': ' + msg : '.'), status);
  }
  function transport() {
    if (M.ai && M.ai._transport) return M.ai._transport;
    var f = typeof fetch === 'function' ? fetch : (globalThis.fetch || null);
    return f ? function (u, i) { return f(u, i); } : function () { return Promise.reject(fail('network', 'This browser cannot make requests.')); };
  }
  // post(url, headers, body, signal) → Promise<{ status, json }>; network failures and aborts become coded errors
  function post(url, headers, body, signal, host) {
    var init = { method: 'POST', headers: headers, body: JSON.stringify(body), signal: signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' };
    return Promise.resolve().then(function () { return transport()(url, init); }).then(function (res) {
      var st = res.status | 0;
      return Promise.resolve(typeof res.text === 'function' ? res.text() : res.json ? res.json().then(JSON.stringify) : '').then(function (t) {
        var j = null;
        try { j = typeof t === 'string' && t ? JSON.parse(t) : (t && typeof t === 'object' ? t : null); } catch (e) { j = null; }
        return { status: st, json: j, text: typeof t === 'string' ? t.slice(0, 400) : '' };
      });
    }, function (e) {
      if (e && (e.name === 'AbortError' || e.code === 'aborted' || (signal && signal.aborted))) throw fail('aborted', 'Stopped.');
      if (e && e.ai) throw e;
      throw fail('network', 'Could not reach ' + (host || 'the service') + '. Check the connection (a browser can also block this address).');
    });
  }
  var errMsg = function (j) { var e = j && (j.error || j); return e && typeof e === 'object' ? String(e.message || e.type || e.status || '').slice(0, 300) : typeof e === 'string' ? e.slice(0, 300) : ''; };
  var schemaComplaint = function (m) { return /output_config|output_format|response_format|json_schema|responseJsonSchema|responseSchema|schema|strict/i.test(m || ''); };
  var est = function (s) { return Math.ceil(String(s || '').length / 4); };
  // the answer text → JSON (cut-off answers that do not parse fail as 'invalid')
  function decode(text, cut) {
    var v = A().parse(text);
    if (v === undefined) throw fail('invalid', cut ? 'The answer was cut off before it ended.' : 'The answer was not in the expected form.');
    return v;
  }

  // ---- claude.ai `sample` (runtime contract notes: R0, the lead's sample notes) ----
  // detect() asks the page's runtime once; the namespace (or null) arrives later, maybe after a long wait.
  function detect(win) {
    var w = win || (typeof window !== 'undefined' ? window : null);
    if (rt.claude.state !== 'none' || !w) return rt.claude.state;
    var c = null;
    try { c = w.claude; } catch (e) { c = null; }
    if (!c || typeof c.use !== 'function') return rt.claude.state;
    rt.claude.state = 'pending';
    var p;
    try { p = Promise.resolve(c.use('sample')); } catch (e) { rt.claude.state = 'none'; return rt.claude.state; }
    p.then(function (api) { rt.claude.api = api || null; rt.claude.state = api ? 'ready' : 'absent'; if (M.ai && M.ai._changed) M.ai._changed('claude'); },
      function () { rt.claude.state = 'absent'; if (M.ai && M.ai._changed) M.ai._changed('claude'); });
    return rt.claude.state;
  }
  // claude.ai's `sample` may ignore the signal: its call races the signal and a time-out, so a stop or a hang always
  // ends the call (review C6). A synchronous throw counts as a failed call.
  function raced(start, signal, ms) {
    return new Promise(function (ok, ko) {
      var done = false, timer = null, onAbort = null;
      var end = function (f, v) {
        if (done) return; done = true; clearTimeout(timer);
        if (onAbort && signal && signal.removeEventListener) { try { signal.removeEventListener('abort', onAbort); } catch (e) { /* ignore */ } }
        f(v);
      };
      var stopped = function () { return Object.assign(new Error('Stopped.'), { name: 'AbortError', code: 'aborted' }); };
      if (signal && signal.aborted) { end(ko, stopped()); return; }
      if (signal && signal.addEventListener) { onAbort = function () { end(ko, stopped()); }; signal.addEventListener('abort', onAbort); }
      if (ms) timer = setTimeout(function () { end(ko, Object.assign(new Error('time'), { code: 'time' })); }, ms);
      new Promise(function (r) { r(start()); }).then(function (v) { end(ok, v); }, function (e) { end(ko, e); });
    });
  }
  function claudeCall(req, cfg) {
    var api = rt.claude.api;
    if (!api || rt.claude.state !== 'ready') return Promise.reject(fail('refused', rt.claude.state === 'pending' ? 'Claude is still connecting in this page.' : 'Claude is not available in this view.'));
    var input = [{ role: 'user', content: M.aiPrompts.asText(req) }];
    var opts = { signal: cfg.signal, modelTier: req.tier === 'mid' ? 'default' : 'quick', cache: false };
    var map = function (e) {
      var code = e && e.code;
      if (code === 'not_granted') { rt.claude.state = 'refused'; rt.claude.why = 'not_granted'; if (M.ai && M.ai._changed) M.ai._changed('claude'); return fail('refused', 'Claude was not allowed in this page.'); }
      if (code === 'rate_limited') return fail('rate', 'Claude asks to slow down for now.');
      if ((e && e.name === 'AbortError') || code === 'aborted' || (cfg.signal && cfg.signal.aborted)) return fail('aborted', 'Stopped.');
      if (code === 'time') return fail('network', 'Claude took too long to answer.');
      return fail('network', 'Claude could not answer just now.');
    };
    var viaText = function () {
      return raced(function () { return api(input, opts); }, cfg.signal, params.claudeMs).then(function (r) { return { data: decode(r && r.text, r && r.truncated), usage: { in: est(input[0].content), out: est(r && r.text) }, model: 'claude.ai' }; }, function (e) { throw map(e); });
    };
    if (typeof api.json !== 'function') return viaText();
    return raced(function () { return api.json(input, opts); }, cfg.signal, params.claudeMs).then(function (v) {
      if (typeof v === 'string') v = decode(v);
      return { data: v, usage: { in: est(input[0].content), out: est(JSON.stringify(v)) }, model: 'claude.ai' };
    }, function (e) {
      var c = e && e.code;
      if (c === 'not_granted' || c === 'rate_limited' || c === 'aborted' || c === 'time' || (e && e.name === 'AbortError') || (cfg.signal && cfg.signal.aborted)) throw map(e);
      return viaText(); // the answer did not parse as JSON there: read it as text once
    });
  }

  // ---- Anthropic Messages API (browser direct access; R11 §1.0–1.1) ----
  function anthropicCall(req, cfg) {
    var model = cfg.model || DEF.anthropic.models[req.tier] || DEF.anthropic.models.small;
    var headers = { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
    var go = function (schema) {
      var body = { model: model, max_tokens: req.maxOut, system: req.system, messages: [{ role: 'user', content: req.user }] };
      if (schema) body.output_config = { format: { type: 'json_schema', schema: req.schema } };
      return post(DEF.anthropic.host + '/v1/messages', headers, body, cfg.signal, 'Anthropic').then(function (r) {
        if (r.status === 400 && schema && schemaComplaint(errMsg(r.json))) { rt.noSchema.anthropic = true; return go(false); }
        if (r.status < 200 || r.status >= 300) throw byStatus(r.status, errMsg(r.json), 'Anthropic');
        var j = r.json || {}, text = (j.content || []).filter(function (c) { return c && c.type === 'text'; }).map(function (c) { return c.text; }).join('');
        if (j.stop_reason === 'refusal') throw fail('invalid', 'The model declined to answer.');
        return { data: decode(text, j.stop_reason === 'max_tokens'), usage: { in: (j.usage && j.usage.input_tokens) || est(req.system + req.user), out: (j.usage && j.usage.output_tokens) || est(text) }, model: j.model || model };
      });
    };
    return go(!rt.noSchema.anthropic);
  }

  // ---- OpenAI-compatible chat completions (OpenAI, OpenRouter, Ollama, LM Studio) ----
  function chatCall(id, req, cfg) {
    var base = String(cfg.base || DEF[id].host).trim().replace(/\/+$/, '');
    if (!allowedBase(base)) return Promise.reject(fail('invalid', 'Machi can reach OpenAI, OpenRouter, Anthropic, Gemini and a model on this computer (localhost). Use OpenRouter for other providers.'));
    var model = cfg.model || (isLocal(base) ? '' : DEF[id].models[req.tier]) || '';
    if (!model) return Promise.reject(fail('invalid', 'Type the name of the model to use.'));
    var headers = { 'content-type': 'application/json' };
    if (cfg.key) headers.authorization = 'Bearer ' + cfg.key;
    var memo = id + '|' + base, official = base.indexOf('https://api.openai.com') === 0;
    var go = function (fmt) {
      var body = { model: model, messages: [{ role: 'system', content: req.system }, { role: 'user', content: req.user }] };
      body[official ? 'max_completion_tokens' : 'max_tokens'] = req.maxOut;
      if (fmt === 'schema') body.response_format = { type: 'json_schema', json_schema: { name: req.task || 'answer', schema: req.schema, strict: true } };
      else if (fmt === 'json') body.response_format = { type: 'json_object' };
      return post(base + '/chat/completions', headers, body, cfg.signal, id === 'openrouter' ? 'OpenRouter' : isLocal(base) ? 'the model on this computer' : 'the service').then(function (r) {
        if (r.status === 400 && fmt !== 'none' && schemaComplaint(errMsg(r.json))) { rt.noSchema[memo] = fmt === 'schema' ? 'json' : 'none'; return go(rt.noSchema[memo]); }
        if (r.status < 200 || r.status >= 300) throw byStatus(r.status, errMsg(r.json), id);
        var j = r.json || {}, ch = (j.choices || [])[0] || {}, msg = ch.message || {};
        if (msg.refusal) throw fail('invalid', 'The model declined to answer.');
        var text = typeof msg.content === 'string' ? msg.content : Array.isArray(msg.content) ? msg.content.map(function (p) { return (p && (p.text || p.content)) || ''; }).join('') : '';
        return { data: decode(text, ch.finish_reason === 'length'), usage: { in: (j.usage && j.usage.prompt_tokens) || est(req.system + req.user), out: (j.usage && j.usage.completion_tokens) || est(text) }, model: j.model || model };
      });
    };
    return go(rt.noSchema[memo] || 'schema');
  }

  // ---- Gemini Developer API (key in the x-goog-api-key header) ----
  function geminiCall(req, cfg) {
    var model = cfg.model || DEF.gemini.models[req.tier] || DEF.gemini.models.small;
    var headers = { 'content-type': 'application/json', 'x-goog-api-key': cfg.key };
    var go = function (schema) {
      var gc = { maxOutputTokens: req.maxOut, responseMimeType: 'application/json' };
      if (schema) gc.responseJsonSchema = req.schema;
      var body = { systemInstruction: { parts: [{ text: req.system }] }, contents: [{ role: 'user', parts: [{ text: req.user }] }], generationConfig: gc };
      return post(DEF.gemini.host + '/v1beta/models/' + encodeURIComponent(model) + ':generateContent', headers, body, cfg.signal, 'Google').then(function (r) {
        if (r.status === 400 && schema && schemaComplaint(errMsg(r.json))) { rt.noSchema.gemini = true; return go(false); }
        if (r.status < 200 || r.status >= 300) throw byStatus(r.status, errMsg(r.json), 'Google');
        var j = r.json || {}, c = (j.candidates || [])[0] || {};
        if (c.finishReason === 'SAFETY' || c.finishReason === 'PROHIBITED_CONTENT' || (j.promptFeedback && j.promptFeedback.blockReason)) throw fail('invalid', 'The provider blocked this answer.');
        var text = ((c.content && c.content.parts) || []).map(function (p) { return (p && !p.thought && p.text) || ''; }).join('');
        var u = j.usageMetadata || {};
        return { data: decode(text, c.finishReason === 'MAX_TOKENS'), usage: { in: u.promptTokenCount || est(req.system + req.user), out: (u.candidatesTokenCount || est(text)) + (u.thoughtsTokenCount || 0) }, model: model };
      });
    };
    return go(!rt.noSchema.gemini);
  }

  // call(routeId, req, cfg) → Promise<{ data, usage: { in, out }, model }>; cfg: { key, model, base, signal }
  function call(id, req, cfg) {
    cfg = cfg || {};
    if (id === 'claude') return claudeCall(req, cfg);
    if (id === 'anthropic') return anthropicCall(req, cfg);
    if (id === 'gemini') return geminiCall(req, cfg);
    if (id === 'openrouter' || id === 'openai') return chatCall(id, req, cfg);
    return Promise.reject(fail('invalid', 'Unknown route.'));
  }

  M.aiRoutes = { params: params, DEF: DEF, ORDER: ORDER, HOSTS: HOSTS, allowedBase: allowedBase, isLocal: isLocal, detect: detect, call: call, fail: fail, byStatus: byStatus, _rt: rt };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
