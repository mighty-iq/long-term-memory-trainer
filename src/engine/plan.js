// Session plan (CONTRACTS-2 §2). Registries for segments and inline contributions; V3 adds create() around the core composer.
// Loads right after session.js and before every owner's fragment files, so segments can register at load time.
(function (M) { 'use strict';
  const segments = {}, inlines = {};
  function register(id, def) {
    if (!id || !def || typeof def.create !== 'function') throw new Error('M.plan.register needs an id and create(ctx, budgetMs)');
    segments[id] = Object.assign({ id, role: 'module', modes: {}, minMs: 60000, maxMs: 300000, grace: 0, eligible: () => 1 }, def);
    return segments[id];
  }
  function inline(id, def) {
    if (!id || !def) throw new Error('M.plan.inline needs an id and a definition');
    inlines[id] = Object.assign({ id, modes: {} }, def);
    return inlines[id];
  }
  M.plan = Object.assign(M.plan || {}, { register, inline, segments, inlines });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
