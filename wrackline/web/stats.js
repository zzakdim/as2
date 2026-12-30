/* The web demo's play counts. main.js asks HomeAnalytics for the iPhone game's counter; here it gets the demo's instead:
   - its own name, `crabweb`, so web plays never mix with the app's;
   - real only on our own site: previews, test servers and other sites send test data;
   - nothing kept in the browser: the random ID lasts until the page closes, so the demo counts visits, not people. */
{
const { create } = HomeAnalytics, HOME = 'zzakdim.github.io';
HomeAnalytics.create = o => (window.DemoStats = create({ ...o, app: 'crabweb', version: 'demo-1', storage: null, testMode: () => location.hostname !== HOME }));
}
