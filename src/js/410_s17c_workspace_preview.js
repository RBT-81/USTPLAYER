/* ════════════════════════════════════════════════════════════════════════════
 * 🟨 SECTION 17c — WORKSPACE PREVIEW (zoom / pan / select / overlay)
 *
 * The preview canvas is a small workspace: wheel = zoom at cursor, drag empty space = pan,
 * click a shape = select it, drag a shape = move its anchor, right-click = add a shape.
 *
 * THREE coordinate spaces are involved — keep them apart:
 *   canvas   : the canvas bitmap, physSize x physSize px (what dU() draws in)
 *   wrapper  : #wk-wrap, in CSS px, includes the zoom (sWkZoom) and pan (sWkPanX/Y)
 *   client   : mouse coordinates on the page
 * wkCanvasToWrapper / wkWrapperToCanvas convert between the first two.
 * Hit-testing and the selection overlay use resolveShapePositions/Transform — the same functions as
 * the renderer — so what you click is exactly what you see.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Canvas pixel -> wrapper CSS pixel (applies zoom + pan).
 */
function wkCanvasToWrapper(px, py, physSize, cssSize) {
  return {
    x: sWkPanX + (px / physSize) * cssSize * sWkZoom,
    y: sWkPanY + (py / physSize) * cssSize * sWkZoom
  };
}

/**
 * Wrapper CSS pixel -> canvas pixel (inverse of wkCanvasToWrapper).
 */
function wkWrapperToCanvas(wx, wy, physSize, cssSize) {
  return {
    x: ((wx - sWkPanX) / sWkZoom) / cssSize * physSize,
    y: ((wy - sWkPanY) / sWkZoom) / cssSize * physSize
  };
}

/**
 * 'Fit in window' (like graphic software): zooms and pans so the precomp frame - the file - is centred in the
 * viewport with a margin. The frame is centred in the square world canvas, so its centre is the canvas centre.
 */
function wkFitView() {
  const wrap = document.getElementById('wk-wrap'),
    cv = document.getElementById('syn-cv');
  if (!wrap || !cv) return;
  const W = wrap.clientWidth,
    H = wrap.clientHeight;
  if (!W || !H) return;  // hidden (docked editor on another tab): refitted when it is shown again
  const cs = parseFloat(cv.style.width) || cv.width,
    pc = precompOf(sSt),
    ref = precompRef(pc),
    fw = cs * pc.w / ref,
    fh = cs * pc.h / ref,
    m = 16,
    z = Math.max(.05, Math.min(6, Math.min(Math.max(1, W - 2 * m) / fw, Math.max(1, H - 2 * m) / fh)));
  sWkZoom = z;
  sWkPanX = W / 2 - cs / 2 * z;
  sWkPanY = H / 2 - cs / 2 * z;
  applyWkTransform();
}

/**
 * Applies the current zoom/pan to the canvas element (CSS left/top + scale).
 */
function applyWkTransform() {
  const cv = document.getElementById('syn-cv');
  if (!cv) return;
  cv.style.left = sWkPanX + 'px';
  cv.style.top = sWkPanY + 'px';
  cv.style.transform = 'scale(' + sWkZoom + ')';
}

/**
 * Which shape is under wrapper point (wx,wy)? Returns its index (topmost first) or -1.
 * Approximation: a circle of the shape's average size around its current position.
 */
