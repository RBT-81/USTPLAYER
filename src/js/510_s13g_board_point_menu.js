/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13g — BOARD POINT MENU   (new in v90)
 *
 * Right-click (long press on a touch screen) on a point of the board: menu of that point — or of the selection when the
 * point is part of a multiple selection. On the empty board: menu of the board.
 *   Point  : edit the sign, transform handles, restart its cycle, hide / show, reset size-rotation-opacity-colour;
 *            replacement rule (5 modes + x), replace now / cancel a waiting swap, same rule for every point;
 *            copy, cut, paste here, duplicate, place the catalogue's selected sign here, select the points showing this sign;
 *            move the point, empty it.
 *   Board  : paste, layout (grid, random, figures), one point more / less, select all / none, replacement rule of all
 *            points, new tableau, empty every point.
 * A right press never starts a drag or a rubber band (it only selects the point if it was not selected).
 * ════════════════════════════════════════════════════════════════════════════ */
const PM_RP = [['now', 'Immédiat', '⚡'], ['cycle', 'À la fin du cycle', '↻'], ['cycles', 'Dans x cycles', '↻'], ['beats', 'Dans x temps', '♩'], ['bars', 'Dans x mesures', '‖']];

function pmClose() {
  document.getElementById('pt-menu')?.remove();
}
/** Opens a menu. rows: {sec} | {hr} | {head, sub} | {label, ic, act, k, on, dis, danger, keep} | {html, bind(el)} */
function pmOpen(x, y, rows) {
  pmClose();
  document.getElementById('ctx-menu')?.remove();
  const m = document.createElement('div');
  m.id = 'pt-menu';
  rows.forEach(r => {
    if (!r) return;
    let el;
    if (r.hr) el = document.createElement('hr');
    else if (r.head) {
      el = document.createElement('div');
      el.className = 'pm-head';
      el.textContent = r.head;
      if (r.sub) { const s = document.createElement('small'); s.textContent = r.sub; el.appendChild(s); }
    } else if (r.sec) {
      el = document.createElement('div');
      el.className = 'pm-sec';
      el.textContent = r.sec;
    } else if (r.html) {
      el = document.createElement('div');
      el.innerHTML = r.html;
      el = el.firstElementChild;
      if (r.bind) r.bind(el);
    } else {
      el = document.createElement('div');
      el.className = 'pm-it' + (r.on ? ' on' : '') + (r.dis ? ' dis' : '') + (r.danger ? ' danger' : '');
      el.innerHTML = '<span class="pm-ic"></span><span class="pm-l"></span>' + (r.k ? '<span class="pm-k"></span>' : '');
      el.querySelector('.pm-ic').textContent = r.ic || '';
      el.querySelector('.pm-l').textContent = r.label;
      if (r.k) el.querySelector('.pm-k').textContent = r.k;
      if (r.extra) el.appendChild(r.extra);
      el.addEventListener('click', e => {
        if (e.target.closest('.pm-n')) return;
        if (!r.keep) pmClose();
        r.act && r.act();
      });
    }
    m.appendChild(el);
  });
  document.body.appendChild(m);
  const rc = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - rc.width - 4)) + 'px';
  m.style.top = Math.max(4, Math.min(y, innerHeight - rc.height - 4)) + 'px';
}
document.addEventListener('pointerdown', e => {
  const m = document.getElementById('pt-menu');
  if (m && !m.contains(e.target)) pmClose();
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') pmClose();
}, true);

