/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13h — REMOVE ANCHOR POINTS   (new in v91)
 * « Retirer le point » (point menu): the anchor point itself disappears (not only its sign). The following points take the
 * freed numbers: assignments, positions, replacement rules, waiting swaps, trajet B anchors, selection follow. The others
 * keep their places, except on a figure, which spreads the remaining points again.
 * ════════════════════════════════════════════════════════════════════════════ */
function ptRemove(T) {
  T = [...new Set(T)].filter(i => i >= 0 && i < nPT).sort((a, b) => a - b);
  if (!T.length) return;
  if (T.length >= nPT) { kbToast('Il faut garder au moins un point'); return; }
  const gone = new Set(T), map = {};
  let n = 0;
  for (let i = 0; i < nPT; i++) if (!gone.has(i)) map[i] = n++;
  T.forEach(i => { const a = asgn[i]; if (a && a.type === 'ustc') ucKill(i); });
  if (typeof xfOn !== 'undefined' && xfOn) xfOff();
  mvArm = null;
  const remap = o => { const r = {}; Object.keys(o).forEach(k => { if (map[k] != null) r[map[k]] = o[k]; }); return r; };
  const na = remap(asgn);
  Object.values(na).forEach(a => {
    if (a && Number.isInteger(a.trjB)) { if (map[a.trjB] != null) a.trjB = map[a.trjB]; else delete a.trjB; }
  });
  asgn = na;
  RP.cfg = remap(RP.cfg);
  RP.pend = remap(RP.pend);
  const keepArr = arr => arr.filter((_, i) => i >= nPT || !gone.has(i)).slice(0, n);
  pPos = keepArr(pPos);
  pTgt = keepArr(pTgt);
  if (lRnd.length === nPT) lRnd = keepArr(lRnd);
  mSel = new Set([...mSel].filter(i => map[i] != null).map(i => map[i]));
  sPT = sPT != null && map[sPT] != null ? map[sPT] : null;
  nPT = n;
  document.getElementById('nv').textContent = nPT;
  getOA().querySelectorAll('.rp-pend').forEach(el => el.remove());
  if (disp === 'fig') figApply();
  boardRefresh();
  kbToast(T.length > 1 ? T.length + ' points retirés' : 'Point ' + (T[0] + 1) + ' retiré');
}



// Top-bar zoom: - / + step through ZSTEPS, 'Fit' re-enables auto-fit, 1:1 = 100%.
document.getElementById('z-out').addEventListener('click', () => stepZoom(-1));
document.getElementById('z-in').addEventListener('click', () => stepZoom(1));
document.getElementById('z-fit').addEventListener('click', () => {
  zMode = 'fit';
  computeFitZoom();
  applyZoom();
});
document.getElementById('z-100').addEventListener('click', () => setZoom(1));
document.getElementById('z-val').addEventListener('click', () => {
  zMode = 'fit';
  computeFitZoom();
  applyZoom();
});
// Output resolution fields: applied by the button, Enter, or on change.
document.getElementById('btn-res-apply').addEventListener('click', applyResolution);
['inp-ow', 'inp-oh', 'inp-fps'].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') applyResolution();
  });
  el.addEventListener('change', applyResolution);
});
// Edit-bar tool buttons: they only move the highlight for now (no behaviour attached yet).
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', function() {
  document.querySelectorAll('[data-tool]').forEach(x => x.classList.remove('active'));
  this.classList.add('active');
}));
// Catalogue tabs: USTp / USTa / USTi (shows the matching pane).
['proc', 'anim', 'dl', 'u2', 'ustc'].forEach(t => {
  document.getElementById('ctb-' + t).addEventListener('click', function() {
    if (t === 'u2' || t === 'dl') bUSTi();
    ['proc', 'anim', 'dl', 'u2', 'ustc'].forEach(x => {
      document.getElementById('ctb-' + x).classList.toggle('on', x === t);
      document.getElementById('pane-' + x).classList.toggle('on', x === t);
    });
    if (t === 'ustc') bUstc();  // v49
  });
});
// Board background colour (screen only — see the known issues in the OUTPUT section).
document.getElementById('bg-color').addEventListener('input', function() {
  getOA().style.background = this.value;
  boardBgColor = this.value;  // v43: the editors' work surfaces follow the board background
  document.documentElement.style.setProperty('--board-bg', this.value);
  document.getElementById('bg-sw').style.background = this.value;
});
document.getElementById('ebtn-fit').addEventListener('click', () => {
  zMode = 'fit';
  computeFitZoom();
  applyZoom();
});
document.getElementById('ebtn-100').addEventListener('click', () => setZoom(1));
// Point count - / +  (1..20). Removing points also drops their assignments.
document.getElementById('pt-minus').addEventListener('click', () => {
  nPT = Math.max(1, nPT - 1);
  document.getElementById('nv').textContent = nPT;
  Object.keys(asgn).filter(k => +k >= nPT).forEach(k => delete asgn[k]);
  bPTs();
  bProc();
  uC();
});
document.getElementById('pt-plus').addEventListener('click', () => {
  nPT = Math.min(NPT_MAX, nPT + 1);
  document.getElementById('nv').textContent = nPT;
  bPTs();
  bProc();
  uC();
});
// Layout buttons (grid / random / save preset), columns slider and glide-speed slider.
document.getElementById('btn-save').addEventListener('click', svPre);
document.getElementById('sl-cols').addEventListener('input', function() {
  gC = +this.value;
  document.getElementById('ev-cols').textContent = this.value;
  if (disp === 'grid') aGrid();
});
document.getElementById('sl-v').addEventListener('input', function() {
  vS = +this.value;
  document.getElementById('ev-v').textContent = this.value;
});
// Master FX sliders: they write into mFx, which the main loop passes to every board canvas.
document.getElementById('sl-mvib').addEventListener('input', function() {
  mFx.vib = +this.value;
  document.getElementById('ev-mvib').textContent = this.value;
});
document.getElementById('sl-mpart').addEventListener('input', function() {
  mFx.particles = +this.value;
  document.getElementById('ev-mpart').textContent = this.value;
});
document.getElementById('sl-mdef').addEventListener('input', function() {
  mFx.deform = +this.value;
  document.getElementById('ev-mdef').textContent = this.value;
});
document.getElementById('sl-psize').addEventListener('input', function() {
  mFx.pSize = +this.value;
  document.getElementById('ev-psize').textContent = (+this.value).toFixed(1);
});
document.getElementById('sl-pspread').addEventListener('input', function() {
  mFx.pSpread = +this.value;
  document.getElementById('ev-pspread').textContent = (+this.value).toFixed(1);
});
document.getElementById('pcolor').addEventListener('input', function() {
  mFx.pColor = this.value;
  document.getElementById('psw').style.background = this.value;
});

