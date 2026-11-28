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
fs.writeFileSync(path.join(www, "index.html"), html);
for (const f of ["engine.js", "levels.js"]) fs.copyFileSync(path.join(root, f), path.join(www, f));
fs.copyFileSync(path.join(root, "assets", "fonts.css"), path.join(www, "fonts.css"));
for (const f of fs.readdirSync(path.join(root, "assets", "fonts"))) fs.copyFileSync(path.join(root, "assets", "fonts", f), path.join(www, "fonts", f));
console.log("built www/:", fs.readdirSync(www).join(", "));
