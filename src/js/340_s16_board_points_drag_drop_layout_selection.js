/* ════════════════════════════════════════════════════════════════════════════
 * 🟨 SECTION 16 — BOARD POINTS: drag & drop, layout, selection
 *
 * The board holds `nPT` anchor POINTS (the 'PT' of the UI). A point can hold one assigned item
 * (a USTp, USTa or USTi) — asgn[i] — and is drawn as: a dot, a selection frame, and the item's canvas.
 *
 * Flow of a drag:  sDrg()/sDFPT() start it  ->  onMD() follows the cursor and finds the target  ->  onUD() drops.
 * Flow of a selection: click a dot/frame (selPT) or drag a rectangle on the board (onBM / onBU).
 * Layout: aGrid()/aRnd() set the TARGET positions pTgt; aPTs() (called every frame) glides pPos toward them.
 * bPTs() rebuilds all of the board DOM from this state — call it after any structural change.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Start dragging a catalogue tile. item = {type:'proc'|'anim'|'usti', id, name}.
 * Shows a small animated 'ghost' under the cursor; onMD / onUD finish the gesture.
 */
function sDrg(e, item) {
  e.preventDefault();
  dI = item;
  gh.style.display = 'block';
  glbl.style.display = 'block';
  glbl.textContent = item.name;
  const ctx = gc.getContext('2d');
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, 44, 44);
  if (item.type === 'anim') {
    const u = uaL.find(x => x.id === item.id);
    if (u) dA(ctx, 44, u, {});
  } else if (item.type === 'usti') {
    const u = uiL.find(x => x.id === item.id);
    if (u) dA(ctx, 44, u, {});
  } else {
    const u = uL.find(x => x.id === item.id);
    if (u) dU(ctx, 44, u.t, u, {});
  }
  mvG(e.clientX, e.clientY);
  document.addEventListener('pointermove', onMD);
  document.addEventListener('pointerup', onUD);
}

/**
 * Start dragging the item that already sits on board point i (to move it to another point, or to the trash).
 */
function sDFPT(e, i) {
  const a = asgn[i];
  if (!a || a.type === 'ustc') return;  // v49: a USTc individual drives its own point
  e.preventDefault();
  dI = {
    ...a,
    src: 'pt',
    ptIdx: i
  };
  gh.style.display = 'block';
  glbl.style.display = 'block';
  glbl.textContent = a.name;
  const ctx = gc.getContext('2d');
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, 44, 44);
  if (a.type === 'anim') {
    const u = uaL.find(x => x.id === a.id);
    if (u) dA(ctx, 44, u, {});
  } else if (a.type === 'usti') {
    const u = uiL.find(x => x.id === a.id);
    if (u) dA(ctx, 44, u, {});
  } else {
    const u = uL.find(x => x.id === a.id);
    if (u) dU(ctx, 44, u.t, u, {});
  }
  mvG(e.clientX, e.clientY);
  document.addEventListener('pointermove', onMD);
  document.addEventListener('pointerup', onUD);
}

/**
 * Moves the drag ghost and its label to the cursor position.
 */
function mvG(x, y) {
  gh.style.left = x + 'px';
  gh.style.top = y + 'px';
  glbl.style.left = x + 'px';
  glbl.style.top = y + 'px';
}

/**
 * Pointer-move while dragging: moves the ghost, wakes the marker overlay, and finds the drop target:
 * a point whose dot is within 22 px, or whose frame contains the cursor (-> dPTi, frame gets class 'drop').
 * Also lights up ('hot') the trash zone under the cursor.
 */
function onMD(e) {
  if (!dI) return;
  mvG(e.clientX, e.clientY);
  shM();
  let fp = null;
  mEl.querySelectorAll('.pt-dot').forEach(d => {
    const r = d.getBoundingClientRect();
    // A dot counts as 'hovered' within 22 px.
    if (Math.hypot(e.clientX - (r.left + 3), e.clientY - (r.top + 3)) < 22) fp = parseInt(d.dataset.i);
  });
  mEl.querySelectorAll('.pt-frame').forEach(f => {
    f.classList.remove('drop');
    const r = f.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) fp = parseInt(f.dataset.i);
  });
  dPTi = fp;
  if (fp !== null) {
    const fr = mEl.querySelector('.pt-frame[data-i="' + fp + '"]');
    if (fr) fr.classList.add('drop');
  } ['trash-p', 'trash-a', 'trash-i'].forEach(id => {
    const tp = document.getElementById(id);
    if (tp) {
      const r = tp.getBoundingClientRect();
      tp.classList.toggle('hot', r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
    }
  });
}

/**
 * Pointer-up: finish the drag.
 *   over a trash zone (from a point) -> remove the assignment (kPT)
 *   over a point -> assign the item there, KEEPING its size/rotation/opacity/colour if it is the same item
 *                  (and clear the origin point if it came from another point)
 * Then refresh catalogue, board and counters.
 */
function onUD() {
  document.removeEventListener('pointermove', onMD);
  document.removeEventListener('pointerup', onUD);
  const ghX = parseFloat(gh.style.left), ghY = parseFloat(gh.style.top);  // v94: where the sign was let go
  gh.classList.remove('auto-new');
  gh.style.display = 'none';
  glbl.style.display = 'none';
  mEl.querySelectorAll('.pt-frame').forEach(f => f.classList.remove('drop'));
  const tp = document.getElementById('trash-p'),
    ta = document.getElementById('trash-a'),
    ti = document.getElementById('trash-i');
  const oT = (tp?.classList.contains('hot')) || (ta?.classList.contains('hot')) || (ti?.classList.contains('hot'));
  tp?.classList.remove('hot');
  ta?.classList.remove('hot');
  ti?.classList.remove('hot');
  if (dI && window.TMN_READY && tmnDropSign(dI, tmnPtr.x, tmnPtr.y)) { dI = null; dPTi = null; return; }   // v122: a sign let go on the staff of the TMN editor
  if (dI && dI.type === 'ustc') {  // v49: a USTc tile dropped on the board
    const it = dI;
    let pi = dPTi;
    dI = null;
    dPTi = null;
    if (typeof ucPlaneEnsure === 'function' && ucPlaneEnsure()) pi = null;  // v105: the USTc plane becomes the active plane (created if needed)
    ucDropEnd(it, pi);
    return;
  }
  if (dI && dPTi === null && !oT && AUTO_PT && (typeof autoPtAt === 'function')) {  // v94: auto mode — a new point where the sign was dropped
    const np = autoPtAt(ghX, ghY);
    if (np !== null) dPTi = np;
  }
  if (dI) {
    if (oT && dI.src === 'pt') {
      kPT(dI.ptIdx);
    } else if (dPTi !== null) {
      // v89: the point keeps its settings (size, rotation, opacity, colour, trajet…) when its sign changes; an item moved from
      // another point brings its own settings.
      const org = dI.src === 'pt' && dI.ptIdx !== dPTi ? asgn[dI.ptIdx] : null;
      if (org) delete asgn[dI.ptIdx];
      const ex = asgn[dPTi], keep = org || ex;
      const na = Object.assign(keep ? JSON.parse(JSON.stringify(keep)) : { params: { size: 100, rot: 0, opa: 100 }, color: null }, {
        type: dI.type,
        id: dI.id,
        name: dI.name
      });
      if (!na.params) na.params = { size: 100, rot: 0, opa: 100 };
      if (ex && dI.src !== 'pt' && ex.id !== dI.id && rpDefer(dPTi, na)) { /* v89: replacement rule of the point — the swap waits (RP.pend) */ }
      else asgn[dPTi] = na;
      sPT = dPTi;
      mSel = new Set([dPTi]);
      rH();
    }
    dI = null;
    dPTi = null;
    bProc();
    bAnim();
    bUSTi();
    bPTs();
    uC();
  }
}

/**
 * Grid layout: n points in `gC` columns, evenly spaced with a one-cell margin. Returns [{x,y}] in output px.
 */
function gC2(n, W, H) {
  const c = Math.max(1, Math.min(gC, n)),
    r = Math.ceil(n / c),
    px = W / (c + 1),
    py = H / (r + 1);
  return Array.from({
    length: n
  }, (_, i) => ({
    x: (i % c + 1) * px,
    y: (Math.floor(i / c) + 1) * py
  }));
}

