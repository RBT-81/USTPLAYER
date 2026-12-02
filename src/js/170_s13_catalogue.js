/* ════════════════════════════════════════════════════════════════════════════
 * 🟫 SECTION 13 — CATALOGUE (left panel tiles) + CONTEXT MENU
 *
 * The left panel has three tabs: USTp / USTa / USTi. bProc / bAnim / bUSTi rebuild each grid.
 * A tile = animated mini canvas + name + buttons. Pointer-down on a tile starts a drag (sDrg)
 * that can be dropped on a board point; double-click opens the matching editor.
 * Each tile canvas is registered in the item's `cvs` array so the main loop keeps it animated.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Rebuilds the USTp catalogue grid: one tile per instance in uL.
 * Tile actions: 'e' / double-click = open editor (oSyn), 'x' = delete (dUST), drag = place on board (sDrg).
 */
function bProc() {
  const g = document.getElementById('proc-grid');
  g.innerHTML = '';
  const act = new Set(Object.values(asgn).map(a => a.id));
  uL.forEach(u => {
    // Forget canvases from previous rebuilds that are no longer in the page.
    u.cvs = u.cvs.filter(c => c.isConnected);
    const el = document.createElement('div');
    el.className = 'pi' + (act.has(u.id) ? ' playing' : '');
    el.dataset.id = u.id;
    if (catSel && catSel.id === u.id) el.classList.add('sel');
    const cv = document.createElement('canvas');
    cv.width = 80;
    cv.height = 80;
    cv.className = 'cat-canvas';
    dU(cv.getContext('2d'), 80, u.t, u, {});
    // Register the new canvas so the main loop keeps animating it.
    u.cvs.push(cv);
    const nm = document.createElement('div');
    nm.className = 'pnm';
    nm.textContent = u.name;
    el.append(cv, nm);
    const acts = document.createElement('div');
    acts.className = 'pi-actions';
    const eb = document.createElement('div');
    eb.className = 'pi-btn';
    eb.textContent = 'e';
    eb.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      oSyn(u.id);
    });
    const xb = document.createElement('div');
    xb.className = 'pi-btn del';
    xb.textContent = 'x';
    xb.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      dUST(u.id);
    });
    acts.append(eb, xb);
    el.appendChild(acts);
    // Press on a tile (not on its buttons) = start dragging this instance toward the board.
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.pi-actions')) return;
      sDrg(e, {
        type: 'proc',
        id: u.id,
        name: u.name
      });
    });
    el.addEventListener('dblclick', e => {
      e.stopPropagation();
      oSyn(u.id);
    });
    g.appendChild(el);
    sizeTileCanvas(cv, () => dU(cv.getContext('2d'), cv.width, u.t, u, {}));
  });
}

/**
 * Resizes a tile canvas to its on-screen size (x devicePixelRatio, max 2) so thumbnails are sharp, then redraws it.
 */
function sizeTileCanvas(cv, redraw) {
  const dpr = Math.min(2, window.devicePixelRatio || 1),
    cw = Math.round((cv.clientWidth || 80) * dpr);
  if (cw > 0 && cw !== cv.width) {
    cv.width = cw;
    cv.height = cw;
  }
  redraw();
}

/**
 * Deletes a USTp: removes it from uL AND from every board point it was assigned to, then refreshes UI.
 */
function dUST(id) {
  uL = uL.filter(u => u.id !== id);
  Object.keys(asgn).forEach(k => {
    if (asgn[k].id === id) delete asgn[k];
  });
  if (sPT !== null && !asgn[sPT]) {
    sPT = null;
    rH();
  }
  bProc();
  bPTs();
  uC();
}

/**
 * Rebuilds the USTa catalogue grid. Extra: right-click a tile for 'Changer FPS', 'Editer (dessin)', 'Supprimer'.
 */
