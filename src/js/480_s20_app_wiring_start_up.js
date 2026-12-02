/* ════════════════════════════════════════════════════════════════════════════
 * ⬜ SECTION 20 — APP WIRING & START-UP
 *
 * Panel toggles (catalogue / output / bottom edit bar), top-bar controls, bottom-panel sliders, window resize,
 * and the start-up sequence at the very end of the file.
 * Handlers here are attached ONCE at load to elements of the static HTML. Elements that are rebuilt later
 * (the USTp editor, the curve editor, the catalogue tiles) attach their own handlers when they are built.
 * ════════════════════════════════════════════════════════════════════════════ */

const catEl = document.getElementById('cat'),
  outEl = document.getElementById('out-panel'),
  botEl = document.getElementById('bot');

/**
 * Show/hide the catalogue panel; after the slide animation (210 ms) refit the zoom and rebuild what depends on the board size.
 */
function tCat() {
  cO = !cO;
  catEl.classList.toggle('hidden', !cO);
  winSync();
  document.getElementById('btn-cat').classList.toggle('on', cO);
  document.getElementById('tca').textContent = cO ? '>' : '<';
  setTimeout(() => {
    if (zMode === 'fit') computeFitZoom();
    applyZoom();
    bPTs();
    if (sO) bSyn();
    if (animEdOpen) aeFitCanvas();
  }, 210);
}

/**
 * Show/hide the output panel (same follow-up as tCat).
 */
function tOut() {
  oO = !oO;
  outEl.classList.toggle('hidden', !oO);
  winSync();
  document.getElementById('btn-out').classList.toggle('on', oO);
  document.getElementById('toa').textContent = oO ? '<' : '>';
  setTimeout(() => {
    if (zMode === 'fit') computeFitZoom();
    applyZoom();
    if (sO) bSyn();
    if (animEdOpen) aeFitCanvas();
  }, 210);
}

/**
 * Open/close the bottom edit bar (same follow-up as tCat).
 */
function tBot() {
  bO = !bO;
  botEl.className = 'bot ' + (bO ? 'open' : 'closed');
  winSync();
  document.getElementById('btn-bot').classList.toggle('on', bO);
  document.getElementById('tba').textContent = bO ? 'v' : '^';
  setTimeout(() => {
    if (zMode === 'fit') computeFitZoom();
    applyZoom();
    if (sO) bSyn();
    if (animEdOpen) aeFitCanvas();
  }, 210);
}
// Panel toggles: top-bar buttons and the small edge tabs do the same thing.
document.getElementById('btn-cat').addEventListener('click', tCat);
document.getElementById('btn-out').addEventListener('click', tOut);
document.getElementById('btn-bot').addEventListener('click', tBot);
document.getElementById('tab-cat').addEventListener('click', tCat);
document.getElementById('tab-out').addEventListener('click', tOut);
document.getElementById('tab-bot').addEventListener('click', tBot);

