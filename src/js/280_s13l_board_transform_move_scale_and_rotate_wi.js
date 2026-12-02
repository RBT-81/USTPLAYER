/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13l — BOARD TRANSFORM: move, scale and rotate with the mouse   (new in v44)
 *
 * A DOUBLE-CLICK on an item turns its TRANSFORM BOX on: a blue frame, turned like the item, that stays visible whether the catalogue is open or
 * not (the point markers fade out at rest; this box does not). It is off otherwise, so nothing can be moved by accident while playing.
 * Escape, or selecting anything else (another point, an empty spot of the board), turns it off. Cmd / Ctrl + double-click, or Enter on the
 * selected item, opens the item's editor instead (the plain double-click used to).
 *   corner squares : SCALE (the 'Taille' %) about the item's centre, with NO upper limit (1 % floor); the selected items scale by the same factor
 *   round handle   : ROTATE (the 'Rotation' angle); Shift snaps to 15 degrees; the selected items turn by the same angle
 *   the body / drag : MOVE (all selected points move together); Shift keeps one axis; the point stays inside the output
 *   double-click   : on the round handle = rotation back to 0, on a corner = size back to 100 %
 *   outside the mode a drag on a point keeps its old job: carry the item to ANOTHER point (reassign / swap). The 'Déplacer' tool of the Edit bar
 *   still moves points at any time.
 * While dragging, only the CSS of the canvases changes (cheap); the board is rebuilt once when the gesture ends so that the
 * canvases are drawn again at their new resolution. The 'Taille' / 'Rotation' sliders and the undo history follow (the undo
 * step is closed by its usual rest of 0.45 s). The frame the box wraps is the same as the selection frame: the item's box
 * (BASE_SZ x size %), or the precomposition frame for a USTp.
 * ════════════════════════════════════════════════════════════════════════════ */

const XF_MIN = 1,
  XF_MAX = Infinity;  // size %: NO upper limit when scaling with the mouse (v44); the 1 % floor only keeps an item from vanishing
// (xfEl and xfDrag are declared with the other early state, see 'v44 — board transform box' near the top of the script.)

/** The on-board metrics of point i, in output px: fw x fh = the box the item wears, cs = the CSS side of its canvas (a USTp canvas is 2x its box). */
function ptMetrics(i) {
  const a = asgn[i],
    size = a ? a.params.size : 100;
  if (a && a.type !== 'anim' && a.type !== 'usti') {
    const u = uL.find(x => x.id === a.id);
    if (u) {
      const pc = precompOf(u);
      return {
        fw: pc.w * size / 100,
        fh: pc.h * size / 100,
        cs: precompRef(pc) * size / 100 * PROC_OVERSCAN
      };
    }
  }
  const sz = BASE_SZ * size / 100;
  return {
    fw: sz,
    fh: sz,
    cs: sz
  };
}

/** The resize cursor that matches a handle pointing at screen angle theta (degrees, 0 = east, clockwise). */
function xfCursor(theta) {
  const t = (theta % 180 + 180) % 180;
  return t < 22.5 || t >= 157.5 ? 'ew-resize' : t < 67.5 ? 'nwse-resize' : t < 112.5 ? 'ns-resize' : 'nesw-resize';
}

/** Puts the box on the primary selected item (or hides it). Called every frame, after each rebuild and each zoom. */
function xfSync() {
  if (!xfEl) return;
  if (xfOn && (sPT !== xfPT || !asgn[xfPT])) {  // another point got selected (or the item is gone): the mode ends
    xfOn = false;
    xfPT = null;
  }
  const i = sPT,
    a = i !== null ? asgn[i] : null;
  if (!xfOn || !a || !pPos[i] || dI) {
    xfEl.style.display = 'none';
    return;
  }
  const m = ptMetrics(i),
    rot = a.params.rot;
  xfEl.style.display = 'block';
  xfEl.style.left = pPos[i].x + 'px';
  xfEl.style.top = pPos[i].y + 'px';
  xfEl.style.width = m.fw + 'px';
  xfEl.style.height = m.fh + 'px';
  xfEl.style.transform = 'translate(-50%,-50%) rotate(' + rot + 'deg)';
  xfEl.style.setProperty('--xfs', String(1 / zoom));
  xfEl.classList.toggle('body', !cO);  // with the catalogue open the selection frame is the body (it also has the delete button)
  const base = {
    nw: 225,
    ne: 315,
    se: 45,
    sw: 135
  };
  xfEl.querySelectorAll('.xf-h').forEach(h => {
    h.style.cursor = xfCursor(base[h.dataset.h] + rot);
  });
}

