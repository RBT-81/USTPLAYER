/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13i — AUTO POINT MODE   (new in v94)
 * « Auto » : a sign dropped on the board OUTSIDE every point (from the catalogue, or moved from a point) creates a new anchor
 * point there and goes on it. The layout becomes free (disp = 'custom': no grid / figure re-layout; choosing a layout again
 * re-lays every point). Switch: Edit panel (Disposition) and the board's right-click menu; remembered in the browser.
 * USTc keep their own behaviour (an individual dropped off a point roams the board).
 * ════════════════════════════════════════════════════════════════════════════ */
var AUTO_PT = false;
try { AUTO_PT = localStorage.getItem('ustplayer.autopt') === '1'; } catch (e) {}
function autoPtSet(on) {
  AUTO_PT = !!on;
  try { localStorage.setItem('ustplayer.autopt', AUTO_PT ? '1' : '0'); } catch (e) {}
  const c = document.getElementById('auto-pt');
  if (c) c.checked = AUTO_PT;
  kbToast(AUTO_PT ? 'Auto : glisser un signe hors d\'un point crée un point' : 'Auto désactivé');
}
/** Is the screen position (x, y) on the output area of the board? */
function autoPtOver(x, y) {
  const oa = getOA();
  if (!oa || stageTab !== 'board') return false;
  const r = oa.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}
/** Creates a point at the screen position (x, y); returns its index (null when impossible). */
function autoPtAt(x, y) {
  if (!autoPtOver(x, y)) return null;
  if (nPT >= NPT_MAX) { kbToast('Nombre maximal de points atteint (' + NPT_MAX + ')'); return null; }
  const q = toOut(x, y), i = nPT;
  nPT++;
  document.getElementById('nv').textContent = nPT;
  pPos[i] = { x: q.x, y: q.y };
  pTgt[i] = { x: q.x, y: q.y };
  if (disp !== 'custom') { disp = 'custom'; FIG_ANIM = null; updD(); }
  return i;
}
document.getElementById('auto-pt').checked = AUTO_PT;
document.getElementById('auto-pt').addEventListener('change', function() { autoPtSet(this.checked); });
// while dragging in auto mode, the ghost shows « + point » when it is over the board but not over a point
const _onMD = onMD;
onMD = function(e) {
  _onMD(e);
  const nw = AUTO_PT && dI && dI.type !== 'ustc' && dPTi === null && autoPtOver(e.clientX, e.clientY);
  gh.classList.toggle('auto-new', !!nw);
};
/* v94 — « Grille » toggle of the Vue group: the lattice of the grid layout drawn on the board (metadata, never in the output) */
var GRID_META = true;
try { GRID_META = localStorage.getItem('ustplayer.gridmeta') !== '0'; } catch (e) {}
function gridMetaSet(on) {
  GRID_META = !!on;
  try { localStorage.setItem('ustplayer.gridmeta', GRID_META ? '1' : '0'); } catch (e) {}
  const b = document.getElementById('vue-grille');
  if (b) b.classList.toggle('on', GRID_META);
  figMetaDraw(true);
}
/** Path of the grid lattice: a line through every row and every column of points (as laid out by Grille / Cols). */
function gridMetaD() {
  const n = nPT, c = Math.max(1, Math.min(gC, n)), r = Math.ceil(n / c), px = outW / (c + 1), py = outH / (r + 1);
  let d = '';
  for (let k = 0; k < r; k++) {
    const cnt = Math.min(c, n - k * c), y = (k + 1) * py;
    if (cnt > 1) d += 'M' + px.toFixed(1) + ' ' + y.toFixed(1) + 'L' + (cnt * px).toFixed(1) + ' ' + y.toFixed(1);
  }
  for (let j = 0; j < c; j++) {
    const rows = Math.floor((n - 1 - j) / c) + 1, x = (j + 1) * px;
    if (rows > 1) d += 'M' + x.toFixed(1) + ' ' + py.toFixed(1) + 'L' + x.toFixed(1) + ' ' + (rows * py).toFixed(1);
  }
  // cell frame around the whole lattice
  d += 'M' + (px / 2).toFixed(1) + ' ' + (py / 2).toFixed(1) + 'H' + ((c + .5) * px).toFixed(1) + 'V' + ((r + .5) * py).toFixed(1) + 'H' + (px / 2).toFixed(1) + 'Z';
  return d;
}
document.getElementById('vue-grille').addEventListener('click', () => gridMetaSet(!GRID_META));
document.getElementById('vue-grille').classList.toggle('on', GRID_META);