function bAnim() {
  const g = document.getElementById('anim-grid');
  if (!g) return;
  g.innerHTML = '';
  const act = new Set(Object.values(asgn).filter(a => a.type === 'anim').map(a => a.id));
  uaL.forEach(u => {
    u.cvs = u.cvs.filter(c => c.isConnected);
    const el = document.createElement('div');
    el.className = 'pi' + (act.has(u.id) ? ' playing' : '');
    el.dataset.id = u.id;
    if (catSel && catSel.id === u.id) el.classList.add('sel');
    const cv = document.createElement('canvas');
    cv.width = 80;
    cv.height = 80;
    cv.className = 'cat-canvas';
    dA(cv.getContext('2d'), 80, u, {});
    u.cvs.push(cv);
    const nm = document.createElement('div');
    nm.className = 'pnm';
    nm.textContent = u.name + ' (' + (u.frames?.length || 0) + 'f)';
    el.append(cv, nm);
    const acts = document.createElement('div');
    acts.className = 'pi-actions';
    const eb = document.createElement('div');
    eb.className = 'pi-btn';
    eb.textContent = 'e';
    eb.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      oAE(u.id);
    });
    const xb = document.createElement('div');
    xb.className = 'pi-btn del';
    xb.textContent = 'x';
    xb.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      dAST(u.id);
    });
    acts.append(eb, xb);
    el.appendChild(acts);
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.pi-actions')) return;
      sDrg(e, {
        type: 'anim',
        id: u.id,
        name: u.name
      });
    });
    el.addEventListener('dblclick', e => {
      e.stopPropagation();
      oAE(u.id);
    });
    el.addEventListener('contextmenu', e => {
      e.preventDefault();
      sCtxMenu(e.clientX, e.clientY, [{
        label: 'Changer FPS... (' + u.fps + ')',
        action: () => uiPrompt('Nouveau FPS pour « ' + u.name + ' » :', u.fps || 25, v => {
          const nv = parseFloat(String(v).replace(',', '.'));
          if (nv && nv > 0) {
            u.fps = Math.max(1, Math.min(120, nv));
            bAnim();
          }
        })
      }, {
        label: 'Editer (dessin)',
        action: () => oAE(u.id)
      }, {
        label: 'Supprimer',
        action: () => dAST(u.id)
      }]);
    });
    g.appendChild(el);
    sizeTileCanvas(cv, () => dA(cv.getContext('2d'), cv.width, u, {}));
  });
}

/**
 * Generic floating context menu at screen position (x,y).
 * @param items  [{label, action}]  — clicking an item runs its action then closes the menu.
 * It is kept inside the window, and closes on the next pointer-down elsewhere. Also used by the workspace preview.
 */
function sCtxMenu(x, y, items) {
  document.getElementById('ctx-menu')?.remove();
  const m = document.createElement('div');
  m.id = 'ctx-menu';
  m.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;background:#1a1a1a;border:1px solid rgba(255,255,255,.15);border-radius:6px;padding:4px;z-index:2000;box-shadow:0 10px 30px rgba(0,0,0,.7);min-width:150px;';
  items.forEach(it => {
    const el = document.createElement('div');
    el.textContent = it.label;
    el.style.cssText = 'padding:6px 10px;font-size:calc(10px * var(--ts, 1));color:rgba(255,255,255,.7);cursor:pointer;border-radius:3px;white-space:nowrap;';
    el.addEventListener('mouseenter', () => el.style.background = 'rgba(255,255,255,.09)');
    el.addEventListener('mouseleave', () => el.style.background = 'transparent');
    el.addEventListener('click', () => {
      it.action();
      m.remove();
    });
    m.appendChild(el);
  });
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  if (r.right > innerWidth) m.style.left = (innerWidth - r.width - 4) + 'px';
  if (r.bottom > innerHeight) m.style.top = (innerHeight - r.height - 4) + 'px';
  setTimeout(() => {
    const closeHandler = ev => {
      if (!m.contains(ev.target)) {
        m.remove();
        document.removeEventListener('pointerdown', closeHandler);
      }
    };
    document.addEventListener('pointerdown', closeHandler);
  }, 0);
}

/**
 * Deletes a USTa (same clean-up logic as dUST).
 */
function dAST(id) {
  uaL = uaL.filter(u => u.id !== id);
  Object.keys(asgn).forEach(k => {
    if (asgn[k].id === id) delete asgn[k];
  });
  if (sPT !== null && !asgn[sPT]) {
    sPT = null;
    rH();
  }
  bAnim();
  bPTs();
  uC();
}

/**
 * Rebuilds the USTi (imported media) catalogue grid. Right-click: change FPS, convert to USTa, delete.
 */