/** Output-px coordinates of a pointer event (not clamped, unlike toOut). */
function xfPoint(e) {
  const r = getOA().getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / zoom,
    y: (e.clientY - r.top) / zoom
  };
}

/** The selected points that hold an item. */
function xfTargets() {
  return (mSel.size ? [...mSel] : sPT !== null ? [sPT] : []).filter(j => asgn[j]);
}

/** Cheap live update of one item while it is being scaled / rotated: its canvas and its selection frame. */
function xfLive(j) {
  const a = asgn[j];
  if (!a) return;
  const oa = getOA(),
    uc = oa && oa.querySelector('.ust-canvas[data-i="' + j + '"]'),
    m = ptMetrics(j);
  if (uc) {
    uc.style.width = m.cs + 'px';
    uc.style.height = m.cs + 'px';
    uc.style.transform = 'translate(-50%,-50%) rotate(' + a.params.rot + 'deg)';
  }
  const fr = mEl.querySelector('.pt-frame[data-i="' + j + '"]');
  if (fr) {
    fr.style.width = m.fw + 'px';
    fr.style.height = m.fh + 'px';
  }
}

/** A small label next to the pointer while a gesture runs (null hides it). */
function xfHud(txt, e) {
  if (txt === null) {
    glbl.style.display = 'none';
    return;
  }
  glbl.style.display = 'block';
  glbl.textContent = txt;
  glbl.style.left = (e.clientX + 16) + 'px';
  glbl.style.top = (e.clientY + 16) + 'px';
}

/** Moves the points ids with the pointer. thresh = px to travel before it starts; onClick runs if it never did. Shift keeps one axis. */
function ptMoveStart(e, ids, thresh, onClick) {
  const start = ids.map(j => Object.assign({
      j
    }, ptWhere(j))),
    sx = e.clientX,
    sy = e.clientY;
  let moved = false;

  function mv(ev) {
    if (!moved) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < thresh) return;
      moved = true;
      xfDrag = true;
    }
    let dx = (ev.clientX - sx) / zoom,
      dy = (ev.clientY - sy) / zoom;
    if (ev.shiftKey) {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    start.forEach(p => ptPut(p.j, Math.max(0, Math.min(outW, p.x + dx)), Math.max(0, Math.min(outH, p.y + dy)), true));
    xfSync();
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    xfDrag = false;
    if (!moved && onClick) onClick();
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}