/**
 * Random layout with an 8% margin. Returns [{x,y}] in output px.
 */
function rndC(n, W, H) {
  const mx = W * .08,
    my = H * .08;
  return Array.from({
    length: n
  }, () => ({
    x: mx + Math.random() * (W - 2 * mx),
    y: my + Math.random() * (H - 2 * my)
  }));
}

/**
 * Sets the target position of every point; when the glide speed vS is 0 the points jump there at once.
 */
function mvTo(tgs) {
  tgs.forEach((t, i) => {
    if (!pPos[i]) pPos[i] = {
      x: t.x,
      y: t.y
    };
    pTgt[i] = {
      x: t.x,
      y: t.y
    };
    if (vS === 0) pPos[i] = {
      x: t.x,
      y: t.y
    };
  });
}

/**
 * 'Grid' button: arrange the points in a grid.
 */
function aGrid() {
  disp = 'grid';
  mvTo(gC2(nPT, outW, outH));
  updD();
}

/**
 * 'Rand' button: arrange the points randomly (the layout is remembered in lRnd).
 */
function aRnd() {
  disp = 'rand';
  lRnd = rndC(nPT, outW, outH);
  mvTo(lRnd);
  updD();
}

/**
 * Highlights the active layout button (grid / rand).
 */
function updD() {
  document.getElementById('btn-grd').className = 'bbtn' + (disp === 'grid' ? ' grd' : '');
  document.getElementById('btn-rnd').className = 'bbtn' + (disp === 'rand' ? ' rnd' : '');
}

/**
 * Builds the 10 layout-preset buttons. Click = recall, Shift+click = clear the slot. Filled slots are highlighted.
 */
function bPUI() {
  const g = document.getElementById('pt-presets');
  g.innerHTML = '';
  for (let i = 0; i < 10; i++) {
    const b = document.createElement('div');
    b.className = 'preset-btn' + (pPre[i] ? ' filled' : '');
    b.textContent = i + 1;
    b.addEventListener('click', e => {
      if (e.shiftKey) {
        pPre[i] = null;
        bPUI();
      } else if (pPre[i]) rPre(i);
    });
    g.appendChild(b);
  }
}

/**
 * 'Save' button: stores the current layout in the first empty preset slot (slot 1 if all are full).
 */
function svPre() {
  const s = pPre.findIndex(p => !p);
  pPre[s < 0 ? 0 : s] = pPos.slice(0, nPT).map(p => ({
    ...p
  }));
  bPUI();
}

/**
 * Recalls preset i: sets the target positions (and jumps there if vS is 0).
 */
function rPre(i) {
  const p = pPre[i];
  if (!p) return;
  const n = Math.min(p.length, nPT);
  for (let j = 0; j < n; j++) {
    pTgt[j] = {
      ...p[j]
    };
    if (vS === 0) pPos[j] = {
      ...p[j]
    };
  }
}

/**
 * Rebuilds the board from scratch: for every point i it (re)creates
 *   1. the item canvas (if something is assigned) — placed under the marker layer (#meta-layer)
 *   2. the marker dot, and 3. the selection frame (only while the catalogue is open: frames are the drag/drop handles).
 * Canvas contents are redrawn every frame by the main loop (they are registered in the item's `cvs` array).
 * Call after any structural change: assignment, point count, resolution, selection.
 */
function bPTs() {
  const oa = getOA();
  if (!oa) return;
  // Start from scratch: drop every item canvas and marker, then recreate them below.
  oa.querySelectorAll('.ust-canvas').forEach(n => n.remove());
  mEl.innerHTML = '';
  const {
    W,
    H
  } = gWH();
  // Initial positions for points that don't exist yet (use the remembered random layout or a grid).
  const init = disp === 'fig' && FIG && FIG.type ? figPts(nPT, W, H, figSpinRot()) : disp === 'rand' && lRnd.length === nPT ? lRnd : gC2(nPT, W, H);
  for (let i = 0; i < nPT; i++) {
    if (!pPos[i]) pPos[i] = {
      x: init[i].x,
      y: init[i].y
    };
    if (!pTgt[i]) pTgt[i] = {
      x: init[i].x,
      y: init[i].y
    };
  }
  pPos.length = nPT;
  pTgt.length = nPT;
  for (let i = 0; i < nPT; i++) {
    const a = asgn[i];
    const p = a ? a.params : {
      size: 100,
      rot: 0,
      opa: 100
    };
    // On-board box size in px (BASE_SZ scaled by the item's size %).
    const sz = BASE_SZ * p.size / 100;
    let fw = sz,
      fh = sz;  // selection-frame size: a USTp's frame is its precomp (set below)
    if (a && a.type === 'anim') {
      const u = uaL.find(x => x.id === a.id);
      if (u) {
        u.cvs = u.cvs.filter(c => c.isConnected);
        const cv = document.createElement('canvas');
        cv.width = HD_SZ;
        cv.height = HD_SZ;
        cv.className = 'ust-canvas';
        cv.dataset.i = i;
        Object.assign(cv.style, {
          left: pPos[i].x + 'px',
          top: pPos[i].y + 'px',
          width: sz + 'px',
          height: sz + 'px',
          transform: 'translate(-50%,-50%) rotate(' + p.rot + 'deg)',
          opacity: p.opa / 100
        });
        u.cvs.push(cv);
        dA(cv.getContext('2d'), HD_SZ, u, mFx, a.color);
        oa.insertBefore(cv, mEl);
      }
    } else if (a && a.type === 'usti') {
      const u = uiL.find(x => x.id === a.id);
      if (u) {
        u.cvs = u.cvs.filter(c => c.isConnected);
        const cv = document.createElement('canvas');
        cv.width = HD_SZ;
        cv.height = HD_SZ;
        cv.className = 'ust-canvas';
        cv.dataset.i = i;
        Object.assign(cv.style, {
          left: pPos[i].x + 'px',
          top: pPos[i].y + 'px',
          width: sz + 'px',
          height: sz + 'px',
          transform: 'translate(-50%,-50%) rotate(' + p.rot + 'deg)',
          opacity: p.opa / 100
        });
        u.cvs.push(cv);
        dA(cv.getContext('2d'), HD_SZ, u, mFx, a.color);
        oa.insertBefore(cv, mEl);
      }
    } else if (a && a.type === 'ustc') {
      ucMakeCv(i, oa);  // v49
    } else if (a) {
      const u = uL.find(x => x.id === a.id);
      if (u) {
        u.cvs = u.cvs.filter(c => c.isConnected);
        const cv = document.createElement('canvas');
        // USTp canvases are 2x the visible box (overscan) so shapes swinging outside the box aren't clipped.
        // dataset.logsz tells the main loop the logical drawing size (HD_SZ) to pass to dU().
        // v43: the box is the precomp frame; the logical square is its reference side (max of w, h) and grows with it.
        const pc = precompOf(u),
          refSz = precompRef(pc) * p.size / 100,
          hd = procHd(refSz),
          trX = trjExt(i),   // v76: a stretched trajet needs a bigger canvas
          hdT = Math.max(48, Math.min(hd, Math.floor(4096 / trX))),
          ovSz = refSz * trX;
        fw = pc.w * p.size / 100;
        fh = pc.h * p.size / 100;
        cv.width = hdT * trX;
        cv.height = hdT * trX;
        cv.dataset.logsz = hdT;
        cv.dataset.trx = trX;
        cv.className = 'ust-canvas';
        cv.dataset.i = i;
        Object.assign(cv.style, {
          left: pPos[i].x + 'px',
          top: pPos[i].y + 'px',
          width: ovSz + 'px',
          height: ovSz + 'px',
          transform: 'translate(-50%,-50%) rotate(' + p.rot + 'deg)',
          opacity: p.opa / 100
        });
        u.cvs.push(cv);
        const inst = a.color ? {
          ...u,
          color: a.color
        } : u;
        dU(cv.getContext('2d'), hdT, u.t, trjInst(i, inst), mFx);
        oa.insertBefore(cv, mEl);
      }
    }
    // Marker dot (always) + selection frame (only while the catalogue is open).
    const dot = document.createElement('div');
    dot.className = 'pt-dot' + (a ? ' occ' : '') + (i === sPT ? ' sel' : '');
    dot.dataset.i = i;
    dot.style.left = pPos[i].x + 'px';
    dot.style.top = pPos[i].y + 'px';
    dot.addEventListener('click', e => {
      e.stopPropagation();
      // v43: two quick clicks on an occupied point = open its editor (same timing rule as the frames, see SECTION 13b).
      const now = performance.now();
      if (ptLastDown.i === i && now - ptLastDown.t < 380) {
        ptLastDown = {
          i: -1,
          t: 0
        };
        if (e.metaKey || e.ctrlKey) openPointEditor(i);
        else xfEnter(i);
        return;
      }
      ptLastDown = {
        i,
        t: now
      };
      selPT(i, e.shiftKey);
    });
    dot.addEventListener('dblclick', e => e.stopPropagation());  // the board-level double-click (SECTION 13l) must not run a second time
    mEl.appendChild(dot);
    if (cO) {
      const fr = document.createElement('div');
      fr.className = 'pt-frame' + (a ? ' occ' : '') + (mSel.has(i) || i === sPT ? ' sel' : '');
      fr.dataset.i = i;
      fr.style.left = pPos[i].x + 'px';
      fr.style.top = pPos[i].y + 'px';
      fr.style.width = fw + 'px';
      fr.style.height = fh + 'px';
      if (a) {
        const kill = document.createElement('div');
        kill.className = 'pt-kill';
        kill.textContent = 'x';
        kill.addEventListener('pointerdown', e => {
          e.stopPropagation();
          kPT(i);
        });
        fr.appendChild(kill);
        fr.addEventListener('pointerdown', e => {
          if (e.target.classList.contains('pt-kill')) return;
          e.stopPropagation();
          // v43: two quick presses on the same point = open the editor of its item (Alt = arm 'move mode' instead).
          // Timed here because selPT() rebuilds this frame on the first press, so 'dblclick' would be lost.
          const now = performance.now();
          if (ptLastDown.i === i && now - ptLastDown.t < 380) {
            ptLastDown = {
              i: -1,
              t: 0
            };
            e.preventDefault();
            if (e.altKey) armMT(i);
            else if (e.metaKey || e.ctrlKey) openPointEditor(i);  // v44: Cmd / Ctrl + double-click = the item's editor
            else xfEnter(i);  // v44: a plain double-click turns the transform handles on (SECTION 13l)
            return;
          }
          ptLastDown = {
            i,
            t: now
          };
          selPT(i, e.shiftKey);
          sDFPT(e, i);
        });
      } else {
        fr.addEventListener('click', e => {
          e.stopPropagation();
          selPT(i, e.shiftKey);
        });
      }
      fr.addEventListener('dblclick', e => {
        e.stopPropagation();
        // Empty point: double-click arms 'move mode'. (An occupied point opens its editor, see the pointerdown above.)
        if (!asgn[i]) armMT(i);
      });
      mEl.appendChild(fr);
    }
  }
  xfSync();  // v44: the transform box follows the selected item
}

