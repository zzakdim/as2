// Offline synth for the sound direction demos. Everything is generated: no samples, nothing to license.
'use strict';
const SR = 44100, TAU = Math.PI * 2;
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const reseed = s => { seed = s >>> 0; };
const nz = () => rnd() * 2 - 1;
const NAMES = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const midi = s => { if (typeof s === 'number') return s; const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw Error('note ' + s); return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
const hz = s => 440 * Math.pow(2, (midi(s) - 69) / 12);
const buf = d => new Float32Array(Math.max(1, Math.ceil(d * SR)));

// ---- filters (RBJ biquads, coefficients can be swept) ----
function biquad(type, f, q = 0.707, gdb = 0) {
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = (f, Q = q) => {
    f = Math.min(Math.max(f, 10), SR * 0.47);
    const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Q), A = Math.pow(10, gdb / 40); let a0;
    if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
    else { const r = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 + (A - 1) * c + r); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - r); a0 = A + 1 - (A - 1) * c + r; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - r; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  };
  set(f);
  const run = x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  run.set = set; return run;
}
const filt = (b, type, f, q, g) => { const F = biquad(type, f, q, g); for (let i = 0; i < b.length; i++) b[i] = F(b[i]); return b; };
const mixIn = (a, b, g = 1, at = 0) => { const o = Math.floor(at * SR); for (let i = 0; i < b.length && i + o < a.length; i++) a[i + o] += b[i] * g; return a; };
const fadeEnd = (b, d = 0.01) => { const n = Math.min(b.length, Math.floor(d * SR)); for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n; return b; };
const drive = (b, k) => { const n = Math.tanh(k); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / n; return b; };
const cat = (...parts) => { let len = 0.01; for (const [b, at] of parts) len = Math.max(len, at + b.length / SR); const o = buf(len + 0.01); for (const [b, at, g = 1] of parts) mixIn(o, b, g, at); return o; };
// attack / hold / release envelope for sustained instruments
const ahr = (t, d, a, r) => t < a ? t / a : t < d ? 1 : Math.max(0, 1 - (t - d) / r) ** 2;

// ---- plucked strings (Karplus-Strong with pick position, body and optional bend) ----
function pluck(f, dur, { bright = 0.5, decay = 3, pick = 0.18, body = [], bend = 0, bendT = 0.15, vib = 0, soft = 0 } = {}) {
  const b = buf(dur + 0.05), maxN = Math.ceil(SR / f * 1.3) + 4, line = new Float32Array(maxN);
  const N0 = SR / f, exc = new Float32Array(Math.ceil(N0)); let lp = 0;
  const ec = 0.08 + 0.92 * bright; for (let i = 0; i < exc.length; i++) { lp += ec * (nz() - lp); exc[i] = lp; }
  const pp = Math.max(1, Math.floor(N0 * pick)); const ex2 = exc.map((v, i) => v - exc[(i + pp) % exc.length]);
  let m = 0; for (const v of ex2) m = Math.max(m, Math.abs(v));
  const fb = Math.pow(0.001, 1 / (f * decay)), damp = 0.5 * (1 - bright) ** 1.5 * 0.9 + 0.02; let y1 = 0, w = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR; let pf = 1;
    if (bend) pf *= Math.pow(2, bend * Math.min(1, t / bendT) / 12);
    if (vib && t > 0.2) pf *= 1 + vib * Math.min(1, (t - 0.2) * 3) * Math.sin(TAU * 5.4 * t);
    const D = N0 / pf - damp / 1 , rp = (w - D + maxN * 4) % maxN, i0 = Math.floor(rp), fr = rp - i0;
    const v = line[i0] * (1 - fr) + line[(i0 + 1) % maxN] * fr;
    y1 = v * (1 - damp) + y1 * damp;
    const x = (i < ex2.length ? ex2[i] / m : 0) + y1 * fb; line[w] = x; w = (w + 1) % maxN; b[i] = x;
  }
  for (const [bf, q, g] of body) filt(b, 'pk', bf, q, g);
  filt(b, 'hp', Math.min(60, f * 0.6));
  if (soft) for (let i = 0; i < soft * SR; i++) b[i] *= i / (soft * SR);
  const r = Math.min(0.08, dur * 0.3); return fadeEnd(b, r + 0.05);
}
const I = {};
I.nylon = (f, d) => pluck(f, d + 0.9, { bright: 0.38, decay: 2.6, pick: 0.24, body: [[110, 1.4, 5], [220, 1.5, 3], [3200, 0.8, -4]] });
I.uke = (f, d) => pluck(f, d + 0.35, { bright: 0.5, decay: 1.0, pick: 0.3, body: [[420, 1.2, 5], [900, 1.5, 3]] });
I.pompe = (f, d) => pluck(f, Math.min(d, 0.16), { bright: 0.62, decay: 0.5, pick: 0.12, body: [[240, 1.2, 4], [1800, 1, 3]] });
I.lute = (f, d) => pluck(f, d + 0.6, { bright: 0.68, decay: 1.8, pick: 0.13, body: [[300, 1.3, 4], [1500, 1, 3]] });
I.guzheng = (f, d, o = {}) => pluck(f, d + 1.6, { bright: 0.48, decay: 4.2, pick: 0.13, body: [[380, 1.2, 4], [2200, 0.9, 1]], vib: 0.004, ...o });
I.harp = (f, d) => pluck(f, d + 1.4, { bright: 0.45, decay: 3.4, pick: 0.4, body: [[260, 1, 2]] });
I.pizz = (f, d) => pluck(f, 0.45, { bright: 0.33, decay: 0.42, pick: 0.35, body: [[280, 1.1, 5], [600, 1.2, 3]] });
I.ubass = (f, d) => { const b = pluck(f, Math.min(d + 0.12, 1.6), { bright: 0.2, decay: 1.5, pick: 0.3, body: [[90, 1, 3], [700, 1, 3]] }); const s = buf(b.length / SR); for (let i = 0; i < s.length; i++) { const t = i / SR; s[i] = Math.sin(TAU * f * t) * Math.exp(-t * 3.2) * Math.min(1, t * 150) * 0.6; } return fadeEnd(mixIn(b, s), 0.05); };

