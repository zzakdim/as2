// Propose build plots for each level: beside the road, off it, spread out, high coverage.
const P = require('../game/path.js'), D = require('../game/data.js');
const want = {1:8,2:8,3:9,4:10,5:9,6:10,7:10,8:10,9:11,10:11,11:12,12:12,13:10,14:11,15:11,16:12,17:12,18:12};
const out = {};
for (const L of D.LEVELS) {
  const paths = L.paths.map(P.makePath);
  const river = L.river ? P.makePath(L.river) : null;
  const allPts = paths.flatMap(p => p.pts);
  const minRoad = (x, y) => Math.min(...allPts.map(q => Math.hypot(q[0]-x, q[1]-y)));
  const cand = [];
  for (const p of paths) for (let d = 40; d < p.len - 40; d += 12) {
    const c = p.at(d), t = p.tan(d);
    for (const side of [-1, 1]) for (const off of [78, 92]) {
      const x = c[0] - t[1]*off*side, y = c[1] + t[0]*off*side;
      if (x < 90 || x > 1190 || y < 100 || y > 555) continue;
      if (x < 430 && y < 95) continue; if (x < 240 && y > 490) continue;
      if (minRoad(x, y) < 70) continue;
      if (river && Math.min(...river.pts.map(q => Math.hypot(q[0]-x, q[1]-y))) < 50) continue;
      const end = p.at(p.len); if (Math.hypot(end[0]-x, end[1]-y) < 120 && end[0] < 60) continue;
      const cov = allPts.filter(q => Math.hypot(q[0]-x, q[1]-y) < 130).length;
      cand.push([Math.round(x), Math.round(y), cov]);
    }
  }
  cand.sort((a, b) => b[2] - a[2]);
  if (process.argv[2] && L.id < +process.argv[2]) continue;
  if (L.seaBox && 0) {}
  const pick = L.plots.length ? L.plots.map(p => [...p]) : [];
  for (const c of cand) { if (pick.length >= want[L.id]) break; if (pick.every(q => Math.hypot(q[0]-c[0], q[1]-c[1]) > 105)) pick.push(c.slice(0, 2)); }
  out[L.id] = pick.map(p => p.slice(0, 2));
  console.log(L.id, JSON.stringify(out[L.id]));
}
