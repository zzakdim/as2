// pupblast:// links: which screen a link opens. The App Store's In-App Event card opens pupblast://event.
// Native side: native/ios/LinksPlugin.swift (the scheme is registered in Info.plist by scripts/ios-setup.mjs).
// Only these places can be opened, and a link never starts or interrupts a game.
(function (root) {
  'use strict';

  const ROUTES = ['event', 'dig', 'kennel', 'play', 'home'];
  const ALIASES = { gacha: 'dig', pull: 'dig', pups: 'kennel', levels: 'play', adventure: 'play' };

  // 'pupblast://event', 'pupblast:///event', 'pupblast://open/event?x=1' -> 'event'. Anything else -> 'home'
  // for a pupblast link, null for a link that isn't ours.
  function route(url) {
    const m = /^pupblast:\/*([^?#]*)/i.exec(String(url || '').trim());
    if (!m) return null;
    const parts = m[1].toLowerCase().split('/').filter(Boolean).filter((p) => p !== 'open');
    const name = ALIASES[parts[0]] || parts[0];
    return ROUTES.includes(name) ? name : 'home';
  }

  // Wires the native plugin: `go(name)` is called for each link, including the one the app was opened with.
  function listen(plugin, go) {
    if (!plugin || !plugin.take) return;
    const take = () => plugin.take().then((r) => { const to = r && route(r.url); if (to) go(to, r.url); }).catch(() => {});
    if (plugin.addListener) plugin.addListener('open', take);
    take();
  }

  const Links = { ROUTES, route, listen };
  root.PB = root.PB || {};
  root.PB.Links = Links;
  if (typeof module !== 'undefined' && module.exports) module.exports = Links;
})(typeof globalThis !== 'undefined' ? globalThis : this);