// ---- struck things (sums of decaying partials) ----
function modal(f, parts, { click = 0, clickF = 3000, trem = 0, len, det = 0.001 } = {}) {
  const L = len || Math.max(...parts.map(p => p[2])) * 1.15, b = buf(L);
  for (const [r, g, d] of parts) {
    const ff = f * r * (1 + nz() * det); if (ff > 17000) continue;
    const k = 6.9 / d, ph = TAU * ff / SR; for (let i = 0; i < b.length; i++) { const t = i / SR, e = Math.exp(-t * k); if (e < 1e-4) break; b[i] += Math.sin(ph * i) * g * e * Math.min(1, t * 900); }
  }
  if (trem) for (let i = 0; i < b.length; i++) b[i] *= 1 - trem * (0.5 + 0.5 * Math.sin(TAU * 5 * i / SR));
  if (click) mixIn(b, burst(0.03, clickF, 0.9, 0.006), click);
  return fadeEnd(b, 0.02);
}
I.marimba = f => modal(f, [[1, 1, 0.9], [3.93, 0.28, 0.28], [9.6, 0.08, 0.08]], { click: 0.25, clickF: 900 });
I.xylo = f => modal(f, [[1, 1, 0.5], [3, 0.35, 0.22], [6.1, 0.18, 0.1]], { click: 0.45, clickF: 2600 });
I.kalimba = f => modal(f, [[1, 1, 1.7], [2.02, 0.12, 0.6], [5.9, 0.16, 0.16], [9.2, 0.05, 0.07]], { click: 0.22, clickF: 1500 });
I.glock = f => modal(f, [[1, 1, 1.6], [2.76, 0.3, 0.6], [5.4, 0.14, 0.25]], { click: 0.1, clickF: 6000 });
I.vibes = f => modal(f, [[1, 1, 3], [3.98, 0.2, 0.7], [9.9, 0.05, 0.15]], { trem: 0.35, click: 0.1, clickF: 1100 });
I.celesta = f => modal(f, [[1, 1, 1.5], [2, 0.32, 0.8], [3.01, 0.1, 0.4], [4.1, 0.14, 0.22]], { click: 0.12, clickF: 3500 });
I.bell = f => modal(f, [[0.5, 0.35, 2.6], [1, 1, 2.2], [1.19, 0.35, 1.5], [1.5, 0.25, 1.2], [2, 0.5, 1.1], [2.74, 0.2, 0.7], [3.76, 0.12, 0.4]]);
I.bowl = f => modal(f, [[1, 1, 5], [1.003, 0.8, 5], [2.71, 0.45, 2.8], [5.12, 0.18, 1.4], [8.1, 0.06, 0.6]], { click: 0.1, clickF: 900 });
I.glass = f => modal(f, [[1, 1, 0.55], [2.76, 0.3, 0.32], [5.4, 0.12, 0.16], [8.93, 0.05, 0.08]], { click: 0.12, clickF: 5000 });
I.block = f => modal(f, [[1, 1, 0.11], [1.52, 0.5, 0.07], [2.6, 0.25, 0.04]], { click: 0.5, clickF: f * 2.5 });
I.anvil = f => modal(f, [[1, 0.7, 0.6], [1.47, 0.6, 0.5], [2.09, 0.6, 0.45], [2.56, 0.4, 0.35], [3.4, 0.35, 0.25], [4.9, 0.25, 0.15]], { click: 0.8, clickF: 4500 });