/**
 * Double-click on a point arms 'move mode': a hint appears and the NEXT double-click on the board moves the point there.
 */
function armMT(i) {
  mvArm = i;
  const oa = getOA();
  const r = oa.getBoundingClientRect();
  glbl.style.display = 'block';
  glbl.textContent = 'Double-clic pour deplacer PT' + (i + 1);
  glbl.style.left = (r.left + pPos[i].x * zoom) + 'px';
  glbl.style.top = (r.top + pPos[i].y * zoom + 18) + 'px';
}

/**
 * Kill: removes the item assigned to point i (the point itself stays) and refreshes the UI.
 */
function kPT(i) {
  if (!asgn[i]) return;
  if (asgn[i].type === 'ustc') { ucKill(i); return; }  // v49
  delete asgn[i];
  if (sPT === i) {
    sPT = null;
    rH();
  }
  mSel.delete(i);
  bPTs();
  bProc();
  uC();
}

/**
 * Called every frame with dt (s): glides each point toward its target and moves its canvas, dot and frame.
 * Speed = (128 - vS) px/s, so a HIGHER 'Vit.' slider value is SLOWER; vS = 0 means no glide (instant).
 */
function aPTs(dt) {
  const oa = getOA();
  for (let i = 0; i < nPT; i++) {
    if (!pPos[i] || !pTgt[i]) continue;
    const tx = pTgt[i].x,
      ty = pTgt[i].y;
    if (vS === 0) {
      pPos[i].x = tx;
      pPos[i].y = ty;
    } else {
      const spd = 128 - vS,
        dx = tx - pPos[i].x,
        dy = ty - pPos[i].y,
        d = Math.sqrt(dx * dx + dy * dy);
      if (d < .5) {
        pPos[i].x = tx;
        pPos[i].y = ty;
      } else {
        const s2 = Math.min(spd * dt, d);
        pPos[i].x += dx / d * s2;
        pPos[i].y += dy / d * s2;
      }
    }
    const uc = oa?.querySelector('.ust-canvas[data-i="' + i + '"]');
    if (uc) {
      uc.style.left = pPos[i].x + 'px';
      uc.style.top = pPos[i].y + 'px';
    }
    const dot = mEl.querySelector('.pt-dot[data-i="' + i + '"]');
    if (dot) {
      dot.style.left = pPos[i].x + 'px';
      dot.style.top = pPos[i].y + 'px';
    }
    const fr = mEl.querySelector('.pt-frame[data-i="' + i + '"]');
    if (fr) {
      fr.style.left = pPos[i].x + 'px';
      fr.style.top = pPos[i].y + 'px';
    }
  }
  xfSync();
}
// Box selection: pressing on the empty board background (not on a point) starts a selection rectangle.
// Without Shift the previous selection is cleared first.
const oaEl = getOA();
oaEl.addEventListener('pointerdown', e => {
  if (e.target !== oaEl && e.target !== mEl) return;
  if (dI) return;
  bxSel = true;
  const pos = toOut(e.clientX, e.clientY);
  bxSt = pos;
  bxEl.style.cssText = 'left:' + pos.x + 'px;top:' + pos.y + 'px;width:0;height:0;display:block';
  if (!e.shiftKey) {
    mSel.clear();
    sPT = null;
  }
  document.addEventListener('pointermove', onBM);
  document.addEventListener('pointerup', onBU);
});

/**
 * Pointer-move while box-selecting on the board: redraws the rectangle and previews which frames are inside.
 */
function onBM(e) {
  if (!bxSel) return;
  const pos = toOut(e.clientX, e.clientY);
  const x = Math.min(bxSt.x, pos.x),
    y = Math.min(bxSt.y, pos.y),
    w = Math.abs(pos.x - bxSt.x),
    h = Math.abs(pos.y - bxSt.y);
  bxEl.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;display:block';
  for (let i = 0; i < nPT; i++) {
    if (!pPos[i]) continue;
    const inB = pPos[i].x >= x && pPos[i].x <= x + w && pPos[i].y >= y && pPos[i].y <= y + h;
    const fr = mEl.querySelector('.pt-frame[data-i="' + i + '"]');
    if (fr) fr.classList.toggle('box-sel', inB);
  }
}

/**
 * Pointer-up of a box selection: adds every point inside the rectangle to the selection.
 * A tiny rectangle (a plain click on the background) just clears the selection and refreshes.
 */
function onBU() {
  bxSel = false;
  document.removeEventListener('pointermove', onBM);
  document.removeEventListener('pointerup', onBU);
  const w = parseFloat(bxEl.style.width),
    h = parseFloat(bxEl.style.height);
  bxEl.style.display = 'none';
  if (w < 3 && h < 3) {
    bPTs();
    rH();
    return;
  }
  const x = parseFloat(bxEl.style.left),
    y = parseFloat(bxEl.style.top);
  for (let i = 0; i < nPT; i++) {
    if (!pPos[i]) continue;
    if (pPos[i].x >= x && pPos[i].x <= x + w && pPos[i].y >= y && pPos[i].y <= y + h) mSel.add(i);
  }
  if (mSel.size > 0) sPT = [...mSel][0];
  bPTs();
  rH();
}
// Second half of 'move a point': after armMT(i), a double-click on empty board moves point i there.
oaEl.addEventListener('dblclick', e => {
  if (e.target.closest('.pt-frame')) return;
  if (mvArm === null) return;
  const pos = toOut(e.clientX, e.clientY);
  if (typeof ptAnimTo === 'function') ptAnimTo([mvArm], [pos], ptDur());  // v100: in « Durée » beats
  else { pTgt[mvArm] = pos; if (vS === 0) pPos[mvArm] = { ...pos }; }
  mvArm = null;
  glbl.style.display = 'none';
});

