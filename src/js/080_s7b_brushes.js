/* ════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 7b — BRUSHES (v43): the gallery of the USTa editor (Stylo, Crayon, Pinceau, Fusain) and how a stroke is drawn
 *
 * A stroke = { points:[{x, y, w}], color, size, opacity, brush, seed }. x, y are 0..1 fractions of the canvas; w is the WIDTH FACTOR of
 * that point (1 = the base `size`), chosen while drawing by the DYNAMICS: 'pressure' (stylus), 'speed' (fast = thin), 'dwell'
 * (time spent in place: the line swells where the hand pauses), 'none'. So the look of a stroke is stored, not recomputed from the
 * device. A stroke without `brush` is an older one: it is drawn exactly as before (a uniform round line).
 *   Stylo    : clean ink, filled outline (so a translucent stroke has no darker overlaps), mild taper at both ends.
 *   Crayon   : three thin jittered passes + graphite specks, no taper.
 *   Pinceau  : soft round stamps (accumulated in a temporary bitmap so the opacity is uniform) + dry-brush streaks, strong taper.
 *   Fusain   : rough body whose grain is erased in specks, broken coverage.
 * The grainy brushes use a seeded random generator (stroke.seed): the same stroke always looks the same. Their bitmap is cached on
 * the stroke (a hidden property holding up to 4 variants, never saved nor copied); at thumbnail size (s <= 64) every brush is drawn as the plain Stylo.
 * ════════════════════════════════════════════════════════════════════════════ */

const BRUSHES = {
  pen: {
    name: 'Stylo',
    dyn: 'pressure',
    size: 2.5,
    taper: .12
  },
  pencil: {
    name: 'Crayon',
    dyn: 'pressure',
    size: 2,
    taper: 0
  },
  brush: {
    name: 'Pinceau',
    dyn: 'speed',
    size: 12,
    taper: .3
  },
  charcoal: {
    name: 'Fusain',
    dyn: 'pressure',
    size: 16,
    taper: .1
  }
};
const brushSprites = new Map();  // colour -> soft round stamp (for the Pinceau)

/** Small deterministic random generator (mulberry32): same seed, same numbers. */
function brushRng(seed) {
  let a = seed >>> 0;
  return function() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Width factor of a new point from the dynamics. mode: 'none' | 'pressure' | 'speed' | 'dwell'; amt 0..1 = how much the width varies;
 * m = { pressure 0..1 (a pen), v 0..1 (normalised speed), idle (ms since the previous point) }.
 */
function aeDynW(mode, amt, m) {
  let w = 1;
  m = m || {};
  if (mode === 'pressure') w = (1 - amt) + amt * 2 * (m.pressure == null ? .5 : m.pressure);
  else if (mode === 'speed') w = 1 + amt * (1 - 2 * Math.min(1, Math.max(0, m.v || 0)));
  else if (mode === 'dwell') w = 1 + amt * Math.min(2.2, (m.idle || 0) / 300);
  return Math.max(.15, Math.min(3.2, w));
}

/** The stroke as a dense list of samples {x, y, r (radius), nx, ny (unit normal)} in pixels: smoothed (Catmull-Rom), tapered. */
function brushSample(path, s) {
  const P = path.points,
    n = P.length,
    size = path.size || 2;
  if (!P || n < 2) return [];
  const pts = P.map(p => ({
    x: p.x * s,
    y: p.y * s,
    w: p.w == null ? 1 : p.w
  }));
  const step = Math.max(1.5, size * .25),
    at = i => pts[Math.max(0, Math.min(n - 1, i))],
    out = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1),
      p1 = at(i),
      p2 = at(i + 1),
      p3 = at(i + 2),
      len = Math.hypot(p2.x - p1.x, p2.y - p1.y),
      m = Math.max(1, Math.min(60, Math.ceil(len / step)));
    for (let k = 0; k < m; k++) {
      const t = k / m,
        t2 = t * t,
        t3 = t2 * t,
        cr = (a, b, c, d) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({
        x: cr(p0.x, p1.x, p2.x, p3.x),
        y: cr(p0.y, p1.y, p2.y, p3.y),
        w: p1.w + (p2.w - p1.w) * t
      });
    }
  }
  const last = pts[n - 1];
  out.push({
    x: last.x,
    y: last.y,
    w: last.w
  });
  const tp = (BRUSHES[path.brush] || {}).taper || 0,
    L = out.length - 1;
  out.forEach((p, i) => {
    let f = 1;
    if (tp > 0 && L > 0) {
      const e = Math.min(i / L, 1 - i / L);
      if (e < tp) {
        const u = e / tp;
        f = .3 + .7 * u * u * (3 - 2 * u);  // smoothstep from 30 % to 100 % of the width
      }
    }
    p.r = Math.max(.35, size * p.w * f / 2);
  });
  out.forEach((p, i) => {
    const a = out[Math.max(0, i - 1)],
      b = out[Math.min(L, i + 1)],
      dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy);
    if (!d) {  // no direction here (a pause): keep the previous normal
      p.nx = i ? out[i - 1].nx : 0;
      p.ny = i ? out[i - 1].ny : -1;
    } else {
      p.nx = -dy / d;
      p.ny = dx / d;
    }
  });
  return out;
}