// ---- keys ----
I.ep = (f, d) => { // FM electric piano: body plus a short tine
  const b = buf(d + 0.45), s = [0, 0.0013]; for (let i = 0; i < b.length; i++) { const t = i / SR, e = Math.exp(-t * 1.5) * Math.min(1, t * 300) * (t < d ? 1 : Math.exp(-(t - d) * 11)); let v = 0;
    for (const x of s) { const p = TAU * f * (1 + x) * t; v += Math.sin(p + 1.1 * Math.exp(-t * 3) * Math.sin(p)) * 0.5; }
    b[i] = (v + 0.10 * Math.exp(-t * 14) * Math.sin(TAU * f * 14 * t * (f > 500 ? 0.5 : 1))) * e * (1 - 0.14 * Math.sin(TAU * 4.6 * t)); } return fadeEnd(b, 0.03); };
I.felt = (f, d) => { // felt piano: dark inharmonic partials, two strings, a soft hammer thump
  const b = buf(d + 1.3), n = Math.min(12, Math.floor(6000 / f));
  for (let k = 1; k <= n; k++) for (const det of [-0.0004, 0.0005]) {
    const ff = f * k * Math.sqrt(1 + 0.0004 * k * k) * (1 + det), g = 0.5 * Math.pow(k, -1.75) * (k === 7 ? 0.3 : 1), k1 = 0.9 + k * 0.55 + f / 700;
    for (let i = 0; i < b.length; i++) { const t = i / SR, e = 0.65 * Math.exp(-t * k1 * 2.2) + 0.35 * Math.exp(-t * k1 * 0.6); b[i] += Math.sin(TAU * ff * t) * g * e; } }
  for (let i = 0; i < b.length; i++) { const t = i / SR; b[i] *= Math.min(1, t * 170) * (t < d ? 1 : Math.exp(-(t - d) * 5)); }
  return fadeEnd(mixIn(b, burst(0.07, 260, 0.8, 0.02), 0.35), 0.05); };

// ---- sustained: additive wind, reeds, brass, saw pads ----
function wave(f, d, { h, a = 0.05, r = 0.12, vib = 0.004, vr = 5.2, vd = 0.25, breath = 0, scoop = 0, bright = 0 }) {
  const b = buf(d + r), bn = breath ? biquad('bp', Math.min(f * 2, 9000), 1.2) : null; let ph = rnd();
  for (let i = 0; i < b.length; i++) { const t = i / SR, e = ahr(t, d, a, r);
    ph += f * (1 + vib * Math.min(1, Math.max(0, t - vd) * 3) * Math.sin(TAU * vr * t) - scoop * Math.exp(-t * 28)) / SR; let v = 0;
    for (let k = 0; k < h.length; k++) if (h[k] && f * (k + 1) < 15000) v += h[k] * (bright ? Math.pow(e, 1 + k * bright) : 1) * Math.sin(TAU * ph * (k + 1));
    b[i] = v * e + (bn ? bn(nz()) * breath * e * (1 + 2 * Math.exp(-t * 30)) : 0); } return b; }
