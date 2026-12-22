// The daily page sends no play statistics, so web visits can never mix with the apps' player numbers.
window.HomeAnalytics = null;
window.MP = window.MP || {};
window.MP.Analytics = { create: () => ({ track() {}, rankEnabled: false }) };
