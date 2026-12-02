/* ════════════════════════════════════════════════════════════════════════════
 * 🟨 SECTION 9 — BOARD VIEW (zoom, output resolution)
 *
 * The board shows an 'output area' (#oa, outW x outH px) scaled by `zoom` with a CSS transform.
 * Everything placed on the board lives in OUTPUT pixel coordinates; toOut() converts a mouse
 * position into them. Changing the resolution resets the point layout (old coordinates become invalid).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * The output-area element (#oa). Re-queried each time because the board DOM is rebuilt by bPTs().
 */
function getOA() {
  return document.getElementById('oa');
}

/**
 * Output size {W,H} in px.
 */
function gWH() {
  return {
    W: outW,
    H: outH
  };
}

/**
 * Sets `zoom` so the whole output area fits inside the board with a 30 px margin.
 */
function computeFitZoom() {
  const pad = 30,
    bw = bEl.clientWidth - pad,
    bh = bEl.clientHeight - pad;
  zoom = Math.max(.05, Math.min(5, Math.min(bw / outW, bh / outH)));
}

/**
 * Applies `zoom` to #oa (CSS scale, centred) and updates the 'Fit' / '%' label in the top bar.
 */
function applyZoom() {
  const oa = getOA();
  if (!oa) return;
  oa.style.width = outW + 'px';
  oa.style.height = outH + 'px';
  oa.style.transform = 'translate(-50%,-50%) scale(' + zoom + ')';
  const zl = document.getElementById('z-val');
  if (zl) zl.textContent = zMode === 'fit' ? 'Fit' : Math.round(zoom * 100) + '%';
  if (typeof xfSync === 'function') xfSync();  // v44: handles keep their size on screen whatever the zoom
}

/**
 * Sets the zoom (clamped 5%..500%). mode 'fit' keeps auto-fitting on window resize, anything else = manual.
 */
function setZoom(z, mode) {
  zMode = mode || 'custom';
  zoom = Math.max(.05, Math.min(5, z));
  applyZoom();
}

/**
 * Moves to the next/previous preset in ZSTEPS (dir = +1 / -1).
 */
function stepZoom(dir) {
  const idx = ZSTEPS.reduce((bi, v, i) => Math.abs(v - zoom) < Math.abs(ZSTEPS[bi] - zoom) ? i : bi, 0);
  const ni = Math.max(0, Math.min(ZSTEPS.length - 1, idx + dir));
  setZoom(ZSTEPS[ni]);
}

/**
 * Client (mouse) coordinates -> output-area pixel coordinates, clamped to the output rectangle. Accounts for zoom.
 */
function toOut(cx, cy) {
  const oa = getOA();
  if (!oa) return {
    x: outW / 2,
    y: outH / 2
  };
  const r = oa.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(outW, (cx - r.left) / zoom)),
    y: Math.max(0, Math.min(outH, (cy - r.top) / zoom))
  };
}

/**
 * Reads the width/height/fps fields, clamps them (320x240 .. 7680x4320, 1..240 fps), updates the info labels
 * and resets the point layout to a grid (old pixel positions no longer make sense in the new space).
 */
function applyResolution() {
  const w = parseInt(document.getElementById('inp-ow').value) || 1920;
  const h = parseInt(document.getElementById('inp-oh').value) || 1080;
  const fps = parseInt(document.getElementById('inp-fps').value) || 25;
  outW = Math.max(320, Math.min(7680, w));
  outH = Math.max(240, Math.min(4320, h));
  outFPS = Math.max(1, Math.min(240, fps));
  document.getElementById('oi-dim').textContent = outW + 'x' + outH;
  document.getElementById('oi-fps').textContent = outFPS + ' ips';
  const ratio = Math.round(outW / outH * 10) / 10;
  const rs = ratio > 1.7 && ratio < 1.8 ? '16/9' : ratio > 1.3 && ratio < 1.4 ? '4/3' : ratio > 2.1 && ratio < 2.4 ? '21/9' : ratio.toFixed(2) + '/1';
  document.getElementById('out-res-info').textContent = outW + 'x' + outH + ' @ ' + outFPS + ' ips - ' + rs; /* Reset positions : les coordonnées output précédentes sont invalides dans le nouvel espace */
  pPos.length = 0;
  pTgt.length = 0;
  lRnd.length = 0;
  if (disp !== 'fig') disp = 'grid';
  if (zMode === 'fit') computeFitZoom();
  applyZoom();
  bPTs();
  updD();
}