/** Builds the closed outline of the stroke as the current path: left side forward, round end cap, right side back, round start cap. */
function brushPath(ctx, S) {
  const n = S.length,
    e = S[n - 1],
    b = S[0];
  ctx.beginPath();
  ctx.moveTo(b.x + b.nx * b.r, b.y + b.ny * b.r);
  for (let i = 1; i < n; i++) ctx.lineTo(S[i].x + S[i].nx * S[i].r, S[i].y + S[i].ny * S[i].r);
  ctx.arc(e.x, e.y, e.r, Math.atan2(e.ny, e.nx), Math.atan2(-e.ny, -e.nx), true);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(S[i].x - S[i].nx * S[i].r, S[i].y - S[i].ny * S[i].r);
  ctx.arc(b.x, b.y, b.r, Math.atan2(-b.ny, -b.nx), Math.atan2(b.ny, b.nx), true);
  ctx.closePath();
}

function paintPencil(c, S, color, rng) {
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i],
        j1 = (rng() - .5) * a.r * .9,
        j2 = (rng() - .5) * b.r * .9;
      c.globalAlpha = .28 + .3 * rng();
      c.lineWidth = Math.max(.6, (a.r + b.r) * .55);
      c.beginPath();
      c.moveTo(a.x + a.nx * j1, a.y + a.ny * j1);
      c.lineTo(b.x + b.nx * j2, b.y + b.ny * j2);
      c.stroke();
    }
  }
  for (let i = 0; i < S.length; i++) {  // graphite specks
    if (rng() > .8) continue;
    const o = (rng() * 2 - 1) * S[i].r;
    c.globalAlpha = .35 + .4 * rng();
    c.fillRect(S[i].x + S[i].nx * o, S[i].y + S[i].ny * o, 1, 1);
  }
  c.globalAlpha = 1;
}