/* ---- actions ---- */
function pmItem(a) {
  return a ? catFind(a.type, a.id) : null;
}
/** Puts the catalogue item (type, id) on point i, through the point's replacement rule; the point keeps its settings. */
function pmPlace(i, type, id) {
  const u = catFind(type, id);
  if (!u) return;
  const ex = asgn[i], na = Object.assign(ex ? JSON.parse(JSON.stringify(ex)) : { params: { size: 100, rot: 0, opa: 100 }, color: null }, { type, id, name: u.name });
  if (!na.params) na.params = { size: 100, rot: 0, opa: 100 };
  if (ex && ex.id !== id && rpDefer(i, na)) return;
  asgn[i] = na;
  boardRefresh();
}
function pmRestart(T) {
  T.forEach(i => {
    const a = asgn[i], u = pmItem(a);
    if (!u) return;
    if (a.type === 'proc') u.t = 0;
    else u.playT = 0;
  });
}
function pmHide(T, hide) {
  T.forEach(i => {
    const a = asgn[i];
    if (!a) return;
    if (hide && !a.hid) { a.hid = { opa: a.params.opa }; a.params.opa = 0; }
    else if (!hide && a.hid) { a.params.opa = a.hid.opa != null ? a.hid.opa : 100; delete a.hid; }
  });
  boardRefresh();
}
function pmReset(T) {
  T.forEach(i => {
    const a = asgn[i];
    if (!a) return;
    a.params = Object.assign({}, a.params, { size: 100, rot: 0, opa: 100 });
    a.color = null;
    delete a.hid;
  });
  boardRefresh();
}
function pmRule(T, m, n) {
  if (T === 'all') { RP.def = { m, n }; RP.cfg = {}; }
  else T.forEach(i => { RP.cfg[i] = { m, n }; });
  rpTags();
  rpUI(true);
}
/** The 5 replacement rows (radio) + the x stepper on the active one. */
function pmRuleRows(T, cur) {
  const n0 = Math.max(1, cur.n || 2);
  return PM_RP.map(([m, l, ic]) => {
    const r = { label: l, ic, on: cur.m === m, keep: true, act: () => { pmRule(T, m, n0); pmReopen(); } };
    if (cur.m === m && (m === 'cycles' || m === 'beats' || m === 'bars')) {
      const box = document.createElement('span');
      box.className = 'pm-n';
      box.innerHTML = '<span data-d="-1">−</span><b>' + n0 + '</b><span data-d="1">+</span>';
      box.addEventListener('click', e => {
        const d = +(e.target.dataset.d || 0);
        if (!d) return;
        e.stopPropagation();
        const n = Math.max(1, Math.min(64, n0 + d));
        pmRule(T, m, n);
        pmReopen();
      });
      r.extra = box;
    }
    return r;
  });
}
let pmLast = null;   // {x, y, i} of the open menu, to rebuild it in place after a change of rule
function pmReopen() {
  if (!pmLast) return;
  if (pmLast.i == null) pmBoard(pmLast.x, pmLast.y);
  else pmPoint(pmLast.x, pmLast.y, pmLast.i);
}

