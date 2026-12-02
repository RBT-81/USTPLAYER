/* ════════════════════════════════════════════════════════════════════════════
 * 🟨 SECTION 11 — BOARD OVERLAY + TEMPO / CLOCK UI
 *
 * shM()      : shows the point markers ('meta layer') for 2 s after the mouse moves over the board.
 * Tempo UI  : BPM field (display unit switchable BPM / FPS / ms), tap tempo, time signature.
 * Internally bpm is ALWAYS beats-per-minute; tU only changes how it is displayed/typed.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Show the board's point markers; they hide again 2 s after the last mouse move (or when the mouse leaves).
 */
function shM() {
  clearTimeout(mTmr);
  if (!mVis) {
    mVis = true;
    mEl.classList.add('vis');
  }
  mTmr = setTimeout(() => {
    mVis = false;
    mEl.classList.remove('vis');
  }, 2000);
}
// Show markers while the mouse moves over the board; hide immediately when it leaves.
bEl.addEventListener('mousemove', shM);
bEl.addEventListener('mouseleave', () => {
  clearTimeout(mTmr);
  mVis = false;
  mEl.classList.remove('vis');
});

/**
 * Set the tempo (clamped 20..300 BPM) and refresh the BPM field. Also what `Clock.bpm = x` calls.
 */
function sBPM(v) {
  bpm = Math.max(20, Math.min(300, v || 120));
  uTD();
  { const w2 = typeof u2Win === 'function' && u2Win(); if (w2) try { w2.USTP2.tempo(bpm); } catch (e) {} }
}

/**
 * Update the Tempo Display: shows bpm in the unit chosen by tU (BPM, FPS = bpm/60, or ms per beat).
 */
function uTD() {
  const i = document.getElementById('bpm-inp');
  if (tU === 'bpm') i.value = bpm;
  else if (tU === 'fps') i.value = (bpm / 60).toFixed(2);
  else i.value = Math.round(60000 / bpm);
  scrubRefresh(i);
}
// TAP TEMPO: average the intervals between the last 8 taps -> BPM.
document.getElementById('tap-btn').addEventListener('click', () => {
  const now = Date.now();
  tapTms.push(now);
  if (tapTms.length > 8) tapTms.shift();
  if (tapTms.length > 1) {
    const d = tapTms.slice(1).map((t, i) => t - tapTms[i]);
    sBPM(Math.round(60000 / (d.reduce((a, b) => a + b) / d.length)));
  }
  document.getElementById('tap-btn').classList.add('flash');
  setTimeout(() => document.getElementById('tap-btn').classList.remove('flash'), 120);
});
// BPM field: interpret the typed number in the current display unit (BPM / FPS / ms) and convert to BPM.
document.getElementById('bpm-inp').addEventListener('change', function() {
  const v = parseFloat(this.value) || 120;
  if (tU === 'bpm') sBPM(v);
  else if (tU === 'fps') sBPM(v * 60);
  else sBPM(60000 / v);
});
// Time signature fields: only used to draw the curve editor's BPM grid (beats per bar / beat unit).
document.getElementById('timesig-num').addEventListener('change', function() {
  sTimeSigNum = Math.max(1, Math.min(32, Math.round(+this.value) || 4));
  if (sCurveEdOpen) bCurveEdDOM();
});
document.getElementById('timesig-denom').addEventListener('change', function() {
  sTimeSigDenom = Math.max(1, Math.min(32, Math.round(+this.value) || 4));
  if (sCurveEdOpen) bCurveEdDOM();
});
// Unit switch (BPM | FPS | ms): purely a display choice, see uTD().
['bpm', 'fps', 'ms'].forEach(u => document.getElementById('tu-' + u).addEventListener('click', function() {
  tU = u;
  ['bpm', 'fps', 'ms'].forEach(x => document.getElementById('tu-' + x).classList.toggle('on', x === u));
  uTD();
}));
document.getElementById('msync').addEventListener('click', function() {
  this.classList.toggle('on');
});