/**
 * Selects point i. Shift toggles it inside a multi-selection; otherwise it becomes the only selected point.
 */
/* v74: SIZE OF THE SELECTED SIGN (top bar). The frame of a USTp on the board is its precomp (w x h, output px at 100 %) x its size %.
   The sign is drawn in the square of side max(w, h) : setting W x H sets the frame (and the drawing follows the longer side). */
/* v85: SIGN SIZE, in the title bar of the USTp editor: the frame (precomp, output px at 100 %) of the USTp being edited. */
function sgszCible() {
  if (!document.getElementById('sgsz-bar') || sId == null || String(sId).startsWith('uc:')) return null;
  const u = uL.find(x => x.id === sId);
  return u ? { u } : null;
}
/** The sign as it is being edited (the draft in the editor), else the applied one. */
function sgszGen(u) { try { const w = genWin(); if (w && w.GEN.lit) return JSON.parse(w.GEN.lit()); } catch (e) {} return u.gen; }
let SGSZ_T = 0;
function sgszMaj() {
  const c = sgszCible(); if (!c) return;
  const w = document.getElementById('sgsz-w'), h = document.getElementById('sgsz-h');
  if (Date.now() - SGSZ_T < 1200) return;   // being set
  const pc = precompOf(c.u), ed = e => e.nextElementSibling && e.nextElementSibling.classList.contains('editing');
  if (!ed(w)) { if (+w.value !== pc.w) w.value = pc.w; if (typeof scrubRefresh === 'function') scrubRefresh(w); }
  if (!ed(h)) { if (+h.value !== pc.h) h.value = pc.h; if (typeof scrubRefresh === 'function') scrubRefresh(h); }
}
/** Bounding box of the whole cycle of a sign, as half-extents around the centre in units of its drawing square (0.5 = the square's edge). */
function sgszEtendue(u) {
  const S = 240, C = 720, cv = document.createElement('canvas'); cv.width = cv.height = C; const x = cv.getContext('2d');
  const D = u.gen ? Math.max(.1, +u.gen.duree || 2.4) : Math.max(.5, (u.cycle && +u.cycle.duration) || 4);
  let x0 = C, y0 = C, x1 = -1, y1 = -1;
  for (let k = 0; k < 32; k++) {
    try { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, C, C); x.save(); dU(x, S, D * k / 32 + 1e-3, u, {}); x.restore(); } catch (e) { continue; }
    const d = x.getImageData(0, 0, C, C).data;
    for (let yy = 0; yy < C; yy += 2) for (let xx = 0; xx < C; xx += 2) if (d[(yy * C + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
  }
  if (x1 < 0) return null;
  const c = C / 2; return { hx: Math.max(c - x0, x1 - c, 2) / S, hy: Math.max(c - y0, y1 - c, 2) / S };
}
function sgszPose(w, h) {
  const c = sgszCible(); if (!c) return; SGSZ_T = 0;
  c.u.precomp = { w: Math.max(8, Math.min(7680, Math.round(w))), h: Math.max(8, Math.min(7680, Math.round(h))) };
  if (sSt) sSt.precomp = Object.assign({}, c.u.precomp);   // the draft agrees (Appliquer keeps it)
  bPTs(); bProc(); rH(); sgszMaj();
  const pw = document.getElementById('pc-w'), ph = document.getElementById('pc-h'); if (pw) { pw.value = c.u.precomp.w; ph.value = c.u.precomp.h; }
}
document.addEventListener('input', e => { if (e.target && (e.target.id === 'sgsz-w' || e.target.id === 'sgsz-h')) SGSZ_T = Date.now(); }, true);
document.addEventListener('change', e => {
  if (!e.target || (e.target.id !== 'sgsz-w' && e.target.id !== 'sgsz-h')) return;
  const w = +document.getElementById('sgsz-w').value, h = +document.getElementById('sgsz-h').value; if (w > 0 && h > 0) sgszPose(w, h);
}, true);
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('#sgsz-fit, #sgsz-anim'); if (!b) return;
  const c = sgszCible(); if (!c) return;
  if (b.id === 'sgsz-fit') { sgszPose(outW, outH); kbToast('Le cadre du signe = le plateau (' + outW + ' × ' + outH + ')'); return; }
  const ext = sgszEtendue({ gen: sgszGen(c.u), cycle: c.u.cycle }); if (!ext) return;
  const pc = precompOf(c.u), ref = precompRef(pc), k = Math.min(outW / (2 * ext.hx * ref), outH / (2 * ext.hy * ref)) * .98;   // the animation touches the board, no more
  sgszPose(pc.w * k, pc.h * k); kbToast('Cadre ajusté : toute l\'animation tient dans le plateau à 100 %');
}, true);
setInterval(sgszMaj, 400);

/* v77: TRAJET USTp. A generator sign may carry an axis sign.trajet = {a:[x,y], b:[x,y], mode?} (units of its drawing square, 0 = centre).
   On the board a trajet item goes FROM ONE BOARD POINT TO ANOTHER: departure A = the point it is assigned to (i), arrival B = another
   board point (asgn[i].trjB = its index). There is no centre point: the item's canvas is centred on A and the sign is placed inside it
   (its own placement sx, sy, srot, echelle) so that its a lands on A and its b on B; when the points move, the sign follows.
   Two modes (asgn[i].trjMode, default = the sign's trajet.mode, else 'chemin'):
     'chemin'  : the shapes keep their size (size %), only the path stretches — the generator multiplies every POSITION by m (sign.trjK) ;
     'echelle' : the whole sign turns and scales with the axis.
   Handles: drag B onto another point to re-attach it; drag A onto an empty point to move the item there. */
