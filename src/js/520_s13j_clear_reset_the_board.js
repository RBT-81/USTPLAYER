/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13j — CLEAR / RESET THE BOARD   (new in v96)
 * « Vider » : every sign leaves the board (points kept), the USTc population too, waiting swaps cancelled.
 * « Réinitialiser » : the same, plus the points back to 9 in a grid with no replacement rules. Both ask first; Annuler undoes them.
 * Current tableau only. Edit bar (group Board) and the board's right-click menu.
 * ════════════════════════════════════════════════════════════════════════════ */
function boardClear(reset) {
  const occ = Object.keys(asgn).filter(k => asgn[k]).length, pop = typeof ucW !== 'undefined' && ucW ? ucW.pop.length : 0;
  const what = reset ? 'Réinitialiser le board : tout retirer et revenir à 9 points en grille ?' :
    'Vider le board : retirer ' + (occ ? occ + ' signe' + (occ > 1 ? 's' : '') : 'tous les signes') + (pop ? ' et ' + pop + ' USTc' : '') + ' ?';
  uiConfirm(what, () => {
    RP.pend = {};
    getOA().querySelectorAll('.rp-pend').forEach(el => el.remove());
    if (typeof xfOn !== 'undefined' && xfOn) xfOff();
    if (typeof ucVide === 'function') ucVide();
    asgn = {};
    PL.list.forEach(p => { if (p.st) p.st.asgn = {}; });  // v98: every plane
    mSel = new Set();
    sPT = null;
    if (reset) {
      PL.list = [PL.list[PL.cur]];
      PL.cur = 0;
      Object.assign(PL.list[0], { vis: true, opa: 100, blend: 'normal' });
      figDrawOff(true);
      FIG_ANIM = null;
      RP.cfg = {};
      nPT = 9;
      document.getElementById('nv').textContent = nPT;
      pPos.length = 0;
      pTgt.length = 0;
      aGrid();
    }
    boardRefresh();
    plUI();
    kbToast(reset ? 'Board réinitialisé' : 'Board vidé');
  }, null, reset ? 'Réinitialiser' : 'Vider');
}
document.getElementById('ebtn-clear').addEventListener('click', () => boardClear(false));