function wkHitTest(wx, wy, physSize, cssSize) {
  const canvasPt = wkWrapperToCanvas(wx, wy, physSize, cssSize);
  const cycCfg = {
      ...cycleDefault(),
      ...(sSt.cycle || {})
    },
    cycDur = cycDurSec(cycCfg),
    effT = (sPreviewPaused ? sPreviewFrozenT : gT) % cycDur;
  const positions = resolveShapePositions(sSt, effT, cycDur, physSize, physSize, physSize);
  // Iterate from the TOP shape (drawn last) downward so the visible one wins.
  for (let i = sSt.shapes.length - 1; i >= 0; i--) {
    const sh2 = sSt.shapes[i],
      p = positions[i] || positions[positions.length - 1];
    const xf = resolveShapeTransform(sh2, p, effT, cycDur, physSize);
    // Hit radius = mean of w and h (fractions of the canvas) x scale, at least 6 px. Ignores turbulence / exact outline.
    const rad = Math.max(6, ((sh2.w != null ? sh2.w : .15) + (sh2.h != null ? sh2.h : .15)) / 2 * physSize * xf.scale);
    if (Math.hypot(canvasPt.x - xf.cx, canvasPt.y - xf.cy) <= rad) return i;
  }
  return -1;
}

/**
 * Redraws the workspace canvas now (grey background + dU of the draft at the current/frozen time).
 */
function wkRedrawCanvas(physSize) {
  const cv = document.getElementById('syn-cv');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  dU(ctx, physSize, sPreviewPaused ? sPreviewFrozenT : gT, sSt, {});
  wkDrawFrame(ctx, physSize);
}

/**
 * Paints the precomp frame - 'the file' - BEHIND the shapes just drawn (destination-over): w x h, centred in the square
 * world canvas, in the board background colour. Nothing is painted outside it: the canvas stays transparent there, so
 * the only other surface is the viewport background (#wk-wrap, the pasteboard). Two surfaces, like graphic software.
 */
function wkDrawFrame(ctx, phys) {
  const pc = precompOf(sSt),
    ref = precompRef(pc),
    fw = phys * pc.w / ref,
    fh = phys * pc.h / ref;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = boardBgColor;
  ctx.fillRect((phys - fw) / 2, (phys - fh) / 2, fw, fh);
  ctx.restore();
}

/**
 * Draws the selection box + '<n> <type>' label of the selected shape, as HTML over the canvas.
 * Shown ONLY while the preview is paused; cleared during playback (by design).
 */
function wkUpdateOverlay(physSize, cssSize) {
  const ov = document.getElementById('wk-overlay');
  if (!ov) return;
  // Selection overlay exists only while paused: nothing is drawn over the animation while it plays.
  if (!sPreviewPaused || !sSt.shapes.length) {
    ov.innerHTML = '';
    return;
  }
  const si = Math.max(0, Math.min(sSelShapeIdx, sSt.shapes.length - 1));
  const sh2 = sSt.shapes[si];
  const cycCfg = {
      ...cycleDefault(),
      ...(sSt.cycle || {})
    },
    cycDur = cycDurSec(cycCfg),
    effT = sPreviewFrozenT % cycDur;
  const positions = resolveShapePositions(sSt, effT, cycDur, physSize, physSize, physSize);
  const p = positions[si] || positions[positions.length - 1];
  const xf = resolveShapeTransform(sh2, p, effT, cycDur, physSize);
  const rad = ((sh2.w != null ? sh2.w : .15) + (sh2.h != null ? sh2.h : .15)) / 2 * physSize * xf.scale;
  const c1 = wkCanvasToWrapper(xf.cx - rad, xf.cy - rad, physSize, cssSize),
    c2 = wkCanvasToWrapper(xf.cx + rad, xf.cy + rad, physSize, cssSize);
  const stLbl = (SHAPE_TYPES.find(st => st.id === sh2.shapeType) || SHAPE_TYPES[0]).label;
  ov.innerHTML = `<div style="position:absolute;left:${c1.x}px;top:${c1.y}px;width:${c2.x-c1.x}px;height:${c2.y-c1.y}px;border:1px solid #7ab4ff;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.4)"></div>
    <div style="position:absolute;left:${c1.x}px;top:${Math.max(0,c1.y-14)}px;font-size:calc(8px * var(--ts, 1));color:#7ab4ff;background:rgba(13,17,23,.75);padding:1px 4px;border-radius:2px;white-space:nowrap">${si+1} ${stLbl}</div>`;
}