/* ---- menus ---- */
function pmPoint(x, y, i) {
  pmLast = { x, y, i };
  const T = mSel.has(i) && mSel.size > 1 ? [...mSel].filter(j => j < nPT).sort((a, b) => a - b) : [i];
  const multi = T.length > 1, a = asgn[i], occ = T.filter(j => asgn[j]), p = RP.pend[i];
  const cs = catSel && catFind(catSel.type, catSel.id);
  const sel = () => { mSel = new Set(T); sPT = i; };
  const rows = [{ head: multi ? T.length + ' points sélectionnés' : 'Point ' + (i + 1), sub: multi ? '' : (a ? a.name : 'vide') }];
  if (occ.length) {
    rows.push({ sec: 'Signe' });
    if (!multi) rows.push({ label: 'Éditer le signe…', ic: '✎', k: '⌘ dbl-clic', act: () => openPointEditor(i) });
    if (!multi && a.type !== 'ustc') rows.push({ label: 'Poignées : taille, rotation', ic: '⤧', k: 'dbl-clic', act: () => { sel(); xfEnter(i); } });
    rows.push({ label: 'Relancer le cycle', ic: '⏮', act: () => pmRestart(occ) });
    const hid = occ.every(j => asgn[j].hid);
    rows.push({ label: hid ? 'Afficher' : 'Masquer (garde la place)', ic: hid ? '◉' : '◌', act: () => pmHide(occ, !hid) });
    rows.push({ label: 'Réinitialiser taille, rotation, opacité, couleur', ic: '↺', act: () => pmReset(occ) });
  }
  if (occ.length) { rows.push({ sec: 'Fusion' }); rows.push(pmBlendRow(occ)); }  // v98
  if (occ.length) { rows.push({ sec: 'Sorties' }); rows.push(pmOutRow(occ)); }  // v99
  if (occ.length) { rows.push({ sec: 'FX' }); pmFxRows(T, i).forEach(r => rows.push(r)); }  // v101
  rows.push({ sec: 'Remplacement' + (multi ? ' (sélection)' : '') });
  rpMode(i) && pmRuleRows(T, rpMode(i)).forEach(r => rows.push(r));
  if (p) {
    rows.push({ label: 'Remplacer maintenant → ' + (p.a.name || ''), ic: '⏭', act: () => rpSwap(i) });
    rows.push({ label: 'Annuler le remplacement prévu', ic: '✕', act: () => { delete RP.pend[i]; } });
  }
  rows.push({ label: 'Même règle pour tous les points', ic: '⇶', act: () => { const r = rpMode(i); pmRule('all', r.m, r.n); kbToast('Règle appliquée à tous les points'); } });
  rows.push({ sec: 'Édition' });
  rows.push({ label: 'Copier', ic: '⎘', k: '⌘C', dis: !occ.length, act: () => { sel(); boardCopy(); } });
  rows.push({ label: 'Couper', ic: '✂', k: '⌘X', dis: !occ.length, act: () => { sel(); boardCut(); } });
  rows.push({ label: 'Coller ici', ic: '⎙', k: '⌘V', dis: !kbClip, act: () => { sel(); boardPaste(); } });
  rows.push({ label: 'Dupliquer vers un point libre', ic: '⧉', k: '⌘D', dis: !occ.length, act: () => { sel(); boardDuplicate(); } });
  if (cs) rows.push({ label: 'Placer ici : ' + cs.name, ic: '⇲', act: () => T.forEach(j => pmPlace(j, catSel.type, catSel.id)) });
  if (!multi && a) rows.push({ label: 'Sélectionner les points avec ce signe', ic: '◎', act: () => {
    mSel = new Set(Object.keys(asgn).map(Number).filter(j => j < nPT && asgn[j] && asgn[j].id === a.id && asgn[j].type === a.type));
    sPT = i; bPTs(); rH(); kbToast(mSel.size + ' point' + (mSel.size > 1 ? 's' : ''));
  } });
  rows.push({ sec: 'Point' });
  rows.push({ label: 'Aller à… (coordonnées)', ic: '⌖', k: (+FIG.sdur || 0) + ' t', act: () => ptGotoDlg(T) });  // v100
  rows.push({ label: 'Aller vers un clic…', ic: '✥', k: (+FIG.sdur || 0) + ' t', act: () => ptGotoPick(T) });
  rows.push({ label: multi ? 'Vider les points' : 'Vider le point', ic: '🗑', danger: true, dis: !occ.length, act: () => { occ.forEach(j => { delete RP.pend[j]; kPT(j); }); } });
  rows.push({ label: multi ? 'Retirer les ' + T.length + ' points' : 'Retirer le point', ic: '⊖', danger: true, dis: T.length >= nPT, k: 'supprime l\'ancrage', act: () => ptRemove(T) });  // v91
  pmOpen(x, y, rows);
}
function pmBoard(x, y) {
  pmLast = { x, y, i: null };
  const occ = Object.keys(asgn).filter(k => +k < nPT && asgn[k]).length;
  const lay = [['grid', 'Grille'], ['rand', 'Aléatoire'], ['circle', 'Cercle'], ['line', 'Ligne'], ['spiral', 'Spirale'], ['square', 'Carré'], ['polygon', 'Polygone'], ['star', 'Étoile'], ['wave', 'Vague'], ['lemni', '∞'], ['free', '✎ Main levée'], ['bez', '⌇ Bézier']];
  const curLay = disp === 'fig' ? FIG.type : disp;
  const rows = [{ head: 'Board', sub: nPT + ' points · ' + occ + ' occupés · ' + TBX.list[TBX.cur].name }];
  rows.push({ label: 'Coller (points libres)', ic: '⎙', k: '⌘V', dis: !kbClip, act: () => { mSel = new Set(); sPT = null; boardPaste(); } });
  rows.push({ sec: 'Disposition' });
  rows.push({ html: '<div class="pm-row">' + lay.map(([k, l]) => '<span data-l="' + k + '"' + (k === curLay ? ' class="on"' : '') + '>' + l + '</span>').join('') + '</div>', bind: el => el.addEventListener('click', e => {
    const k = e.target.dataset.l;
    if (!k) return;
    if (FIG_DRAWN[k]) { pmClose(); figLay(k); return; }
    figLay(k);
    pmReopen();
  }) });
  if (disp === 'grid') rows.push({ label: 'Trame de la grille visible sur le board', ic: GRID_META ? '☑' : '☐', on: GRID_META, keep: true, act: () => { gridMetaSet(!GRID_META); pmReopen(); } });
  if (disp === 'fig') rows.push({ label: 'Forme de la figure visible sur le board', ic: FIG_META ? '☑' : '☐', on: FIG_META, keep: true, act: () => { figMetaSet(!FIG_META); pmReopen(); } });
  if (disp === 'fig' && FIG_DRAWN[FIG.type]) rows.push({ label: FIG.type === 'bez' ? 'Éditer les nœuds de la figure' : 'Retracer la figure', ic: '✎', act: () => figDrawOn(FIG.type) });
  rows.push({ label: 'Auto : glisser hors d\'un point crée un point', ic: AUTO_PT ? '☑' : '☐', on: AUTO_PT, keep: true, act: () => { autoPtSet(!AUTO_PT); pmReopen(); } });
  rows.push({ label: 'Ajouter un point', ic: '+', keep: true, dis: nPT >= NPT_MAX, act: () => { document.getElementById('pt-plus').click(); pmReopen(); } });
  rows.push({ label: 'Retirer un point', ic: '−', keep: true, dis: nPT <= 1, act: () => { document.getElementById('pt-minus').click(); pmReopen(); } });
  rows.push({ sec: 'Sélection' });
  rows.push({ label: 'Tout sélectionner', ic: '▣', act: () => { mSel = new Set([...Array(nPT).keys()]); sPT = 0; bPTs(); rH(); } });
  rows.push({ label: 'Sélectionner les points occupés', ic: '◧', act: () => { mSel = new Set(Object.keys(asgn).map(Number).filter(j => j < nPT && asgn[j])); sPT = mSel.size ? [...mSel][0] : null; bPTs(); rH(); } });
  rows.push({ label: 'Tout désélectionner', ic: '□', act: () => { mSel = new Set(); sPT = null; bPTs(); rH(); } });
  rows.push({ sec: 'Remplacement (tous les points)' });
  pmRuleRows('all', RP.def).forEach(r => rows.push(r));
  rows.push({ sec: 'Tableaux' });
  rows.push({ label: 'Nouveau tableau (copie de celui-ci)', ic: '+', act: () => tbxNew(true) });
  rows.push({ label: 'Nouveau tableau vide', ic: '□', act: () => tbxNew(false) });
  rows.push({ hr: 1 });
  rows.push({ label: 'Vider tout le board…', ic: '🗑', danger: true, act: () => boardClear(false) });  // v96
  rows.push({ label: 'Réinitialiser le board (9 points en grille)…', ic: '⟲', danger: true, act: () => boardClear(true) });
  pmOpen(x, y, rows);
}

