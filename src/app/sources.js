// Sources and licences: the data sources from M.content.meta.licences, the font, and the app's own licences.
(function (M) { 'use strict';
  function safeUrl(u) { return /^https:\/\//.test(String(u || '')) ? u : null; }
  M.app.screens.sources = {
    render: function (root) {
      var h = M.ui.h, meta = (M.content && M.content.meta) || null;
      var page = h('div.page.sources');
      page.appendChild(h('header.page-head', M.app.link('home', '← Town', 'btn quiet small back'), h('h1', 'Sources')));
      page.appendChild(h('p', 'Machi is free. Its code is under the MIT licence; its texts and derived data are under CC BY-SA 4.0. Japanese data and voices come from these open sources:'));
      var list = h('ul.src-list');
      var lic = meta && Array.isArray(meta.licences) ? meta.licences : [];
      if (!lic.length) list.appendChild(h('li.muted', 'Content not built yet: no data sources in this build.'));
      lic.forEach(function (l) {
        var url = safeUrl(l.url);
        list.appendChild(h('li.src',
          h('div.src-name', url ? M.ui.ext(url, l.name || url) : h('span', l.name || '')),
          l.licence ? h('div.label', l.licence) : null,
          l.attribution ? h('p.src-att', M.ui.txt(l.attribution)) : null));
      });
      list.appendChild(h('li.src', h('div.src-name', M.ui.ext('https://github.com/jpt/barlow', 'Barlow typeface')), h('div.label', 'SIL Open Font License 1.1'),
        h('p.src-att', 'Copyright 2017 The Barlow Project Authors. A subset is embedded in the app.')));
      page.appendChild(list);
      if (meta && meta.version) page.appendChild(h('p.label', 'Content version ' + meta.version + (meta.built ? ', built ' + meta.built : '')));
      page.appendChild(h('footer.page-foot', h('p', 'Built by the Chimera community on Discord: ', M.app.chimera.link('discord.gg/chmr'))));
      root.appendChild(page);
      return null;
    }
  };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
