// Builds www/ (the folder Capacitor ships inside the iOS app) from the game files.
// Run: npm run build   (then: npx cap sync ios)
//
// index.html is written as a page body for the web preview. Here it gets a full document around it,
// bundled fonts instead of Google Fonts (the app must work offline), and an app viewport (no zoom).
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), www = path.join(root, "www");

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, "fonts"), { recursive: true });

let page = fs.readFileSync(path.join(root, "index.html"), "utf8");
const fontLinks = /<link rel="preconnect"[^>]*>\s*<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/;
if (!fontLinks.test(page)) throw new Error("Google Fonts links not found in index.html; update tools/build_web.js");
page = page.replace(fontLinks, "").replace(/<meta name="claude:viewport-fit-sides"[^>]*>\s*/, "");
const title = (page.match(/<title>[^<]*<\/title>/) || ["<title>Mole Patch</title>"])[0];
page = page.replace(title, "");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="color-scheme" content="light dark">
${title}
<link rel="stylesheet" href="fonts.css">
<style>
/* same base as the web preview */
:root { padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }
body { margin: 0; font: 14px system-ui, -apple-system, sans-serif; }
img { max-width: 100%; }
[hidden] { display: none !important; }
</style>
</head>
<body>
${page}
</body>
</html>
`;
// Real AdMob ad units come from the environment (fastlane loads fastlane/.env); without them the build keeps Google's test units.
let out = html;
const hint = (process.env.ADMOB_HINT_UNIT || "").trim(), sniff = (process.env.ADMOB_SNIFF_UNIT || "").trim();
if (hint && sniff) {
  const before = out;
  out = out.replace(/(hint: \{ unit: ")[^"]+(")/, `$1${hint}$2`).replace(/(sniff: \{ unit: ")[^"]+(")/, `$1${sniff}$2`).replace("testing: true,", "testing: false,");
  if (out === before || out.includes("testing: true,")) throw new Error("Could not insert AdMob IDs: AD_CONFIG in index.html changed shape; update tools/build_web.js");
  // Between-level ads need their own interstitial unit; without one the release build shows none (never Google's test unit).
  // Default: the "Between levels" unit in Mole Patch's AdMob app (ca-app-pub-6694593592282571~4958749293).
  const inter = (process.env.ADMOB_INTERSTITIAL_UNIT || "ca-app-pub-6694593592282571/9981326902").trim();
  const before2 = out;
  out = out.replace(/(interstitial: \{ unit: ")[^"]*(")/, `$1${inter}$2`);
  if (out === before2 && inter) throw new Error("Could not insert the interstitial unit: AD_CONFIG in index.html changed shape; update tools/build_web.js");
  console.log(inter ? `AdMob: between-level ads on (${inter})` : "AdMob: ADMOB_INTERSTITIAL_UNIT is empty, so no between-level ads");
  console.log("AdMob: using your ad units, test mode off");
} else {
  console.log("AdMob: Google's TEST ad units (set ADMOB_HINT_UNIT and ADMOB_SNIFF_UNIT in fastlane/.env for real ads)");
}
// The version line in Settings shows the app's real version (MARKETING_VERSION in the Xcode project).
const pbx = fs.readFileSync(path.join(root, "ios", "App", "App.xcodeproj", "project.pbxproj"), "utf8");
const ver = (pbx.match(/MARKETING_VERSION = ([^;]+);/) || [])[1];
if (ver) out = out.replace('<p class="fine" id="appVersion">Mole Patch</p>', `<p class="fine" id="appVersion">Mole Patch ${ver.trim()}</p>`);
fs.writeFileSync(path.join(www, "index.html"), out);
for (const f of ["engine.js", "levels.js", "daily.js", "home-analytics.js", "analytics.js", "sounds.js", "soundbox.js"]) fs.copyFileSync(path.join(root, f), path.join(www, f));
fs.copyFileSync(path.join(root, "assets", "fonts.css"), path.join(www, "fonts.css"));
for (const f of fs.readdirSync(path.join(root, "assets", "fonts"))) fs.copyFileSync(path.join(root, "assets", "fonts", f), path.join(www, "fonts", f));
console.log("built www/:", fs.readdirSync(www).join(", "));