I.whistle = (f, d) => wave(f, d, { h: [1, 0.05, 0.02], a: 0.035, r: 0.09, vib: 0.007, vr: 5.8, breath: 0.12, scoop: 0.05 });
I.recorder = (f, d) => wave(f, d, { h: [1, 0.12, 0.22, 0.04, 0.05], a: 0.022, r: 0.06, vib: 0.004, breath: 0.16, scoop: 0.02 });
I.dizi = (f, d) => wave(f, d, { h: [1, 0.45, 0.35, 0.2, 0.12, 0.08, 0.05], a: 0.06, r: 0.18, vib: 0.009, vr: 5.4, vd: 0.35, breath: 0.35, scoop: 0.06 });
I.flute = (f, d) => wave(f, d, { h: [1, 0.3, 0.1, 0.03], a: 0.07, r: 0.2, vib: 0.006, breath: 0.25, scoop: 0.015 });
I.clar = (f, d) => wave(f, d, { h: [1, 0.03, 0.5, 0.03, 0.28, 0.02, 0.14, 0, 0.07], a: 0.028, r: 0.07, vib: 0.003, breath: 0.06, bright: 0.3 });
I.accord = (f, d) => { const H = [1, 0.7, 0.62, 0.5, 0.34, 0.28, 0.2, 0.16, 0.1, 0.07]; const a = wave(f, d, { h: H, a: 0.035, r: 0.07, vib: 0.002 }), c = wave(f * 1.0065, d, { h: H, a: 0.04, r: 0.07, vib: 0.002 }); return filt(mixIn(a, c, 0.85), 'lp', 3400); };
I.horn = (f, d) => filt(wave(f, d, { h: [1, 0.85, 0.7, 0.5, 0.34, 0.22, 0.14, 0.09, 0.05], a: 0.09, r: 0.25, vib: 0.002, scoop: 0.03, bright: 0.8, breath: 0.04 }), 'lp', 2200);
I.brass = (f, d) => wave(f, d, { h: [1, 0.95, 0.9, 0.7, 0.55, 0.42, 0.3, 0.2, 0.14, 0.1, 0.06], a: 0.035, r: 0.1, vib: 0.003, scoop: 0.02, bright: 0.45 });
I.tuba = (f, d) => wave(f, Math.min(d, 0.32), { h: [1, 0.7, 0.42, 0.2, 0.1, 0.05], a: 0.03, r: 0.12, vib: 0, scoop: 0.04, bright: 0.5 });
const saw = (ph, dt) => { ph -= Math.floor(ph); let v = 2 * ph - 1; if (ph < dt) { const x = ph / dt; v -= x + x - x * x - 1; } else if (ph > 1 - dt) { const x = (ph - 1) / dt; v -= x * x + x + x + 1; } return v; };
function saws(f, d, { n = 5, det = 0.006, a = 0.3, r = 0.5, lp = 1800, lpEnv = 0, lpDec = 5, q = 0.7, dec = 0, pw = 0 }) {
  const b = buf(d + r), F = biquad('lp', lp, q), ph = [], fs = []; for (let i = 0; i < n; i++) { ph.push(rnd()); fs.push(f * (1 + (n > 1 ? (i / (n - 1) * 2 - 1) * det : 0)) / SR); }
  for (let i = 0; i < b.length; i++) { const t = i / SR; if (i % 32 === 0) F.set(lp + lpEnv * Math.exp(-t * lpDec)); let v = 0;
    for (let k = 0; k < n; k++) { ph[k] += fs[k]; v += saw(ph[k], fs[k]) - (pw ? saw(ph[k] + pw, fs[k]) : 0); }
    b[i] = F(v / n) * ahr(t, d, a, r) * (dec ? Math.exp(-t * dec) : 1); } return b; }
