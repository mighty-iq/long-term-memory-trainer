// Meters screen (PLAN §8): near, mid and far readings against the player's own baseline, the organic meter, context
// transfer, where the memory checks stand, and the poolable export (with its opt-in switches and the Chimera invite).
// Also: the Home panel, the results hook that captures each session's organic reading, the Settings entry (wrapped
// until the shell offers a settings hook), and "try a check now" in playtest mode.
(function (M) { 'use strict';
  var cache = { key: null, m: null };
  var READ = { up: 'Up', flat: 'Flat', down: 'Down', unclear: 'Not yet' }; // 'Not yet', never 'Unclear': it reads as broken on day one (R6 §2 #6)
  // [name, what it measures (Meters page), the same in a few plain words (Town's strip; fix round 3)]
  var DIST = { near: ['Near', 'Japanese: how well new words stay (in training, and in a check on words you never train), how fast you recall them, and how fast and steady your recalls of words that come back by themselves are.', 'The Japanese you train here.'],
    mid: ['Mid', 'Memory for things you never train here: learning a new script, telling similar objects apart, and recalling words in scenes you have not seen.', 'Memory for things you never train here.'],
    far: ['Far', 'Everyday memory: remembering to do something when its cue comes up, and remembering where things were.', 'Everyday memory: acting on a cue, where things were.'] };
  function compute() {
    var st = M.store.state, now = Date.now(), key = (st.sessions || []).length + ':' + (st.log || []).length + ':' + Object.keys(st.probes || {}).length;
    if (cache.key === key && cache.m && now - cache.m.at < 600000) return cache.m;
    var m = null;
    try { m = M.meters.compute(st, now, new Date().getTimezoneOffset()); } catch (e) { M.errors.add('meters', e.message); return null; }
    cache = { key: key, m: m };
    M.store.save('meters');
    return m;
  }
  function fmt(v, unit) {
    if (v == null || !isFinite(v)) return '–';
    if (unit === 'pct') return Math.round(v * 100) + '%';
    if (unit === 'ms') return (v / 1000).toFixed(2) + ' s';
    if (unit === 'logms') return (Math.exp(v) / 1000).toFixed(2) + ' s';
    if (unit === 'alpha' || unit === 'cv' || unit === 'rel') return v.toFixed(3);
    if (unit === 'cells') return v.toFixed(2);
    if (unit === 'pts') return (v >= 0 ? '+' : '') + Math.round(v * 100);
    return (Math.round(v * 100) / 100).toString();
  }
  function chip(read) { return M.ui.h('span.mt-chip.mt-' + read, READ[read] || read); }
  // the interval in SD units on a −2…+2 scale with the flat band
  function bar(r) {
    var s = M.ui.svg, W = 240, x = function (v) { return Math.max(2, Math.min(W - 2, W / 2 + (v / 2) * (W / 2 - 4))); };
    var g = s('svg', { viewBox: '0 0 ' + W + ' 26', class: 'mt-bar', role: 'img', 'aria-label': r.diff == null ? 'no interval yet' : 'change ' + r.diff.toFixed(2) + ' SD, 90% interval ' + r.lo.toFixed(2) + ' to ' + r.hi.toFixed(2) });
    g.appendChild(s('rect', { x: x(-0.8), y: 4, width: x(0.8) - x(-0.8), height: 18, class: 'mt-flatband' }));
    g.appendChild(s('line', { x1: W / 2, y1: 1, x2: W / 2, y2: 25, class: 'mt-zero' }));
    if (r.diff != null && r.lo != null) {
      g.appendChild(s('line', { x1: x(r.lo), y1: 13, x2: x(r.hi), y2: 13, class: 'mt-ci' }));
      g.appendChild(s('circle', { cx: x(r.diff), cy: 13, r: 5, class: 'mt-dot' }));
    }
    return g;
  }
  function partRow(p) {
    var h = M.ui.h;
    return h('li.mt-part', { data: { part: p.id } }, h('span.mt-plab', p.label),
      h('span.mt-pval.num', p.base == null && p.value == null ? '' : fmt(p.base, p.unit) + ' → ' + fmt(p.value, p.unit)), chip(p.read),
      h('span.mt-psen', M.meters.sentence(p)));
  }
  function distCard(m, d) {
    var h = M.ui.h, r = m[d], parts = Object.keys(m.parts).map(function (k) { return m.parts[k]; }).filter(function (p) { return p.dist === d; });
    return h('section.mt-card', { data: { meter: d } },
      h('div.mt-head', h('h2', DIST[d][0]), chip(r.read)),
      h('p.mt-what.label', DIST[d][1]),
      bar(r),
      h('p.mt-sen', M.meters.sentence(r)),
      h('details.mt-parts', h('summary', 'What goes into it (' + parts.length + ')'), h('ul', parts.map(partRow))));
  }
  function checksCard(m) {
    var h = M.ui.h, st = m.status;
    if (!st) return null;
    var names = M.probes.INFO;
    var rows = M.probes.TYPES.map(function (p) {
      var x = st.per[p], dots = [];
      for (var i = 0; i < 3; i++) dots.push(h('span.mt-step' + (i < x.runs ? '.on' : ''), { 'aria-hidden': 'true' }));
      return h('li', h('b', names[p].title), ' ', h('span.mt-steps', dots), h('span.muted', ' ' + (x.runs < 1 ? 'first run to come' : x.runs < 3 ? 'baseline ' + (x.runs - 1) + ' of 2' : x.runs + ' runs') + (x.exhausted ? ' · all word sets used' : '')));
    });
    var line = st.off ? 'Checks are switched off in Settings.' : st.d0 == null ? 'Your baseline is being set: one short check opens some sessions.' : st.burst ? 'A round of checks is on now.' : 'Next round of checks in about ' + st.daysToBurst + ' days.';
    return h('section.mt-card.mt-checks', h('div.mt-head', h('h2', 'Memory checks')), h('p.mt-sen', line), h('ul.mt-plist', rows));
  }
  // ---- export ----
  function exportPool(msg, opt) {
    var st = M.store.state, now = Date.now(), B = window.MACHI_BUILD || {};
    var rec = M.pool.record(st, { now: now, tz: new Date().getTimezoneOffset(), dates: opt.dates, withTz: opt.tz, locale: opt.locale, ua: opt.ua,
      envLocale: opt.locale ? (navigator.language || '') : null, envUa: opt.ua ? navigator.userAgent : null, appVersion: B.version || null });
    if (M.save.applyFilters) rec = M.save.applyFilters(rec, 'pool') || rec;
    var name = 'machi-pool-' + rec.id.slice(0, 6) + '-d' + rec.days + '.json';
    return M.save.file(name, JSON.stringify(rec)).then(function (r) {
      msg.textContent = r.how === 'downloads' || r.how === 'blob' ? 'Saved as ' + name + '.' : r.how === 'copy' ? 'Downloads are blocked here, so the export was copied: paste it into a file or a message.' : 'Not saved.';
      return r;
    });
  }
  function exportCard() {
    var h = M.ui.h, opt = { dates: false, tz: false, locale: false, ua: false }, msg = h('p.label.msg', { role: 'status' });
    var sw = function (k, label) { var i = h('input', { type: 'checkbox' }); i.addEventListener('change', function () { opt[k] = i.checked; }); return h('label.switch', i, h('span', label)); };
    var nick = h('input.mt-nick', { type: 'text', maxlength: '40', value: (M.store.state.profile.nickname || ''), 'aria-label': 'Nickname (optional)', placeholder: 'nickname (optional)' });
    nick.addEventListener('change', function () { M.store.setProfile({ nickname: nick.value.trim().slice(0, 40) }); });
    return h('section.mt-card.mt-export',
      h('div.mt-head', h('h2', 'Pool your numbers')),
      h('p', 'One person’s meter is a hint; many people’s exports answer what training does. The export holds your sessions, checks and meter readings as day numbers, with a random ID and no name unless you type a nickname. Moments notes never leave the device.'),
      nick,
      h('details.mt-opts', h('summary', 'Add more (all off)'), sw('dates', 'Calendar dates'), sw('tz', 'Time zone'), sw('locale', 'Language setting'), sw('ua', 'Browser and device')),
      h('div.row', M.ui.button('Export for pooling', function () { exportPool(msg, opt); }, { cls: 'primary', data: { act: 'pool-export' } }), M.app.link('pool', 'Pool several exports', 'btn quiet')),
      msg,
      h('p.label.mt-chimera', 'Pool with others in the Chimera community on Discord: ', M.ui.ext('https://discord.gg/chmr', 'discord.gg/chmr', 'tap-link')));
  }
  function tryCard() {
    if (!(M.app.playtest && M.app.playtest.on())) return null;
    var h = M.ui.h;
    return h('section.mt-card', h('div.mt-head', h('h2', 'Try a check now (playtest)')), h('p.label', 'Starts a session that opens with this check. Tries never count in the meters.'),
      h('div.row.mt-try', M.probes.TYPES.map(function (p) { return M.ui.button(M.probes.INFO[p].title, function () { M.probes.force(p, { tut: true }); M.app.runner.start(); }, { cls: 'small', data: { trypb: p } }); })));
  }
  M.app.screens.meters = {
    render: function (root) {
      var h = M.ui.h, m = compute(), page = h('div.page.meters');
      page.appendChild(h('header.page-head', M.app.link('town', '\u2190 Town', 'btn quiet small back'), h('h1', 'Meters')));
      // first, where the meters stand: not enough data yet, with how many sessions to go (R6 §2 #6)
      var near = m && m.near, togo = near && near.read === 'unclear' && !near.lean ? near.sessionsToClear : null;
      if (!m || togo != null) {
        var done = m ? m.sessions || 0 : 0, need = done + (togo || 0), frac = need ? Math.min(1, done / need) : 0;
        page.appendChild(h('section.mt-card.mt-empty', { data: { state: 'empty' } }, h('div.mt-head', h('h2', 'Not enough data yet')),
          h('p', togo != null ? (togo === 1 ? '1 more session' : togo + ' more sessions') + ' until your first reading. Every session you play adds to your baseline.' : 'The meters read after a few sessions.'),
          h('div.mt-prog', { role: 'progressbar', 'aria-label': 'Sessions toward the first reading', 'aria-valuemin': '0', 'aria-valuemax': String(need || 1), 'aria-valuenow': String(done) },
            h('span.mt-prog-fill', { style: { '--p': String(frac) } })),
          h('p.label', done + (done === 1 ? ' session' : ' sessions') + ' so far')));
      }
      page.appendChild(h('details.mt-how', h('summary', 'How this works'), h('p.mt-intro', 'Each meter compares your latest sessions or checks with your own baseline, with an interval from your own day-to-day spread (93% for meters that move every session, 98% for check rounds). It reads up or down only when two sessions agree, and mid and far read up only after near does; until then it says which way it points. The meters measure; they promise nothing, and the checks use material you never train.')));
      if (!m) { page.appendChild(h('p', 'The meters could not be computed this time.')); root.appendChild(page); return null; }
      ['near', 'mid', 'far'].forEach(function (d) { page.appendChild(distCard(m, d)); });
      var o = m.organic;
      page.appendChild(h('section.mt-card', { data: { meter: 'organic' } }, h('div.mt-head', h('h2', 'Came back by themselves'), chip(o.read)),
        h('p.mt-what.label', 'Memories that come back by themselves: hint-free, quick, in three or more contexts, after a week or more.'),
        h('p.mt-big.num', String(o.count == null ? 0 : o.count), h('span.label', ' come back by themselves now')),
        h('p.mt-sen', o.ready ? M.meters.sentence(o) : 'Speed and steadiness read once 20 items come back by themselves.'),
        h('ul.mt-plist', ['orgL', 'orgV'].map(function (k) { return m.parts[k] ? partRow(m.parts[k]) : null; }))));
      page.appendChild(h('section.mt-card', { data: { meter: 'cti' } }, h('div.mt-head', h('h2', 'Context transfer'), chip(m.cti.read)),
        h('p.mt-what.label', 'About one review in ten comes in a scene you have never seen. This is how those recalls compare with familiar scenes, now against your start.'),
        h('p.mt-sen.num', m.cti.base == null ? 'Needs about ten never-seen recalls at the start and ten now.' : 'Never-seen minus familiar: ' + Math.round(m.cti.base * 100) + ' → ' + Math.round((m.cti.value || 0) * 100) + ' points. ' + M.meters.sentence(m.cti))));
      var cc = checksCard(m); if (cc) page.appendChild(cc);
      var tc = tryCard(); if (tc) page.appendChild(tc);
      page.appendChild(exportCard());
      page.appendChild(h('footer.page-foot', h('nav.links', M.app.link('pool', 'Pooling page'), M.app.link('settings', 'Memory checks (You \u203a Training)'), M.app.chimera.link('Chimera Discord'))));
      root.appendChild(page);
      return null;
    },
    onBack: function () { M.app.go('town', null, { fromPop: true }); }
  };
  // ---- Town panel (the meters strip) ----
  if (M.app.home && M.app.home.panel) M.app.home.panel('meters', { order: 40, render: function (el, ctx) {
    if (!(ctx.state.sessions || []).length) return;
    var m = compute(); if (!m) return;
    // each meter with its reading and one plain line on what it measures
    var h = M.ui.h, bit = function (d) { var r = m[d]; return h('li.mt-hp', h('b', DIST[d][0]), ' ', chip(r.read), h('span.mt-hwhat', DIST[d][2])); };
    el.appendChild(h('div.mt-home', h('p.label', 'Meters'), h('ul.mt-hlist', bit('near'), bit('mid'), bit('far')), M.app.link('meters', 'Open meters', 'btn small quiet')));
  } });
  // ---- after each session: capture the organic reading; say once when a meter first reads up ----
  if (M.app.results && M.app.results.extras) M.app.results.extras.push(function (sheet) {
    try { M.metersLog.capture(M.store.state, Date.now()); cache.key = null; } catch (e) { M.errors.add('meters.capture', e.message); return; }
    var m = compute(); if (!m) return;
    ['near', 'mid', 'far'].forEach(function (d) {
      if (m[d].read !== 'up' || M.store.hasFlag('meter-up:' + d)) return;
      M.store.flag('meter-up:' + d, true);
      sheet.appendChild(M.ui.h('p.mt-res', 'Your ' + DIST[d][0].toLowerCase() + ' meter reads up against your baseline. ', M.app.link('meters', 'See it'), ' · Share it with the Chimera community: ', M.ui.ext('https://discord.gg/chmr', 'discord.gg/chmr')));
    });
  });
  // ---- Settings: a Measurement field before the reset zone (through the shell's M.app.settings.extras hook) ----
  M.app.settings = M.app.settings || { extras: [] };
  M.app.settings.extras.push(function (page) {
    var h = M.ui.h;
    var on = !(M.probes.cfg(M.store.state).off);
    var i = h('input#probes-switch', { type: 'checkbox', checked: on });
    i.addEventListener('change', function () { M.probes.setCfg(M.store.state, { off: i.checked ? 0 : 1 }, Date.now()); M.store.save('probes-cfg'); });
    page.appendChild(h('div.field', { data: { field: 'measure' } }, h('h3', 'Memory checks and meters'),
      h('p.label', 'Short checks on material you never train open some sessions in your first weeks, then a few days every three weeks. They feed the meters.'),
      h('label.switch', i, h('span', 'Memory checks')),
      h('h3', 'Share with the community'), h('p.label', 'Make a poolable export on the Meters page (“Export for pooling”) to compare results with other players, or load several exports on the Pooling page.'),
      h('div.row', M.app.link('meters', 'Export for pooling', 'btn small primary'), M.app.link('meters', 'Open meters', 'btn small'), M.app.link('pool', 'Pooling page', 'btn small quiet'))));
  });
  M.app.meters = { compute: compute, exportPool: exportPool, fmt: fmt };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
