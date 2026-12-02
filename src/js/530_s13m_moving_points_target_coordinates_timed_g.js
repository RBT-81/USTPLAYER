/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13m — MOVING POINTS: target coordinates, timed glide   (new in v100)
 * The Edit bar's « Outil » group (Sélection / Déplacer) is gone: a point is moved by dragging it when it is EMPTY, or with
 * Alt + drag when it holds a sign (a plain drag still carries the sign to another point; with the transform handles on, a drag
 * moves the point, as before).
 * « Aller à… » (Edit bar group Point, point menu): the selected point(s) glide to target coordinates (output px, or % with a
 * % sign); several points move as a group (the target is their centre). « Vers un clic… »: the next click on the board is the
 * target. Duration in beats (BPM sync) = « Durée » of the Mouvement section (the same setting as the glide along a figure);
 * 0 = immediate. Once moved by hand, the layout becomes free (disp = 'custom').
 * ════════════════════════════════════════════════════════════════════════════ */
var PTA = null;   // {ids, from, to, t0, dur} glide in progress
function ptDur() { return Math.max(0, +FIG.sdur || 0); }
/** Moves points ids to targets [{x,y}] in `dur` beats (0 = at once). */
function ptAnimTo(ids, tg, dur) {
  if (!ids.length) return;
  if (disp !== 'custom') { disp = 'custom'; FIG_ANIM = null; updD(); }
  if (!(dur > 0)) {
    PTA = null;
    ids.forEach((i, k) => { pTgt[i] = { x: tg[k].x, y: tg[k].y }; pPos[i] = { x: tg[k].x, y: tg[k].y }; });
    return;
  }
  PTA = { ids: ids.slice(), from: ids.map(i => ({ x: pPos[i].x, y: pPos[i].y })), to: tg.map(q => ({ x: q.x, y: q.y })), t0: gBeat, dur };
}
function ptAnimTick() {
  const A = PTA;
  if (!A) return;
  const k = (gBeat - A.t0) / A.dur, e = k >= 1 ? 1 : k <= 0 ? 0 : k * k * (3 - 2 * k);
  A.ids.forEach((i, j) => {
    if (i >= nPT) return;
    const x = A.from[j].x + (A.to[j].x - A.from[j].x) * e, y = A.from[j].y + (A.to[j].y - A.from[j].y) * e;
    pTgt[i] = { x, y };
    if (pPos[i]) { pPos[i].x = x; pPos[i].y = y; }
  });
  if (k >= 1) PTA = null;
}
function ptTargets2() {
  const T = mSel.size ? [...mSel] : (sPT !== null ? [sPT] : []);
  return T.filter(i => i < nPT && pPos[i]).sort((a, b) => a - b);
}
/** The targets for a group: same offsets around the new centre. */
function ptGroupTo(T, x, y) {
  const cx = T.reduce((s, i) => s + pPos[i].x, 0) / T.length, cy = T.reduce((s, i) => s + pPos[i].y, 0) / T.length;
  return T.map(i => ({ x: Math.max(0, Math.min(outW, pPos[i].x - cx + x)), y: Math.max(0, Math.min(outH, pPos[i].y - cy + y)) }));
}
function ptGotoDlg(T) {
  T = T || ptTargets2();
  if (!T.length) { kbToast('Sélectionnez un ou plusieurs points'); return; }
  const cx = Math.round(T.reduce((s, i) => s + pPos[i].x, 0) / T.length), cy = Math.round(T.reduce((s, i) => s + pPos[i].y, 0) / T.length);
  const num = (v, M) => { v = String(v).trim().replace(',', '.'); const pc = /%$/.test(v), n = parseFloat(v); return isNaN(n) ? null : pc ? n / 100 * M : n; };
  uiDialog({
    message: (T.length > 1 ? 'Aller à — centre des ' + T.length + ' points' : 'Aller à — point ' + (T[0] + 1)) + ' (sortie ' + outW + '×' + outH + ' px ; « 50% » accepté)',
    fields: [{ label: 'X', value: cx }, { label: 'Y', value: cy }, { label: 'Durée (temps)', value: ptDur() }],
    ok: 'Aller',
    onOk: v => {
      const x = num(v[0], outW), y = num(v[1], outH), d = Math.max(0, parseFloat(String(v[2]).replace(',', '.')) || 0);
      if (x == null || y == null) { kbToast('Coordonnées non reconnues'); return; }
      ptAnimTo(T, ptGroupTo(T, Math.max(0, Math.min(outW, x)), Math.max(0, Math.min(outH, y))), d);
    }
  });
}
/** « Vers un clic » : the next click on the board is the target of the selected point(s). */
let ptPick = null;
function ptGotoPick(T) {
  T = T || ptTargets2();
  if (!T.length) { kbToast('Sélectionnez un ou plusieurs points'); return; }
  ptPick = T;
  getOA().classList.add('pt-picking');
  kbToast('Cliquez la cible sur le board (Échap : annuler)');
}
getOA().addEventListener('pointerdown', e => {
  if (!ptPick || e.button !== 0) return;
  e.stopPropagation();
  e.preventDefault();
  const q = toOut(e.clientX, e.clientY), T = ptPick;
  ptPick = null;
  getOA().classList.remove('pt-picking');
  ptAnimTo(T, ptGroupTo(T, q.x, q.y), ptDur());
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ptPick) { ptPick = null; getOA().classList.remove('pt-picking'); }
}, true);
document.getElementById('ebtn-goto').addEventListener('click', () => ptGotoDlg());
document.getElementById('ebtn-pick').addEventListener('click', () => ptGotoPick());

