// ===== 13t MOTIFS · PLAN FOND · TEXTURE (v113) =====
// A pattern engine shared by the background plane and the Texture FX: plain colour, gradient, « Trame à points » (dotted
// field: density, regularity, size variation, quasicrystal, diagonal screen, cut — after Romain's generator), « Décor »
// (dotted hills in bands — after his décor generator), stripes, checker, dot grid, noise; and, for the background plane only,
// an animation (a USTi, e.g. a drawn décor loop). The background plane is an ordinary plane (it may also hold signs) whose
// background is drawn first; it may scroll and change seed every N bars. Texture fills the signs (or a plane / the master)
// with a pattern: « Remplir » (the pattern replaces the colour, a transparent ground perforates the sign) or « Multiplier ».
function patRng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PAT_T = { solid: 'Couleur unie', gradient: 'Dégradé', trame: 'Trame à points', decor: 'Décor (collines pointillées)', lines: 'Rayures', checker: 'Damier', grid: 'Grille de points', noise: 'Bruit / papier', streaks: 'Stries RGB (glitch)', flow: 'Lignes de flux', fractal: 'Bruit fractal', rgbnoise: 'Bruit RVB', engrave: 'Gravure (tailles-douces)', usti: 'Animation (USTi)' };
function patDefaults() {
  return { type: 'gradient', c1: '#0b0d14', c2: '#2b3350', ink: '#e8e4d8', clear: false, ang: 90, radial: false, seed: 1,
    density: 55, regularity: 20, size: 2.2, sizeVar: 35, penrose: 0, diagInt: 0, diagAngle: 45, diagPeriod: 24, cutMode: 'none', cutThickness: 60, cutAngle: 45,
    nBands: 4, nPeaks: 4, dDensity: 100, dotSize: 2.2, thickness: 35, relief: 35, detail: 25,
    period: 24, duty: 30, lAng: 45, nSize: 2, nAmt: 60,
    sDens: 85, sLen: 60, sPal: 'rgb', sNoise: 35, sW: 1, sDir: 'v',
    fLines: 40, fScale: 50, fWarp: 60, fZone: 0, ink2: '#d8341c', fSoft: 30,
    oct: 5, fCol: 'mono', eTone: 'noise', eCross: 55, eWave: 0, eAng2: 60,
    usti: '', fit: 'cover', sx: 0, sy: 0, reseed: 0 };
}
/* --- Trame à points (port of the generator, synchronous, any W × H; sizes in output px) --- */
function patTrame(x, W, H, P, ink) {
  const spacing = 85 - (P.density - 1) / 99 * 81, rand = patRng(P.seed * 9781 + 17);
  const phases = [rand(), rand(), rand(), rand(), rand()].map(v => v * Math.PI * 2), qP = spacing * 2.1;
  const quasi = (px, py) => { let s = 0; for (let k = 0; k < 5; k++) { const th = k * 2 * Math.PI / 5; s += Math.cos(2 * Math.PI * (px * Math.cos(th) / qP + py * Math.sin(th) / qP) + phases[k]); } return (s + 5) / 10; };
  const cell = Math.max(spacing / 2.3, .75, Math.max(W, H) / 1400), cols = Math.ceil(W / cell), rows = Math.ceil(H / cell), pen = P.penrose / 100, cand = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const cx = i * cell + (rand() - .5) * cell * .92, cy = j * cell + (rand() - .5) * cell * .92;
    if (cx < 0 || cy < 0 || cx > W || cy > H) { rand(); rand(); continue; }
    const rv = rand();
    cand.push({ x: cx, y: cy, f: (1 - pen) * rv + pen * quasi(cx, cy), r: rand() });
  }
  cand.sort((a, b) => b.f - a.f);
  const md = spacing * .6, hc = Math.max(md, 1), hash = new Map(), acc = [];
  for (const c of cand) {
    const gx = Math.floor(c.x / hc), gy = Math.floor(c.y / hc);
    let ok = true;
    for (let dx = -1; dx <= 1 && ok; dx++) for (let dy = -1; dy <= 1 && ok; dy++) {
      const a = hash.get((gx + dx) * 65536 + gy + dy); if (!a) continue;
      for (const q of a) { const ex = q.x - c.x, ey = q.y - c.y; if (ex * ex + ey * ey < md * md) { ok = false; break; } }
    }
    if (ok) { acc.push(c); const k = gx * 65536 + gy; (hash.get(k) || hash.set(k, []).get(k)).push(c); }
  }
  const reg = P.regularity / 100, tY = spacing * Math.sqrt(3) / 2;
  const di = P.diagInt / 100, da = P.diagAngle * Math.PI / 180, dp = Math.max(P.diagPeriod, 2), ca = P.cutAngle * Math.PI / 180, ct = Math.max(P.cutThickness, 1), sv = P.sizeVar / 100;
  const m2 = n => ((n % 2) + 2) % 2;
  x.fillStyle = ink;
  x.beginPath();
  for (const p of acc) {
    const row = Math.round(p.y / tY), xo = row % 2 === 0 ? 0 : spacing / 2, col = Math.round((p.x - xo) / spacing);
    const px = p.x + (col * spacing + xo - p.x) * reg, py = p.y + (row * tY - p.y) * reg;
    if (P.cutMode === 'diagonal' && m2(Math.floor((px * Math.cos(ca) + py * Math.sin(ca)) / ct)) !== 0) continue;
    if (P.cutMode === 'checker') { const rx = px * Math.cos(ca) + py * Math.sin(ca), ry = -px * Math.sin(ca) + py * Math.cos(ca); if (m2(Math.floor(rx / ct) + Math.floor(ry / ct)) !== 0) continue; }
    const df = di > 0 ? .5 + .5 * Math.sin(2 * Math.PI * (px * Math.cos(da) + py * Math.sin(da)) / dp) : 1;
    if (di > 0 && p.r > 1 - di * (1 - df)) continue;
    let r = P.size * 2 * (1 + (p.r - .5) * 2 * sv);
    if (di > 0) r *= 1 - di * .35 * (1 - df);
    r = Math.max(r, .15);
    x.moveTo(px + r, py); x.arc(px, py, r, 0, Math.PI * 2);
  }
  x.fill();
}
/* --- Décor : dotted hills in bands (port of the décor generator) --- */
function patDecor(x, W, H, P, ink) {
  const rng = s => { const r = patRng(s); let sp = null; return { n: r, g() { if (sp !== null) { const v = sp; sp = null; return v; } let u, v, s2; do { u = r() * 2 - 1; v = r() * 2 - 1; s2 = u * u + v * v; } while (s2 >= 1 || s2 === 0); const m = Math.sqrt(-2 * Math.log(s2) / s2); sp = v * m; return u * m; } }; };
  const smooth = (arr, win, it) => { win = Math.max(2, Math.floor(win)); let o = Float64Array.from(arr); const n = o.length; for (let k = 0; k < it; k++) { const pad = win >> 1, pd = new Float64Array(n + 2 * pad); for (let i = 0; i < pad; i++) pd[i] = o[0]; for (let i = 0; i < n; i++) pd[pad + i] = o[i]; for (let i = 0; i < pad; i++) pd[pad + n + i] = o[n - 1]; const cs = new Float64Array(pd.length + 1); for (let i = 0; i < pd.length; i++) cs[i + 1] = cs[i] + pd[i]; const r = new Float64Array(n); for (let i = 0; i < n; i++) r[i] = (cs[i + win] - cs[i]) / win; o = r; } return o; };
  const norm = a => { let m = 0; for (const v of a) m += v; m /= a.length; let mx = 1e-9; const c = new Float64Array(a.length); for (let i = 0; i < a.length; i++) { c[i] = a[i] - m; mx = Math.max(mx, Math.abs(c[i])); } for (let i = 0; i < a.length; i++) c[i] /= mx; return c; };
  const oct = (w, div, s, it) => { const r = rng(s), raw = new Float64Array(w); for (let i = 0; i < w; i++) raw[i] = r.g(); return norm(smooth(raw, w / div, it)); };
  const lerp = (a, b, t) => a + (b - a) * t, seed = P.seed | 0 || 7, dot = Math.max(P.dotSize, Math.sqrt(W * H / 6e6));
  const Wr = Math.max(40, Math.round(W / dot)), Hr = Math.max(20, Math.round(H / dot)), nB = P.nBands, nP = P.nPeaks;
  const rr = rng(seed + 999), mw = new Float64Array(Wr), sig = (1 / nP) * Wr * .45;
  for (let p = 0; p < nP; p++) { const x0 = (p + .5) / nP * Wr, m = .85 + rr.n() * .4; for (let i = 0; i < Wr; i++) { const d = i - x0; mw[i] += m * Math.exp(-(d * d) / (2 * sig * sig)); } }
  const relief = P.relief / 100, thick = P.thickness / 100, det = P.detail / 100, amp = lerp(.06, .3, relief), gap = lerp(.015, .16, thick), ow = lerp(.1, .65, det), o1d = lerp(14, 4, det), gA = lerp(.015, .09, det);
  const tops = [];
  for (let i = 0; i < nB; i++) {
    const t = nB > 1 ? i / (nB - 1) : 0, bf = lerp(.28, .8, t), am = amp * lerp(.75, 1.35, t), o1 = oct(Wr, o1d, seed * 13 + i * 7 + 1, 5), o2 = oct(Wr, 40, seed * 13 + i * 7 + 100, 3), c = new Float64Array(Wr);
    for (let k = 0; k < Wr; k++) c[k] = Math.min(Hr * .98, Math.max(Hr * .02, Hr * bf - Hr * am * mw[k] + Hr * am * ow * o1[k] + Hr * am * ow * .35 * o2[k]));
    tops.push(c);
  }
  for (let i = 1; i < nB; i++) for (let k = 0; k < Wr; k++) tops[i][k] = Math.max(tops[i][k], tops[i - 1][k] + Hr * gap);
  const lo = oct(Wr, o1d, seed * 13 + 999, 5), bl = new Float64Array(Wr);
  for (let k = 0; k < Wr; k++) bl[k] = Math.min(Hr * .995, Math.max(Hr * .97 + Hr * amp * .35 * lo[k], tops[nB - 1][k] + Hr * gap * 1.4));
  const col = FX_HX(ink).map(v => Math.round(v * 255)), img = new ImageData(Wr, Hr), d = img.data, dm = P.dDensity / 100;
  for (let i = 0; i < nB; i++) {
    const t = nB > 1 ? i / (nB - 1) : 0, den = Math.min(.97, Math.max(.02, lerp(.07, .92, t) * dm)), top = tops[i], bot = i < nB - 1 ? tops[i + 1] : bl;
    const r = patRng((i + 1) * 777001 + Math.round(den * 1e5) + seed), rg = patRng((i + 1) * 555001 + seed);
    for (let k = 0; k < Wr; k++) {
      const y0 = Math.max(0, Math.floor(top[k])), y1 = Math.min(Hr, Math.ceil(bot[k]));
      for (let y = y0; y < y1; y++) { const dd = Math.min(1, Math.max(0, den + (rg() * 2 - 1) * gA)); if (r() < dd) { const q = (y * Wr + k) * 4; d[q] = col[0]; d[q + 1] = col[1]; d[q + 2] = col[2]; d[q + 3] = 255; } }
    }
  }
  const o = document.createElement('canvas'); o.width = Wr; o.height = Hr; o.getContext('2d').putImageData(img, 0, 0);
  x.imageSmoothingEnabled = false; x.drawImage(o, 0, 0, Wr, Hr, 0, 0, W, H); x.imageSmoothingEnabled = true;
}
/* --- v114 : Stries RGB (glitch) — vertical streaks of saturated colours, run lengths and grain --- */
function patStreaks(x, W, H, P) {
  const vert = P.sDir !== 'h', L = vert ? W : H, M = vert ? H : W, w = Math.max(1, Math.round(P.sW)), r = patRng(P.seed * 7919 + 3);
  const PAL = P.sPal === 'cmy' ? [[0, 255, 255], [255, 0, 255], [255, 255, 0], [255, 255, 255], [20, 20, 20]] : P.sPal === 'mono' ? [FX_HX(P.ink).map(v => v * 255), [255, 255, 255], [128, 128, 128], [30, 30, 30]] : [[255, 40, 40], [40, 255, 60], [60, 90, 255], [255, 0, 255], [0, 255, 255], [255, 240, 0], [255, 255, 255], [15, 15, 15]];
  const img = x.getImageData(0, 0, W, H), d = img.data, dens = P.sDens / 100, meanL = 4 + P.sLen / 100 * M * .6, nz = P.sNoise / 100 * 140, g = FX_HX(P.c1).map(v => v * 255);
  for (let c = 0; c < L; c += w) {
    let y = 0;
    while (y < M) {
      const len = Math.max(1, Math.round(-Math.log(1 - r()) * meanL)), on = r() < dens, col = PAL[(r() * PAL.length) | 0];
      for (let k = 0; k < len && y < M; k++, y++) for (let q = 0; q < w && c + q < L; q++) {
        const px = vert ? c + q : y, py = vert ? y : c + q, i = (py * W + px) * 4, j = (r() - .5) * nz;
        if (on) { d[i] = col[0] + j; d[i + 1] = col[1] + j; d[i + 2] = col[2] + j; d[i + 3] = 255; }
        else if (!P.clear) { d[i] = g[0] + j * .3; d[i + 1] = g[1] + j * .3; d[i + 2] = g[2] + j * .3; d[i + 3] = 255; }
      }
    }
  }
  x.putImageData(img, 0, 0);
}
/* --- v114 : Lignes de flux — bands following a warped noise field (contour lines, engraving), with a second-colour zone --- */
function patNoise2(seed) {
  const r = patRng(seed), N = 256, perm = new Uint8Array(512), val = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const sm = t => t * t * (3 - 2 * t);
  const n = (px, py) => { const xi = Math.floor(px), yi = Math.floor(py), xf = px - xi, yf = py - yi, X = xi & 255, Y = yi & 255;
    const a = val[perm[X + perm[Y]]], b = val[perm[X + 1 + perm[Y]]], c = val[perm[X + perm[Y + 1]]], e = val[perm[X + 1 + perm[Y + 1]]], u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; };
  return (px, py) => n(px, py) * .55 + n(px * 2.03 + 17.1, py * 2.03 + 3.7) * .3 + n(px * 4.1 + 5.3, py * 4.1 + 11.9) * .15;
}
function patFlow(x, W, H, P) {
  const f = patNoise2(P.seed * 4129 + 11), f2 = patNoise2(P.seed * 977 + 5), sc = 1 / (60 + P.fScale * 8), wp = P.fWarp / 100 * 3.5, nl = 4 + P.fLines * .9;
  const duty = P.duty / 100, soft = .02 + P.fSoft / 100 * .2, ink = FX_HX(P.ink).map(v => v * 255), ink2 = FX_HX(P.ink2).map(v => v * 255), g = FX_HX(P.c1).map(v => v * 255), zone = P.fZone / 100;
  const img = x.getImageData(0, 0, W, H), d = img.data;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const u = px * sc, v = py * sc, wx = f(u * .7 + 9.2, v * .7) * wp, wy = f(u * .7, v * .7 + 4.4) * wp;
    const h = f(u + wx, v + wy), t = h * nl, fr = t - Math.floor(t);
    const lineA = Math.max(0, Math.min(1, ((duty / 2) - Math.abs(fr - .5)) / soft + .5));
    const z = zone > 0 && f2(u * .45 + 31, v * .45) < zone * .75 + .12 ? 1 : 0, c = z ? ink2 : ink, i = (py * W + px) * 4;
    if (P.clear) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = lineA * 255; }
    else { d[i] = g[0] + (c[0] - g[0]) * lineA; d[i + 1] = g[1] + (c[1] - g[1]) * lineA; d[i + 2] = g[2] + (c[2] - g[2]) * lineA; d[i + 3] = 255; }
  }
  x.putImageData(img, 0, 0);
}
/* --- v114 : fractal noise (fBm, mono / duotone / RVB), RGB grain, engraving --- */
function patFbm(seed, oct) {
  const bases = []; for (let o = 0; o < oct; o++) bases.push(patNoise2(seed * 31 + o * 101));
  return (px, py) => { let s = 0, a = .5, fq = 1, n = 0; for (let o = 0; o < oct; o++) { s += a * bases[o](px * fq, py * fq); n += a; a *= .5; fq *= 2.02; } return s / n; };
}
function patFractal(x, W, H, P) {
  const k = 2, w = Math.ceil(W / k), h = Math.ceil(H / k), oct = Math.max(1, Math.min(8, Math.round(P.oct))), sc = 1 / (20 + P.fScale * 6) * k, con = .5 + P.nAmt / 100 * 3;
  const F = [patFbm(P.seed, oct)]; if (P.fCol === 'rgb') F.push(patFbm(P.seed + 7, oct), patFbm(P.seed + 13, oct));
  const g = FX_HX(P.c1).map(v => v * 255), c = FX_HX(P.ink).map(v => v * 255), o = document.createElement('canvas'); o.width = w; o.height = h;
  const ox = o.getContext('2d'), img = ox.createImageData(w, h), d = img.data, cl = v => Math.max(0, Math.min(1, (v - .5) * con + .5));
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const i = (py * w + px) * 4, u = px * sc, v = py * sc;
    if (F.length === 3) { d[i] = cl(F[0](u, v)) * 255; d[i + 1] = cl(F[1](u, v)) * 255; d[i + 2] = cl(F[2](u, v)) * 255; d[i + 3] = 255; }
    else { const t = cl(F[0](u, v)); if (P.clear) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = t * 255; } else { d[i] = g[0] + (c[0] - g[0]) * t; d[i + 1] = g[1] + (c[1] - g[1]) * t; d[i + 2] = g[2] + (c[2] - g[2]) * t; d[i + 3] = 255; } }
  }
  ox.putImageData(img, 0, 0); x.drawImage(o, 0, 0, w * k, h * k);
}
function patRgbNoise(x, W, H, P) {
  const s = Math.max(1, Math.round(P.nSize)), w = Math.ceil(W / s), h = Math.ceil(H / s), r = patRng(P.seed * 613 + 1), am = P.nAmt / 100, mono = P.sPal === 'mono';
  const g = FX_HX(P.c1).map(v => v * 255), o = document.createElement('canvas'); o.width = w; o.height = h;
  const ox = o.getContext('2d'), img = ox.createImageData(w, h), d = img.data;
  for (let i = 0; i < w * h; i++) {
    const q = i * 4, a = mono ? r() : 0;
    for (let c = 0; c < 3; c++) { const v = mono ? a * 255 : r() * 255; d[q + c] = P.clear ? v : g[c] + (v - g[c]) * am; }
    d[q + 3] = P.clear ? am * 255 : 255;
  }
  ox.putImageData(img, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(o, 0, 0, w * s, h * s); x.imageSmoothingEnabled = true;
}
/* engraving: parallel cuts whose width follows a tone (noise, radial or linear), cross-hatching in the darks, optional wave (guilloche) */
function patEngrave(x, W, H, P) {
  const per = Math.max(2, P.period), a = P.lAng * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), a2 = a + P.eAng2 * Math.PI / 180, c2 = Math.cos(a2), s2 = Math.sin(a2);
  const f = patFbm(P.seed * 17 + 2, 4), sc = 1 / (40 + P.fScale * 8), wv = P.eWave / 100 * per * 2.5, cross = P.eCross / 100, soft = .6 / per + .04;
  const ink = FX_HX(P.ink).map(v => v * 255), g = FX_HX(P.c1).map(v => v * 255), img = x.getImageData(0, 0, W, H), d = img.data, con = 1 + P.nAmt / 100 * 2;
  const cx = W / 2, cy = H / 2, R = Math.hypot(cx, cy);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    let T;
    if (P.eTone === 'radial') T = 1 - Math.hypot(px - cx, py - cy) / R;
    else if (P.eTone === 'linear') T = (px * sa - py * ca) / (Math.abs(W * sa) + Math.abs(H * ca)) + .5;
    else T = f(px * sc, py * sc);
    T = Math.max(0, Math.min(1, (T - .5) * con + .5));
    const v = px * ca + py * sa, u = -px * sa + py * ca + (wv ? Math.sin(v / (per * 6)) * wv : 0), fr = (u / per) % 1, fp = fr < 0 ? fr + 1 : fr;
    let A = Math.max(0, Math.min(1, (T * .48 - Math.abs(fp - .5)) / soft + .5));
    if (cross < 1 && T > cross) {
      const u2 = -px * s2 + py * c2, f2 = ((u2 / per) % 1 + 1) % 1, w2 = (T - cross) / (1 - cross) * .45;
      A = Math.max(A, Math.max(0, Math.min(1, (w2 - Math.abs(f2 - .5)) / soft + .5)));
    }
    const i = (py * W + px) * 4;
    if (P.clear) { d[i] = ink[0]; d[i + 1] = ink[1]; d[i + 2] = ink[2]; d[i + 3] = A * 255; }
    else { d[i] = g[0] + (ink[0] - g[0]) * A; d[i + 1] = g[1] + (ink[1] - g[1]) * A; d[i + 2] = g[2] + (ink[2] - g[2]) * A; d[i + 3] = 255; }
  }
  x.putImageData(img, 0, 0);
}
/** Renders pattern P into a W × H canvas (ground included unless P.clear). */
function patRender(cv, W, H, P) {
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
  x.clearRect(0, 0, W, H);
  const T = P.type;
  if (T === 'gradient') {
    let g;
    if (P.radial) g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
    else { const a = P.ang * Math.PI / 180, r = (Math.abs(W * Math.cos(a)) + Math.abs(H * Math.sin(a))) / 2; g = x.createLinearGradient(W / 2 - Math.cos(a) * r, H / 2 - Math.sin(a) * r, W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); }
    g.addColorStop(0, P.c1); g.addColorStop(1, P.c2);
    x.fillStyle = g; x.fillRect(0, 0, W, H); return cv;
  }
  if (!P.clear || T === 'solid') { x.fillStyle = P.c1; x.fillRect(0, 0, W, H); }
  if (T === 'solid') return cv;
  if (T === 'trame') patTrame(x, W, H, P, P.ink);
  else if (T === 'decor') patDecor(x, W, H, P, P.ink);
  else if (T === 'streaks') patStreaks(x, W, H, P);
  else if (T === 'flow') patFlow(x, W, H, P);
  else if (T === 'fractal') patFractal(x, W, H, P);
  else if (T === 'rgbnoise') patRgbNoise(x, W, H, P);
  else if (T === 'engrave') patEngrave(x, W, H, P);
  else if (T === 'lines' || T === 'checker') {
    const per = Math.max(2, P.period), a = P.lAng * Math.PI / 180, R = Math.hypot(W, H);
    x.save(); x.translate(W / 2, H / 2); x.rotate(a); x.fillStyle = P.ink;
    if (T === 'lines') { const w = per * P.duty / 100; for (let u = -R; u < R; u += per) x.fillRect(u, -R, w, 2 * R); }
    else { let r = 0; for (let v = -R; v < R; v += per, r++) for (let u = -R + (r % 2) * per; u < R; u += 2 * per) x.fillRect(u, v, per, per); }
    x.restore();
  } else if (T === 'grid') {
    const per = Math.max(2, P.period), r = Math.max(.3, P.size * 1.5); x.fillStyle = P.ink; x.beginPath();
    for (let v = per / 2, row = 0; v < H + per; v += per * .866, row++) for (let u = (row % 2) * per / 2; u < W + per; u += per) { x.moveTo(u + r, v); x.arc(u, v, r, 0, Math.PI * 2); }
    x.fill();
  } else if (T === 'noise') {
    const s = Math.max(1, Math.round(P.nSize)), w = Math.ceil(W / s), h = Math.ceil(H / s), img = x.createImageData(w, h), d = img.data, r = patRng(P.seed * 131 + 7), c = FX_HX(P.ink).map(v => v * 255), am = P.nAmt / 100;
    for (let i = 0; i < w * h; i++) { const q = i * 4, t = r() * am; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = t * 255; }
    const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').putImageData(img, 0, 0);
    x.imageSmoothingEnabled = s < 3; x.drawImage(o, 0, 0, w * s, h * s); x.imageSmoothingEnabled = true;
  }
  return cv;
}
/* ---- background plane ---- */
const BG_C = new WeakMap();
function bgSeedEff(B) { return (B.seed | 0) + (B.reseed > 0 ? Math.floor((typeof gBeat === 'number' ? gBeat : 0) / Math.max(1, B.reseed * (sTimeSigNum || 4))) : 0); }
function bgCanvas(p) {
  const B = p.bg; if (!B || B.type === 'usti') return null;
  const P = Object.assign({}, B, { seed: bgSeedEff(B) }), key = JSON.stringify([P.type, P.c1, P.c2, P.ink, P.clear, P.ang, P.radial, P.seed, P.density, P.regularity, P.size, P.sizeVar, P.penrose, P.diagInt, P.diagAngle, P.diagPeriod, P.cutMode, P.cutThickness, P.cutAngle, P.nBands, P.nPeaks, P.dDensity, P.dotSize, P.thickness, P.relief, P.detail, P.period, P.duty, P.lAng, P.nSize, P.nAmt, P.sDens, P.sLen, P.sPal, P.sNoise, P.sW, P.sDir, P.fLines, P.fScale, P.fWarp, P.fZone, P.ink2, P.fSoft, P.oct, P.fCol, P.eTone, P.eCross, P.eWave, P.eAng2, outW, outH]);
  let e = BG_C.get(p);
  if (!e || e.key !== key) { const cv = e ? e.cv : document.createElement('canvas'); patRender(cv, outW, outH, P); e = { key, cv }; BG_C.set(p, e); }
  return e.cv;
}
const bgUC = document.createElement('canvas');
/** Draws the background of plane p into ctx (output scale scl, offset ox, oy). */
function bgDraw(ctx, p, scl, ox, oy) {
  const B = p && p.bg; if (!B) return;
  const W = outW * scl, H = outH * scl;
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, W, H); ctx.clip();
  if (B.type === 'usti') {
    const u = typeof uiL !== 'undefined' && (uiL.find(v => v.id === B.usti) || uaL.find(v => v.id === B.usti));
    if (!B.clear) { ctx.fillStyle = B.c1; ctx.fillRect(ox, oy, W, H); }
    if (u) {
      const s = Math.min(1024, Math.ceil(Math.max(W, H)));
      if (bgUC.width !== s) { bgUC.width = s; bgUC.height = s; }
      try { dA(bgUC.getContext('2d'), s, u, {}, null); } catch (e) {}
      let dw = W, dh = H;
      if (B.fit === 'cover') dw = dh = Math.max(W, H); else if (B.fit === 'contain') dw = dh = Math.min(W, H);
      ctx.drawImage(bgUC, ox + (W - dw) / 2, oy + (H - dh) / 2, dw, dh);
    }
  } else {
    const cv = bgCanvas(p);
    if (cv) {
      const t = typeof gT === 'number' ? gT : 0, dx = ((B.sx * t % outW) + outW) % outW * scl, dy = ((B.sy * t % outH) + outH) % outH * scl;
      if (!dx && !dy) ctx.drawImage(cv, ox, oy, W, H);
      else for (const ix of [-1, 0]) for (const iy of [-1, 0]) ctx.drawImage(cv, ox + dx + ix * W, oy + dy + iy * H, W, H);
    }
  }
  ctx.restore();
}
var BG_SKIP = false;
const _bgLive = plLiveDraw;
plLiveDraw = function (ctx, scl, ox, oy, outId, plane) { if (plane && plane.kind === 'bg' && !BG_SKIP) bgDraw(ctx, plane, scl, ox, oy); return _bgLive.apply(this, arguments); };
const _bgState = plStateDraw;
plStateDraw = function (ctx, st, scl, ox, oy, outId, plane) { if (plane && plane.kind === 'bg' && !BG_SKIP) bgDraw(ctx, plane, scl, ox, oy); return _bgState.apply(this, arguments); };
// board: one layer per background plane (its background only; its signs keep their usual layer / live canvases)
const _bgLayers = plLayersTick;
plLayersTick = function (force) {
  BG_SKIP = true;
  try { _bgLayers.apply(this, arguments); } finally { BG_SKIP = false; }
  const oa = getOA(); if (!oa || !PL) return;
  const keep = new Set(), k0 = Math.min(1, Math.max(.1, zoom * Math.min(2, window.devicePixelRatio || 1)));
  PL.list.forEach((p, k) => {
    if (p.kind !== 'bg' || !p.vis || !p.bg) return;
    keep.add(p);
    let c = [...oa.querySelectorAll('canvas.pl-bglayer')].find(x => x._pl === p);
    if (!c) { c = document.createElement('canvas'); c.className = 'pl-bglayer'; c._pl = p; }
    if (k <= PL.cur) { if (oa.firstChild !== c) oa.insertBefore(c, oa.firstChild); c.style.zIndex = '0'; }
    else { if (!c.isConnected) oa.insertBefore(c, document.getElementById('meta-layer')); c.style.zIndex = '1'; }
    const W = Math.max(1, Math.round(outW * k0)), H = Math.max(1, Math.round(outH * k0));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c._k = ''; }
    c.style.width = outW + 'px'; c.style.height = outH + 'px';
    c.style.opacity = String(p.opa / 100);
    c.style.mixBlendMode = p.blend && p.blend !== 'normal' ? blCss(p.blend) : '';
    FX_CSS = true;
    try { const fl = fxFilter(document, fxList(p.fx).concat(fxList(FXM)), 1); if (c.style.filter !== fl) c.style.filter = fl; } finally { FX_CSS = false; }
    const B = p.bg, anim = B.type === 'usti' || B.sx || B.sy || B.reseed > 0, key = JSON.stringify(B) + W + 'x' + H;
    if (!anim && c._k === key) return;
    c._k = key;
    const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    bgDraw(x, p, k0, 0, 0);
  });
  oa.querySelectorAll('canvas.pl-bglayer').forEach(c => { if (!keep.has(c._pl)) c.remove(); });
};
const BG_PRESETS = {
  'Nuit bleue (dégradé)': { type: 'gradient', c1: '#06070c', c2: '#26304f', ang: 90 },
  'Halo central': { type: 'gradient', c1: '#2a2c33', c2: '#000000', radial: true },
  'Trame fine': { type: 'trame', c1: '#0b0b0d', ink: '#d9d4c4', density: 70, size: 1.2, sizeVar: 40, regularity: 10 },
  'Trame quasicristal': { type: 'trame', c1: '#efeee8', ink: '#17160f', density: 60, size: 2.4, penrose: 100, regularity: 0 },
  'Trame gravure': { type: 'trame', c1: '#0e0d0b', ink: '#e8e2cf', density: 75, size: 1.8, diagInt: 80, diagPeriod: 22 },
  'Collines pointillées': { type: 'decor', c1: '#f4f2ea', ink: '#141310', nBands: 4, nPeaks: 4, relief: 40, detail: 30 },
  'Collines nuit': { type: 'decor', c1: '#07080c', ink: '#c9d3ff', nBands: 5, nPeaks: 3, relief: 55, detail: 45, dotSize: 2.6 },
  'Rayures diagonales': { type: 'lines', c1: '#111111', ink: '#2a2a2a', period: 30, duty: 45, lAng: 45 },
  'Damier': { type: 'checker', c1: '#121212', ink: '#1e1e1e', period: 60, lAng: 0 },
  'Papier': { type: 'noise', c1: '#ece8dc', ink: '#5a5240', nSize: 1, nAmt: 22 },
  'Glitch RGB': { type: 'streaks', c1: '#0a0a0a', sPal: 'rgb', sDens: 88, sLen: 55, sNoise: 40, sW: 1 },
  'Glitch CMJ': { type: 'streaks', c1: '#101010', sPal: 'cmy', sDens: 70, sLen: 80, sNoise: 30, sW: 2 },
  'Lignes de flux': { type: 'flow', c1: '#f3efe8', ink: '#151515', fLines: 85, fScale: 85, fWarp: 35, duty: 50 },
  'Flux noir et rouge': { type: 'flow', c1: '#f3efe8', ink: '#151515', ink2: '#d8341c', fLines: 90, fScale: 75, fWarp: 45, duty: 50, fZone: 45 },
  'Nuages fractals': { type: 'fractal', c1: '#05060a', ink: '#c9d6ff', fScale: 60, oct: 6, nAmt: 35 },
  'Fractal RVB': { type: 'fractal', fCol: 'rgb', fScale: 40, oct: 5, nAmt: 60 },
  'Bruit RVB': { type: 'rgbnoise', c1: '#000000', nSize: 1, nAmt: 100 },
  'Bruit RVB gros grain': { type: 'rgbnoise', c1: '#000000', nSize: 4, nAmt: 70 },
  'Gravure': { type: 'engrave', c1: '#f2eee4', ink: '#141414', period: 9, lAng: 20, eTone: 'noise', eCross: 60, fScale: 45, nAmt: 40 },
  'Gravure radiale': { type: 'engrave', c1: '#f2eee4', ink: '#1a2a4a', period: 6, lAng: 0, eTone: 'radial', eCross: 65, nAmt: 60 },
  'Guilloché': { type: 'engrave', c1: '#0c0d10', ink: '#d9c48a', period: 9, lAng: 0, eTone: 'linear', eWave: 60, eCross: 100, nAmt: 20 },
  'Flux nuit': { type: 'flow', c1: '#05070c', ink: '#9fc4ff', ink2: '#ff6a3c', fLines: 30, fScale: 60, fWarp: 55, duty: 35, fZone: 20 }
};
function bgNew() {
  PL.list[PL.cur].st = plCapture();
  const st = plEmpty();
  PL.list.unshift(Object.assign(plMeta('Fond'), { kind: 'bg', bg: patDefaults(), st: null }));
  PL.cur = 0;
  plApply(st);
  plUI();
  kbToast('Plan Fond créé (en dessous des autres)');
}
/* ---- editor (column Plans, when the active plane is a background) ---- */
function bgRow(lbl, k, min, max, step, B) { return '<div class="sr"><span class="sl">' + lbl + '</span><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + B[k] + '" data-bg="' + k + '"><span class="ev" data-bgv="' + k + '">' + B[k] + '</span></div>'; }
function bgCol(lbl, k, B) { return '<div class="fig-row"><span class="sl">' + lbl + '</span><input type="color" value="' + B[k] + '" data-bg="' + k + '"></div>'; }
function bgSel(lbl, k, opts, B) { return '<div class="fig-row"><span class="sl">' + lbl + '</span><select data-bg="' + k + '">' + opts.map(o => '<option value="' + o[0] + '"' + (String(B[k]) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>'; }
function bgChk(lbl, k, B) { return '<div class="fig-opts"><label><input type="checkbox" data-bg="' + k + '"' + (B[k] ? ' checked' : '') + '>' + lbl + '</label></div>'; }
function bgEdUI() {
  let box = document.getElementById('bg-ed');
  const P = PL && PL.list[PL.cur];
  if (!box) {
    const ref = document.getElementById('pl-outs-all');
    if (!ref) return;
    box = document.createElement('div'); box.id = 'bg-ed';
    ref.closest('.bot-col').appendChild(box);
    box.addEventListener('input', bgEdInput); box.addEventListener('change', bgEdInput);
    box.addEventListener('click', e => {
      const t = e.target.closest('[data-bga]'); if (!t) return;
      const Q = PL.list[PL.cur]; if (!Q || !Q.bg) return;
      if (t.dataset.bga === 'seed') { Q.bg.seed = Math.floor(Math.random() * 99999); bgEdUI(); }
    });
  }
  if (!P || P.kind !== 'bg' || !P.bg) { box.innerHTML = ''; box.style.display = 'none'; return; }
  box.style.display = '';
  const B = P.bg, T = B.type;
  let h = '<div class="ed-sec">Fond</div>' +
    bgSel('Préréglage', '_pre', [['', '—']].concat(Object.keys(BG_PRESETS).map(k => [k, k])), { _pre: '' }) +
    bgSel('Type', 'type', Object.keys(PAT_T).map(k => [k, PAT_T[k]]), B);
  if (T === 'usti') {
    const L = (typeof uiL !== 'undefined' ? uiL : []).concat(typeof uaL !== 'undefined' ? uaL : []);
    h += bgSel('Animation', 'usti', [['', L.length ? '— choisir —' : '(importez des USTi)']].concat(L.map(u => [u.id, u.name])), B) +
      bgSel('Cadrage', 'fit', [['cover', 'Remplir'], ['contain', 'Contenir'], ['stretch', 'Étirer']], B) + bgCol('Fond', 'c1', B) + bgChk('Fond transparent', 'clear', B);
  } else {
    h += bgCol(T === 'gradient' ? 'Couleur 1' : 'Fond', 'c1', B);
    if (T === 'gradient') h += bgCol('Couleur 2', 'c2', B) + bgRow('Angle °', 'ang', 0, 360, 1, B) + bgChk('Radial', 'radial', B);
    if (T !== 'solid' && T !== 'gradient') h += bgCol('Motif', 'ink', B) + bgChk('Fond transparent', 'clear', B);
    if (T === 'trame') h += bgRow('Densité', 'density', 1, 100, 1, B) + bgRow('Régularité', 'regularity', 0, 100, 1, B) + bgRow('Taille', 'size', .1, 10, .1, B) + bgRow('Variation', 'sizeVar', 0, 100, 1, B) +
      bgRow('Quasicristal', 'penrose', 0, 100, 1, B) + bgRow('Trame diag.', 'diagInt', 0, 100, 1, B) + bgRow('Angle diag.', 'diagAngle', 0, 180, 1, B) + bgRow('Période diag.', 'diagPeriod', 4, 80, 1, B) +
      bgSel('Découpe', 'cutMode', [['none', 'Aucune'], ['diagonal', 'Diagonale'], ['checker', 'Carreaux']], B) + bgRow('Épaisseur', 'cutThickness', 6, 240, 2, B) + bgRow('Angle découpe', 'cutAngle', 0, 180, 1, B);
    if (T === 'decor') h += bgRow('Bandes', 'nBands', 2, 8, 1, B) + bgRow('Crêtes', 'nPeaks', 1, 6, 1, B) + bgRow('Densité', 'dDensity', 40, 160, 1, B) + bgRow('Finesse px', 'dotSize', .5, 6, .1, B) +
      bgRow('Épaisseur', 'thickness', 0, 100, 1, B) + bgRow('Relief', 'relief', 0, 100, 1, B) + bgRow('Détail', 'detail', 0, 100, 1, B);
    if (T === 'lines') h += bgRow('Période px', 'period', 4, 200, 1, B) + bgRow('Épaisseur %', 'duty', 2, 98, 1, B) + bgRow('Angle °', 'lAng', 0, 180, 1, B);
    if (T === 'checker') h += bgRow('Case px', 'period', 4, 300, 1, B) + bgRow('Angle °', 'lAng', 0, 90, 1, B);
    if (T === 'grid') h += bgRow('Période px', 'period', 4, 200, 1, B) + bgRow('Taille', 'size', .1, 10, .1, B);
    if (T === 'noise') h += bgRow('Grain px', 'nSize', 1, 12, 1, B) + bgRow('Intensité', 'nAmt', 0, 100, 1, B);
    if (T === 'streaks') h += bgSel('Palette', 'sPal', [['rgb', 'RVB'], ['cmy', 'CMJ'], ['mono', 'Couleur du motif']], B) + bgSel('Sens', 'sDir', [['v', 'Vertical'], ['h', 'Horizontal']], B) + bgRow('Densité', 'sDens', 0, 100, 1, B) + bgRow('Longueur', 'sLen', 0, 100, 1, B) + bgRow('Largeur px', 'sW', 1, 8, 1, B) + bgRow('Grain', 'sNoise', 0, 100, 1, B);
    if (T === 'fractal') h += bgSel('Couleurs', 'fCol', [['mono', 'Fond → motif'], ['rgb', 'RVB']], B) + bgRow('Échelle', 'fScale', 0, 100, 1, B) + bgRow('Octaves', 'oct', 1, 8, 1, B) + bgRow('Contraste', 'nAmt', 0, 100, 1, B);
    if (T === 'rgbnoise') h += bgSel('Couleurs', 'sPal', [['rgb', 'RVB'], ['mono', 'Gris']], B) + bgRow('Grain px', 'nSize', 1, 16, 1, B) + bgRow('Intensité', 'nAmt', 0, 100, 1, B);
    if (T === 'engrave') h += bgSel('Ton', 'eTone', [['noise', 'Bruit'], ['radial', 'Radial'], ['linear', 'Linéaire']], B) + bgRow('Pas px', 'period', 2, 40, 1, B) + bgRow('Angle °', 'lAng', 0, 180, 1, B) + bgRow('Contre-taille', 'eCross', 0, 100, 1, B) + bgRow('Angle 2 °', 'eAng2', 15, 165, 1, B) + bgRow('Ondulation', 'eWave', 0, 100, 1, B) + bgRow('Échelle', 'fScale', 0, 100, 1, B) + bgRow('Contraste', 'nAmt', 0, 100, 1, B);
    if (T === 'flow') h += bgCol('Motif 2', 'ink2', B) + bgRow('Zone motif 2', 'fZone', 0, 100, 1, B) + bgRow('Lignes', 'fLines', 0, 100, 1, B) + bgRow('Échelle', 'fScale', 0, 100, 1, B) + bgRow('Torsion', 'fWarp', 0, 100, 1, B) + bgRow('Épaisseur %', 'duty', 2, 98, 1, B) + bgRow('Douceur', 'fSoft', 0, 100, 1, B);
    if (T !== 'solid' && T !== 'gradient') h += '<div class="fig-row"><span class="sl">Graine</span><span class="ev">' + B.seed + '</span><div class="bbtn" data-bga="seed" title="Nouvelle variation">🎲</div></div>';
    h += '<div class="ed-sec">Animation du fond</div>' + bgRow('Défil. X px/s', 'sx', -400, 400, 1, B) + bgRow('Défil. Y px/s', 'sy', -400, 400, 1, B) +
      (T !== 'solid' && T !== 'gradient' ? bgRow('Graine / mesures', 'reseed', 0, 16, 1, B) : '');
  }
  h += '<div class="rp-who">Le fond est dessiné sous les signes du plan ; le plan garde opacité, fusion, sorties et FX.</div>';
  box.innerHTML = h;
}
let bgEdT = 0;
function bgEdInput(e) {
  const t = e.target, k = t.dataset.bg, P = PL.list[PL.cur];
  if (!k || !P || !P.bg) return;
  if (k === '_pre') { if (t.value && BG_PRESETS[t.value]) { Object.assign(P.bg, patDefaults(), BG_PRESETS[t.value], { seed: P.bg.seed }); bgEdUI(); } return; }
  const v = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value;
  P.bg[k] = v;
  const ev = t.parentNode.querySelector('[data-bgv="' + k + '"]'); if (ev) ev.textContent = v;
  if (k === 'type' || t.tagName === 'SELECT' && e.type === 'change') bgEdUI();
  plLayT = 0;
}
const _bgPlUI = plUI;
plUI = function () { const r = _bgPlUI.apply(this, arguments); try { bgEdUI(); bgRowsMark(); } catch (e) {} return r; };
function bgRowsMark() { document.querySelectorAll('#pl-list .pl-row').forEach(r => { const p = PL.list[+r.dataset.k]; r.classList.toggle('pl-isbg', !!(p && p.kind === 'bg')); }); }
(function bgInit() {
  const uc = document.getElementById('pl-add-uc');
  if (uc) { const b = document.createElement('div'); b.className = 'bbtn'; b.id = 'pl-add-bg'; b.title = 'Plan Fond : couleur, dégradé, trame à points, décor, motif ou animation (sous les autres plans)'; b.textContent = '+ fond'; uc.after(b); b.addEventListener('click', bgNew); }
  bgEdUI();
})();
/* ---- Texture FX ---- */
var FX_CSS = false;
const TEX_KEYS = ['trame', 'lines', 'checker', 'grid', 'noise', 'decor', 'gradient', 'streaks', 'flow', 'fractal', 'rgbnoise', 'engrave'];
const TEX_C = new Map();
function texSpec(f) {
  const v = k => fxV(f, k), T = TEX_KEYS[Math.round(v('pat'))] || 'trame';
  return Object.assign(patDefaults(), { type: T, ink: f.c.col || '#ffffff', c1: f.c.col2 || '#000000', c2: f.c.col2 || '#000000', clear: v('ground') < .5, seed: Math.round(v('seed')), density: v('dens'), size: v('dot'), sizeVar: 40, regularity: 15, period: v('per'), duty: 40, lAng: v('ang'), ang: v('ang'), nSize: 1, nAmt: 70, dotSize: Math.max(.5, v('dot')), nBands: 4, nPeaks: 3, relief: 45, detail: 30, sDens: v('dens'), sLen: 50, sNoise: 30, sW: Math.max(1, Math.round(v('dot') / 2)), sPal: 'rgb', fLines: Math.min(100, v('per') * 2), fScale: 10, fWarp: 70, duty: 50, fZone: 0, ink2: f.c.col2 || '#000000', oct: 5, fCol: 'mono', nAmt: 70, eTone: 'noise', eCross: 60, eWave: 0, eAng2: 60 });
}
/** The tile (384 px) of a Texture FX, cached. */
function texTile(f) {
  const P = texSpec(f), key = JSON.stringify(P);
  let c = TEX_C.get(key);
  if (!c) { c = patRender(document.createElement('canvas'), 384, 384, P); TEX_C.set(key, c); if (TEX_C.size > 40) TEX_C.delete(TEX_C.keys().next().value); }
  return c;
}
/** Applies the Texture FX of `list` to canvas context x (its whole surface), pattern scale k (output px → canvas px). */
function texApply(x, list, k, W, H, ox, oy) {
  list.forEach(f => {
    if (f.type !== 'texture' || !f.on) return;
    const tile = texTile(f), pat = x.createPattern(tile, 'repeat'), s = k * fxV(f, 'scl') / 100, mix = fxV(f, 'mix') / 100;
    if (pat.setTransform) pat.setTransform(new DOMMatrix().translate(ox || 0, oy || 0).scale(s));
    const mul = fxV(f, 'mode') >= .5;
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    if (!mul) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = mix; x.fillStyle = pat; x.fillRect(0, 0, W, H); if (fxV(f, 'ground') < .5 && mix >= .99) { x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.fillStyle = pat; x.fillRect(0, 0, W, H); } }
    else {
      const cp = document.createElement('canvas'); cp.width = W; cp.height = H; cp.getContext('2d').drawImage(x.canvas, 0, 0);
      x.globalCompositeOperation = 'multiply'; x.globalAlpha = mix; x.fillStyle = pat; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(cp, 0, 0);
    }
    x.restore();
  });
}
// item drawing: a chain with a Texture goes through an off-screen canvas (as the software FX do)
fxItemDraw = function (ctx, a, P, scl, cx, cy, rot, alpha, comp, half, core) {
  const svF = mFx, doc = ctx.canvas.ownerDocument || document;
  mFx = fxItemG(a, P);
  try {
    const chain = fxItemChain(a), pix = !FX_URL_OK && chain.some(f => FX_PIX[f.type]), tex = chain.some(f => f.type === 'texture');
    if (!pix && !tex) {
      ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = comp; ctx.translate(cx, cy); ctx.rotate(rot);
      if (FX_CANVAS_FILTER) { const fl = fxFilter(doc, chain, scl, !FX_URL_OK); if (fl) ctx.filter = fl; }
      try { core(ctx); } finally { ctx.restore(); }
      return;
    }
    const Hh = Math.min(1500, Math.ceil(half + 8)), S = 2 * Hh, t = fxPixCanvas(doc, S, 'item'), x = t.getContext('2d', { willReadFrequently: pix });
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
    x.clearRect(0, 0, t.width, t.height);
    x.save(); x.translate(Hh, Hh); x.rotate(rot);
    if (FX_CANVAS_FILTER) { const fl = fxFilter(doc, chain, scl, !FX_URL_OK); if (fl) x.filter = fl; }
    try { core(x); } finally { x.restore(); }
    if (pix) x.putImageData(fxPixApply(x.getImageData(0, 0, S, S), chain), 0, 0);
    if (tex) texApply(x, chain, scl, t.width, t.height, Hh, Hh);
    ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = comp;
    ctx.drawImage(t, 0, 0, S, S, cx - Hh, cy - Hh, S, S);
    ctx.restore();
  } finally { mFx = svF; }
};
// plane / master: texture over the composed layer
const _texComp = fxComposite;
fxComposite = function (off, list, key, scl, outId) {
  const R = _texComp.apply(this, arguments);
  if (!list.some(f => f.type === 'texture')) return R;
  const doc = off.ownerDocument || document, st = fxCompState(doc, key, (outId || '') + '|tex'), o = fxScr(st, 'tex', off.width, off.height), x = o.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = R.filter || 'none';
  x.clearRect(0, 0, o.width, o.height); x.drawImage(R.src, 0, 0); x.filter = 'none';
  texApply(x, list, scl || 1, o.width, o.height, 0, 0);
  return { src: o, filter: '' };
};
// board (CSS filters): Texture as an SVG filter (feImage tiled, kept in the sign)
const _texPrims = fxPrims;
fxPrims = function (list, scl) {
  if (!list.some(f => f.type === 'texture')) return _texPrims(list, scl);
  let h = '', n = 0, last = 'SourceGraphic';
  list.forEach((f, i) => {
    if (f.type !== 'texture') {
      const sub = _texPrims([f], scl).replace(/SourceGraphic/g, last).replace(/result="r(\d+)"/g, (m, d) => 'result="t' + i + '_' + d + '"').replace(/in2?="r(\d+)"/g, (m, d) => m.replace('r' + d, 't' + i + '_' + d));
      const ids = [...sub.matchAll(/result="([^"]+)"/g)];
      if (ids.length) { h += sub; last = ids[ids.length - 1][1]; }
      return;
    }
    const tile = texTile(f), url = tile._url || (tile._url = tile.toDataURL('image/png')), T = 384 * fxV(f, 'scl') / 100 * scl, mix = fxV(f, 'mix') / 100, mul = fxV(f, 'mode') >= .5, p = 'x' + i + '_';
    h += '<feImage href="' + url + '" x="0" y="0" width="' + r3(T) + '" height="' + r3(T) + '" preserveAspectRatio="none" result="' + p + 'i"/><feTile in="' + p + 'i" result="' + p + 't"/>';
    if (mul) h += '<feBlend in="' + p + 't" in2="' + last + '" mode="multiply" result="' + p + 'b"/><feComposite in="' + p + 'b" in2="' + last + '" operator="in" result="' + p + 'c"/>';
    else h += '<feComposite in="' + p + 't" in2="' + last + '" operator="in" result="' + p + 'c"/>';
    h += '<feComposite in="' + p + 'c" in2="' + last + '" operator="arithmetic" k1="0" k2="' + r3(mix) + '" k3="' + r3(1 - mix) + '" k4="0" result="' + p + 'o"/>';
    last = p + 'o';
  });
  return h;
};
const _texFilter = fxFilter;
fxFilter = function (doc, list, scl, noUrl) {
  if (!list.some(f => f.type === 'texture')) return _texFilter(doc, list, scl, noUrl);
  if (!FX_CSS) return _texFilter(doc, list.filter(f => f.type !== 'texture'), scl, noUrl);
  // on the board the whole general chain goes into one SVG filter, so the texture keeps its place in the order
  const L = list.filter(f => FXT[f.type].g === 'gen');
  return L.length ? fxFilterUrl(doc, L, scl) : '';
};
const _texBoard = fxBoardTick;
fxBoardTick = function () { FX_CSS = true; try { return _texBoard.apply(this, arguments); } finally { FX_CSS = false; } };