I.strings = (f, d) => saws(f, d, { a: 0.45, r: 0.8, lp: 1500, n: 6, det: 0.007 });
I.drone = (f, d) => saws(f, d, { a: 0.8, r: 0.8, lp: 520, n: 5, det: 0.004 });
I.stab = (f, d) => saws(f, d * 0.6, { a: 0.004, r: 0.12, lp: 500, lpEnv: 3800, lpDec: 13, n: 5, det: 0.009, dec: 3, q: 1.2 });
I.hbass = (f, d) => mixIn(saws(f, d * 0.8, { a: 0.004, r: 0.05, lp: 180, lpEnv: 1100, lpDec: 16, n: 2, det: 0.003, q: 1.8 }), wave(f, d * 0.8, { h: [1], a: 0.006, r: 0.05, vib: 0 }), 0.8);
I.pulse = (f, d) => filt(saws(f, d, { n: 1, a: 0.004, r: 0.05, lp: 6500, pw: 0.25, dec: 2.2 }), 'lp', 5200);
I.square = (f, d) => saws(f, d, { n: 1, a: 0.004, r: 0.04, lp: 4200, pw: 0.5, dec: 5 });
I.tri = (f, d) => wave(f, d, { h: [1, 0, -0.111, 0, 0.04, 0, -0.02], a: 0.004, r: 0.03, vib: 0 });
// vowels: a buzzy source through three formants. Used for choir, crowd and the pups.
const VOW = { ah: [[730, 1, 9], [1090, 0.5, 11], [2440, 0.2, 14]], oh: [[500, 1, 8], [860, 0.45, 10], [2400, 0.08, 14]], oo: [[320, 1, 7], [800, 0.25, 9], [2240, 0.04, 14]], ee: [[290, 1, 7], [2250, 0.5, 13], [3000, 0.3, 14]] };
function voice(fn, d, vow, { a = 0.05, r = 0.1, breath = 0.03, vow2, scale = 1 } = {}) {
  const b = buf(d + r), A = VOW[vow], B = VOW[vow2 || vow], F = A.map(x => biquad('bp', x[0] * scale, x[2])); let ph = rnd();
  for (let i = 0; i < b.length; i++) { const t = i / SR, x = Math.min(1, t / d), f = fn(t, x) / SR; ph += f; const src = saw(ph, f) + nz() * breath; let v = src * 0.02;
    for (let k = 0; k < 3; k++) { if (vow2 && i % 64 === 0) F[k].set((A[k][0] + (B[k][0] - A[k][0]) * x) * scale, A[k][2]); v += F[k](src) * (A[k][1] + (B[k][1] - A[k][1]) * x) * 3; } b[i] = v * ahr(t, d, a, r); } return b; }
I.choir = (f, d) => { let o = null; for (let k = 0; k < 5; k++) { const dt = 1 + nz() * 0.007, vr = 4.6 + rnd(); const v = voice(t => f * dt * (1 + 0.005 * Math.sin(TAU * vr * t)), d, 'oh', { a: 0.35, r: 0.6, breath: 0.12 }); o = o ? mixIn(o, v) : v; } for (let i = 0; i < o.length; i++) o[i] *= 0.3; return o; };
const yip = (f = 620, d = 0.12) => { const b = voice((t, x) => f * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, x * 1.25)) - 0.35 * x), d, 'ah', { a: 0.008, r: 0.05, vow2: 'oh', breath: 0.4, scale: 1.45 }); return drive(b, 1.6); };

