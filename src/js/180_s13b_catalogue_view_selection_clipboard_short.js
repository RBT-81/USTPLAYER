/* ════════════════════════════════════════════════════════════════════════════
 * 🟫 SECTION 13b — CATALOGUE VIEW, SELECTION, CLIPBOARD & SHORTCUTS   (new in v43)
 *
 * View     #cat-view holds a grid/list switch and one slider. GRID = tiles; the slider sets their side (CSS var --tile).
 *          LIST = one compact row per item + ONE live preview (#cat-prev-cv) of the hovered or selected item; the slider
 *          then sets the preview size. Each mode remembers its own size (catTile). The hidden tile canvases are not
 *          redrawn in list mode (see the main loop).
 * Select   pressing a tile selects it (catSel, class .sel). Two quick presses on a tile, or on an OCCUPIED board point,
 *          open its editor. They are timed by hand on pointer-down: the grids and the point frames are rebuilt on every
 *          press/release, so the browser's 'dblclick' event is not reliable there. On an EMPTY point, double-click still
 *          arms 'move mode'; Alt + double-press moves an occupied point.
 * Shortcuts  Cmd (Mac) or Ctrl + C / X / V / D act on the area clicked last (kbFocus):
 *            'cat'   : the selected tile. Copy / cut / paste / duplicate the ITEM itself (cut also removes it from the board).
 *            'board' : the selected points. Copy / cut / paste the ASSIGNMENTS (paste = same item on the target points);
 *                      duplicate = an independent copy of the item, assigned to the next free point.
 *            Ignored while typing in a field or while an editor window is open (the browser keeps its own shortcuts).
 * ════════════════════════════════════════════════════════════════════════════ */

/** The live array of a catalogue type ('proc' = uL, 'anim' = uaL, 'usti' = uiL). */
function catListOf(type) {
  if (type === 'ustcp') return ucPresets();  // v50: relevés SETPA (read only)
  if (type === 'ustc') { if (!ucInit()) return []; ucW.especes.forEach(ucNm); return ucW.especes; }  // v49 (the live array: catAdd inserts in it)
  return type === 'proc' ? uL : type === 'anim' ? uaL : uiL;
}

function catFind(type, id) {
  return catListOf(type).find(x => x.id === id);
}

/** 'proc-grid' / 'anim-grid' / 'usti-grid' -> item type. */
function catTypeOfGrid(gridId) {
  return gridId === 'proc-grid' ? 'proc' : gridId === 'anim-grid' ? 'anim' : gridId === 'ustc-grid' ? 'ustc' : gridId === 'ustc-pre-grid' ? 'ustcp' : 'usti';
}

function catRebuild(type) {
  if (type === 'ustc' || type === 'ustcp') return bUstc();  // v49
  if (type === 'proc') bProc();
  else if (type === 'anim') bAnim();
  else bUSTi();
}

/** Puts the .sel class on the selected tile (tiles carry data-id, set by the builders). */
function catApplySel() {
  document.querySelectorAll('#cat .pi').forEach(el => {
    const type = catTypeOfGrid(el.parentElement.id);
    el.classList.toggle('sel', !!catSel && catSel.type === type && catSel.id === el.dataset.id);
  });
}

function catSelect(type, id) {
  catSel = id ? {
    type,
    id
  } : null;
  catApplySel();
}

/**
 * Applies the grid/list mode and the size of the current mode. rebuild = rebuild the three tile grids
 * (needed after a mode switch so the tile canvases get the right pixel size).
 */
function catApplyView(rebuild) {
  const mode = catList ? 'list' : 'grid',
    prev = document.getElementById('cat-prev-cv'),
    sl = document.getElementById('cat-size');
  document.getElementById('cat').classList.toggle('list', catList);
  document.getElementById('cat').style.setProperty('--tile', catTile.grid + 'px');
  if (prev) prev.style.width = catTile.list + 'px';
  document.getElementById('cv-grid').classList.toggle('on', !catList);
  document.getElementById('cv-list').classList.toggle('on', catList);
  sl.value = catTile[mode];
  sl.title = catList ? "Taille de l'apercu" : 'Taille des apercus';
  if (rebuild) {
    bProc();
    bAnim();
    bUSTi();
    if (document.getElementById('ustc-grid')) bUstc();  // v49
  }
}

