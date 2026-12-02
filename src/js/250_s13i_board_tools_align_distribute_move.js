/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13i — BOARD TOOLS: align / distribute / move   (new in v43)
 *
 * Until v42 the 'Alignement' buttons had no code and the 'Outil' buttons only changed their highlight.
 *   H     : puts the selected points on one horizontal line (their mean Y)      V : on one vertical line (their mean X)
 *   Dist. : spreads the selected points evenly between the two extremes, along the axis they cover most (3 points minimum)
 *   Tool 'Sélection' (default): a click selects, a drag carries the item to another point (reassign), as before; a drag MOVES the point only in
 *   transform mode (double-click on the item, SECTION 13l).   Tool 'Déplacer': dragging a point (or the group it belongs to) moves it;
 *   a second quick press still opens the item's editor. A moved point goes to the cursor at once (even with a glide speed).
 * Targets are the selected points (ptTargets, SECTION 13b); positions are output px; points stay inside the output frame.
 * ════════════════════════════════════════════════════════════════════════════ */

let toolMode = 'select';  // 'select' | 'move'

/** Current target position of point j (where it is going, else where it is). */
function ptWhere(j) {
  const p = pTgt[j] || pPos[j] || {
    x: 0,
    y: 0
  };
  return {
    x: p.x,
    y: p.y
  };
}

/** Sets point j's position (targets and current, so a glide speed does not delay the result). */
function ptPut(j, x, y, instant) {
  pTgt[j] = {
    x,
    y
  };
  if (instant || vS === 0) pPos[j] = {
    x,
    y
  };
}

/** mode: 'ah' (same Y), 'av' (same X), 'dist' (even spread). */
function alignPoints(mode) {
  const t = ptTargets(),
    need = mode === 'dist' ? 3 : 2;
  if (t.length < need) {
    kbToast('Sélectionnez au moins ' + need + ' points');
    return;
  }
  const P = t.map(j => Object.assign({
    j
  }, ptWhere(j)));
  if (mode === 'ah' || mode === 'av') {
    const axis = mode === 'ah' ? 'y' : 'x',
      mean = P.reduce((a, p) => a + p[axis], 0) / P.length;
    P.forEach(p => {
      if (axis === 'y') ptPut(p.j, p.x, mean);
      else ptPut(p.j, mean, p.y);
    });
    kbToast(mode === 'ah' ? 'Alignés horizontalement' : 'Alignés verticalement');
    return;
  }
  const span = k => Math.max(...P.map(p => p[k])) - Math.min(...P.map(p => p[k])),
    axis = span('x') >= span('y') ? 'x' : 'y',
    other = axis === 'x' ? 'y' : 'x';
  P.sort((a, b) => a[axis] - b[axis]);
  const lo = P[0][axis],
    step = (P[P.length - 1][axis] - lo) / (P.length - 1);
  P.forEach((p, k) => {
    const v = lo + k * step;
    if (axis === 'x') ptPut(p.j, v, p[other]);
    else ptPut(p.j, p[other], v);
  });
  kbToast('Points répartis');
}

document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', function() {
  const m = this.dataset.action;
  if (m === 'ah' || m === 'av' || m === 'dist') alignPoints(m);
}));

// Tool buttons (the highlight itself is handled by the older listener).
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', function() {
  toolMode = this.dataset.tool === 'move' ? 'move' : 'select';
  document.getElementById('board').classList.toggle('tool-move', toolMode === 'move');
}));

// Press on a point (frame or dot) with the 'Déplacer' tool, or on a selected point while the transform handles are on: select it and drag to
// MOVE it (and the group it belongs to). Capture phase on the marker layer, so the older handlers (select on press, drag to reassign) do not run.
// Tool 'Déplacer': the move starts at once; transform mode: after 4 px, so a plain click still just selects.
mEl.addEventListener('pointerdown', function(e) {
  if (e.button !== 0) return;
  const f = e.target.closest && e.target.closest('.pt-frame, .pt-dot');
  if (!f || e.target.closest('.pt-kill')) return;
  const i = parseInt(f.dataset.i, 10);
  if (isNaN(i)) return;
  // The 'Déplacer' tool always moves. With 'Sélection' a drag only moves while the TRANSFORM handles are on (double-click, SECTION 13l):
  // otherwise it keeps its old job - carry the item to another point - so nothing moves by accident while playing.
  const xfHere = toolMode === 'select' && xfOn && mSel.has(i);
  const freeMv = !xfHere && (!asgn[i] || e.altKey);  // v100: an empty point, or Alt + drag on an occupied one, moves the point
  if (toolMode !== 'move' && !xfHere && !freeMv) return;
  if (xfHere && e.altKey) return;  // Alt + drag, even then: carry the item to another point
  if (freeMv && typeof disp !== 'undefined' && disp !== 'custom' && typeof updD === 'function') { disp = 'custom'; if (typeof FIG_ANIM !== 'undefined') FIG_ANIM = null; updD(); }
  const now = performance.now();
  if (ptLastDown.i === i && now - ptLastDown.t < 380) return;  // second quick press: the normal handler opens the editor
  ptLastDown = {
    i,
    t: now
  };
  e.stopPropagation();
  e.preventDefault();
  if (e.shiftKey) {
    selPT(i, true);
    return;
  }
  const wasIn = mSel.has(i);
  if (!wasIn) selPT(i, false);
  const ids = mSel.size ? [...mSel] : [i];
  // A click (no move) on a point of a multiple selection keeps only that point, like in a graphics editor.
  ptMoveStart(e, ids, toolMode === 'move' ? 0 : 4, () => {
    if (wasIn && mSel.size > 1) selPT(i, false);
  });
}, true);