// ---- noise and drums ----
function burst(d, f, q = 1, tc = 0.03, { type = 'bp', f2, a = 0.001 } = {}) { const b = buf(d), F = biquad(type, f, q); for (let i = 0; i < b.length; i++) { const t = i / SR; if (f2 && i % 32 === 0) F.set(f * Math.pow(f2 / f, t / d)); b[i] = F(nz()) * Math.min(1, t / a) * Math.exp(-t / tc) * 1.6; } return fadeEnd(b, 0.004); }
function swell(d, f, f2, q = 1, peak = 0.6) { const b = buf(d), F = biquad('bp', f, q); for (let i = 0; i < b.length; i++) { const x = i / b.length; if (i % 32 === 0) F.set(f * Math.pow(f2 / f, x)); b[i] = F(nz()) * (x < peak ? (x / peak) ** 2 : ((1 - x) / (1 - peak)) ** 1.5) * 1.6; } return b; }
function thump(f, f2, d, { sweep = 30, k = 0, a = 0.002 } = {}) { const b = buf(d); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; ph += (f2 + (f - f2) * Math.exp(-t * sweep)) / SR; b[i] = Math.sin(TAU * ph) * Math.exp(-t * 5 / d) * Math.min(1, t / a); } if (k) drive(b, k); return fadeEnd(b, 0.02); }
function glide(f, f2, d, { h = [1], a = 0.004, tc } = {}) { const b = buf(d); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR, x = t / d; ph += f * Math.pow(f2 / f, x) / SR; let v = 0; h.forEach((g, k) => { v += g * Math.sin(TAU * ph * (k + 1)); }); b[i] = v * Math.min(1, t / a) * (tc ? Math.exp(-t / tc) : (1 - x) ** 1.2); } return fadeEnd(b, 0.005); }
const D = {
  kick: () => cat([thump(150, 48, 0.32), 0], [burst(0.02, 2500, 0.7, 0.004), 0, 0.25]),
  dkick: () => filt(thump(120, 50, 0.3, { sweep: 25 }), 'lp', 900),
  hkick: () => cat([thump(210, 47, 0.34, { sweep: 38, k: 2 }), 0], [burst(0.015, 3500, 0.7, 0.003), 0, 0.35]),
  snare: () => cat([burst(0.2, 1900, 0.5, 0.06), 0, 0.8], [thump(230, 170, 0.12), 0, 0.5]),
  dsnare: () => filt(cat([burst(0.22, 1500, 0.6, 0.06), 0, 0.9], [thump(220, 170, 0.13), 0, 0.45]), 'lp', 4200),
  march: () => cat([burst(0.12, 3200, 0.5, 0.032), 0, 0.8], [thump(260, 210, 0.08), 0, 0.5]),
  hat: () => burst(0.06, 9000, 0.7, 0.013, { type: 'hp' }), ohat: () => burst(0.24, 8000, 0.7, 0.07, { type: 'hp' }),
  shaker: () => burst(0.09, 6500, 1.2, 0.022, { a: 0.02 }), brush: () => burst(0.2, 3800, 0.5, 0.07, { a: 0.015 }), brushTap: () => burst(0.12, 2600, 0.6, 0.03),
  clap: () => cat([burst(0.02, 1500, 1.1, 0.006), 0], [burst(0.02, 1600, 1.1, 0.006), 0.011], [burst(0.22, 1400, 1, 0.05), 0.023]),
  snap: () => cat([burst(0.09, 2400, 3, 0.018), 0], [burst(0.02, 1700, 2, 0.004), 0]),
  wood: () => I.block(900), wood2: () => I.block(620), rim: () => modal(1650, [[1, 1, 0.05], [2.3, 0.4, 0.03]], { click: 0.3 }),
  taiko: () => cat([thump(130, 62, 0.8, { sweep: 16 }), 0], [burst(0.06, 420, 0.8, 0.018), 0, 0.7]), frame: () => cat([thump(190, 108, 0.35, { sweep: 22 }), 0, 0.9], [burst(0.05, 900, 0.7, 0.012), 0, 0.5]), tick: () => burst(0.04, 2100, 1.2, 0.009),
  tamb: () => cat([burst(0.12, 8200, 2.5, 0.035), 0], [modal(5200, [[1, 1, 0.12], [1.34, 0.8, 0.1], [1.77, 0.7, 0.08]]), 0, 0.12]), guiro: () => { const o = buf(0.24); for (let i = 0; i < 14; i++) mixIn(o, burst(0.012, 3300 + i * 60, 2, 0.003), 0.5 + i / 28, i * 0.015); return o; },
  crash: () => burst(1.8, 5200, 0.4, 0.45, { type: 'hp' })
};

