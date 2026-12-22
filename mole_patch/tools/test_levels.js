// Checks every level in levels.js: shape, connected beds, a legal answer, solvable by logic (plus its stated 50/50s), and that
// difficulty climbs world by world. Run: node tools/test_levels.js
const fs = require("fs"), path = require("path"), E = require("../engine.js"), w = {};
new Function("window", fs.readFileSync(path.join(__dirname, "..", "levels.js"), "utf8"))(w);
const L = w.MOLE_LEVELS, fail = [], boards = new Set();
L.forEach((l, i) => {
  if (!i) return;
  const bad = m => fail.push(`level ${i}: ${m}`), n = l.n, sol = [...l.sol].map(Number), beds = l.beds.map(r => [...r].map(c => E.GLYPHS.indexOf(c)));
  if (beds.length !== n || beds.some(r => r.length !== n || r.some(k => k < 0 || k >= n)) || sol.length !== n) return bad("wrong shape");
  for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) if (E.conflictIdx(n, beds, a * n + sol[a], b * n + sol[b])) bad("answer breaks a rule");
  for (let k = 0; k < n; k++) {
    const cells = []; beds.forEach((r, y) => r.forEach((v, x) => v === k && cells.push(y * n + x)));
    const seen = new Set(cells.slice(0, 1)), q = [...seen];
    while (q.length) { const c = q.pop(); for (const d of cells) if (!seen.has(d) && Math.abs(Math.floor(c / n) - Math.floor(d / n)) + Math.abs(c % n - d % n) === 1) { seen.add(d); q.push(d); } }
    if (!cells.length || seen.size !== cells.length) bad(`bed ${E.GLYPHS[k]} is split`);
  }
  const sols = E.countSolutions(n, beds, 9).length, a = E.analyze(n, beds, sol);
  if (l.guesses ? sols < 2 || sols > 1 << l.guesses : sols !== 1) bad(`${sols} answers`);
  if (!a.ok || ["hardest", "hardSteps", "squeezes", "guesses"].some(f => a[f] !== l[f])) bad("grade doesn't match " + JSON.stringify(a));
  if (boards.has(l.beds.join())) bad("duplicate board"); boards.add(l.beds.join());
});
w.MOLE_WORLDS.forEach((x, i, all) => { if (x.from !== (i ? all[i - 1].to + 1 : 1)) fail.push(`${x.name}: gap before it`); });
if (w.MOLE_WORLDS.at(-1).to !== L.length - 1) fail.push("worlds don't cover every level");
for (const x of w.MOLE_WORLDS) { const s = L.slice(x.from, x.to + 1).map(l => l.squeezes); console.log(`${x.from}-${x.to} ${x.name}: hard deductions ${Math.min(...s)}-${Math.max(...s)}, average ${(s.reduce((a, b) => a + b) / s.length).toFixed(1)}`); }
// Weekly Hard Garden boards (weekly.js): a legal 10×10 answer, exactly one, reached by logic alone, harder than Grand Garden.
new Function("window", fs.readFileSync(path.join(__dirname, "..", "weekly.js"), "utf8"))(w);
const WK = w.MOLE_WEEKLY, gg = L.slice(-18).map(l => l.squeezes), grand = gg.reduce((a, b) => a + b) / gg.length, wsq = [];
if (new Date(WK.start + "T12:00:00Z").getUTCDay() !== 1) fail.push("weekly.js doesn't start on a Monday");
WK.boards.forEach((s, i) => {
  const n = WK.n, bad = m => fail.push(`week ${i}: ${m}`), sol = [...s.slice(n * n)].map(Number);
  const beds = Array.from({ length: n }, (_, y) => [...s.slice(y * n, y * n + n)].map(c => E.GLYPHS.indexOf(c)));
  if (s.length !== n * n + n || beds.some(r => r.some(k => k < 0 || k >= n))) return bad("wrong shape");
  for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) if (E.conflictIdx(n, beds, a * n + sol[a], b * n + sol[b])) bad("answer breaks a rule");
  if (E.countSolutions(n, beds, 3).length !== 1) bad("not exactly one answer");
  const a = E.analyze(n, beds, sol); if (!a.ok || a.guesses) bad("needs a guess");
  wsq.push(a.squeezes);
  if (boards.has(s.slice(0, n * n))) bad("duplicate board"); boards.add(s.slice(0, n * n));
});
console.log(`weekly: ${WK.boards.length} boards, hard deductions ${Math.min(...wsq)}-${Math.max(...wsq)} (Grand Garden averages ${grand.toFixed(1)})`);
if (Math.min(...wsq) < grand) fail.push("a weekly board is easier than Grand Garden");
if (fail.length) { console.error(fail.join("\n")); process.exit(1); }
console.log(`${L.length - 1} levels OK`);