function trjInfo(i) {
  const a = i != null ? asgn[i] : null;
  if (!a || a.type === 'anim' || a.type === 'usti' || a.type === 'ustc') return null;
  const u = uL.find(x => x.id === a.id), T = u && u.gen && u.gen.trajet;
  if (!T || !T.a || !T.b || !pPos[i]) return null;
  const j = Number.isInteger(a.trjB) && a.trjB !== i && a.trjB < nPT && pPos[a.trjB] ? a.trjB : null;
  return { i, a, u, T, j, mode: a.trjMode || T.mode || 'chemin' };
}
const trjRot = (x, y, r) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
/** Geometry of a trajet item: A, B (board px), drawing side ref, path factor m, scale et, inner rotation rt, canvas extent X (in ref). */
function trjGeo(c) {
  const ref = precompRef(precompOf(c.u)) * c.a.params.size / 100, ri = (c.a.params.rot || 0) * Math.PI / 180, A = c.a._trjA || pPos[c.i];
  const ds = [c.T.b[0] - c.T.a[0], c.T.b[1] - c.T.a[1]], Ls = Math.max(1e-6, Math.hypot(ds[0], ds[1]));
  let B = c.a._trjB || (c.j != null ? pPos[c.j] : null);
  if (!B) { const v = trjRot(ds[0] * ref, ds[1] * ref, ri); B = { x: A.x + v[0], y: A.y + v[1] }; }
  const d = [B.x - A.x, B.y - A.y], L = Math.max(1, Math.hypot(d[0], d[1])), dl = trjRot(d[0], d[1], -ri), rt = Math.atan2(dl[1], dl[0]) - Math.atan2(ds[1], ds[0]),
    m = c.mode === 'chemin' ? L / (ref * Ls) : 1, et = c.mode === 'chemin' ? 1 : L / (ref * Ls);
  return { A, B, L, ref, m, et, rt, X: Math.max(PROC_OVERSCAN, 2 * L / ref + 2 * Math.max(1, et) + .5) };
}
function trjAB(c) { const g = trjGeo(c); return { A: g.A, B: g.B, ref: g.ref }; }
function trjExt(i) { const c = trjInfo(i); return c ? trjGeo(c).X : PROC_OVERSCAN; }
function trjCropX(i) { const c = trjInfo(i); return c ? trjGeo(c).X : null; }
/** The sign to draw for board item i: a copy placed so that its a sits on A (the canvas centre) and its b on B (kept while nothing changes). */
const trjGenC = new WeakMap();
function trjInst(i, inst) {
  const c = trjInfo(i); if (!c || !inst.gen) return inst;
  const g = trjGeo(c), sg = c.u.gen, eo = sg.echelle == null ? 1 : +sg.echelle, ro = (+sg.srot || 0) * Math.PI / 180, ox = +sg.sx || 0, oy = +sg.sy || 0;
  const am = g.et * g.m, t = trjRot(c.T.a[0] * am, c.T.a[1] * am, g.rt), o = trjRot(ox * g.et, oy * g.et, g.rt);
  const P = { sx: +(o[0] - t[0]).toFixed(5), sy: +(o[1] - t[1]).toFixed(5), srot: +((g.rt + ro) * 180 / Math.PI).toFixed(3), echelle: +(g.et * eo).toFixed(5), trjK: +g.m.toFixed(5) };
  const key = JSON.stringify(P);
  let e = trjGenC.get(c.a);
  if (!e || e.src !== sg || e.key !== key) { e = { src: sg, key, g: Object.assign({}, sg, P) }; trjGenC.set(c.a, e); }
  return Object.assign({}, inst, { gen: e.g });
}
/** The board canvas of a trajet holds the path: rebuilt (debounced) when the axis outgrows it, or shrinks a lot. */
let trjRebT = 0;
function trjCheck(i, cv) {
  const c = trjInfo(i); if (!c) return;
  const X = trjGeo(c).X, have = +cv.dataset.trx || PROC_OVERSCAN;
  if ((X > have * 1.02 || X < have * .6) && !trjRebT) trjRebT = setTimeout(() => { trjRebT = 0; bPTs(); }, 120);
}
/** A trajet without a valid arrival point gets the board point that best continues its direction. */
function trjDefautB(c) {
  const ri = (c.a.params.rot || 0) * Math.PI / 180, ds = [c.T.b[0] - c.T.a[0], c.T.b[1] - c.T.a[1]], Ls = Math.hypot(ds[0], ds[1]) || 1,
    v = trjRot(ds[0] / Ls, ds[1] / Ls, ri), A = pPos[c.i], tx = A.x + v[0] * outW * .3, ty = A.y + v[1] * outW * .3;
  let best = null, bd = 1e18;
  for (let k = 0; k < nPT; k++) if (k !== c.i && pPos[k]) { const dd = Math.hypot(pPos[k].x - tx, pPos[k].y - ty); if (dd < bd) { bd = dd; best = k; } }
  if (best != null) c.a.trjB = best;
}
function trjNear(p, sauf) {
  let best = null, bd = 1e18;
  for (let k = 0; k < nPT; k++) if (!sauf.includes(k) && pPos[k]) { const dd = Math.hypot(pPos[k].x - p.x, pPos[k].y - p.y); if (dd < bd) { bd = dd; best = k; } }
  return best != null && bd * zoom < 30 ? best : null;
}
let trjOv = null, trjDrag = null, trjPtr = null, trjLastT = 0;
const trjAlpha = {};   // item index -> current opacity of its metadata (axis, handles, labels)
let trjRect = null;
document.addEventListener('pointermove', e => { trjPtr = { x: e.clientX, y: e.clientY }; trjRect = null; }, true);
/** Show a trajet's metadata for a while (it was just placed, re-attached or switched), then let it fade. */
const trjT = new WeakMap();   // item -> time of its last gesture (kept out of the document, so out of undo and saves)
function trjMontre(a) { if (a) trjT.set(a, performance.now()); }
const TRJ_TENUE = 2500, TRJ_FONDU_IN = .15, TRJ_FONDU_OUT = .7;   // ms shown after a gesture ; fade in / fade out (s)
function trjDistSeg(p, A, B) { const dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.y - A.y) * dy) / l2)); return Math.hypot(p.x - A.x - t * dx, p.y - A.y - t * dy); }
/* v78: the metadata of a trajet (axis, A / B handles, labels, mode switch) shows while it is being placed or handled, and while the
   pointer hovers its axis; otherwise it fades out. */