// ---- stereo track with a feedback-delay reverb. loop=true folds tails back to the start, so it repeats without a seam ----
class Track {
  constructor(len, { room = 0.6, damp = 0.35, wet = 0.8, tail = 4 } = {}) { this.len = len; this.n = Math.round(len * SR); const N = this.n + Math.round(tail * SR); this.L = new Float32Array(N); this.R = new Float32Array(N); this.S = new Float32Array(N); Object.assign(this, { room, damp, wet }); }
  add(m, at, g = 1, pan = 0, send = 0.2) { const o = Math.max(0, Math.round(at * SR)), a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * g * 1.414, gr = Math.sin(a) * g * 1.414, N = this.L.length; for (let i = 0, j = o; i < m.length && j < N; i++, j++) { const v = m[i]; this.L[j] += v * gl; this.R[j] += v * gr; this.S[j] += v * g * send; } return this; }
  done(loop) {
    const T = [1427, 1781, 2053, 2399, 2741, 3089, 3407, 3761].map(x => Math.round(x * (0.6 + this.room))), Q = T.map(x => new Float32Array(x)), P = T.map(() => 0), lp = T.map(() => 0), g = T.map(x => Math.pow(0.001, x / SR / (0.5 + this.room * 2.6)));
    const hpf = biquad('hp', 180), N = this.L.length, o = new Array(8);
    for (let i = 0; i < N; i++) { const x = hpf(this.S[i]); let s = 0; for (let k = 0; k < 8; k++) { const v = Q[k][P[k]]; lp[k] += (1 - this.damp) * (v - lp[k]); o[k] = lp[k] * g[k]; s += o[k]; } s *= 0.25;
      for (let k = 0; k < 8; k++) { Q[k][P[k]] = x + o[k] - s; P[k] = (P[k] + 1) % T[k]; }
      this.L[i] += (o[0] + o[2] - o[4] + o[6]) * 0.35 * this.wet; this.R[i] += (o[1] - o[3] + o[5] + o[7]) * 0.35 * this.wet; }
    if (loop) { const l = this.L.slice(0, this.n), r = this.R.slice(0, this.n); for (let i = this.n; i < N; i++) { l[(i - this.n) % this.n] += this.L[i]; r[(i - this.n) % this.n] += this.R[i]; } return [l, r]; }
    return [this.L, this.R];
  }
}
const blocks = chs => { const win = Math.round(0.1 * SR), out = []; chs.forEach(c => { const a = biquad('hs', 1500, 0.707, 4), h = biquad('hp', 38, 0.5); let acc = 0; for (let i = 0, n = 0; i < c.length; i++) { const v = h(a(c[i])); acc += v * v; if ((i + 1) % win === 0) { out[n] = (out[n] || 0) + acc / win; n++; acc = 0; } } }); return out; };
const ROLE = { nylon: -21, uke: -24, pompe: -24, lute: -22, guzheng: -18, harp: -21, pizz: -23, ubass: -21.5, marimba: -24, xylo: -21, kalimba: -18, glock: -20, vibes: -18.5, celesta: -18, ep: -22, felt: -18, whistle: -18, recorder: -18, dizi: -21, flute: -23, clar: -19, accord: -19.5, horn: -18.5, brass: -23, tuba: -22, strings: -27, drone: -26, stab: -20, hbass: -21, pulse: -18.5, square: -25, tri: -22, choir: -23,
  kick: -22, dkick: -21, hkick: -18, snare: -23, dsnare: -24, march: -25, hat: -32, ohat: -28, shaker: -31, brush: -30, brushTap: -32, clap: -24, snap: -24, wood: -28, wood2: -28, rim: -28, taiko: -19, frame: -24, tick: -32, tamb: -30, guiro: -33 };
// loudest 400 ms, K-weighted (as in BS.1770), in LUFS; or the whole-signal value with whole=true
function loud([L, R], whole) { const win = Math.round(0.1 * SR), e = []; const chs = [L, R].map(c => { const a = biquad('hs', 1500, 0.707, 4), h = biquad('hp', 38, 0.5); return [c, a, h]; }); let acc = 0; for (let i = 0; i < L.length; i++) { for (const [c, a, h] of chs) { const v = h(a(c[i])); acc += v * v; } if ((i + 1) % win === 0) { e.push(acc / win); acc = 0; } } if (e.length === 0 || acc) e.push(acc / win); while (e.length < 4) e.push(0);
  let v = 0; if (whole) v = e.reduce((x, y) => x + y, 0) / e.length; else for (let i = 0; i + 4 <= e.length; i++) v = Math.max(v, (e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / 4); return -0.691 + 10 * Math.log10(v + 1e-12); }
function master(st, target, whole) { const [L, R] = st; const g = Math.pow(10, (target - loud(st, whole)) / 20), T = 0.7, sq = x => { const a = Math.abs(x); return a < T ? x : Math.sign(x) * (T + (0.93 - T) * Math.tanh((a - T) / (0.93 - T))); }; for (let i = 0; i < L.length; i++) { L[i] = sq(L[i] * g); R[i] = sq(R[i] * g); } return st; }
function trim([L, R], thr = 0.0006) { let e = L.length - 1; while (e > 2000 && Math.abs(L[e]) < thr && Math.abs(R[e]) < thr) e--; const l = L.slice(0, e + 1), r = R.slice(0, e + 1); fadeEnd(l, 0.03); fadeEnd(r, 0.03); return [l, r]; }
function wav([L, R]) { const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } return b; }

