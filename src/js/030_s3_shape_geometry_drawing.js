/* ════════════════════════════════════════════════════════════════════════════
 * 🟩 SECTION 3 — SHAPE GEOMETRY & DRAWING
 *
 * How one shape (cercle / trait / carre / polygone) is turned into an outline and painted:
 *   shapeBoundary()  -> raw outline points (unrotated, centred on 0,0)
 *   buildShapePath() -> same points scaled, jittered (turbulence), rotated and placed at cx,cy
 *   drawShapeEl()    -> fill (plein / particles / crayon) + stroke (solid / pointille / random)
 *   drawMorphShapeEl()-> blends two outlines (used by the 'morph' entrance)
 * A 'trait' (line) is an OPEN path; every other type is closed.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Shape kinds offered in the UI (id is stored in shape.shapeType).
 */
const SHAPE_TYPES = [{
  id: 'cercle',
  label: 'Cercle'
}, {
  id: 'trait',
  label: 'Trait'
}, {
  id: 'carre',
  label: 'Carré'
}, {
  id: 'polygone',
  label: 'Polygone'
}];

/**
 * Raw outline of a shape, centred on (0,0), NOT rotated.
 * @param shapeType 'cercle' | 'trait' | 'carre' | 'polygone'
 * @param sides     polygon side count (polygone only, min 3)
 * @param wPx,hPx   full width/height in px
 * @returns {x,y}[]  64 pts for a circle, 21 for a line, 8 per edge for square/polygon
 */
function shapeBoundary(shapeType, sides, wPx, hPx) {
  const pts = [];
  if (shapeType === 'trait') {
    const N = 20;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      pts.push({
        x: (u - .5) * wPx,
        y: 0
      });
    }
  } else if (shapeType === 'carre') {
    const rx = wPx * .5,
      ry = hPx * .5,
      corners = [{
        x: -rx,
        y: -ry
      }, {
        x: rx,
        y: -ry
      }, {
        x: rx,
        y: ry
      }, {
        x: -rx,
        y: ry
      }],
      seg = 8;
    for (let i = 0; i < 4; i++) {
      const c0 = corners[i],
        c1 = corners[(i + 1) % 4];
      for (let j = 0; j < seg; j++) {
        const u = j / seg;
        pts.push({
          x: c0.x + (c1.x - c0.x) * u,
          y: c0.y + (c1.y - c0.y) * u
        });
      }
    }
  } else if (shapeType === 'polygone') {
    const n = Math.max(3, sides || 5),
      rx = wPx * .5,
      ry = hPx * .5,
      corners = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i / n * Math.PI * 2;
      corners.push({
        x: Math.cos(a) * rx,
        y: Math.sin(a) * ry
      });
    }
    const seg = 8;
    for (let i = 0; i < n; i++) {
      const c0 = corners[i],
        c1 = corners[(i + 1) % n];
      for (let j = 0; j < seg; j++) {
        const u = j / seg;
        pts.push({
          x: c0.x + (c1.x - c0.x) * u,
          y: c0.y + (c1.y - c0.y) * u
        });
      }
    }
  } else {
    const rx = wPx * .5,
      ry = hPx * .5,
      N = 64;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2;
      pts.push({
        x: Math.cos(a) * rx,
        y: Math.sin(a) * ry
      });
    }
  }
  return pts;
}

/**
 * Outline ready to draw: boundary scaled by (w,h,scale), displaced by turbulence, rotated by
 * `rot` (radians) and translated to (cx,cy).
 * @param s        canvas side in px (w/h are fractions of it)
 * @param seedOff  per-shape offset so shapes don't share the same noise
 */
function buildShapePath(shapeEl, s, cx, cy, rot, scale, t, seedOff) {
  const wPx = (shapeEl.w || .15) * s * scale,
    hPx = (shapeEl.h || .15) * s * scale,
    pts = shapeBoundary(shapeEl.shapeType, shapeEl.sides, wPx, hPx),
    turb = shapeEl.strokeFx?.turb || 0,
    turbSpeed = shapeEl.strokeFx?.turbSpeed != null ? shapeEl.strokeFx.turbSpeed : 1,
    cosR = Math.cos(rot),
    sinR = Math.sin(rot);
  return pts.map((p, i) => {
    const j = turbJitter(i + seedOff * 97, t * turbSpeed, turb),
      lx = p.x + j.dx,
      ly = p.y + j.dy;
    return {
      x: cx + lx * cosR - ly * sinR,
      y: cy + lx * sinR + ly * cosR
    };
  });
}

/**
 * Draws the in-between of two shapes: both outlines are resampled to 48 points and blended by
 * `prog` (0 = fromShape, 1 = toShape). Used by the 'morph' entrance (shape N morphs out of shape 1).
 * Fill is always plain here; texture FX are not blended.
 */