/**
 * Applies fn to the assignment of every selected point (or the primary one) and rebuilds the board.
 * Used by the size / rotation / opacity / colour controls of the 'UST sel.' column.
 */
function appToSel(fn) {
  const ts = mSel.size > 0 ? [...mSel] : (sPT !== null ? [sPT] : []);
  ts.forEach(i => {
    if (asgn[i]) fn(asgn[i]);
  });
  bPTs();
}
// 'UST sel.' column: size / rotation / opacity / colour of the selected point(s) (see appToSel).
document.getElementById('sl-sz').addEventListener('input', function() {
  const v = +this.value;
  document.getElementById('ev-sz').textContent = v + '%';
  appToSel(a => a.params.size = v);
});
document.getElementById('sl-rt').addEventListener('input', function() {
  const v = +this.value;
  document.getElementById('ev-rt').textContent = v + 'deg';
  appToSel(a => a.params.rot = v);
});
document.getElementById('sl-op').addEventListener('input', function() {
  const v = +this.value;
  document.getElementById('ev-op').textContent = v + '%';
  appToSel(a => a.params.opa = v);
});
document.getElementById('ucolor').addEventListener('input', function() {
  const v = this.value;
  document.getElementById('usw').style.background = v;
  appToSel(a => a.color = v);
});
document.getElementById('ucolor-reset').addEventListener('click', () => {
  document.getElementById('ucolor').value = '#ffffff';
  document.getElementById('usw').style.background = '#ffffff';
  appToSel(a => a.color = null);
});
// Output panel buttons.
document.getElementById('btn-snap').addEventListener('click', tkSnap);
document.getElementById('btn-snap-dl').addEventListener('click', dlSnap);
document.getElementById('ext-btn').addEventListener('click', togEW);
// Syphon / Spout toggles: visual only for now (they need Electron and are not connected to anything).
document.getElementById('tog-syphon').addEventListener('click', function() {
  this.classList.toggle('on');
});
document.getElementById('tog-spout').addEventListener('click', function() {
  this.classList.toggle('on');
});
// 'Sends' list (adds an address on click or Enter).
document.getElementById('send-add-btn').addEventListener('click', addS);
document.getElementById('send-inp').addEventListener('keydown', e => {
  if (e.key === 'Enter') addS();
});
// On window resize: refit the zoom, re-layout the points, rebuild the editor panel if it is open.
window.addEventListener('resize', () => {
  if (zMode === 'fit') {
    computeFitZoom();
    applyZoom();
  }
  if (disp === 'grid') aGrid();
  else bPTs();
  if (sO) bSyn();
  if (animEdOpen) aeFitCanvas();
});
// START-UP: build the three catalogues + the preset buttons, show the initial labels,
// then (after 80 ms, once the layout exists) fit the board to the window and draw the points.
bProc();
bAnim();
bUSTi();
bPUI();
document.getElementById('nv').textContent = nPT;
document.getElementById('ev-cols').textContent = gC;
setTimeout(() => {
  computeFitZoom();
  applyZoom();
  bPTs();
}, 80);