function trjDraw() {
  requestAnimationFrame(trjDraw);
  const oa = getOA(); if (!oa) return;
  if (!trjOv || !trjOv.isConnected) {
    trjOv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    trjOv.id = 'trj-ov';
    trjOv.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:60';
    oa.appendChild(trjOv);
    trjOv.addEventListener('pointerdown', trjDown);
  }
  const now = performance.now(), dt = Math.min(.1, (now - (trjLastT || now)) / 1000); trjLastT = now;
  let any = false; for (const k in asgn) if (trjInfo(+k)) { any = true; break; }
  if (!any) { if (trjOv._h) { trjOv.innerHTML = ''; trjOv._h = ''; } return; }   // v79: no trajet, nothing to do
  // every trajet on the board needs an arrival point (a new one: it has just been placed)
  for (const k in asgn) { const c = trjInfo(+k); if (c && c.j == null && !trjDrag) { trjDefautB(c); trjMontre(c.a); if (c.a.trjB != null) bPTs(); } }
  const z = zoom || 1, r0 = trjRect || (trjRect = oa.getBoundingClientRect());
  const P = trjPtr && trjPtr.x >= r0.left && trjPtr.x <= r0.right && trjPtr.y >= r0.top && trjPtr.y <= r0.bottom ? { x: (trjPtr.x - r0.left) / z, y: (trjPtr.y - r0.top) / z } : null;
  let h = '';
  for (const k in asgn) {
    const i = +k, c = trjInfo(i);
    if (!c) { delete trjAlpha[i]; continue; }
    const g = trjGeo(c), drag = trjDrag && trjDrag.c.i === i;
    const vu = drag || (now - (trjT.get(c.a) || 0) < TRJ_TENUE) || (P && trjDistSeg(P, g.A, g.B) * z < 26);
    let al = trjAlpha[i] || 0;
    al = vu ? Math.min(1, al + dt / TRJ_FONDU_IN) : Math.max(0, al - dt / TRJ_FONDU_OUT);
    trjAlpha[i] = al;
    if (al < .01) continue;
    const r = 8 / z, w = 2 / z, an = Math.atan2(g.B.y - g.A.y, g.B.x - g.A.x), L = 14 / z, mx = (g.A.x + g.B.x) / 2, my = (g.A.y + g.B.y) / 2;
    h += '<g opacity="' + al.toFixed(2) + '">'
      + '<line x1="' + g.A.x + '" y1="' + g.A.y + '" x2="' + g.B.x + '" y2="' + g.B.y + '" stroke="#ff9a3c" stroke-width="' + w + '" stroke-dasharray="' + 8 / z + ' ' + 6 / z + '"/>'
      + '<path d="M' + g.B.x + ' ' + g.B.y + 'L' + (g.B.x - L * Math.cos(an - .4)) + ' ' + (g.B.y - L * Math.sin(an - .4)) + 'L' + (g.B.x - L * Math.cos(an + .4)) + ' ' + (g.B.y - L * Math.sin(an + .4)) + 'Z" fill="#ff9a3c" opacity=".55"/>';
    [['a', g.A, 'A'], ['b', g.B, 'B']].forEach(([kk, p, l]) => {
      h += '<circle data-trj="' + i + '" data-h="' + kk + '" cx="' + p.x + '" cy="' + p.y + '" r="' + r + '" fill="rgba(255,154,60,.25)" stroke="#ff9a3c" stroke-width="' + w + '" style="pointer-events:' + (al > .3 ? 'all' : 'none') + ';cursor:grab"/>'
        + '<text x="' + (p.x + r * 1.4) + '" y="' + (p.y - r * 1.2) + '" fill="#ff9a3c" font-size="' + 12 / z + '" font-family="sans-serif" font-weight="bold" style="pointer-events:none">' + l + '</text>';
    });
    h += '<text data-trjm="' + i + '" x="' + mx + '" y="' + (my - 9 / z) + '" text-anchor="middle" fill="#ff9a3c" font-size="' + 11 / z + '" font-family="sans-serif" style="pointer-events:' + (al > .3 ? 'all' : 'none') + ';cursor:pointer">'
      + (c.mode === 'chemin' ? '⇄ taille fixe' : '⤢ à l\'échelle') + '</text>';
    if (drag && trjDrag.snap != null && pPos[trjDrag.snap]) { const p = pPos[trjDrag.snap]; h += '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + r * 2 + '" fill="none" stroke="#fff" stroke-width="' + w + '"/>'; }
    h += '</g>';
  }
  if (trjOv._h !== h) { trjOv.innerHTML = h; trjOv._h = h; }
}
function trjDown(e) {
  if (e.button !== 0) return;
  const tm = e.target.closest && e.target.closest('[data-trjm]');
  if (tm) {
    e.stopPropagation(); e.preventDefault();
    const c = trjInfo(+tm.dataset.trjm); if (!c) return;
    c.a.trjMode = c.mode === 'chemin' ? 'echelle' : 'chemin'; trjMontre(c.a); bPTs(); bProc(); rH();
    kbToast(c.a.trjMode === 'chemin' ? 'Trajet : les formes gardent leur taille, le chemin s\'allonge' : 'Trajet : tout le signe se met à l\'échelle de l\'axe');
    return;
  }
  const t = e.target.closest && e.target.closest('[data-trj]'); if (!t) return;
  const c = trjInfo(+t.dataset.trj); if (!c) return;
  e.stopPropagation(); e.preventDefault();
  const k = t.dataset.h;
  trjDrag = { c, k, snap: null };
  const mv = ev => {
    const p = toOut(ev.clientX, ev.clientY), snap = trjNear(p, k === 'b' ? [c.i] : (c.j != null ? [c.j] : []));
    trjDrag.snap = snap;
    const q = snap != null ? { x: pPos[snap].x, y: pPos[snap].y } : p;
    if (k === 'b') c.a._trjB = q; else c.a._trjA = q;
  };
  const up = () => {
    document.removeEventListener('pointermove', mv, true); document.removeEventListener('pointerup', up, true);
    const snap = trjDrag.snap; delete c.a._trjA; delete c.a._trjB; trjDrag = null; trjMontre(c.a);
    if (k === 'b') {
      if (snap != null) c.a.trjB = snap; else kbToast('B se pose sur un point du plateau');
    } else if (snap != null && snap !== c.i) {
      if (asgn[snap]) kbToast('Ce point est déjà occupé');
      else { asgn[snap] = c.a; delete asgn[c.i]; if (c.a.trjB === snap) c.a.trjB = c.i; selPT(snap, false); }
    } else if (snap == null) kbToast('A se pose sur un point libre du plateau');
    bPTs(); bProc(); rH(); if (typeof sgszMaj === 'function') sgszMaj();
  };
  document.addEventListener('pointermove', mv, true); document.addEventListener('pointerup', up, true);
}
requestAnimationFrame(trjDraw);

/* v79: OUTPUT DRAWING of a generator USTp — straight from the generator, in vector, at the output's resolution, instead of copying the
   board canvas (which had to be rastered every frame for that). ctx is already translated to the item's point and rotated, alpha set.
   Same crop as before: the precomp frame, or the enlarged square of a trajet. Returns false when the item is not a generator sign. */
function genOutFrame(u) {
  const g = u.gen, D = Math.max(.1, +g.duree || 2.4);
  return { f: (((u.t % D) + D) % D) / D, clk: { sec: u.t, bpm } };
}
const genOutC = new WeakMap();   // v87: board item -> its last rendered image for the output window
function genOut(ctx, idx, scl) {
  const a = asgn[idx], u = a && uL.find(x => x.id === a.id), w = u && u.gen && genWin();
  if (!w) return false;
  const inst = trjInst(idx, u), g = inst.gen, pc = precompOf(u), ref = precompRef(pc) * a.params.size / 100 * scl, X = trjCropX(idx),
    cw = X ? ref * X : ref * pc.w / precompRef(pc), ch = X ? ref * X : ref * pc.h / precompRef(pc), fr = genOutFrame(u),
    vib = mFx.vib || 0, def = mFx.deform || 0, jx = (Math.random() - .5) * (vib * 2 + def * .5) * scl, jy = (Math.random() - .5) * (vib * 2 + def * .5) * scl;
  if (w.GEN.tempo) w.GEN.tempo(bpm);
  const alpha = ctx.globalAlpha;
  // v87: without random FX, the sign is drawn ONCE PER IMAGE of its cycle (12.5 / s) into its own bitmap, then only laid down.
  // The bitmap covers only the part of the item's frame that falls inside the window (a trajet's frame can be huge).
  if (!vib && !def && !(mFx.particles > 0)) {
    const M = ctx.getTransform(), I = M.inverse(), ew = ctx.canvas;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [X, Y] of [[0, 0], [ew.width, 0], [0, ew.height], [ew.width, ew.height]]) { const q = I.transformPoint(new DOMPoint(X, Y)); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    x0 = Math.floor(Math.max(x0, -cw / 2)); y0 = Math.floor(Math.max(y0, -ch / 2)); x1 = Math.ceil(Math.min(x1, cw / 2)); y1 = Math.ceil(Math.min(y1, ch / 2));
    if (x1 <= x0 || y1 <= y0) return true;   // entirely outside the window
    const key = w.GEN.image(g, fr.f, fr.clk) + '|' + x0 + ',' + y0 + ',' + x1 + ',' + y1 + '|' + ref.toFixed(2);
    const odoc = ctx.canvas.ownerDocument || document;  // v99
    let CM = genOutC.get(a); if (!CM) { CM = new Map(); genOutC.set(a, CM); }
    let C = CM.get(odoc);
    if (!C || C.key !== key || C.g !== g) {
      const od = ctx.canvas.ownerDocument || document, cv = C && C.cv && C.cv.ownerDocument === od ? C.cv : od.createElement('canvas'), W = x1 - x0, H = y1 - y0;  // v95: cache in the document it is drawn into
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else cv.getContext('2d').clearRect(0, 0, W, H);
      const x = cv.getContext('2d'); x.save(); x.translate(-x0 - ref / 2, -y0 - ref / 2);
      try { w.GEN.dessine(x, ref, g, fr.f, fr.clk); } catch (e) {}
      x.restore(); C = { cv, key, g, x0, y0 }; CM.set(odoc, C);
    }
    ctx.drawImage(C.cv, C.x0, C.y0);
    return true;
  }
  let dc = ctx, off = null;
  if (alpha < .999) {   // the generator resets the alpha: draw in a layer, then lay it down with the item's opacity
    off = document.createElement('canvas'); off.width = Math.max(1, Math.ceil(cw)); off.height = Math.max(1, Math.ceil(ch));
    dc = off.getContext('2d'); dc.translate(cw / 2, ch / 2);
  } else { ctx.beginPath(); ctx.rect(-cw / 2, -ch / 2, cw, ch); ctx.clip(); }
  dc.save(); dc.translate(-ref / 2 + jx, -ref / 2 + jy);
  try { w.GEN.dessine(dc, ref, g, fr.f, fr.clk); } catch (e) {}
  dc.restore();
  const part = mFx.particles || 0;
  if (part > 0) {
    const pSz = mFx.pSize || 1.5, pSp = mFx.pSpread || 1, n = Math.max(1, Math.floor(part / 3));
    dc.fillStyle = mFx.pColor || '#fff';
    for (let k = 0; k < n; k++) { const an = Math.random() * Math.PI * 2, r = ref * .2 * (.4 + Math.random() * 1.6) * pSp; dc.globalAlpha = .25 + Math.random() * .55; dc.beginPath(); dc.arc(Math.cos(an) * r * .7, Math.sin(an) * r * .7, Math.max(.3, pSz * (.5 + Math.random()) * scl), 0, Math.PI * 2); dc.fill(); }
    dc.globalAlpha = 1;
  }
  if (off) { ctx.globalAlpha = alpha; ctx.drawImage(off, -cw / 2, -ch / 2); }
  ctx.globalAlpha = alpha;
  return true;
}
/** Fingerprint of what the output window shows; null = something must be redrawn every frame (bitmap items, random FX). */
function genOutSig(W, H) {
  if (PL && PL.list.some(p => p.kind === 'bg')) return null;   // v113: background plane (may move)
  if (typeof PV !== 'undefined' && (PV.on || PV.fade)) return null;   // v111: programme / fade: always paint
  if (PL && PL.list.length > 1) return null;   // v98: several planes: always paint
  if (typeof OUTS !== 'undefined' && OUTS && OUTS.length > 1) return null;   // v99: several outputs
  if (typeof FXB !== 'undefined' && FXB && FXB.some(f => f.on)) return null;   // v101: FX
  if ((mFx.vib || 0) > 0 || (mFx.deform || 0) > 0 || (mFx.particles || 0) > 0) return null;
  const w = genWin(); if (!w) return null;
  let s = W + 'x' + H + '|' + outW + 'x' + outH;
  for (const k in asgn) {
    const a = asgn[k]; if (!a || !pPos[k]) continue;
    const u = a.type !== 'anim' && a.type !== 'usti' && a.type !== 'ustc' ? uL.find(x => x.id === a.id) : null;
    if (!u || !u.gen) return null;
    const fr = genOutFrame(u), c = trjInfo(+k), B = c && c.j != null ? pPos[c.j] : null;
    s += '|' + k + ':' + w.GEN.image(u.gen, fr.f, fr.clk) + ':' + Math.round(pPos[k].x * 10) + ',' + Math.round(pPos[k].y * 10) + ':' + a.params.size + ',' + a.params.rot + ',' + a.params.opa + (a.params.blend || '') + (PL ? PL.list[PL.cur].opa + PL.list[PL.cur].blend + PL.list[PL.cur].vis : '')
      + (B ? ':' + Math.round(B.x * 10) + ',' + Math.round(B.y * 10) + (a.trjMode || '') : '') + ':' + (u.gen === u._gSeen ? '' : (u._gSeen = u.gen, Math.random()));
  }
  return s;
}

/* v87: EXPORT of a USTp from the editor — the sign as it is being edited, at its frame size (precomp L x H), N cycles, any frame rate.
   Encoding to Apple ProRes in the browser with ffmpeg.wasm (prores_ks): 422 HQ (black background) or 4444 with alpha.
   The ffmpeg core (≈32 MB) is loaded on first use: ./ffmpeg/ next to the player (works on a web server / GitHub Pages), else a CDN.
   If it cannot be loaded (offline), the export is a ZIP of PNG images plus a script that makes the ProRes with ffmpeg. */
const XP_CORE = ['./ffmpeg/', 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/', 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/'];
const XP_WORKER = `let M=null;self.onmessage=async e=>{const d=e.data;try{
 if(d.t==='load'){(0,eval)(d.core);M=await createFFmpegCore({wasmBinary:d.wasm});
   M.setLogger(l=>postMessage({t:'log',d:l.message}));M.setProgress(p=>postMessage({t:'prog',d:p.progress}));postMessage({id:d.id,ok:1})}
 else if(d.t==='write'){M.FS.writeFile(d.name,d.data);postMessage({id:d.id,ok:1})}
 else if(d.t==='exec'){M.exec(...d.args);const r=M.ret;M.reset();postMessage({id:d.id,ok:1,r})}
 else if(d.t==='read'){const b=M.FS.readFile(d.name);postMessage({id:d.id,ok:1,b},[b.buffer])}
 else if(d.t==='rm'){try{M.FS.unlink(d.name)}catch(x){}postMessage({id:d.id,ok:1})}
}catch(x){postMessage({id:d.id,err:String(x&&x.message||x)})}}`;
let xpFF = null;   // {w: worker, call(msg)} once loaded
async function xpFetch(url, txt) { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return txt ? r.text() : r.arrayBuffer(); }
async function xpLoad(onLog) {
  if (xpFF) return xpFF;
  let core = null, wasm = null, err = '';
  for (const base of XP_CORE) {
    try { onLog('Chargement de l\'encodeur (' + (base.startsWith('.') ? 'dossier local' : base.split('/')[2]) + ')…'); core = await xpFetch(base + 'ffmpeg-core.js', true); wasm = await xpFetch(base + 'ffmpeg-core.wasm'); break; }
    catch (e) { err = e.message; core = wasm = null; }
  }
  if (!core) throw new Error('encodeur introuvable (' + err + ')');
  const w = new Worker(URL.createObjectURL(new Blob([XP_WORKER], { type: 'text/javascript' }))), pend = {}; let n = 0;
  w.onmessage = e => { const d = e.data; if (d.t === 'log') { xpLastLog = d.d; return; } if (d.t === 'prog') { xpProg && xpProg(d.d); return; } const p = pend[d.id]; if (!p) return; delete pend[d.id]; d.err ? p[1](new Error(d.err)) : p[0](d); };
  const call = (m, tr) => new Promise((ok, ko) => { m.id = ++n; pend[m.id] = [ok, ko]; w.postMessage(m, tr || []); });
  onLog('Démarrage de l\'encodeur…'); await call({ t: 'load', core, wasm }, [wasm]);
  xpFF = { w, call }; return xpFF;
}
let xpLastLog = '', xpProg = null, xpStop = false;
/** ZIP without compression (PNG is already compressed). files: [{name, data: Uint8Array}] */
function xpZip(files) {
  const T = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[i] = c >>> 0; }
  const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), c = crc(f.data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true); h.setUint32(14, c, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, f.data);
    const z = new DataView(new ArrayBuffer(46)); z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint32(16, c, true); z.setUint32(20, f.data.length, true); z.setUint32(24, f.data.length, true); z.setUint16(28, nm.length, true);
    if (f.exec) z.setUint32(38, (0o100755 << 16) >>> 0, true), z.setUint16(4, 0x0314, true);
    z.setUint32(42, off, true); cen.push(new Uint8Array(z.buffer), nm); off += 30 + nm.length + f.data.length;
  }
  const cs = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function xpSave(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const XP_FMT = {
  hq: { lbl: 'ProRes 422 HQ (fond noir)', args: ['-c:v', 'prores_ks', '-profile:v', '3', '-vendor', 'apl0', '-pix_fmt', 'yuv422p10le'], alpha: false },
  a4: { lbl: 'ProRes 4444 avec transparence', args: ['-c:v', 'prores_ks', '-profile:v', '4', '-vendor', 'apl0', '-pix_fmt', 'yuva444p10le', '-alpha_bits', '16'], alpha: true },
  png: { lbl: 'Images PNG (ZIP)', alpha: true }
};
function xpNom(s) { return String(s || 'signe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'signe'; }
/** Renders the frames of the sign being edited: Uint8Array PNG per image. */
async function xpFrames(u, o, onLog) {
  const w = genWin(), g = sgszGen(u), pc = precompOf(u), W = pc.w * o.k, H = pc.h * o.k, ref = precompRef(pc) * o.k, D = Math.max(.1, +g.duree || 2.4);
  const n = Math.max(1, Math.round(D * o.fps * o.cycles)), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), out = [];
  if (w.GEN.tempo) w.GEN.tempo(bpm);
  for (let i = 0; i < n; i++) {
    if (xpStop) throw new Error('annulé');
    const sec = i / o.fps; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, W, H);
    if (!o.alpha) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); }
    x.save(); x.translate((W - ref) / 2, (H - ref) / 2); try { w.GEN.dessine(x, ref, g, (sec / D) % 1, { sec, bpm }); } catch (e) {} x.restore();
    const b = await new Promise(r => cv.toBlob(r, 'image/png')); out.push(new Uint8Array(await b.arrayBuffer()));
    if (i % 4 === 0) { onLog('Images : ' + (i + 1) + ' / ' + n); await new Promise(r => setTimeout(r, 0)); }
  }
  return { frames: out, W, H, n };
}
function xpScript(nom, o) {
  const a = XP_FMT[o.fmt === 'png' ? 'a4' : o.fmt].args.join(' ');
  return '#!/bin/bash\n# Fabrique la vidéo ProRes à partir des images PNG de ce dossier (il faut ffmpeg : brew install ffmpeg)\ncd "$(dirname "$0")"\n'
    + 'ffmpeg -y -framerate ' + o.fps + ' -i images/' + nom + '_%05d.png ' + a + ' "' + nom + '.mov" && echo "Fait : ' + nom + '.mov"\n';
}
async function xpRun(o, onLog) {
  const c = sgszCible(); if (!c) throw new Error('aucun USTp ouvert dans l\'éditeur');
  const nom = xpNom(c.u.name.replace(/^SETPA · /, '')), F = XP_FMT[o.fmt]; o.alpha = F.alpha;
  const R = await xpFrames(c.u, o, onLog), pad = i => String(i).padStart(5, '0');
  const zipPNG = why => {
    onLog('ZIP des images…');
    const files = R.frames.map((d, i) => ({ name: nom + '/images/' + nom + '_' + pad(i + 1) + '.png', data: d }));
    files.push({ name: nom + '/faire_prores.command', data: new TextEncoder().encode(xpScript(nom, o)), exec: true });
    files.push({ name: nom + '/LISEZMOI.txt', data: new TextEncoder().encode(nom + ' — ' + R.n + ' images, ' + R.W + ' x ' + R.H + ' px, ' + o.fps + ' images/s.\n' + (why ? 'La vidéo n\'a pas pu être encodée dans le navigateur (' + why + ').\n' : '') + 'Double-cliquer « faire_prores.command » fabrique la vidéo ProRes (ffmpeg doit être installé).\n') });
    xpSave(xpZip(files), nom + '_png.zip'); return nom + '_png.zip';
  };
  if (o.fmt === 'png') return zipPNG('');
  let ff;
  try { ff = await xpLoad(onLog); } catch (e) { return zipPNG(e.message); }
  onLog('Encodage ProRes…');
  for (let i = 0; i < R.n; i++) { await ff.call({ t: 'write', name: 'f' + pad(i) + '.png', data: R.frames[i] }, [R.frames[i].buffer]); }
  xpProg = p => onLog('Encodage ProRes… ' + Math.round(Math.max(0, Math.min(1, p)) * 100) + ' %');
  const r = await ff.call({ t: 'exec', args: ['-y', '-framerate', String(o.fps), '-i', 'f%05d.png', ...F.args, 'out.mov'] });
  xpProg = null;
  if (r.r) throw new Error('ffmpeg : ' + xpLastLog);
  const d = await ff.call({ t: 'read', name: 'out.mov' });
  for (let i = 0; i < R.n; i++) ff.call({ t: 'rm', name: 'f' + pad(i) + '.png' });
  ff.call({ t: 'rm', name: 'out.mov' });
  const file = nom + '_' + (o.fmt === 'a4' ? 'prores4444' : 'proresHQ') + '_' + R.W + 'x' + R.H + '.mov';
  xpSave(new Blob([d.b], { type: 'video/quicktime' }), file); return file;
}
function xpDialog() {
  const c = sgszCible(); if (!c) return;
  let d = document.getElementById('xp-dlg'); if (d) { d.remove(); return; }
  const pc = precompOf(c.u), g = sgszGen(c.u), D = Math.max(.1, +g.duree || 2.4);
  d = document.createElement('div'); d.id = 'xp-dlg';
  d.style.cssText = 'position:fixed;z-index:9999;right:24px;top:80px;width:300px;background:#1c1c1c;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:12px;color:#ddd;font:12px system-ui;box-shadow:0 8px 30px rgba(0,0,0,.6)';
  const sel = (id, opts, v) => '<select id="' + id + '" style="width:100%;background:#262626;color:#eee;border:1px solid #444;border-radius:4px;padding:3px">' + opts.map(([k, l]) => '<option value="' + k + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
  const row = (l, h) => '<div style="display:grid;grid-template-columns:86px 1fr;gap:6px;align-items:center;margin:6px 0"><span style="color:#999">' + l + '</span>' + h + '</div>';
  d.innerHTML = '<div style="font-weight:600;margin-bottom:6px">Exporter « ' + c.u.name.replace(/^SETPA · /, '') + ' »</div>'
    + row('Format', sel('xp-fmt', Object.entries(XP_FMT).map(([k, f]) => [k, f.lbl]), 'hq'))
    + row('Taille', sel('xp-k', [[1, pc.w + ' × ' + pc.h + ' px (cadre)'], [2, pc.w * 2 + ' × ' + pc.h * 2 + ' px (× 2)'], [.5, Math.round(pc.w / 2) + ' × ' + Math.round(pc.h / 2) + ' px (÷ 2)']], 1))
    + row('Cadence', sel('xp-fps', [[12.5, '12,5 images/s (celle du signe)'], [25, '25 images/s'], [30, '30 images/s'], [50, '50 images/s'], [60, '60 images/s']], 25))
    + row('Cycles', sel('xp-cyc', [1, 2, 4, 8, 16].map(k => [k, k + ' (' + (k * D).toFixed(1) + ' s)']), 1))
    + '<div id="xp-log" style="color:#8fd18f;min-height:16px;margin:8px 0 6px;font-size:11px"></div>'
    + '<div style="display:flex;gap:6px;justify-content:flex-end"><button class="toggle-btn" id="xp-cancel">Fermer</button><button class="toggle-btn" id="xp-go" style="background:rgba(80,220,120,.18);border-color:rgba(80,220,120,.5)">Exporter</button></div>'
    + '<div style="color:#777;font-size:10px;margin-top:8px;line-height:1.35">Le signe tel qu\'il est édité. Le premier export ProRes charge l\'encodeur (≈ 32 Mo, une connexion internet est nécessaire si le dossier « ffmpeg » n\'est pas à côté du player). Sans encodeur : ZIP d\'images PNG + script pour faire le ProRes.</div>';
  document.body.appendChild(d);
  const log = m => { const e = document.getElementById('xp-log'); if (e) e.textContent = m; };
  let run = false;
  d.querySelector('#xp-cancel').onclick = () => { if (run) { xpStop = true; return; } d.remove(); };
  d.querySelector('#xp-go').onclick = async () => {
    if (run) return; run = true; xpStop = false; const b = d.querySelector('#xp-go'); b.disabled = true; d.querySelector('#xp-cancel').textContent = 'Annuler';
    const o = { fmt: d.querySelector('#xp-fmt').value, k: +d.querySelector('#xp-k').value, fps: +d.querySelector('#xp-fps').value, cycles: +d.querySelector('#xp-cyc').value };
    try { const f = await xpRun(o, log); log('Enregistré : ' + f + ' (dossier Téléchargements)'); }
    catch (e) { log('Échec : ' + e.message); d.querySelector('#xp-log').style.color = '#ff9a7a'; }
    run = false; b.disabled = false; d.querySelector('#xp-cancel').textContent = 'Fermer';
  };
}
document.addEventListener('click', e => { if (e.target && e.target.id === 'xp-open') xpDialog(); }, true);

function selPT(i, shift) {
  if (shift) {
    if (mSel.has(i)) mSel.delete(i);
    else mSel.add(i);
    sPT = mSel.size > 0 ? [...mSel][mSel.size - 1] : null;
  } else {
    mSel = new Set([i]);
    sPT = i;
  }
  bPTs();
  bProc();
  rH();
}

/**
 * Refresh the bottom panel's 'UST sel.' column (name, size, rotation, opacity, colour) from the primary
 * selected point; shows defaults when nothing is selected. 'name+N' means N more points are selected.
 */
function rH() {
  const a = sPT !== null ? asgn[sPT] : null;
  document.getElementById('bnm').textContent = a ? (mSel.size > 1 ? a.name + '+' + (mSel.size - 1) : a.name) : '--';
  if (a) {
    const p = a.params;
    // v44: a size set with the mouse is not capped to the slider's range: the slider widens to hold it (back to 10..300 for ordinary sizes).
    const slSz = document.getElementById('sl-sz');
    slSz.max = Math.max(300, p.size);
    slSz.min = Math.min(10, p.size);
    slSz.value = p.size;
    if (typeof scrubRefresh === 'function') scrubRefresh(slSz);
    document.getElementById('ev-sz').textContent = p.size + '%';
    document.getElementById('sl-rt').value = p.rot;
    document.getElementById('ev-rt').textContent = p.rot + 'deg';
    document.getElementById('sl-op').value = p.opa;
    document.getElementById('ev-op').textContent = p.opa + '%';
    const col = a.color || '#ffffff';
    document.getElementById('ucolor').value = col;
    document.getElementById('usw').style.background = col;
  } else {
    document.getElementById('sl-sz').value = 100;
    document.getElementById('ev-sz').textContent = '100%';
    document.getElementById('sl-rt').value = 0;
    document.getElementById('ev-rt').textContent = '0deg';
    document.getElementById('sl-op').value = 100;
    document.getElementById('ev-op').textContent = '100%';
  }
}

/**
 * Updates the 'N active(s)' counter in the top bar (number of points that hold an item).
 */
function uC() {
  document.getElementById('cpill').textContent = Object.keys(asgn).length + ' active' + (Object.keys(asgn).length > 1 ? 's' : '');
}