function drawMorphShapeEl(ctx, s, fromShape, toShape, fromCx, fromCy, fromRot, fromScale, toCx, toCy, toRot, toScale, opacity, color, t, seedOff, prog) {
  const isOpenFrom = fromShape.shapeType === 'trait',
    isOpenTo = toShape.shapeType === 'trait';
  const pathA = buildShapePath(fromShape, s, fromCx, fromCy, fromRot, fromScale, t, seedOff),
    pathB = buildShapePath(toShape, s, toCx, toCy, toRot, toScale, t, seedOff + 50);
  const N = 48,
    rsA = resamplePath(pathA, isOpenFrom, N),
    rsB = resamplePath(pathB, isOpenTo, N);
  const blended = rsA.map((p, i) => ({
    x: p.x + (rsB[i].x - p.x) * prog,
    y: p.y + (rsB[i].y - p.y) * prog
  }));
  const isOpen = isOpenFrom && isOpenTo;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  blended.forEach((p, i) => {
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  });
  if (!isOpen) ctx.closePath();
  if (!isOpen) {
    const texture = toShape.fillFx?.texture || 'plein';
    if (texture === 'plein') {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  const swRatio = toShape.strokeFx?.width != null ? toShape.strokeFx.width : .02;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(.5, swRatio * s * (fromScale + (toScale - fromScale) * prog));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/**
 * Paints ONE shape: path -> fill -> stroke.
 *   Fill   (closed shapes only): 'plein' solid | 'particles' dots clipped to the shape | 'crayon' hatch strokes
 *   Stroke : 'solid' | 'pointille' (dash ticks along the outline) | 'random' (irregular dashes) | 'none'
 * All randomness goes through pseudoRand(seedOff...) so the look is stable frame to frame.
 * @param cx,cy,rot,scale  final placement (px, radians, multiplier)
 * @param strokeFx,fillFx  the shape's own FX settings (see shDefault)
 * @param t  cycle-local time in seconds (animates turbulence / particle drift)
 */
function drawShapeEl(ctx, s, shapeEl, cx, cy, rot, scale, opacity, color, strokeFx, fillFx, t, seedOff) {
  const wPx = (shapeEl.w || .15) * s * scale,
    hPx = (shapeEl.h || .15) * s * scale,
    sizePx = (wPx + hPx) * .5,
    isOpen = shapeEl.shapeType === 'trait';
  const path = buildShapePath(shapeEl, s, cx, cy, rot, scale, t, seedOff);
  ctx.save();
  ctx.globalAlpha = opacity;
  const tracePath = () => {
    ctx.beginPath();
    path.forEach((p, i) => {
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    });
    if (!isOpen) ctx.closePath();
  };
  tracePath();
  if (!isOpen) {
    const texture = fillFx?.texture || 'plein';
    if (texture === 'plein') {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (texture === 'particles' || texture === 'crayon') {
      ctx.save();
      ctx.clip();
      const xs = path.map(p => p.x),
        ys = path.map(p => p.y),
        minX = Math.min(...xs),
        maxX = Math.max(...xs),
        minY = Math.min(...ys),
        maxY = Math.max(...ys);
      if (texture === 'particles') {
        const n = Math.max(1, Math.round(fillFx.particleCount != null ? fillFx.particleCount : 10)),
          pSizeR = fillFx.particleSize != null ? fillFx.particleSize : 1;
        const agitation = fillFx.particleAgitation != null ? fillFx.particleAgitation : 1,
          lifetime = fillFx.particleLifetime != null ? fillFx.particleLifetime : 2;
        for (let k = 0; k < n; k++) {
          const rx = minX + pseudoRand(seedOff * 1000 + k * 7.13) * (maxX - minX),
            ry = minY + pseudoRand(seedOff * 1000 + k * 13.71 + 50) * (maxY - minY);
          const dx = Math.sin(t * 1.3 + seedOff + k * 2.1) * sizePx * .03 * agitation,
            dy = Math.cos(t * 1.1 + seedOff + k * 1.7) * sizePx * .03 * agitation;
          const phaseOff = pseudoRand(seedOff * 600 + k * 11.3) * lifetime,
            cyc = ((t + phaseOff) % lifetime) / lifetime;
          let lifeA = 1;
          if (cyc < .15) lifeA = cyc / .15;
          else if (cyc > .85) lifeA = (1 - cyc) / .15;
          ctx.beginPath();
          ctx.arc(rx + dx, ry + dy, Math.max(.5, sizePx * .03 * pSizeR), 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.globalAlpha = opacity * lifeA * (.3 + pseudoRand(seedOff * 77 + k) * .5);
          ctx.fill();
        }
        ctx.globalAlpha = opacity;
      }
      if (texture === 'crayon') {
        const n = Math.max(2, Math.round(fillFx.crayonCount != null ? fillFx.crayonCount : 15)),
          lenR = fillFx.crayonSize != null ? fillFx.crayonSize : .15,
          ctype = fillFx.crayonType || 'simple';
        const cAgit = fillFx.crayonAgitation != null ? fillFx.crayonAgitation : 1,
          cLife = fillFx.crayonLifetime != null ? fillFx.crayonLifetime : 2,
          cTurb = fillFx.crayonTurb != null ? fillFx.crayonTurb : 0;
        ctx.strokeStyle = color;
        for (let k = 0; k < n; k++) {
          const rx0 = minX + pseudoRand(seedOff * 2000 + k * 9.31) * (maxX - minX),
            ry0 = minY + pseudoRand(seedOff * 2000 + k * 17.13 + 30) * (maxY - minY);
          const adx = Math.sin(t * 1.2 + seedOff + k * 1.9) * sizePx * .02 * cAgit,
            ady = Math.cos(t * 1.4 + seedOff + k * 2.3) * sizePx * .02 * cAgit;
          const rx = rx0 + adx,
            ry = ry0 + ady;
          let baseAng;
          if (ctype === 'parallele') baseAng = Math.PI / 4;
          else if (ctype === 'croise') baseAng = (k % 2 === 0) ? Math.PI / 4 : -Math.PI / 4;
          else baseAng = pseudoRand(seedOff * 333 + k * 5.7) * Math.PI * 2;
          const angJitter = (pseudoRand(seedOff * 666 + k * 4.2) - .5) * (Math.PI / 9),
            turbAng = Math.sin(t * 1.7 + k * 3.3 + seedOff) * cTurb * .1,
            ang = baseAng + angJitter + turbAng;
          const len = sizePx * lenR * (.7 + pseudoRand(seedOff * 444 + k * 3.1) * .6);
          const widthJ = .7 + pseudoRand(seedOff * 888 + k * 6.6) * .6;
          const phaseOff = pseudoRand(seedOff * 700 + k * 8.1) * cLife,
            cyc = ((t + phaseOff) % cLife) / cLife;
          let lifeA = 1;
          if (cyc < .15) lifeA = cyc / .15;
          else if (cyc > .85) lifeA = (1 - cyc) / .15;
          ctx.lineWidth = Math.max(.5, sizePx * .02 * widthJ);
          ctx.globalAlpha = opacity * lifeA * (.25 + pseudoRand(seedOff * 555 + k * 2.3) * .35);
          ctx.beginPath();
          ctx.moveTo(rx - Math.cos(ang) * len / 2, ry - Math.sin(ang) * len / 2);
          ctx.lineTo(rx + Math.cos(ang) * len / 2, ry + Math.sin(ang) * len / 2);
          ctx.stroke();
        }
        ctx.globalAlpha = opacity;
      }
      ctx.restore();
      tracePath();
    }
  }
  const dashType = strokeFx?.dashType || 'solid';
  if (dashType !== 'none') {
    const swRatio = strokeFx?.width != null ? strokeFx.width : (isOpen ? .04 : .02),
      lw = Math.max(.5, swRatio * s * scale);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dashType === 'pointille') {
      const total = pathTotalLen(path, isOpen),
        dashCount = Math.max(2, Math.round(strokeFx?.dashCount != null ? strokeFx.dashCount : 24)),
        dashLenR = strokeFx?.dashLength != null ? strokeFx.dashLength : .3,
        tiltRad = (strokeFx?.dashTilt || 0) * Math.PI / 180;
      const slot = total / dashCount,
        tickLen = Math.max(1, slot * dashLenR);
      for (let k = 0; k < dashCount; k++) {
        const pt = pointAtDist(path, isOpen, (k * slot + slot * .5) % total),
          ang = pt.angle + tiltRad,
          hx = Math.cos(ang) * tickLen / 2,
          hy = Math.sin(ang) * tickLen / 2;
        ctx.beginPath();
        ctx.moveTo(pt.x - hx, pt.y - hy);
        ctx.lineTo(pt.x + hx, pt.y + hy);
        ctx.stroke();
      }
    } else if (dashType === 'random') {
      const total = pathTotalLen(path, isOpen);
      const gapRatio = strokeFx?.randomRatio != null ? strokeFx.randomRatio : .5,
        dashRatio = strokeFx?.randomLenBias != null ? strokeFx.randomLenBias : .5;
      const avgGap = lw * (1 + gapRatio * 9),
        avgDash = lw * (1 + dashRatio * 9);
      const minGap = Math.max(.5, avgGap * .5),
        maxGap = avgGap * 1.5;
      const minLen = Math.max(.5, avgDash * .5),
        maxLen = avgDash * 1.5;
      const randTiltRad = (strokeFx?.randomTilt || 0) * Math.PI / 180;
      let d = 0,
        k = 0;
      while (d < total && k < 400) {
        const dl = Math.min(minLen + pseudoRand(seedOff * 900 + k * 7.7) * (maxLen - minLen), total - d);
        const pt = pointAtDist(path, isOpen, Math.min(d + dl * .5, total));
        let ang = pt.angle;
        if (randTiltRad > 0) ang += (pseudoRand(seedOff * 1200 + k * 4.4) * 2 - 1) * randTiltRad;
        const hx = Math.cos(ang) * dl / 2,
          hy = Math.sin(ang) * dl / 2;
        ctx.beginPath();
        ctx.moveTo(pt.x - hx, pt.y - hy);
        ctx.lineTo(pt.x + hx, pt.y + hy);
        ctx.stroke();
        d += dl + minGap + pseudoRand(seedOff * 900 + k * 13.3 + 50) * (maxGap - minGap);
        k++;
      }
    } else {
      ctx.stroke();
    }
  }
  ctx.restore();
}


