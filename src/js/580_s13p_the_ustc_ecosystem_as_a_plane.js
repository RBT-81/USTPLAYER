/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13p — THE USTc ECOSYSTEM AS A PLANE   (new in v105)
 * USTc is a kind of board: a plane of kind 'ustc' (« + plan USTc », or created by itself when a USTc is dropped / the
 * population is seeded). One such plane per tableau; it holds the ecosystem (the individuals live on its points). Like any
 * plane it has visibility, opacity, blend mode, outputs and an FX chain (plane, master, and FX on an individual's point).
 * Active, it is the live board (dedicated « mode board USTc »). Inactive, the ecosystem keeps living: its tick runs on the
 * plane's stored points (the board globals are swapped for the time of the tick, the individuals are drawn into detached
 * canvases), it is drawn like the other planes, and its individuals still avoid the signs of the other planes.
 * A tableau without a USTc plane pauses the ecosystem (nothing dies). An older project (USTc on an ordinary board) works as before.
 * ════════════════════════════════════════════════════════════════════════════ */
var UC_OFF = false, UC_LIVE = null;
var UC_PLANE_SEEN = false;   // once the ecosystem has lived on a USTc plane, a tableau without one pauses it (instead of the older behaviour)
function ucPlaneIdx() { const k = PL ? PL.list.findIndex(p => p.kind === 'ustc') : -1; if (k >= 0) UC_PLANE_SEEN = true; return k; }
/** Makes the USTc plane the active plane (created if needed). Returns true when the active plane changed. */
function ucPlaneEnsure() {
  if (!PL) return false;
  let k = ucPlaneIdx();
  if (k === PL.cur) return false;
  if (k < 0) {
    PL.list[PL.cur].st = plCapture();
    const st = plEmpty();
    st.nPT = 12; st.gC = 4; st.pTgt = projPts(gC2(12, outW, outH));
    PL.list.push(Object.assign(plMeta('USTc'), { kind: 'ustc', st }));
    k = PL.list.length - 1;
    PL.cur = k;
    const s = PL.list[k].st;
    PL.list[k].st = null;
    plApply(s);
    plUI();
    kbToast('Plan USTc créé (écosystème)');
    return true;
  }
  plSwitch(k);
  return true;
}
/** The dedicated USTc board mode follows the active plane when there is a USTc plane. */
let ucPlaneLast = null;
function ucPlaneMode() {
  const k = ucPlaneIdx();
  if (k < 0) return;
  const on = k === PL.cur;
  if (on === ucPlaneLast) return;
  ucPlaneLast = on;
  if (typeof ucDedie !== 'undefined' && ucDedie !== on) { ucDedie = on; ucMode(); const c = document.getElementById('uc-ded'); if (c) c.checked = on; }
  if (!on && ucWsvg) ucWsvg.innerHTML = '';
}
/** Obstacles from the other planes (the individuals avoid every USTp / USTa / USTi of the tableau). */
function ucOtherObst(w) {
  const k = ucPlaneIdx();
  if (k < 0 || !PL) return;
  PL.list.forEach((p, j) => {
    if (j === k) return;
    const live = j === PL.cur, A = live ? (UC_LIVE ? UC_LIVE.asgn : asgn) : (p.st && p.st.asgn) || {}, P = live ? (UC_LIVE ? UC_LIVE.pPos : pPos) : (p.st && p.st.pTgt) || [];
    for (const i in A) { const a = A[i], q = P[i]; if (a && a.type !== 'ustc' && q) w.obst.push({ x: q.x, y: q.y, r: BASE_SZ * ((a.params && a.params.size) || 100) / 100 * .42 }); }
  });
}
const _ucTick = ucTick;
ucTick = function(dt) {
  const k = ucPlaneIdx();
  if (k < 0) { if (UC_PLANE_SEEN) { if (typeof ucTiles === 'function') ucTiles(dt); return; } _ucTick(dt); return; }   // no USTc plane: paused (or as before, older projects)
  const P = PL.list[k], svF = mFx;
  if (typeof fxDev === 'function' && FXB) mFx = fxDev(fxList(P.fx), fxDev(fxList(FXM)));   // developed FX of the USTc plane
  try {
    if (k === PL.cur) { _ucTick(dt); return; }
    const st = P.st;
    if (!st) return;
    st.pTgt = st.pTgt || [];
    st.asgn = st.asgn || {};
    UC_LIVE = { asgn, pPos, pTgt, nPT };
    asgn = st.asgn; pPos = st.pTgt; pTgt = st.pTgt; nPT = st.nPT || st.pTgt.length;
    UC_OFF = true;
    try { _ucTick(dt); } finally { asgn = UC_LIVE.asgn; pPos = UC_LIVE.pPos; pTgt = UC_LIVE.pTgt; nPT = UC_LIVE.nPT; UC_OFF = false; UC_LIVE = null; }
  } finally { mFx = svF; }
};
const _ucPeuple = ucPeuple;
ucPeuple = function() { ucPlaneEnsure(); _ucPeuple(); };
document.getElementById('pl-add-uc').addEventListener('click', () => { if (ucPlaneIdx() >= 0) { plSwitch(ucPlaneIdx()); kbToast('Le plan USTc existe déjà'); } else ucPlaneEnsure(); });
const _plUI4 = plUI;
plUI = function() {
  _plUI4();
  ucPlaneMode();
  const b = document.getElementById('pl-add-uc');
  if (b) b.classList.toggle('dis', ucPlaneIdx() >= 0);
  document.querySelectorAll('.pl-row').forEach(r => { const p = PL.list[+r.dataset.k]; if (p && p.kind === 'ustc') { r.classList.add('uc'); const n = r.querySelector('.pl-nm'); if (n && !n.querySelector('.pl-uc')) n.insertAdjacentHTML('afterbegin', '<span class="pl-uc" title="Plan USTc : l\'écosystème">🧬</span> '); } });
};
plUI();

document.getElementById('ebtn-reset').addEventListener('click', () => boardClear(true));

