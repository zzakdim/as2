// Builds the free web version of Mole Patch for zzakdim.github.io/molepatch/play/.
// Run: node tools/build_site.js <path to the zzakdim.github.io checkout>
// It is the app's own www/ build plus: the first WEB_LEVELS levels, then a card pointing to the
// App Store for the rest, and a small "Get the app" bar. Ads and native features are already
// no-ops in a browser.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const WEB_LEVELS = 20, APP = "https://apps.apple.com/app/id6840511251";
const site = process.argv[2];
if (!site || !fs.existsSync(path.join(site, "molepatch"))) throw new Error("Usage: node tools/build_site.js <zzakdim.github.io checkout>");
const root = path.join(__dirname, ".."), www = path.join(root, "www"), out = path.join(site, "molepatch", "play");

execFileSync("node", [path.join(__dirname, "build_web.js")], { stdio: "inherit" });
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(www, out, { recursive: true });

const head = `
<meta name="description" content="Play Mole Patch free in your browser: a Queens-style logic puzzle (Star Battle) in a cozy garden. One mole per row, column and bed, and no guessing.">
<link rel="canonical" href="https://zzakdim.github.io/molepatch/play/">
<style>
.webbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; display: flex; align-items: center; justify-content: center; gap: 10px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px)); background: #2f3a22; color: #fff; font: 600 14px system-ui, sans-serif; }
.webbar a { background: #6dbb4a; color: #10210a; padding: 6px 14px; border-radius: 999px; text-decoration: none; font-weight: 800; }
.weblimit { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(20, 28, 14, .55); }
.weblimit[hidden] { display: none; }
.weblimit .box { max-width: 320px; margin: 16px; padding: 22px; border-radius: 22px; background: #fbfdf6; color: #2f3a22; text-align: center; font: 600 15px system-ui, sans-serif; }
.weblimit h2 { margin: 0 0 8px; font-size: 22px; }
.weblimit a { display: inline-block; margin-top: 12px; background: #2f3a22; color: #fff; padding: 10px 18px; border-radius: 999px; text-decoration: none; font-weight: 800; }
.weblimit button { display: block; margin: 10px auto 0; background: none; border: 0; color: #6b7558; font: inherit; cursor: pointer; }
body { padding-bottom: 52px; }
</style>
<script>
window.MOLE_WEB_LIMIT = ${WEB_LEVELS};
window.onWebLimit = () => { const card = document.getElementById("weblimit"); if (card) card.hidden = false; }; // not there yet at startup
</script>
`;
const body = `
<div class="webbar">Free on iPhone and iPad: 100 gardens <a href="${APP}">Get the app</a></div>
<div class="weblimit" id="weblimit" hidden role="dialog" aria-modal="true" aria-labelledby="wlTitle"><div class="box">
  <h2 id="wlTitle">You've cleared the free gardens!</h2>
  <p>Levels ${WEB_LEVELS + 1} to 100, with the hardest deductions, are in the free Mole Patch app.</p>
  <a href="${APP}">Get Mole Patch on the App Store</a>
  <button type="button" onclick="document.getElementById('weblimit').hidden = true">Not now</button>
</div></div>
`;
const file = path.join(out, "index.html");
let html = fs.readFileSync(file, "utf8");
html = html.replace(/<title>[^<]*<\/title>/, "").replace("</head>", `<title>Mole Patch: free Queens-style logic puzzle</title>${head}</head>`).replace("</body>", `${body}</body>`);
if (!html.includes("MOLE_WEB_LIMIT")) throw new Error("couldn't inject the web extras");
fs.writeFileSync(file, html);
console.log(`web version written to ${out} (levels 1-${WEB_LEVELS} playable)`);