function bUSTi() {   // v117: the signs of USTp.2 have their own tab
  bUSTiInto(document.getElementById('usti-grid'), uiL.filter(u => !u.ustp2 && !u.tmn));
  bUSTiInto(document.getElementById('tmn-grid'), uiL.filter(u => u.tmn));   // v122: TMN (SECTION 21)
  bUSTiInto(document.getElementById('u2-grid'), uiL.filter(u => u.ustp2));
}
function bUSTiInto(g, list) {
  if (!g) return;
  g.innerHTML = '';
  const act = new Set(Object.values(asgn).filter(a => a.type === 'usti').map(a => a.id));
  list.forEach(u => {
    u.cvs = u.cvs.filter(c => c.isConnected);
    const el = document.createElement('div');
    el.className = 'pi' + (act.has(u.id) ? ' playing' : '');
    el.dataset.id = u.id;
    if (catSel && catSel.id === u.id) el.classList.add('sel');
    const cv = document.createElement('canvas');
    cv.width = 80;
    cv.height = 80;
    cv.className = 'cat-canvas';
    dA(cv.getContext('2d'), 80, u, {});
    u.cvs.push(cv);
    const nm = document.createElement('div');
    nm.className = 'pnm';
    nm.textContent = u.tmn ? u.name + ' (' + Math.round(tmnLen(u.tmn) / tmnMeas(u.tmn)) + ' mes.' + (u.tmn.play === 'once' ? ', 1×' : ', ⟳') + ')' : u.name + ' (' + (u.frames?.length || 0) + 'f)';
    el.append(cv, nm);
    const acts = document.createElement('div');
    acts.className = 'pi-actions';
    const xb = document.createElement('div');
    xb.className = 'pi-btn del';
    xb.textContent = 'x';
    xb.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();
      dUSTI(u.id);
    });
    acts.append(xb);
    el.appendChild(acts);
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.pi-actions')) return;
      sDrg(e, {
        type: 'usti',
        id: u.id,
        name: u.name
      });
    });
    el.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (u.tmn) { sCtxMenu(e.clientX, e.clientY, [{ label: 'Écrire dans l\'éditeur TMN', action: () => tmnEdOpen(u) }, { label: u.tmn.play === 'boucle' ? 'Lecture : une fois' : 'Lecture : en boucle', action: () => { u.tmn.play = u.tmn.play === 'boucle' ? 'once' : 'boucle'; TMNP.delete(u.id); bUSTi(); } }, { label: 'Dupliquer', action: () => { const c = JSON.parse(JSON.stringify(Object.assign({}, u, { cvs: [] }))); c.id = 'i' + Date.now() + Math.random().toString(36).slice(2, 6); c.name = u.name + ' copie'; c.cvs = []; uiL.push(c); bUSTi(); } }, { label: 'Supprimer', action: () => dUSTI(u.id) }]); return; }
      sCtxMenu(e.clientX, e.clientY, [{
        label: 'Changer FPS... (' + u.fps + ')',
        action: () => uiPrompt('Nouveau FPS pour « ' + u.name + ' » :', u.fps || 25, v => {
          const nv = parseFloat(String(v).replace(',', '.'));
          if (nv && nv > 0) {
            u.fps = Math.max(1, Math.min(120, nv));
            bUSTi();
          }
        })
      }, ...(u.ustp2 ? [{
        label: 'Éditer dans USTp.2',
        action: () => u2Open(u)
      }] : []), {
        label: 'Transformer en USTa',
        action: () => convToUSTa(u.id)
      }, {
        label: 'Supprimer',
        action: () => dUSTI(u.id)
      }]);
    });
    g.appendChild(el);
    sizeTileCanvas(cv, () => dA(cv.getContext('2d'), cv.width, u, {}));
  });
}

/**
 * Converts an imported USTi into an editable USTa (keeps frames/fps) and re-points any board assignments to the new id.
 */
function convToUSTa(id) {
  const u = uiL.find(x => x.id === id);
  if (!u) return;
  uiL = uiL.filter(x => x.id !== id);
  const newId = 'a' + Date.now();
  uaL.push({
    id: newId,
    name: u.name,
    frames: u.frames,
    fps: u.fps,
    playT: 0,
    cvs: []
  });
  Object.keys(asgn).forEach(k => {
    if (asgn[k].id === id) asgn[k] = {
      ...asgn[k],
      type: 'anim',
      id: newId
    };
  });
  if (sPT !== null && asgn[sPT] && asgn[sPT].id === newId) rH();
  bUSTi();
  bAnim();
  bPTs();
  uC();
}

/**
 * Deletes a USTi (same clean-up logic as dUST).
 */
function dUSTI(id) {
  uiL = uiL.filter(u => u.id !== id);
  Object.keys(asgn).forEach(k => {
    if (asgn[k].id === id) delete asgn[k];
  });
  if (sPT !== null && !asgn[sPT]) {
    sPT = null;
    rH();
  }
  bUSTi();
  bPTs();
  uC();
}


