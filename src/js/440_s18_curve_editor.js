/* ════════════════════════════════════════════════════════════════════════════
 * 🟪 SECTION 18 — CURVE EDITOR (keyframe graph, docked in the Motion tab)
 *
 * A DAW-style graph that edits shape.motionParams.keyframes of the selected shape (ceCurTarget()).
 * It is embedded in the Motion tab (#ce-docked-host) under the 'Courbe' header — not a separate window.
 *
 * WHAT THE CURVE MEANS
 *   keyframe = { t, value, easeIn:{x,y}, easeOut:{x,y}, linked }   (t in seconds inside the cycle)
 *   The list is circular: the segment after the last keyframe returns to the first (the loop closes).
 *   battements       : value = scale pulse (scale = 1 + value)
 *   the 3 others     : value = amplitude ENVELOPE (0 = on the anchor, 1 = full motion)
 *
 * EASE HANDLES (easeIn / easeOut), stored NORMALISED:
 *   x : 0..1  how far the handle reaches toward the neighbouring keyframe (fraction of that segment)
 *   y : height measured from the NEIGHBOUR's value (0) to THIS point's value (1).  y = 1 => flat tangent.
 *       Allowed range is [-0.2, 1.2]: beyond it the bezier visibly wobbles.
 *   The side panel shows y in real VALUE units instead (ceNormToVal / ceValToNorm convert).
 *
 * GRAPH GEOMETRY (all in SVG px):
 *   x : CE_PAD_H + t/cycleDuration * GW      (GW = width of one cycle, capped at 8000 px)
 *       the CE_PAD_H (140 px) margins on both sides show the previous/next loop faintly
 *   y : value 0 sits on the baseline at CE_PAD_TOP + GH; positive goes up, negative goes down
 *       into CE_PAD_BOTTOM. GH = band height (ceGH, depends on vertical zoom).
 *   Y axis range = ceAmp(): at least +/-CE_AMP_MAX, grown to fit the biggest keyframe value.
 *
 * TWO RENDER PATHS (same idea as the panel): bCurveEdDOM() = full rebuild (structure changed),
 * curveEdRedraw() = light attribute update used WHILE DRAGGING (a rebuild would lose pointer capture).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Curve-editor layout constants (px): GH = height of the value band at zoom 1, PAD_TOP / PAD_BOTTOM = margins above / below it, AMP_MAX = minimum visible value range (+/-2), PAD_H = horizontal margin each side.
 */
const CE_GH = 220,
  CE_PAD_TOP = 130,
  CE_PAD_BOTTOM = 350,
  CE_AMP_MAX = 2,
  CE_PAD_H = 140;

/**
 * Current height of the value band: CE_GH x vertical zoom, clamped to 60..900 px.
 */
function ceGH() {
  return Math.max(60, Math.min(900, Math.round(CE_GH * sCurveZoomV)));
}
/**
 * Y-axis amplitude, cached. It is recomputed ONLY on a full rebuild (ceRecomputeAmp) and frozen during a drag —
 * otherwise the axis would rescale under the cursor while you drag a point (a feedback loop).
 */
let sCeAmpCache = CE_AMP_MAX;

/**
 * The object whose curve is being edited: the selected shape.
 */
function ceCurTarget() {
  const si = Math.max(0, Math.min(sSelShapeIdx, sSt.shapes.length - 1));
  return sSt.shapes[si];
}

/**
 * Axis amplitude = max(CE_AMP_MAX, 1.2 x the largest |value| among the keyframes). Stores it in the cache.
 */
function ceRecomputeAmp() {
  const kfs = (ceCurTarget().motionParams && ceCurTarget().motionParams.keyframes) || [];
  const maxV = kfs.reduce((mx, k) => Math.max(mx, Math.abs(k.value || 0)), 0);
  sCeAmpCache = Math.max(CE_AMP_MAX, maxV * 1.2);
  return sCeAmpCache;
}