/** Soft round stamp of a colour: a solid disc whose alpha fades towards its edge. */
function brushSprite(color) {
  let sp = brushSprites.get(color);
  if (sp) return sp;
  sp = document.createElement('canvas');
  sp.width = sp.height = 64;
  const c = sp.getContext('2d');
  c.fillStyle = color;
  c.beginPath();
  c.arc(32, 32, 32, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = 'destination-in';
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(.55, 'rgba(0,0,0,.9)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  if (brushSprites.size > 48) brushSprites.clear();
  brushSprites.set(color, sp);
  return sp;
}

function paintSoft(c, S, color, rng) {
  const sp = brushSprite(color);
  S.forEach(p => c.drawImage(sp, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2));
  c.globalCompositeOperation = 'destination-out';  // dry-brush streaks along the stroke
  c.strokeStyle = '#000';
  c.lineWidth = .8;
  const streaks = Math.max(2, Math.min(8, Math.round((S[0] ? S[0].r : 2) / 1.5)));
  for (let k = 0; k < streaks; k++) {
    const off = (rng() * 1.6 - .8);
    c.globalAlpha = .12 + .2 * rng();
    c.beginPath();
    S.forEach((p, i) => i ? c.lineTo(p.x + p.nx * p.r * off, p.y + p.ny * p.r * off) : c.moveTo(p.x + p.nx * p.r * off, p.y + p.ny * p.r * off));
    c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
}

function paintCharcoal(c, S, color, rng) {
  const R = S.map(p => Object.assign({}, p, {
    r: p.r * (.88 + .24 * rng())  // ragged edge
  }));
  c.fillStyle = color;
  c.globalAlpha = 1;
  brushPath(c, R);
  c.fill();
  c.globalCompositeOperation = 'destination-out';  // the grain: specks erased inside the stroke
  c.fillStyle = '#000';
  const n = S.length * 5;
  for (let k = 0; k < n; k++) {
    const p = S[(rng() * S.length) | 0],
      off = (rng() * 2 - 1) * p.r * 1.05,
      sz = .8 + 2.2 * rng();
    c.globalAlpha = .45 + .55 * rng();
    c.fillRect(p.x + p.nx * off - sz / 2, p.y + p.ny * off - sz / 2, sz, sz * (.5 + rng()));
  }
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
}

/** Renders a grainy stroke into a bitmap just big enough for it; returns {canvas, ox, oy} (canvas null if absurdly large). */
function brushBitmap(path, S, color) {
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  S.forEach(p => {
    const m = p.r * 1.3 + 3;
    x0 = Math.min(x0, p.x - m);
    y0 = Math.min(y0, p.y - m);
    x1 = Math.max(x1, p.x + m);
    y1 = Math.max(y1, p.y + m);
  });
  x0 = Math.floor(x0);
  y0 = Math.floor(y0);
  const w = Math.ceil(x1 - x0),
    h = Math.ceil(y1 - y0);
  if (!(w >= 1 && h >= 1 && w <= 4096 && h <= 4096)) return {
    canvas: null,
    ox: 0,
    oy: 0
  };
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  c.translate(-x0, -y0);
  const rng = brushRng(path.seed || 1);
  if (path.brush === 'pencil') paintPencil(c, S, color, rng);
  else if (path.brush === 'brush') paintSoft(c, S, color, rng);
  else paintCharcoal(c, S, color, rng);
  return {
    canvas: cv,
    ox: x0,
    oy: y0
  };
}

/** Draws a stroke that has a brush. tint = a colour replacing the stroke's own (onion skin, board colour); am = extra opacity factor. */
function brushDraw(ctx, s, path, tint, am) {
  const color = tint || path.color || '#fff',
    alpha = (path.opacity == null ? 1 : path.opacity) * am;
  if (path.brush === 'pen' || s <= 64 || !BRUSHES[path.brush]) {  // clean ink, and every brush at thumbnail size
    const S = brushSample(path, s);
    if (S.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    brushPath(ctx, S);
    ctx.fill();
    ctx.restore();
    return;
  }
  const key = s + '|' + color + '|' + (path.size || 2) + '|' + path.points.length,
    live = path === aeCurrentPath;  // the stroke being drawn changes at every move: no cache
  let cache = path._rc,  // up to 4 bitmaps per stroke (own colour, onion-skin tints...), keyed by size / colour
    rc = cache && cache[key];
  if (live || !rc) {
    const S = brushSample(path, s);
    if (S.length < 2) return;
    rc = brushBitmap(path, S, color);
    if (!live) {
      if (!cache) {
        cache = {};
        Object.defineProperty(path, '_rc', {
          value: cache,
          writable: true,
          configurable: true,
          enumerable: false  // never saved, never copied
        });
      }
      if (Object.keys(cache).length >= 4) Object.keys(cache).forEach(k => delete cache[k]);
      cache[key] = rc;
    }
  }
  if (!rc.canvas) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(rc.canvas, rc.ox, rc.oy);
  ctx.restore();
}

/**
 * Draws the current frame of a USTa/USTi animation: optional bitmap, then its vector strokes.
 * The frame index comes from usta.playT (advanced by the main loop at usta.fps).
 * @param overrideColor  when set (board colour override) replaces every stroke colour
 */
function dA(ctx, s, usta, gFx, overrideColor) {
  ctx.clearRect(0, 0, s, s);
  if (usta.tmn) { if (window.TMN_READY) tmnDrawItem(ctx, s, usta, overrideColor); return; }   // v122: a block of score (SECTION 21)
  ctx.save();
  fxJit(ctx, {}, gFx);
  const frames = usta.frames || [];
  const live = usta.live && typeof U2LIVE !== 'undefined' && U2LIVE.get(usta.id);   // v121: a live USTp.2 sign draws its simulation
  if (live && live.cv) ctx.drawImage(live.cv, 0, 0, s, s);
  else if (frames.length) {
    const fi = Math.floor(usta.playT || 0) % frames.length;
    const frame = frames[fi];
    if (frame) {
      if (frame.img) {
        if (!frame._im) {
          frame._im = new Image();
          frame._im.src = frame.img;
        }
        if (frame._im.complete) ctx.drawImage(frame._im, 0, 0, s, s);
      }
      if (frame.paths) frame.paths.forEach(path => dP(ctx, s, path, overrideColor));
    }
  }
  fxPart(ctx, s, {}, gFx);
  ctx.restore();
}