/** Corner handle: scale the selected items about their centres by the ratio of the pointer's distance to the primary centre. */
function xfScaleStart(e) {
  const ids = xfTargets();
  if (!ids.length || sPT === null || !pPos[sPT]) return;
  e.preventDefault();
  e.stopPropagation();
  const c = {
      x: pPos[sPT].x,
      y: pPos[sPT].y
    },
    p0 = xfPoint(e),
    d0 = Math.max(4, Math.hypot(p0.x - c.x, p0.y - c.y)),
    start = ids.map(j => ({
      j,
      size: asgn[j].params.size
    }));
  xfDrag = true;

  function mv(ev) {
    const p = xfPoint(ev),
      k = Math.hypot(p.x - c.x, p.y - c.y) / d0;
    start.forEach(s => {
      asgn[s.j].params.size = Math.max(XF_MIN, Math.min(XF_MAX, Math.round(s.size * k)));
      xfLive(s.j);
    });
    xfHud('Taille ' + asgn[sPT].params.size + ' %', ev);
    xfSync();
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    xfDrag = false;
    xfHud(null);
    bPTs();  // the canvases are drawn again at their new resolution
    rH();  // the 'Taille' slider follows
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}

/** Round handle: rotate the selected items by the angle the pointer turns around the primary centre (Shift = steps of 15 degrees). */
function xfRotStart(e) {
  const ids = xfTargets();
  if (!ids.length || sPT === null || !pPos[sPT]) return;
  e.preventDefault();
  e.stopPropagation();
  const c = {
      x: pPos[sPT].x,
      y: pPos[sPT].y
    },
    p0 = xfPoint(e),
    a0 = Math.atan2(p0.y - c.y, p0.x - c.x),
    start = ids.map(j => ({
      j,
      rot: asgn[j].params.rot
    })),
    base = start.find(s => s.j === sPT) || start[0];
  xfDrag = true;

  function mv(ev) {
    const p = xfPoint(ev);
    let d = (Math.atan2(p.y - c.y, p.x - c.x) - a0) * 180 / Math.PI;
    if (ev.shiftKey) d = Math.round((base.rot + d) / 15) * 15 - base.rot;
    start.forEach(s => {
      asgn[s.j].params.rot = ((Math.round(s.rot + d) % 360) + 360) % 360;
      xfLive(s.j);
    });
    xfHud('Rotation ' + asgn[sPT].params.rot + '°', ev);
    xfSync();
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    xfDrag = false;
    xfHud(null);
    rH();  // the 'Rotation' slider follows (the canvases only needed their CSS turned)
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}

/** Turns the transform handles on for item i (a double-click). The selection is kept if it already holds i, so a group can be transformed. */
function xfEnter(i) {
  if (!asgn[i]) return;
  if (!mSel.has(i)) mSel = new Set([i]);
  sPT = i;
  xfPT = i;
  xfOn = true;
  bPTs();
  bProc();
  rH();
  kbToast('Transformation : glisser = déplacer · coins = taille · rond = rotation · Échap = quitter');
}

function xfOff() {
  if (!xfOn) return;
  xfOn = false;
  xfPT = null;
  xfSync();
}

/** The occupied point whose box (turned like its item) contains the output-px point (x, y); the one drawn last wins. */
function ptHit(x, y) {
  for (let i = nPT - 1; i >= 0; i--) {
    const a = asgn[i];
    if (!a || !pPos[i]) continue;
    const m = ptMetrics(i),
      r = -a.params.rot * Math.PI / 180,
      dx = x - pPos[i].x,
      dy = y - pPos[i].y,
      lx = dx * Math.cos(r) - dy * Math.sin(r),
      ly = dx * Math.sin(r) + dy * Math.cos(r);
    if (Math.abs(lx) <= m.fw / 2 && Math.abs(ly) <= m.fh / 2) return i;
  }
  return null;
}

// Escape leaves the transform mode (capture phase: it must win over the editors' own Escape); Enter opens the selected item's editor.
document.addEventListener('keydown', function(e) {
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
  if (uiDlg) return;
  if (e.key === 'Escape' && xfOn) {
    e.preventDefault();
    e.stopPropagation();
    xfOff();
    return;
  }
  if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && kbFocus === 'board' && sPT !== null && asgn[sPT] && !(t && t.closest && t.closest('button'))) {
    e.preventDefault();
    openPointEditor(sPT);
  }
}, true);

// A double-click ON an item anywhere on the board (also when the catalogue is closed and there are no selection frames): handles on,
// or with Cmd / Ctrl the editor. The item is found by geometry, so overlapping canvases and the USTp overscan do not matter.
getOA().addEventListener('dblclick', function(e) {
  const p = xfPoint(e),
    i = ptHit(p.x, p.y);
  if (i === null) return;
  if (e.metaKey || e.ctrlKey) openPointEditor(i);
  else xfEnter(i);
});

// ----- the box itself and its events -----
(function() {
  xfEl = document.createElement('div');
  xfEl.id = 'xf';
  xfEl.className = 'xf';
  xfEl.innerHTML = '<div class="xf-h" data-h="nw"></div><div class="xf-h" data-h="ne"></div><div class="xf-h" data-h="se"></div><div class="xf-h" data-h="sw"></div><div class="xf-rot" data-h="rot" title="Glisser pour tourner (Maj : pas de 15°, double-clic : 0°)"></div>';
  getOA().appendChild(xfEl);
  xfEl.addEventListener('pointerdown', function(e) {
    if (e.button !== 0) return;
    const h = e.target.closest && e.target.closest('[data-h]');
    if (h) {
      if (h.dataset.h === 'rot') xfRotStart(e);
      else xfScaleStart(e);
      return;
    }
    // The body (only when the catalogue is closed): move the selection; Alt = carry the item to another point.
    const ids = xfTargets();
    if (!ids.length) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.altKey) {
      sDFPT(e, sPT);
      return;
    }
    ptMoveStart(e, ids, 3);
  });
  xfEl.addEventListener('dblclick', function(e) {
    const h = e.target.closest && e.target.closest('[data-h]');
    e.stopPropagation();
    if (!h) {
      if ((e.metaKey || e.ctrlKey) && sPT !== null && asgn[sPT]) openPointEditor(sPT);  // Cmd / Ctrl + double-click = editor
      return;
    }
    xfTargets().forEach(j => {
      if (h.dataset.h === 'rot') asgn[j].params.rot = 0;
      else asgn[j].params.size = 100;
    });
    bPTs();
    rH();
  });
})();

