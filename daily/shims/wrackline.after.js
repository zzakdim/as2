{
  const $ = (id) => document.getElementById(id), title = $('title');
  let started = false;
  // the title screen only ever passes by: it opens today's beach, and coming back to it means leaving
  const look = () => { if (title.hidden) return; $('toDaily').click(); if (started) Today.exit(true); started = true; };
  new MutationObserver(look).observe(title, { attributes: true, attributeFilter: ['hidden'] });
  Today.hidden = () => { if (Wrackline.mode === 'play') $('pauseB').click(); };
  Today.open = () => {};
  look();
}
