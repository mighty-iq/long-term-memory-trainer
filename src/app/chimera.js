// Chimera: the full welcome on first launch, a light one-tap card on later launches, the permanent link,
// and the invitation used at high points. Never shown inside a training block.
(function (M) { 'use strict';
  var URL = 'https://discord.gg/chmr';
  var lightCard = null, lightTimer = null, hooked = false;

  function linkBtn(label, cls) {
    var a = M.ui.ext(URL, label || 'Join the Chimera Discord', 'btn ' + (cls || ''));
    a.setAttribute('data-chimera', '1');
    return a;
  }
  // Permanent link (Home footer, Settings, Sources).
  function link(label) {
    var a = M.ui.ext(URL, label || 'Chimera Discord', 'chimera-link');
    a.setAttribute('data-chimera', '1');
    return a;
  }

  function full(onClose) {
    var h = M.ui.h;
    return M.ui.dialog({
      title: 'Welcome to Machi', cls: 'welcome', label: 'Welcome',
      body: function (b) {
        b.appendChild(h('p', 'Machi trains memories that come back by themselves, in any context, through learning Japanese. Short sessions, nothing that punishes a missed day, and everything stays on this device.'));
        if (M.pwa && M.pwa.bringOver && M.pwa.bringOver()) b.appendChild(h('p.bring-over', M.pwa.bringOver())); // the installed app on an iPhone starts empty
        b.appendChild(h('div.chimera-box',
          h('p', 'Machi was built by the Chimera community on Discord. You are invited to join us.'),
          linkBtn('Join the Chimera Discord'),
          h('p.label', h('span', 'discord.gg/chmr'))));
      },
      actions: [{ label: 'Start exploring', kind: 'primary', id: 'welcome-go' }],
      onClose: function () { M.store.flag('welcome'); if (onClose) onClose(); }
    });
  }

  function light() {
    var h = M.ui.h;
    closeLight();
    var close = h('button.light-x', { type: 'button', 'aria-label': 'Close' }, '×');
    lightCard = h('aside.chimera-light', { role: 'complementary', 'aria-label': 'Chimera community' },
      h('span', 'Built by the Chimera community on Discord. '),
      link('Join us'), close);
    close.addEventListener('click', closeLight);
    document.body.appendChild(lightCard);
    document.documentElement.classList.add('has-light');
    // the light card sits over the foot of the page, so it leaves by itself after a while and on the first move to another
    // screen (fp2-ret: it covered Today's Cup card); the permanent link stays on Today and You
    lightTimer = setTimeout(closeLight, 12000);
    if (!hooked && M.app && M.app.onScreen) { hooked = true; M.app.onScreen(function (name, from) { if (lightCard && from) closeLight(); }); }
    return lightCard;
  }
  function closeLight() {
    if (lightTimer) { clearTimeout(lightTimer); lightTimer = null; }
    if (lightCard && lightCard.parentNode) lightCard.parentNode.removeChild(lightCard);
    lightCard = null;
    document.documentElement.classList.remove('has-light');
  }

  // On app open: full welcome the first time, the light card after that.
  function onOpen(onClose) {
    if (!M.store.hasFlag('welcome')) return full(onClose);
    light();
    if (onClose) onClose();
    return null;
  }

  // An invitation line for natural high points (a milestone, a plateau, an export).
  function invite(text) {
    var h = M.ui.h;
    return h('p.invite', h('span', (text || 'Share it with the Chimera community on Discord') + ': '), link('discord.gg/chmr'));
  }

  M.app = M.app || {};
  M.app.chimera = { URL: URL, onOpen: onOpen, full: full, light: light, closeLight: closeLight, link: link, linkBtn: linkBtn, invite: invite };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