/* ---- which point is under the cursor ---- */
function pmPointAt(e) {
  const t = e.target.closest && e.target.closest('.pt-frame, .pt-dot, .ust-canvas');
  if (t && t.dataset.i != null && +t.dataset.i < nPT) return +t.dataset.i;
  let best = null, bd = 1e9;
  for (const fr of mEl.querySelectorAll('.pt-frame')) {   // frames (catalogue open): the one containing the cursor
    const r = fr.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      const d = Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2);
      if (d < bd) { bd = d; best = +fr.dataset.i; }
    }
  }
  if (best !== null) return best;
  const q = toOut(e.clientX, e.clientY);   // else the nearest point within ~28 screen px
  for (let j = 0; j < nPT; j++) {
    if (!pPos[j]) continue;
    const d = Math.hypot(pPos[j].x - q.x, pPos[j].y - q.y) * zoom;
    if (d < 28 && d < bd) { bd = d; best = j; }
  }
  return best;
}
const pmOA = getOA();
pmOA.addEventListener('pointerdown', e => {   // a right press: no drag, no rubber band; selects the point if needed
  if (e.button !== 2) return;
  e.stopPropagation();
  const i = pmPointAt(e);
  if (i !== null && !mSel.has(i)) selPT(i, false);
}, true);
pmOA.addEventListener('contextmenu', e => {
  if (stageTab !== 'board') return;
  if (FIG_DRAW) { e.preventDefault(); return; }  // v92: drawing a figure
  e.preventDefault();
  e.stopPropagation();
  const i = pmPointAt(e);
  if (i !== null) {
    if (!mSel.has(i)) selPT(i, false);
    pmPoint(e.clientX, e.clientY, i);
  } else pmBoard(e.clientX, e.clientY);
});

