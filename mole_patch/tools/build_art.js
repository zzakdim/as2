// Renders the app icon and launch image from the game's mole art. Run: node tools/build_art.js
// Needs Playwright + Chromium (dev machine) and Python Pillow to strip the alpha channel (App Store icons must be opaque).
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const root = path.join(__dirname, ".."), page = fs.readFileSync(path.join(root, "index.html"), "utf8");
const mole = page.match(/<symbol id="mole"[\s\S]*?<\/symbol>/)[0]
  .replace('<symbol id="mole" viewBox="0 0 100 100">', "").replace("</symbol>", "")
  .replace("var(--soil-dark)", "#4c321f").replace("var(--soil)", "#7a5236");
const beds = ["#f6c453", "#a8d672", "#f2a7b8", "#7cc6de", "#6fc3a4", "#f39a5b", "#b9a6e0", "#d8c89c", "#e88579"];
const icon = `<body style="margin:0"><svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
  <rect width="1024" height="1024" fill="#eef2e6"/>
  <g transform="rotate(-6 512 512)">${beds.map((c, i) => {
    const x = 132 + (i % 3) * 260, y = 132 + Math.floor(i / 3) * 260;
    return `<rect x="${x}" y="${y}" width="240" height="240" rx="44" fill="${c}"/>`;
  }).join("")}</g>
  <svg x="232" y="218" width="560" height="560" viewBox="0 0 100 100">${mole}</svg>
</svg></body>`;
const splash = `<body style="margin:0;background:#eef2e6"><svg width="2732" height="2732" viewBox="0 0 2732 2732" xmlns="http://www.w3.org/2000/svg">
  <rect width="2732" height="2732" fill="#eef2e6"/><svg x="1166" y="1166" width="400" height="400" viewBox="0 0 100 100">${mole}</svg></svg></body>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2732, height: 2732 } });
  const shots = [["icon-1024.png", icon, 1024], ["splash-2732.png", splash, 2732]];
  for (const [name, html, size] of shots) {
    await p.setViewportSize({ width: size, height: size }); await p.setContent(html);
    const out = path.join(root, "assets", "art", name);
    await p.screenshot({ path: out, clip: { x: 0, y: 0, width: size, height: size } });
    execFileSync("python3", ["-c", `from PIL import Image; Image.open(${JSON.stringify(out)}).convert("RGB").save(${JSON.stringify(out)})`]);
  }
  await b.close();
  const xc = path.join(root, "ios", "App", "App", "Assets.xcassets");
  if (fs.existsSync(xc)) {
    fs.copyFileSync(path.join(root, "assets/art/icon-1024.png"), path.join(xc, "AppIcon.appiconset/AppIcon-512@2x.png"));
    for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"])
      fs.copyFileSync(path.join(root, "assets/art/splash-2732.png"), path.join(xc, "Splash.imageset", f));
  }
  console.log("icon and splash written to assets/art and the Xcode asset catalog");
})();
