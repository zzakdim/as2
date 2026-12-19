// Builds mole_patch/levels.js: 150 pre-generated, pre-graded levels plus world metadata.
// Run: node mole_patch/tools/build_levels.js   (keeps existing levels, builds missing ones; --all rebuilds)
//
// Difficulty levers, in the order they ramp:
//   size      board width (6 → 10)
//   grade     hardest deduction needed (1 single square … 5 three-way squeeze, 6 what-if chain), see engine.js logicStep
//   hardSteps how many grade-3+ deductions the solve needs (rises inside each world; worlds 1–2 only)
//   squeezes  how many grade-4+ deductions the solve needs (from level 31). Each one is a moment where
//             nothing easier works, so this is what a player feels as difficulty. Boards are hill-climbed
//             to reach it (engine.js generate, spec.climb). Before 1.2 this was flat at about 1.5 from 31 to 100.
//   helpers   one free hint per level; more hints cost an ad, sniffs a long ad (set in index.html)
//   guesses   fair 50/50 coin flips (Coin Toss Meadow only): both options finish as a valid garden
const fs = require("fs"), path = require("path");
const E = require("../engine.js");

const WORLDS = [
  { name: "Seedlings", icon: "🌱", color: "--r0", from: 1, to: 12, size: [6, 7], grade: [1, 2], hard: [0, 0], window: 0,
    desc: "Small gardens. Look for beds and lines with one open square." },
  { name: "Vegetable Rows", icon: "🥕", color: "--r1", from: 13, to: 30, size: [7, 8], grade: [3, 3], hard: [1, 6], window: 3,
    desc: "Ask where a mole would leave a bed with nowhere to go." },
  { name: "Orchard", icon: "🍎", color: "--r2", from: 31, to: 50, size: [8, 9], grade: [4, 4], sq: [2, 4], sqWindow: 1,
    desc: "Two beds squeezed into two rows or columns." },
  { name: "Deep Burrows", icon: "⛏️", color: "--r4", from: 51, to: 70, size: [9, 9], grade: [5, 5], sq: [4, 6], sqWindow: 1,
    desc: "Three-way squeezes, where beds lock each other in." },
  { name: "Old Roots", icon: "🌳", color: "--r7", from: 71, to: 85, size: [9, 9], grade: [6, 6], sq: [6, 10], sqWindow: 2,
    desc: "Suppose a mole were here: follow where it forces the others, and see what runs out of room." },
  { name: "Coin Toss Meadow", icon: "🪙", color: "--r3", from: 86, to: 100, size: [9, 9], grade: [6, 6], sq: [8, 12], sqWindow: 2,
    desc: "Logic runs out partway: two squares both fit, a true 50/50 you have the hearts to take. Levels 96–100 have two.", flips: lvl => lvl >= 96 ? 2 : 1 },
  { name: "Moonlit Garden", icon: "🌙", color: "--r5", from: 101, to: 115, size: [9, 9], grade: [6, 6], sq: [10, 13], sqWindow: 1,
    desc: "No more coin tosses. Every step can be reasoned out, but there are more of them." },
  { name: "Tangled Hedge", icon: "🌿", color: "--r6", from: 116, to: 132, size: [9, 9], grade: [6, 6], sq: [13, 16], sqWindow: 1,
    desc: "Beds wind around each other, and nearly every mole takes a squeeze or a what-if.", climb: 8000 },
  { name: "Grand Garden", icon: "🏡", color: "--r8", from: 133, to: 150, size: [10, 10], grade: [6, 6], sq: [14, 18], sqWindow: 1,
    desc: "Ten beds, ten moles: the biggest and hardest gardens of all.", climb: 15000 },
];


const lerp = (a, b, t) => a + (b - a) * t;
const enc = beds => beds.map(r => r.map(k => E.GLYPHS[k]).join(""));

const worldOf = lvl => WORLDS.find(w => lvl >= w.from && lvl <= w.to);
function specFor(lvl) {
  const w = worldOf(lvl), count = w.to - w.from + 1, t = count === 1 ? 0 : (lvl - w.from) / (count - 1);
  const n = Math.round(lerp(w.size[0] - 0.49, w.size[1] + 0.49, t));
  const spec = { n, grade: w.grade, guesses: w.flips ? w.flips(lvl) : 0 };
  if (w.sq) {
    spec.minSq = Math.round(lerp(w.sq[0], w.sq[1], t)); spec.maxSq = spec.minSq + w.sqWindow; spec.climb = w.climb || 4000;
  } else {
    spec.minHard = Math.round(lerp(w.hard[0], w.hard[1], t)); spec.maxHard = spec.minHard + w.window;
  }
  return spec;
}
function buildLevel(lvl) {
  const spec = specFor(lvl);
  for (let attempt = 0; attempt <= 20; attempt++) {
    const b = E.generate(spec, lvl * 1009 + attempt * 7919, spec.climb ? 60 : 4000);
    if (b) return { n: spec.n, beds: enc(b.beds), sol: b.sol.join(""), hardest: b.hardest, hardSteps: b.hardSteps, squeezes: b.squeezes, guesses: b.guesses };
  }
  throw new Error(`level ${lvl}: no board for ${JSON.stringify(spec)}`);
}

if (process.argv[2] === "--one") { console.log(JSON.stringify(buildLevel(+process.argv[3]))); process.exit(0); }

(async () => {
// Levels already in levels.js are kept as they are (players have hearts saved on them); only missing ones are built.
// Levels build in parallel, one process each. `--all` rebuilds everything.
const os = require("os"), { execFile } = require("child_process");
const file = path.join(__dirname, "..", "levels.js"), old = {};
if (!process.argv.includes("--all")) new Function("window", fs.readFileSync(file, "utf8"))(old);
const last = WORLDS[WORLDS.length - 1].to, levels = (old.MOLE_LEVELS || [null]).slice(0, last + 1);
const t0 = Date.now(), todo = [];
for (let l = last; l >= 1; l--) if (!levels[l]) todo.push(l); // hardest first, so the slow ones don't finish alone
const work = async () => {
  for (let lvl; (lvl = todo.shift());) {
    const out = await new Promise((ok, no) => execFile(process.execPath, [__filename, "--one", lvl], (e, so) => e ? no(e) : ok(so)));
    const b = levels[lvl] = JSON.parse(out);
    console.log(`L${lvl} ${b.n}x${b.n} g${b.hardest} hard${b.hardSteps} sq${b.squeezes} flips${b.guesses} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
};
await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 2) }, work));

const worlds = WORLDS.map(({ flips, size, hard, window, grade, sq, sqWindow, climb, ...w }) => ({ ...w, sizes: levels.slice(w.from, w.to + 1).map(l => l.n) }));
const out = `// Generated by tools/build_levels.js — do not edit by hand.\n` +
  `window.MOLE_WORLDS = ${JSON.stringify(worlds)};\n` +
  `window.MOLE_LEVELS = [\n${levels.map(l => "  " + JSON.stringify(l)).join(",\n")}\n];\n`;
fs.writeFileSync(file, out);
console.log(`wrote ${levels.length - 1} levels in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})();
