/* ════════════════════════════════════════════════════════════════════════════
 * 🟩 SECTION 6 — USTp RENDERER
 *
 * dU() paints one whole USTp instance onto a canvas. It is called every animation frame
 * for the board, the catalogue thumbnails, the drag ghost and the editor preview.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Draws one USTp instance. Per frame:
 *   1. clear + master vibration FX
 *   2. effT = t modulo the cycle length; compute the global fade (cycle mode 'fade')
 *   3. resolve every shape's position (resolveShapePositions) and transform
 *   4. per shape: solo/mute -> followDir rotation -> entrance/exit animation -> drawShapeEl
 *   5. master particles
 * @param ctx   2D context of the target canvas (its width/height define the drawing area)
 * @param s     reference side in px — all sizes/offsets are fractions of this
 * @param t     instance time in seconds (u.t, or the global gT in the editor preview)
 * @param inst  instance (or editing draft sSt)   @param gFx  master FX settings (mFx), {} for none
 */
function dU(ctx, s, t, inst, gFx) {
  if (inst && inst.gen) return dUgen(ctx, s, t, inst, gFx);  // v45: item made with the new editor (v46: shown as SVG)
  if (ctx.canvas._gsvg) genSvgDrop(ctx.canvas);
  const cw = ctx.canvas.width,
    ch = ctx.canvas.height;
  ctx.clearRect(0, 0, cw, ch);
  ctx.save();
  fxJit(ctx, {}, gFx);
  const shapes = (inst.shapes && inst.shapes.length) ? inst.shapes : [shDefault()];
  const cycCfg = {
    ...cycleDefault(),
    ...(inst.cycle || {})
  };
  const cycDur = cycDurSec(cycCfg);
  // effT = position inside the current loop. Everything below animates from effT, so the loop repeats exactly.
  const effT = t % cycDur;
  const cyc = cycCfg.mode && cycCfg.mode !== 'none' ? cycCfg : null;
  // cycle mode 'fade': the whole drawing fades in during the first 20% (max 1 s) and out during the last.
  let globalFadeOpacity = 1;
  if (cyc && cyc.mode === 'fade') {
    const fadeDur = Math.min(cycDur * .2, 1);
    if (effT < fadeDur) globalFadeOpacity = effT / fadeDur;
    else if (effT > cycDur - fadeDur) globalFadeOpacity = (cycDur - effT) / fadeDur;
  }
  const positions = resolveShapePositions(inst, effT, cycDur, cw, ch, s);
  // Shape 0's transform: the anchor shape every 'morph' entrance blends away from.
  const xf0 = resolveShapeTransform(shapes[0], positions[0] || positions[positions.length - 1], effT, cycDur, s);
  // followDir samples the position one frame (1/60 s) ahead and aims the rotation along that movement.
  const EPS = 1 / 60;
  let positionsNext = null;
  const anySolo = shapes.some(sh2 => sh2.solo);
  shapes.forEach((sh, idx) => {
    // DAW logic: if any shape is soloed only soloed shapes draw, otherwise muted shapes are skipped.
    if (anySolo ? !sh.solo : sh.mute) return;
    const p = positions[idx] || positions[positions.length - 1];
    const xf = resolveShapeTransform(sh, p, effT, cycDur, s);
    let cx = xf.cx,
      cy = xf.cy,
      rot = xf.rot,
      scale = xf.scale;
    // 'Follow direction': heading = direction from now to now+EPS; a full OVERRIDE of the rotation, not additive.
    if (sh.followDir) {
      if (!positionsNext) positionsNext = resolveShapePositions(inst, effT + EPS, cycDur, cw, ch, s);
      const p2 = positionsNext[idx] || positionsNext[positionsNext.length - 1];
      const xf2 = resolveShapeTransform(sh, p2, effT + EPS, cycDur, s);
      const dx = xf2.cx - cx,
        dy = xf2.cy - cy;
      if (Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6) rot = Math.atan2(dy, dx);
    }
    let opacity = xf.opacity * globalFadeOpacity;
    // Entrance/exit animation — only for shapes 2+ and only when the cycle mode is not 'none'.
    // The shape appears after ent.delay seconds over ent.duration, and plays the same animation in reverse
    // during the last ent.duration seconds of the cycle. Types: opacity | size | morph (from shape 1).
    if (cyc && idx > 0) {
      const ent = sh.entrance || {
        delay: 1,
        type: 'opacity',
        duration: .5
      };
      const dur = Math.max(.05, ent.duration != null ? ent.duration : .5);
      const localT = effT - (ent.delay || 0);
      // Not born yet in this cycle: draw nothing.
      if (localT < 0) return;
      const exitStart = cycDur - dur;
      if (localT < dur) {
        const prog = Math.max(0, Math.min(1, localT / dur));
        if (ent.type === 'morph') {
          drawMorphShapeEl(ctx, s, shapes[0], sh, xf0.cx, xf0.cy, xf0.rot, xf0.scale, cx, cy, rot, scale, opacity, inst.color || '#fff', effT, idx, prog);
          return;
        } else if (ent.type === 'size') {
          scale = scale * prog;
        } else {
          opacity = opacity * prog;
        }
      } else if (effT >= exitStart) {
        const prog = Math.max(0, Math.min(1, (cycDur - effT) / dur));
        if (ent.type === 'morph') {
          drawMorphShapeEl(ctx, s, shapes[0], sh, xf0.cx, xf0.cy, xf0.rot, xf0.scale, cx, cy, rot, scale, opacity, inst.color || '#fff', effT, idx, prog);
          return;
        } else if (ent.type === 'size') {
          scale = scale * prog;
        } else {
          opacity = opacity * prog;
        }
      }
    }
    drawShapeEl(ctx, s, sh, cx, cy, rot, scale, opacity, inst.color || '#fff', sh.strokeFx || {}, sh.fillFx || {
      mode: 'plein',
      particles: 0,
      crayon: 0
    }, effT, idx);
  });
  fxPart(ctx, s, {}, gFx);
  ctx.restore();
}