/** List mode: draws the one preview (hovered item, else selected item). Called every frame by the main loop. */
function catDrawPreview() {
  if (!catList) return;
  const cv = document.getElementById('cat-prev-cv'),
    nm = document.getElementById('cat-prev-name');
  if (!cv) return;
  const px = Math.max(40, Math.round(catTile.list * Math.min(2, window.devicePixelRatio || 1)));
  if (cv.width !== px) {
    cv.width = px;
    cv.height = px;
  }
  const ctx = cv.getContext('2d'),
    it = (catHover && catFind(catHover.type, catHover.id)) ? catHover : catSel,
    u = it && catFind(it.type, it.id);
  ctx.clearRect(0, 0, px, px);
  if (!u) {
    if (nm.textContent !== '-') nm.textContent = '-';
    return;
  }
  if (it.type === 'ustc') ucTileDraw(cv, u, ucW.especes.indexOf(u));  // v49
  else if (it.type === 'proc') dU(ctx, px, u.t, u, {});
  else dA(ctx, px, u, {});
  if (nm.textContent !== u.name) nm.textContent = u.name;
}

/** Small message at the bottom of the window (feedback of the shortcuts). */
let kbToastT = 0;

function kbToast(msg) {
  let t = document.getElementById('kb-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'kb-toast';
    t.className = 'kb-toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(kbToastT);
  kbToastT = setTimeout(() => t.classList.remove('on'), 1600);
}

/** Opens the editor of an item: USTp -> oSyn, USTa -> oAE, USTi has none. */
function catOpenEditor(type, id) {
  if (type === 'ustcp') return ucPreEdit(id);  // v50
  if (type === 'ustc') return ucEdit(id);  // v49
  if (type === 'proc') {
    oSyn(id);
  } else if (type === 'anim') {
    oAE(id);
  } else {
    kbToast("USTi : pas d'éditeur (clic droit > Transformer en USTa)");
  }
}

/** Opens the editor of the item assigned to board point i (does nothing on an empty point). */
function openPointEditor(i) {
  const a = asgn[i];
  if (a) catOpenEditor(a.type, a.id);
}

// ----- items: deep copies -----
/** Deep copy of an item without its live canvases (cvs). Keeps the original id. */
function snapItem(u) {
  const rest = Object.assign({}, u);
  delete rest.cvs;
  try {
    return structuredClone(rest);
  } catch (e) {
    return JSON.parse(JSON.stringify(rest));
  }
}

/** Independent copy of an item with a NEW id (ids: u = USTp, a = USTa, i = USTi). */
function cloneItem(type, src) {
  if (type === 'ustc' || type === 'ustcp') return ucCloneSp(src);  // v49 / v50
  const c = snapItem(src);
  c.id = (type === 'proc' ? 'u' : type === 'anim' ? 'a' : 'i') + Date.now() + '.' + Math.floor(Math.random() * 1e6);
  c.cvs = [];
  if (type !== 'proc') c.playT = 0;
  return c;
}

/** Name for a copy: 'X copie', then 'X copie 2', 'X copie 3'... (an existing ' copie' suffix is not stacked). */
function catCopyName(type, name) {
  const base = name.replace(/ copie( \d+)?$/, ''),
    names = new Set(catListOf(type).map(x => x.name));
  let n = 1,
    cand = base + ' copie';
  while (names.has(cand)) {
    n++;
    cand = base + ' copie ' + n;
  }
  return cand;
}

/** Inserts an item in its list (right after afterId, else at the end), shows its tab and selects it. */
function catAdd(type, item, afterId) {
  if (type === 'ustcp') { type = 'ustc'; afterId = null; }  // v50: a copied relevé becomes a species of the ecosystem
  const L = catListOf(type),
    i = afterId ? L.findIndex(x => x.id === afterId) : -1;
  if (i >= 0) L.splice(i + 1, 0, item);
  else L.push(item);
  document.getElementById('ctb-' + (type === 'usti' ? 'dl' : type)).click();
  catSelect(type, item.id);
  catRebuild(type);
  catApplySel();
  const el = document.querySelector('#cat .pi.sel');
  if (el && el.scrollIntoView) el.scrollIntoView({
    block: 'nearest'
  });
}

// ----- shortcuts, focus = catalogue -----
function catCopy() {
  if (!catSel) return false;
  const u = catFind(catSel.type, catSel.id);
  if (!u) return false;
  kbClip = {
    kind: 'item',
    type: catSel.type,
    origId: u.id,
    data: snapItem(u)
  };
  kbToast('Copié : ' + u.name);
  return true;
}

function catDelete(type, id) {
  if (type === 'ustcp') return kbToast('Les relevés SETPA sont des presets : ajoutez-en une copie à l\'écosystème.');  // v50
  if (type === 'ustc') return ucDelSp(id);  // v49
  if (type === 'proc') dUST(id);
  else if (type === 'anim') dAST(id);
  else dUSTI(id);
}

function catCut() {
  if (!catCopy()) return;
  const sel = catSel;
  catSelect(null);
  catDelete(sel.type, sel.id);
  kbToast('Coupé : ' + kbClip.data.name);
}

/** Pastes a snapshot as a new item; the name gets ' copie' only if the original is still there. */
function catPasteItem(type, data, origId) {
  const c = cloneItem(type, data),
    orig = catFind(type, origId);
  if (orig) c.name = catCopyName(type, data.name);
  catAdd(type, c, orig ? origId : null);
  return c;
}

function catPaste() {
  if (!kbClip) {
    kbToast('Presse-papiers vide');
    return;
  }
  if (kbClip.kind === 'item') {
    catPasteItem(kbClip.type, kbClip.data, kbClip.origId);
    kbToast('Collé');
    return;
  }
  // The clipboard holds board assignments: paste independent copies of the items they point to.
  let n = 0;
  kbClip.list.forEach(a => {
    const u = catFind(a.type, a.id);
    if (!u) return;
    const c = cloneItem(a.type, u);
    c.name = catCopyName(a.type, u.name);
    catAdd(a.type, c, u.id);
    n++;
  });
  kbToast(n ? 'Collé' : 'Éléments introuvables');
}

function catDuplicate() {
  if (!catSel) {
    kbToast('Sélectionnez une vignette');
    return;
  }
  const u = catFind(catSel.type, catSel.id);
  if (!u) return;
  const c = cloneItem(catSel.type, u);
  c.name = catCopyName(catSel.type, u.name);
  catAdd(catSel.type, c, u.id);
  kbToast('Dupliqué : ' + u.name);
}

// ----- shortcuts, focus = board -----
/** Selected points, in order (the multi-selection, else the single selected point). */
function ptTargets() {
  const t = mSel.size ? [...mSel] : (sPT !== null ? [sPT] : []);
  return t.sort((a, b) => a - b);
}

function cloneAssign(a) {
  const c = Object.assign({}, a);
  c.params = Object.assign({}, a.params);
  return c;
}

function boardRefresh() {
  bPTs();
  bProc();
  bAnim();
  bUSTi();
  uC();
  rH();
}

/** The first n points that hold no item. */
function boardFreePoints(n) {
  const f = [];
  for (let i = 0; i < nPT && f.length < n; i++)
    if (!asgn[i]) f.push(i);
  return f;
}

function boardCopy() {
  const t = ptTargets().filter(i => asgn[i]);
  if (!t.length) {
    kbToast('Sélectionnez un point occupé');
    return false;
  }
  kbClip = {
    kind: 'assign',
    list: t.map(i => cloneAssign(asgn[i]))
  };
  kbToast(t.length > 1 ? 'Copié : ' + t.length + ' points' : 'Copié : ' + asgn[t[0]].name);
  return true;
}

function boardCut() {
  if (!boardCopy()) return;
  ptTargets().forEach(i => {
    delete asgn[i];
  });
  boardRefresh();
  kbToast('Coupé');
}

function boardPaste() {
  if (!kbClip) {
    kbToast('Presse-papiers vide');
    return;
  }
  let list;
  if (kbClip.kind === 'assign') {
    list = kbClip.list.filter(a => catFind(a.type, a.id)).map(cloneAssign);
  } else {
    // An item copied in the catalogue: add an independent copy of it to the catalogue, then assign that copy.
    const c = catPasteItem(kbClip.type, kbClip.data, kbClip.origId);
    list = [{
      type: kbClip.type,
      id: c.id,
      name: c.name,
      params: {
        size: 100,
        rot: 0,
        opa: 100
      },
      color: null
    }];
  }
  if (!list.length) {
    kbToast('Éléments introuvables');
    return;
  }
  let tg = ptTargets();
  if (!tg.length) tg = boardFreePoints(list.length);
  if (!tg.length) {
    kbToast('Aucun point libre');
    return;
  }
  tg.forEach((i, k) => {
    const src = list.length === 1 ? list[0] : list[k];
    if (src) asgn[i] = cloneAssign(src);
  });
  boardRefresh();
  kbToast('Collé');
}

function boardDuplicate() {
  const src = ptTargets().filter(i => asgn[i]);
  if (!src.length) {
    kbToast('Sélectionnez un point occupé');
    return;
  }
  const free = boardFreePoints(src.length);
  if (!free.length) {
    kbToast('Aucun point libre pour la copie');
    return;
  }
  const fresh = [];
  src.slice(0, free.length).forEach((i, k) => {
    const a = asgn[i],
      u = catFind(a.type, a.id);
    if (!u) return;
    const c = cloneItem(a.type, u);
    c.name = catCopyName(a.type, u.name);
    catListOf(a.type).push(c);
    const na = cloneAssign(a);
    na.id = c.id;
    na.name = c.name;
    asgn[free[k]] = na;
    fresh.push(free[k]);
  });
  if (fresh.length) {
    mSel = new Set(fresh);
    sPT = fresh[0];
  }
  boardRefresh();
  kbToast(fresh.length < src.length ? 'Dupliqué (points libres insuffisants)' : 'Dupliqué');
}

// ----- wiring -----
// Keyboard focus follows the area clicked last. (Capture phase: the board and the tiles stop some events themselves.)
document.getElementById('board').addEventListener('pointerdown', e => {
  // A floating editor is hosted INSIDE the board element: a click in it is not a click on the board.
  const t = e.target;
  kbFocus = t && t.closest && t.closest('.syn-panel, .anim-editor') ? 'editor' : 'board';
}, true);
// Press on a tile: select it; a second press within 380 ms opens its editor (and cancels the drag the tile would start).
document.getElementById('cat').addEventListener('pointerdown', function(e) {
  kbFocus = 'cat';
  const el = e.target.closest('.pi');
  if (!el || e.target.closest('.pi-actions')) return;
  const type = catTypeOfGrid(el.parentElement.id),
    id = el.dataset.id,
    now = performance.now();
  catSelect(type, id);
  if (catLast.id === id && now - catLast.t < 380) {
    catLast = {
      id: null,
      t: 0
    };
    e.stopPropagation();
    e.preventDefault();
    catOpenEditor(type, id);
    return;
  }
  catLast = {
    id,
    t: now
  };
}, true);
document.getElementById('cat').addEventListener('mouseover', function(e) {
  const el = e.target.closest('.pi');
  if (el) catHover = {
    type: catTypeOfGrid(el.parentElement.id),
    id: el.dataset.id
  };
});
document.getElementById('cat').addEventListener('mouseleave', function() {
  catHover = null;
});
document.getElementById('cv-grid').addEventListener('click', () => {
  catList = false;
  catApplyView(true);
});
document.getElementById('cv-list').addEventListener('click', () => {
  catList = true;
  catApplyView(true);
});
let catSizeRaf = 0;
document.getElementById('cat-size').addEventListener('input', function() {
  catTile[catList ? 'list' : 'grid'] = +this.value;
  cancelAnimationFrame(catSizeRaf);
  catSizeRaf = requestAnimationFrame(() => catApplyView(!catList));
});
// Cmd/Ctrl + C / X / V / D.
document.addEventListener('keydown', function(e) {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
  const k = e.key.toLowerCase();
  if (k !== 'c' && k !== 'x' && k !== 'v' && k !== 'd') return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
  // Not while the user works in an editor, nor on the board when a docked editor hides it.
  if (kbFocus === 'editor' || (kbFocus === 'board' && stageTab !== 'board')) return;
  e.preventDefault();
  if (kbFocus === 'cat') {
    if (k === 'c') {
      if (!catCopy()) kbToast('Sélectionnez une vignette');
    } else if (k === 'x') {
      if (!catSel) kbToast('Sélectionnez une vignette');
      else catCut();
    } else if (k === 'v') catPaste();
    else catDuplicate();
  } else {
    if (k === 'c') boardCopy();
    else if (k === 'x') boardCut();
    else if (k === 'v') boardPaste();
    else boardDuplicate();
  }
});


