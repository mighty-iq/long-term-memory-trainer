// Pooling screen (PLAN §8; R3 5c): load several pooling exports (files or pasted text), see group numbers per meter part
// (people, between- and within-person SD, test–retest r of the two baseline runs, practice means by run, change from
// baseline per burst with d_z), how the meters read across people, and adopt the pooled norms for your own meters.
// Everything stays on this device. v2.0: both readouts per district across people (the group mean of "keeping new things"
// is where a gain too small for one player's numbers can show) and how many exports of each version were loaded.
(function (M) { 'use strict';
  var loaded = [];
  var r2 = function (x) { return x == null ? '–' : (Math.round(x * 100) / 100).toString(); };
  function add(list, msg) {
    var n0 = loaded.length;
    list.forEach(function (r) { if (!loaded.some(function (x) { return x.id === r.id && x.made === r.made; })) loaded.push(r); });
    msg.textContent = (loaded.length - n0) + ' added, ' + loaded.length + ' loaded.';
  }
  M.app.screens.pool = {
    render: function (root) {
      var h = M.ui.h, page = h('div.page.pool'), msg = h('p.label.msg', { role: 'status' }), out = h('div.pl-out'), mine = h('input', { type: 'checkbox', checked: true });
      page.appendChild(h('header.page-head', M.app.link('meters', '← Meters', 'btn quiet small back'), h('h1', 'Pool exports')));
      page.appendChild(h('p', 'Load pooling exports from several people (each made with “Export for pooling” on the Meters page) to see what the checks do across a group: how much people differ, how steady each check is, how much a second run gains by practice alone, and how scores change from the baseline to each round. Nothing is sent anywhere.'));
      var file = h('input.hidden', { type: 'file', multiple: true, accept: '.json,application/json,text/plain', 'aria-label': 'Choose export files' });
      file.addEventListener('change', function () {
        var fs = Array.prototype.slice.call(file.files || []), left = fs.length;
        fs.forEach(function (f) { var rd = new FileReader(); rd.onload = function () { add(M.pool.parse(String(rd.result || '')), msg); if (!--left) show(); }; rd.onerror = function () { if (!--left) show(); }; rd.readAsText(f); });
        file.value = '';
      });
      var paste = h('textarea.pt-text', { rows: 3, 'aria-label': 'Paste exports', placeholder: 'Paste one or more exports here' });
      page.appendChild(h('div.row', M.ui.button('Load files', function () { file.click(); }, { cls: 'primary', data: { act: 'pool-files' } }), file));
      page.appendChild(h('details.paste', h('summary', 'Paste exports instead'), paste, M.ui.button('Add pasted text', function () { add(M.pool.parse(paste.value), msg); paste.value = ''; show(); }, { cls: 'small', data: { act: 'pool-paste' } })));
      mine.addEventListener('change', show);
      page.appendChild(h('label.switch', mine, h('span', 'Include my own numbers')));
      page.appendChild(msg); page.appendChild(out);
      function show() {
        M.ui.clear(out);
        var recs = loaded.slice();
        if (mine.checked) { try { recs.push(M.pool.record(M.store.state, { now: Date.now(), tz: new Date().getTimezoneOffset() })); } catch (e) { M.errors.add('pool.mine', e.message); } }
        var P = M.pool.merge(recs);
        out.appendChild(h('p.pl-n', h('b.num', String(P.n)), ' ' + (P.n === 1 ? 'person' : 'people') + (P.days.median != null ? ' · half played ' + P.days.median + ' days or more' : '')));
        if (loaded.length) out.appendChild(h('ul.pl-list', loaded.map(function (r, i) {
          return h('li', h('span', (r.nick ? r.nick + ' · ' : '') + r.id.slice(0, 6) + ' · day ' + r.days + ' · ' + r.probes.length + ' check runs'), M.ui.button('Remove', function () { loaded.splice(i, 1); show(); }, { cls: 'small quiet' }));
        })));
        var D = M.meters.DEF;
        var rows = Object.keys(P.parts).filter(function (id) { return P.parts[id].n > 0; }).map(function (id) {
          var x = P.parts[id], ch = Object.keys(x.change || {}).map(function (k) { var c = x.change[k]; return (k === 'all' ? 'later sessions' : 'round ' + k) + ': ' + r2(c.mean) + ' (d = ' + r2(c.dz) + ', n = ' + c.n + ')'; });
          return h('li.pl-part', { data: { part: id } }, h('b', D[id] ? D[id].label : id),
            h('span.num', ' n = ' + x.n + ' · mean ' + r2(x.mean) + ' · SD between ' + r2(x.sdBetween) + ' · within ' + r2(x.sdWithin) + (x.r12 != null ? ' · retest r ' + r2(x.r12) : '')),
            x.practice ? h('span.num.muted', ' · practice (first run, baseline 1, 2): ' + x.practice.map(r2).join(', ')) : null,
            ch.length ? h('span.muted', ' · change: ' + ch.join('; ')) : null);
        });
        out.appendChild(rows.length ? h('ul.pl-parts', rows) : h('p.muted', 'No finished baseline runs in these exports yet.'));
        // v2: both readouts per district across people; the group mean is where a small gain in keeping new things can show
        var DN = { ja: 'Japanese', wfw: 'Word for word', mat: 'The Shelf', '*': 'All districts' }, dk = Object.keys(P.districts || {});
        if (dk.length) {
          var se = function (x) { return x.sd != null && x.n > 1 ? x.sd / Math.sqrt(x.n) : null; };
          out.appendChild(h('div.pl-dist', h('h2.res-sub', 'Both readouts across people'), h('ul.pl-parts', dk.map(function (t) {
            var g = P.districts[t], k = g.kept, kp = g.keeping;
            return h('li.pl-part', { data: { district: t } }, h('b', DN[t] || t), h('span.num', ' · ' + g.players + (g.players === 1 ? ' person' : ' people')),
              h('span.num.muted', ' · kept because trained: up ' + k.up + ', flat ' + k.flat + ', not yet ' + k.unclear + (k.n ? ', mean gap ' + Math.round(k.mean) + ' points (n = ' + k.n + ')' : '')),
              h('span.num.muted', ' · keeping new things: ' + (kp.n ? 'mean change ' + (kp.mean >= 0 ? '+' : '') + r2(kp.mean) + ' points \u00b1 ' + r2(se(kp)) + ' (n = ' + kp.n + ')' : 'no readings yet')));
          }))));
        }
        if (P.versions) out.appendChild(h('p.label', Object.keys(P.versions).map(function (v) { return P.versions[v] + ' export' + (P.versions[v] === 1 ? '' : 's') + ' of version ' + v; }).join(' · ')));
        var reads = Object.keys(P.reads).map(function (k) { var c = P.reads[k]; return h('li', h('b', k), ' up ' + c.up + ' · flat ' + c.flat + ' · down ' + c.down + ' · unclear ' + c.unclear); });
        out.appendChild(h('details.pool-how', h('summary', 'How the meters read across people'), h('ul', reads)));
        var N = M.pool.norms(P, 10), k = Object.keys(N.parts).length, has = !!(M.store.state.probes && M.store.state.probes.norms);
        out.appendChild(h('div.pl-norms', h('p.label', k ? k + ' parts have ten or more people: your meters can read with these SDs, practice gains and step sizes instead of the built-in guesses. Practice gains from pooled players include their training, so they make your readings stricter.' : 'Norms need ten or more people per part.'),
          h('div.row', k ? M.ui.button('Use these norms for my meters', function () { var st = M.store.state; st.probes = st.probes || {}; st.probes.norms = Object.assign(N, { upd: Date.now() }); M.store.save('norms'); show(); }, { cls: 'small', data: { act: 'norms' } }) : null,
            has ? M.ui.button('Back to built-in values', function () { delete M.store.state.probes.norms; M.store.save('norms'); show(); }, { cls: 'small quiet' }) : null,
            M.ui.button('Save the pooled table', function () { M.save.file('machi-pooled-' + P.n + '.json', JSON.stringify(P)).then(function (r) { msg.textContent = r.how === 'copy' ? 'Copied the pooled table.' : r.ok ? 'Saved the pooled table.' : 'Not saved.'; }); }, { cls: 'small quiet' }))));
      }
      show();
      page.appendChild(h('footer.page-foot', h('nav.links', M.app.link('meters', 'Meters'), M.app.chimera.link('Chimera Discord'))));
      root.appendChild(page);
      return function () { };
    },
    onBack: function () { M.app.go('meters', null, { fromPop: true }); }
  };
  M.app.pool = { loaded: loaded };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