/**
 * Current Y-axis amplitude (from the cache).
 */
function ceAmp() {
  return sCeAmpCache;
}

/**
 * Gathers everything the graph needs: the target's keyframes (created with defaults if missing), cycle length cd,
 * active keyframe, etc.
 * `m` is ALWAYS the 'battements' motion on purpose: battements.apply() returns scale = 1 + curveValue, so
 * sampling it gives the raw curve for ANY motion (they all store the curve in motionParams.keyframes).
 */
function curveEdGeom() {
  const tgt = ceCurTarget();
  const m = MOTIONS.find(x => x.id === 'battements');
  const mpz = {
    ...(tgt.motionParams || {})
  };
  const cyc = {
    ...cycleDefault(),
    ...(sSt.cycle || {})
  };
  const cd = cycDurSec(cyc);
  if (!tgt.motionParams) tgt.motionParams = {};
  if (!tgt.motionParams.keyframes || !tgt.motionParams.keyframes.length) tgt.motionParams.keyframes = ensureKeyframes(tgt.motionParams, cd, defaultKfPeak(tgt.motionId));
  const keyframes = tgt.motionParams.keyframes;
  mpz.keyframes = keyframes;
  const n = keyframes.length;
  const activeK = Math.max(0, Math.min(sSelBeatIdx, n - 1));
  sSelBeatIdx = activeK;
  return {
    m,
    mpz,
    cyc,
    cd,
    beatsN: n,
    keyframes,
    activeK,
    activePt: keyframes[activeK]
  };
}

/**
 * Expands the curve section: widens the panel to at least 560 px and picks a zoom that fits one whole cycle.
 */
function oCurveEd() {
  const {
    cd
  } = curveEdGeom();
  sCurveSel = new Set([sSelBeatIdx]);
  sCurveEdOpen = true;
  sCollapsed.courbe = false;
  const boardW = bEl.clientWidth || 900;
  sPanelW = Math.min(Math.max(560, sPanelW || 0), Math.max(300, boardW - 16));
  const availW = Math.max(160, sPanelW - 214);
  sCurveZoomPxPerSec = Math.max(30, Math.min(400, Math.round(availW / cd)));
  bSyn();
}

/**
 * Collapses the curve section.
 */
function cCurveEd() {
  sCurveEdOpen = false;
  sCollapsed.courbe = true;
  bSyn();
}

/**
 * X (SVG px) of a keyframe.
 */
function kfPixelX(kf, cd, GW) {
  return CE_PAD_H + (kf.t / cd) * GW;
}

/**
 * SVG x -> time in seconds (inverse of kfPixelX; may be negative/over cd inside the margins).
 */
function ceXToTime(px, cd, GW) {
  return ((px - CE_PAD_H) / GW) * cd;
}

/**
 * Seconds per main grid unit. BPM mode: one beat-unit of the time signature. Time mode: 0.5 / 1 / 2 s depending
 * on the cycle length.
 */
function ceGridUnitSec() {
  if (sBezGridMode === 'bpm') return (60 / (bpm || 120)) * (4 / sTimeSigDenom);
  const cd = cycDurSec({
    ...cycleDefault(),
    ...(sSt.cycle || {})
  });
  return cd > 16 ? 2 : (cd > 4 ? 1 : .5);
}

/**
 * Snaps a time to the grid (divided by the subdivision) when 'Snap grille' is on.
 */
function ceSnapTime(t) {
  if (!sCurveSnap) return t;
  const u = ceGridUnitSec() / Math.max(1, sBezGridSub);
  return Math.round(t / u) * u;
}

/**
 * Previous / next keyframe of idx — circular (the neighbour of the first point is the last one).
 */
function kfNeighbors(keyframes, idx) {
  const n = keyframes.length;
  const prevIdx = (idx - 1 + n) % n,
    nextIdx = (idx + 1) % n;
  return {
    prevIdx,
    nextIdx,
    prevKf: keyframes[prevIdx],
    nextKf: keyframes[nextIdx]
  };
}

