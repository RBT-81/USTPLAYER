/* ════════════════════════════════════════════════════════════════════════════
 * 🟨 SECTION 13d — PRECOMP CONTROLS (USTp editor)   (new in v43)
 *
 * The editor's workspace is the USTp's PRECOMPOSITION: a frame of w x h output px (at size 100%) stored on the
 * instance (precomp). The workspace canvas stays a SQUARE 'world' of side ref = max(w, h) — so all the editor's
 * coordinate code is unchanged — and wkDrawFrame() paints the frame in the board background colour inside it, the
 * unused part in a slightly lighter grey. On the board the item's box is the frame (selection frame, size, outputs).
 * Controls (row #pc-row, caught here by delegation because bSyn() rebuilds the panel): the two numbers set w and h
 * live; '= Board' snaps the frame to the OUTPUT resolution (outW x outH) in one click; 'Carre' returns to 180 x 180.
 * ════════════════════════════════════════════════════════════════════════════ */

/** Sets the draft's precomp (clamped 16..7680 px each side). */
function pcSet(w, h) {
  sSt.precomp = {
    w: Math.max(16, Math.min(7680, Math.round(w))),
    h: Math.max(16, Math.min(7680, Math.round(h)))
  };
}

/** Redraws the workspace and its selection overlay after the frame changed (no panel rebuild). */
function pcRefresh() {
  const cv = document.getElementById('syn-cv');
  if (!cv) return;
  if (sWkAuto) wkFitView();
  wkRedrawCanvas(cv.width);
  wkUpdateOverlay(cv.width, parseFloat(cv.style.width) || cv.width);
}

document.addEventListener('input', function(e) {
  const t = e.target;
  if (!t || (t.id !== 'pc-w' && t.id !== 'pc-h')) return;
  const pc = precompOf(sSt);
  if (t.id === 'pc-w') pcSet(+t.value || pc.w, pc.h);
  else pcSet(pc.w, +t.value || pc.h);
  pcRefresh();
});
document.addEventListener('click', function(e) {
  const b = e.target.closest && e.target.closest('#pc-board, #pc-sq');
  if (!b) return;
  if (b.id === 'pc-board') pcSet(outW, outH);
  else pcSet(BASE_SZ, BASE_SZ);
  bSyn();
});

