// Road paths: parse "M x,y C ..." strings and sample them evenly by arc length.
(function (root) {
'use strict';
const STEP = 2;
function parse(d) {
  const nums = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const segs = [];
  let p = [nums[0], nums[1]];
  for (let i = 2; i + 5 < nums.length; i += 6) {
    const s = [p, [nums[i], nums[i + 1]], [nums[i + 2], nums[i + 3]], [nums[i + 4], nums[i + 5]]];
    segs.push(s); p = s[3];
  }
  return segs;
}
function cubic(s, t) {
  const u = 1 - t;
  return [u*u*u*s[0][0] + 3*u*u*t*s[1][0] + 3*u*t*t*s[2][0] + t*t*t*s[3][0],
          u*u*u*s[0][1] + 3*u*u*t*s[1][1] + 3*u*t*t*s[2][1] + t*t*t*s[3][1]];
}
// Returns {pts, len, at(d), tan(d), nearest(x,y)}; pts are every STEP px of road.
function makePath(d) {
  const dense = [];
  for (const s of parse(d)) for (let i = 0; i < 400; i++) dense.push(cubic(s, i / 400));
  const segs = parse(d); dense.push(segs[segs.length - 1][3]);
  const pts = [dense[0]]; let travelled = 0, next = STEP;
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1], b = dense[i]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (l > 0 && travelled + l >= next) {
      const f = (next - travelled) / l;
      pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      next += STEP;
    }
    travelled += l;
  }
  const len = (pts.length - 1) * STEP;
  const at = dd => pts[Math.max(0, Math.min(pts.length - 1, Math.round(dd / STEP)))];
  const tan = dd => { const a = at(dd - 6), b = at(dd + 6); const l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return [(b[0]-a[0])/l, (b[1]-a[1])/l]; };
  const nearest = (x, y) => { let bd = 0, bv = 1e18; for (let i = 0; i < pts.length; i++) { const v = (pts[i][0]-x)**2 + (pts[i][1]-y)**2; if (v < bv) { bv = v; bd = i * STEP; } } return {d: bd, dist: Math.sqrt(bv)}; };
  return {d, pts, len, at, tan, nearest};
}
const PATH = {makePath, STEP};
if (typeof module !== 'undefined') module.exports = PATH; else root.PATH = PATH;
})(this);