/**
 * Pixel geometry needed to place the ease handles of keyframe idx: its x, and halfIn / halfOut = pixel distance
 * to the previous / next keyframe (the wrap-around neighbour is shifted by one cycle length).
 */
function kfGeomFor(keyframes, idx, cd, GW) {
  const n = keyframes.length,
    kf = keyframes[idx];
  const {
    prevIdx,
    nextIdx,
    prevKf,
    nextKf
  } = kfNeighbors(keyframes, idx);
  const kfX = kfPixelX(kf, cd, GW);
  let tPrev = prevKf.t,
    tNext = nextKf.t;
  if (n > 1) {
    if (prevIdx > idx) tPrev = prevKf.t - cd;
    if (nextIdx < idx) tNext = nextKf.t + cd;
  }
  const halfIn = n > 1 ? Math.max(1, ((kf.t - tPrev) / cd) * GW) : 40;
  const halfOut = n > 1 ? Math.max(1, ((tNext - kf.t) / cd) * GW) : 40;
  return {
    kfX,
    halfIn,
    halfOut,
    prevKf,
    nextKf,
    prevIdx,
    nextIdx
  };
}

/**
 * Normalised handle y -> value units shown in the side panel: (1 - y) x delta, delta = value distance to the neighbour.
 */
function ceNormToVal(normY, delta) {
  return (1 - normY) * delta;
}

/**
 * Inverse of ceNormToVal (a zero delta means a flat handle: y = 1).
 */
function ceValToNorm(dispY, delta) {
  return Math.abs(delta) < 1e-6 ? 1 : 1 - dispY / delta;
}

/**
 * min/max attributes for the side panel's Y fields, derived from the allowed handle range [-0.2, 1.2].
 */
function ceYRangeAttrs(delta) {
  const a = ceNormToVal(1.2, delta),
    b = ceNormToVal(-.2, delta),
    lo = Math.min(a, b),
    hi = Math.max(a, b);
  return `min="${lo.toFixed(2)}" max="${hi.toFixed(2)}"`;
}

/**
 * Label 'Y (lo->hi)' showing the allowed range of that field.
 */
function ceYLabel(delta) {
  const a = ceNormToVal(1.2, delta),
    b = ceNormToVal(-.2, delta),
    lo = Math.min(a, b),
    hi = Math.max(a, b);
  return `<span>Y <span style="color:rgba(255,255,255,.45);font-size:calc(8px * var(--ts, 1))">(${lo.toFixed(1)}&#8594;${hi.toFixed(1)})</span></span>`;
}

/**
 * HTML of the numeric side panel for the active keyframe: Valeur, Temps, then In (X, Y), the link toggle and Out (X, Y).
 * Editing here and dragging in the graph write the same data, so both stay in sync.
 */
function ceSidePanelHtml(activeK, beatsN, pt, keyframes, cd) {
  const val = pt.value || 0;
  const selCount = sCurveSel.size;
  const {
    prevKf,
    nextKf
  } = kfNeighbors(keyframes, activeK);
  const dIn = val - (prevKf.value || 0),
    dOut = (nextKf.value || 0) - val;
  const hIn = pt.easeIn,
    hOut = pt.easeOut;
  return `<div class="step-label">Point ${activeK+1} / ${beatsN}${selCount>1?` (${selCount} selectionnes)`:''}</div>
  <div class="ce-row">Valeur<input type="number" class="ce-num" id="ce-amp-num" step=".01" value="${val.toFixed(2)}"></div>
  <div class="ce-row">Temps (s)<input type="number" class="ce-num" id="ce-posx-num" min="0" max="${cd.toFixed(2)}" step=".01" value="${pt.t.toFixed(2)}"></div>
  <div class="step-label" style="margin-top:4px">In (tangente au point)</div>
  <div class="ce-row">X<input type="number" class="ce-num" id="ce-in-x" min="0" max="1" step=".01" value="${hIn.x.toFixed(2)}"></div>
  <div class="ce-row">${ceYLabel(dIn)}<input type="number" class="ce-num" id="ce-in-y" ${ceYRangeAttrs(dIn)} step=".01" value="${ceNormToVal(hIn.y,dIn).toFixed(2)}"></div>
  <div class="flex-row" style="justify-content:center;margin:2px 0"><div class="link-btn ${pt.linked?'on':''}" id="ce-link" title="${pt.linked?'Tangente liee (actif)':'Tangente liee'}">&#128279;</div></div>
  <div class="step-label">Out</div>
  <div class="ce-row">X<input type="number" class="ce-num" id="ce-out-x" min="0" max="1" step=".01" value="${hOut.x.toFixed(2)}"></div>
  <div class="ce-row">${ceYLabel(dOut)}<input type="number" class="ce-num" id="ce-out-y" ${ceYRangeAttrs(dOut)} step=".01" value="${ceNormToVal(hOut.y,dOut).toFixed(2)}"></div>`;
}

