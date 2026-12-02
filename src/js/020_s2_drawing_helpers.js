/* ════════════════════════════════════════════════════════════════════════════
 * 🟩 SECTION 2 — DRAWING HELPERS (FX + MATH)
 *
 * Small, stateless helpers used by the renderers: master FX (vibration / particles),
 * deterministic pseudo-noise, cubic-bezier easing, and polyline geometry (length, point at
 * distance, resampling) used for dashed strokes and shape morphing.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Master/local 'vibration' and 'deformation' FX: shifts the whole canvas by a small random
 * amount. Call once per frame BEFORE drawing (inside ctx.save()).
 * @param lFx  per-item FX {vib, deform}   @param gFx  global (master) FX, same keys
 */
function fxJit(ctx, lFx, gFx) {
  const vib = (lFx?.vib || 0) + (gFx?.vib || 0),
    def = (lFx?.deform || 0) + (gFx?.deform || 0);
  if (vib > 0) ctx.translate((Math.random() - .5) * vib * 2, (Math.random() - .5) * vib * 2);
  if (def > 0) ctx.translate((Math.random() - .5) * def * .5, (Math.random() - .5) * def * .5);
}

/**
 * Master-FX particles: scatters little dots around the canvas centre. Call once per frame
 * AFTER the shapes are drawn.  gFx = {particles, pSize, pSpread, pColor}.
 */
function fxPart(ctx, s, lFx, gFx) {
  const part = (lFx?.particles || 0) + (gFx?.particles || 0);
  if (part <= 0) return;
  const cw = ctx.canvas.width,
    ch = ctx.canvas.height;
  const pSz = gFx?.pSize || 1.5,
    pSp = gFx?.pSpread || 1,
    pCo = gFx?.pColor || '#fff';
  const n = Math.max(1, Math.floor(part / 3));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      r = s * .2 * (.4 + Math.random() * 1.6) * pSp,
      px = cw * .5 + Math.cos(a) * r * .7,
      py = ch * .5 + Math.sin(a) * r * .7;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(.3, pSz * (.5 + Math.random())), 0, Math.PI * 2);
    ctx.fillStyle = pCo;
    ctx.globalAlpha = .25 + Math.random() * .55;
    ctx.fill();
  }
}

/**
 * Deterministic pseudo-noise offset for outline point `i` at time `t` (the 'turbulence' stroke FX).
 * Returns {dx, dy} in px; {0,0} when turbPx is 0. Deterministic = no flicker between frames.
 */
function turbJitter(i, t, turbPx) {
  if (!turbPx) return {
    dx: 0,
    dy: 0
  };
  return {
    dx: Math.sin(i * 12.9898 + t * 1.7) * Math.cos(i * 4.14 + t * .9) * turbPx,
    dy: Math.cos(i * 7.233 + t * 1.3) * Math.sin(i * 3.71 - t * 1.1) * turbPx
  };
}

/**
 * Hash-style pseudo-random number in [0,1) derived from `seed`. Used instead of Math.random()
 * wherever the result must be STABLE from one frame to the next (particles, crayon strokes, dashes).
 */
function pseudoRand(seed) {
  const x = Math.sin(seed * 127.1 + seed * 0.31) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * One coordinate of a cubic Bezier at parameter t (control values p0..p3).
 */
function bezierPoint(t, p0, p1, p2, p3) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

/**
 * CSS-style cubic-bezier easing. Maps progress x (0..1) to eased value y using control points
 * (x1,y1) and (x2,y2). Inverts x(t) by bisection (20 steps, 1e-4 tolerance).
 */
function bezierEaseFn(x, x1, y1, x2, y2) {
  x = Math.max(0, Math.min(1, x));
  let t = x,
    lo = 0,
    hi = 1;
  for (let i = 0; i < 20; i++) {
    const cx = bezierPoint(t, 0, x1, x2, 1);
    if (Math.abs(cx - x) < 1e-4) break;
    if (cx < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return bezierPoint(t, 0, y1, y2, 1);
}

/**
 * Length of a polyline. Closed (last point joins the first) unless isOpen.
 */
function pathTotalLen(pts, isOpen) {
  const p2 = isOpen ? pts : pts.concat([pts[0]]);
  let total = 0;
  for (let i = 0; i < p2.length - 1; i++) total += Math.hypot(p2[i + 1].x - p2[i].x, p2[i + 1].y - p2[i].y);
  return total;
}

/**
 * Point + tangent angle at arc-length `d` along a polyline. Used to place dash ticks on an outline.
 * @returns {x, y, angle}
 */
function pointAtDist(pts, isOpen, d) {
  const p2 = isOpen ? pts : pts.concat([pts[0]]);
  let acc = 0;
  for (let i = 0; i < p2.length - 1; i++) {
    const p0 = p2[i],
      p1 = p2[i + 1],
      segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (d <= acc + segLen || i === p2.length - 2) {
      const t = segLen < 1e-6 ? 0 : Math.max(0, Math.min(1, (d - acc) / segLen));
      return {
        x: p0.x + (p1.x - p0.x) * t,
        y: p0.y + (p1.y - p0.y) * t,
        angle: Math.atan2(p1.y - p0.y, p1.x - p0.x)
      };
    }
    acc += segLen;
  }
  const last = p2[p2.length - 1];
  return {
    x: last.x,
    y: last.y,
    angle: 0
  };
}

/**
 * Adds to the current path the part of a polyline between arc lengths d0..d1.
 * NOTE: currently UNUSED (kept from an earlier dashed-stroke implementation).
 */
function strokeArcLenRange(ctx, pts, isOpen, d0, d1) {
  const p2 = isOpen ? pts : pts.concat([pts[0]]);
  let acc = 0,
    started = false;
  for (let i = 0; i < p2.length - 1; i++) {
    const p0 = p2[i],
      p1 = p2[i + 1],
      segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y),
      segStart = acc,
      segEnd = acc + segLen;
    if (segEnd >= d0 && segStart <= d1) {
      const t0 = segLen < 1e-6 ? 0 : Math.max(0, Math.min(1, (d0 - segStart) / segLen)),
        t1 = segLen < 1e-6 ? 1 : Math.max(0, Math.min(1, (d1 - segStart) / segLen)),
        sx = p0.x + (p1.x - p0.x) * t0,
        sy = p0.y + (p1.y - p0.y) * t0,
        ex = p0.x + (p1.x - p0.x) * t1,
        ey = p0.y + (p1.y - p0.y) * t1;
      if (!started) {
        ctx.moveTo(sx, sy);
        started = true;
      }
      ctx.lineTo(ex, ey);
    }
    acc = segEnd;
    if (acc > d1) break;
  }
}

/**
 * Re-samples a polyline into exactly `n` evenly spaced points. Needed so two outlines with
 * different point counts can be blended point-by-point (see drawMorphShapeEl).
 */
function resamplePath(pts, isOpen, n) {
  const total = pathTotalLen(pts, isOpen),
    out = [];
  for (let i = 0; i < n; i++) {
    const d = isOpen ? (total * i / (n - 1)) : (total * i / n),
      p = pointAtDist(pts, isOpen, d);
    out.push({
      x: p.x,
      y: p.y
    });
  }
  return out;
}