// ---- a piece of music: patterns on a beat grid ----
class Piece {
  constructor({ bpm, bars, meter = 4, swing = 0, ...fx }) { Object.assign(this, { bpm, bars, meter, swing }); this.spb = 60 / bpm; this.t = new Track(bars * meter * this.spb, fx); }
  at(beat) { let b = beat; if (this.swing) { const f = b - Math.floor(b); b = Math.floor(b) + (f < 0.5 ? f * (1 + this.swing) : 0.5 * (1 + this.swing) + (f - 0.5) * (1 - this.swing)); } return b * this.spb; }
  // "C5 - E5+G5 . | ..."  note(s), - holds, . rests, | is only for reading
  mel(inst, str, o = {}) { return this.auto(() => this.mel0(inst, str, o), o.lv || ROLE[inst] || -24); }
  hit(d, pat, o = {}) { return this.auto(() => this.hit0(d, pat, o), o.lv || ROLE[d] || -34); }
  mel0(inst, str, { step = 0.5, gain = 0.3, pan = 0, send = 0.25, from = 0, tr = 0, spread = 0, hum = 0.006 } = {}) {
    const tk = str.split(/\s+/).filter(x => x && x !== '|'), fn = typeof inst === 'string' ? I[inst] : inst;
    for (let i = 0; i < tk.length; i++) { if (tk[i] === '.' || tk[i] === '-') continue; let n = 1; while (tk[i + n] === '-') n++; const beat = from + i * step, d = this.at(beat + n * step) - this.at(beat);
      tk[i].split('+').forEach((nt, k) => this.t.add(fn(hz(midi(nt) + tr), d * 0.96), this.at(beat) + k * spread + rnd() * hum, gain * (0.88 + rnd() * 0.24) * (i * step % 1 === 0 ? 1.06 : 0.94), pan, send)); } return this; }
  hit0(d, pat, { step = 0.5, gain = 0.3, pan = 0, send = 0.08, from = 0, to = this.bars * this.meter } = {}) { const p = pat.replace(/[\s|]/g, ''), fn = typeof d === 'string' ? D[d] : d; for (let i = 0, b = from; b < to - 1e-6; i++, b += step) { const c = p[i % p.length]; if (c === '.') continue; this.t.add(fn(), this.at(b) + rnd() * 0.004, gain * (c === 'X' ? 1.25 : c === 'o' ? 0.5 : 0.9) * (0.92 + rnd() * 0.16), pan, send); } return this; }
  // Every part is measured on its own and set to a level for its role, so leads stay on top and nothing gets buried.
  auto(fn, lv) { const keep = this.t, t = this.t = new Track(keep.len, { tail: keep.S.length / SR - keep.len }); fn(); this.t = keep; const b = blocks([t.L, t.R]), mx = Math.max(...b), on = b.filter(x => x > mx * 0.02), l = -0.691 + 10 * Math.log10(on.reduce((x, y) => x + y, 0) / on.length + 1e-12), g = Math.pow(10, (lv - l) / 20); for (let i = 0; i < t.L.length; i++) { keep.L[i] += t.L[i] * g; keep.R[i] += t.R[i] * g; keep.S[i] += t.S[i] * g; } return this; }
  out() { return this.t.done(true); }
}
// one-shot helper: list of [mono, at, gain, pan, send]
const shot = (parts, { room = 0.35, wet = 0.8, tail = 1.6 } = {}) => { let len = 0; for (const [b, at = 0] of parts) len = Math.max(len, at + b.length / SR); const t = new Track(len, { room, wet, tail }); for (const [b, at = 0, g = 0.5, pan = 0, send = 0.2] of parts) t.add(b, at, g, pan, send); return t.done(false); };
const run = (inst, notes, gap, g = 0.4, at = 0, o = {}) => notes.map((n, i) => [I[inst](hz(n), o.d || 0.2), at + i * gap, g * (1 + i * (o.grow || 0)), (i / notes.length - 0.5) * (o.wide || 0), o.send === undefined ? 0.3 : o.send]);
module.exports = { SR, rnd, nz, reseed, midi, hz, buf, biquad, filt, mixIn, fadeEnd, drive, cat, pluck, modal, wave, saws, voice, yip, burst, swell, thump, glide, I, D, Track, Piece, shot, run, loud, master, trim, wav };