/**
 * Curve value -> SVG y.
 */
function ceValToY(val, GH) {
  return CE_PAD_TOP + GH - (val / ceAmp()) * GH;
}

/**
 * SVG y -> curve value (inverse of ceValToY).
 */
function ceYToVal(y, GH) {
  return ceAmp() * (1 - (y - CE_PAD_TOP) / GH);
}

/**
 * SVG position of the 'in' or 'out' ease handle of keyframe idx:
 *   x = kfX -/+ handle.x * (pixel distance to the neighbour)
 *   y = neighbourY + handle.y * (kfY - neighbourY)      (so y = 1 sits at the point's own height = flat tangent)
 */
function ceHandlePx(keyframes, idx, cd, GW, GH, side) {
  const kf = keyframes[idx];
  const {
    kfX,
    halfIn,
    halfOut,
    prevKf,
    nextKf
  } = kfGeomFor(keyframes, idx, cd, GW);
  const kfY = ceValToY(kf.value || 0, GH);
  if (side === 'in') {
    const h = kf.easeIn,
      hx = Math.min(1, h.x),
      hy = Math.max(-.2, Math.min(1.2, h.y));
    const refY = ceValToY(prevKf.value || 0, GH);
    return {
      x: kfX - hx * halfIn,
      y: refY + hy * (kfY - refY)
    };
  } else {
    const h = kf.easeOut,
      hx = Math.min(1, h.x),
      hy = Math.max(-.2, Math.min(1.2, h.y));
    const refY = ceValToY(nextKf.value || 0, GH);
    return {
      x: kfX + hx * halfOut,
      y: refY + hy * (kfY - refY)
    };
  }
}

/**
 * Samples the curve (every ~2 px, 120..3000 samples) into three SVG path strings: left margin, core (the real cycle)
 * and right margin. The margins are drawn faint to show the loop continuing.
 */
function ceBuildPaths(m, mpz, cd, GW, GWT, GH) {
  const NSAMP = Math.min(3000, Math.max(120, Math.round(GWT / 2)));
  let left = '',
    core = '',
    right = '';
  for (let i = 0; i <= NSAMP; i++) {
    const px = (i / NSAMP) * GWT,
      tt = ceXToTime(px, cd, GW),
      sc = m.apply(tt, mpz, cd).scale;
    const ny = CE_PAD_TOP + GH - ((sc - 1) / ceAmp()) * GH;
    const seg = px < CE_PAD_H ? 'left' : (px > CE_PAD_H + GW ? 'right' : 'core');
    const pt = (seg === 'left' && left === '' || seg === 'core' && core === '' || seg === 'right' && right === '' ? 'M' : 'L') + px.toFixed(2) + ',' + ny.toFixed(2) + ' ';
    if (seg === 'left') left += pt;
    else if (seg === 'core') core += pt;
    else right += pt;
  }
  return {
    left,
    core,
    right
  };
}


