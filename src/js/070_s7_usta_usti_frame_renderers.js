/* ════════════════════════════════════════════════════════════════════════════
 * 🟩 SECTION 7 — USTa / USTi FRAME RENDERERS
 *
 * USTa = hand-drawn frame animation, USTi = imported image/video sequence. Both are lists of
 * frames; a frame is either a bitmap (frame.img, a data URL) and/or vector strokes (frame.paths).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Draws one vector stroke of a USTa frame: smoothed through its points with quadratic curves. Coordinates are 0..1 fractions of `s`.
 */
function dP(ctx, s, path, tint, alphaMul) {
  if (!path?.points || path.points.length < 2) return;
  const am = alphaMul == null ? 1 : alphaMul;
  if (path.brush) {  // v43: a stroke made with a brush of the gallery (see BRUSHES)
    brushDraw(ctx, s, path, tint, am);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(path.points[0].x * s, path.points[0].y * s);
  for (let i = 1; i < path.points.length; i++) {
    const p = path.points[i],
      pp = path.points[i - 1];
    if (i < path.points.length - 1) {
      const cpx = (pp.x + p.x) / 2 * s,
        cpy = (pp.y + p.y) / 2 * s;
      ctx.quadraticCurveTo(pp.x * s, pp.y * s, cpx, cpy);
    } else ctx.lineTo(p.x * s, p.y * s);
  }
  ctx.strokeStyle = tint || path.color || '#fff';
  ctx.lineWidth = path.size || 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = (path.opacity || 1) * am;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

