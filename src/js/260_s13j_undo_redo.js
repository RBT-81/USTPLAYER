/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13j — UNDO / REDO   (new in v43)
 *
 * Cmd/Ctrl+Z undoes, Cmd/Ctrl+Shift+Z (or Ctrl+Y) redoes; two buttons sit in the top bar. What is covered: the DOCUMENT —
 * the three catalogues (USTp / USTa / USTi), what is assigned to each point (and its size / rotation / opacity / colour), the
 * point count, layout and target positions, the 10 layout presets and the output resolution. Not covered, on purpose:
 * live performance knobs (master FX, tempo, glide speed), the view, and the editors' work in progress (the USTa editor has
 * its own undo button; a USTp editor edits a draft, so 'Appliquer' is one step).
 * HOW: no action is instrumented. undoTick() (every 200 ms) compares a cheap fingerprint of that state (undoPartsNow);
 * a change followed by UNDO_IDLE ms of rest becomes ONE history step, so a slider drag or a whole gesture is one step.
 * Each step remembers which parts changed ('affectations', 'points'...), shown in the toast and the button tooltips.
 * SAFETY: a change that happens while the user has not touched anything for UNDO_INPUT_WINDOW ms (window resize re-laying
 * the grid, bookkeeping...) is not a user edit: it is absorbed silently instead of creating a step.
 * Snapshots are cheap: USTp items are small data (deep copy); the (heavy) frame arrays of USTa / USTi are SHARED by reference,
 * which is safe because an edit replaces the array (u.frames = ...) instead of changing it in place.
 * ════════════════════════════════════════════════════════════════════════════ */

const UNDO_MAX = 100;  // steps kept
const UNDO_IDLE = 450;  // ms of rest that close a gesture into one step
const UNDO_INPUT_WINDOW = 4000;  // ms after the last user input during which a change counts as a user edit
let undoStack = [],  // [{snap, label}] oldest first
  redoStack = [],
  undoBase = null,  // snapshot of the last stable state = the state BEFORE the edit in progress
  undoParts = null,  // fingerprints of the state seen at the previous tick
  undoPending = null,  // {labels:Set} while an edit is in progress
  undoChangeAt = 0,  // time of the last change seen
  undoInputAt = 0;  // time of the last user input
const undoFrameVers = new WeakMap();
let undoFrameN = 0;

/** Stable small id for a frames array (an edit replaces the array, so a new array = new content). */
function undoFrameVer(arr) {
  if (!arr) return 0;
  if (!undoFrameVers.has(arr)) undoFrameVers.set(arr, ++undoFrameN);
  return undoFrameVers.get(arr);
}

/** Fingerprints of each part of the document (strings), ignoring time-driven fields and caches. */
function undoPartsNow() {
  const clean = (k, v) => (k === 'cvs' || k === 't' || k === 'playT' || (typeof k === 'string' && k[0] === '_')) ? undefined : v;
  const withFrames = (k, v) => k === 'frames' ? undoFrameVer(v) : clean(k, v);
  const r1 = p => p ? [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10] : null;
  return {
    'USTp': JSON.stringify(uL, clean),
    'USTa / USTi': JSON.stringify(uaL.concat(uiL), withFrames),
    'affectations': JSON.stringify(asgn),
    'points': JSON.stringify([nPT, gC, disp, pTgt.map(r1)]),
    'tableaux': JSON.stringify(brdSave()),
    'préréglages': JSON.stringify(pPre.map(p => p ? p.map(r1) : null)),
    'sortie': outW + 'x' + outH + '@' + outFPS
  };
}

function undoDiff(a, b) {
  return Object.keys(b).filter(k => !a || a[k] !== b[k]);
}

/** The state to come back to: USTp deep-copied, USTa / USTi shallow (frames arrays shared). */
function undoSnapshot() {
  const shallow = u => {
    const c = {};
    Object.keys(u).forEach(k => {
      if (k !== 'cvs') c[k] = u[k];
    });
    return c;
  };
  return {
    proc: uL.map(u => projItem(u, 'proc')),
    anim: uaL.map(shallow),
    usti: uiL.map(shallow),
    board: {
      nPT,
      gC,
      disp,
      pTgt: projPts(pTgt),
      pPre: pPre.map(p => p ? projPts(p) : null),
      asgn: JSON.parse(JSON.stringify(asgn)),
      brd: brdSave()
    },
    out: {
      w: outW,
      h: outH,
      fps: outFPS
    }
  };
}

/** Puts a snapshot back (through the app's own controls where a control mirrors the value). */
function undoApply(sn) {
  const liveT = {},
    livePlay = {};
  uL.forEach(u => liveT[u.id] = u.t);
  uaL.concat(uiL).forEach(u => livePlay[u.id] = u.playT);
  uL = sn.proc.map(u => {
    const c = JSON.parse(JSON.stringify(u));
    c.cvs = [];
    if (liveT[c.id] != null) c.t = liveT[c.id];  // keep the animation clock: no jump
    return c;
  });
  const reanim = u => Object.assign({}, u, {
    cvs: [],
    playT: livePlay[u.id] || 0
  });
  uaL = sn.anim.map(reanim);
  uiL = sn.usti.map(reanim);
  const o = sn.out;
  if (o.w !== outW || o.h !== outH || o.fps !== outFPS) {
    projSetField('inp-ow', o.w);
    projSetField('inp-oh', o.h);
    projSetField('inp-fps', o.fps);
    applyResolution();  // resets the points: they are put back just below
  }
  const b = sn.board;
  nPT = b.nPT;
  const nv = document.getElementById('nv');
  if (nv) nv.textContent = nPT;
  disp = b.disp;
  projCommit('sl-cols', b.gC);
  gC = b.gC;
  pTgt = projPts(b.pTgt).map(q => q || {
    x: 0,
    y: 0
  });
  pPos = pTgt.map(q => ({
    x: q.x,
    y: q.y
  }));
  pPre = Array(10).fill(null).map((_, i) => b.pPre && b.pPre[i] ? projPts(b.pPre[i]).filter(Boolean) : null);
  asgn = {};
  Object.keys(b.asgn).forEach(k => {
    const a = b.asgn[k];
    if (+k < nPT && a && catFind(a.type, a.id)) asgn[k] = JSON.parse(JSON.stringify(a));
  });
  if (b.brd) brdLoad(b.brd);  // v89
  // Selections that no longer exist.
  mSel = new Set([...mSel].filter(i => i < nPT));
  if (sPT !== null && (sPT >= nPT || !mSel.has(sPT))) sPT = mSel.size ? [...mSel][0] : null;
  if (catSel && !catFind(catSel.type, catSel.id)) catSel = null;
  // An editor whose item has just disappeared would edit a ghost: close it.
  if (sO && !catFind('proc', sId)) cSyn(false);
  if (animEdOpen && !catFind('anim', animEdId)) cAE(false);
  updD();
  bPUI();
  bProc();
  bAnim();
  bUSTi();
  bPTs();
  rH();
  uC();
}

/** Takes the present as the stable reference (after an undo / redo / project load, or an absorbed non-user change). */
function undoRebase() {
  undoParts = undoPartsNow();
  undoBase = undoSnapshot();
  undoPending = null;
}

function undoReset() {
  undoStack = [];
  redoStack = [];
  undoRebase();
  undoButtons();
}

/** Closes the edit in progress into a history step. */
function undoCommit() {
  if (!undoPending) return;
  undoStack.push({
    snap: undoBase,
    label: [...undoPending.labels].join(', ')
  });
  if (undoStack.length > UNDO_MAX) undoStack.shift();
  redoStack = [];
  undoBase = undoSnapshot();
  undoPending = null;
  undoButtons();
}

/** Called every 200 ms. */
function undoTick() {
  if (!undoParts) {
    undoRebase();
    return;
  }
  const now = Date.now(),
    parts = undoPartsNow(),
    changed = undoDiff(undoParts, parts);
  if (changed.length) {
    if (now - undoInputAt > UNDO_INPUT_WINDOW && !undoPending) {
      undoRebase();  // nobody touched anything: not a user edit
      return;
    }
    if (!undoPending) undoPending = {
      labels: new Set()
    };
    changed.forEach(l => undoPending.labels.add(l));
    undoParts = parts;
    undoChangeAt = now;
  } else if (undoPending && now - undoChangeAt >= UNDO_IDLE) undoCommit();
}

function undoDo() {
  undoCommit();  // an edit still in progress becomes the step to undo
  if (!undoStack.length) {
    kbToast('Rien à annuler');
    return;
  }
  const e = undoStack.pop();
  redoStack.push({
    snap: undoSnapshot(),
    label: e.label
  });
  undoApply(e.snap);
  undoRebase();
  undoButtons();
  kbToast('Annulé : ' + e.label);
}

function redoDo() {
  undoCommit();
  if (!redoStack.length) {
    kbToast('Rien à rétablir');
    return;
  }
  const e = redoStack.pop();
  undoStack.push({
    snap: undoSnapshot(),
    label: e.label
  });
  undoApply(e.snap);
  undoRebase();
  undoButtons();
  kbToast('Rétabli : ' + e.label);
}

function undoButtons() {
  const u = document.getElementById('undo-btn'),
    r = document.getElementById('redo-btn');
  if (u) {
    u.classList.toggle('dim', !undoStack.length);
    u.title = undoStack.length ? 'Annuler : ' + undoStack[undoStack.length - 1].label + ' (Cmd+Z)' : 'Rien à annuler';
  }
  if (r) {
    r.classList.toggle('dim', !redoStack.length);
    r.title = redoStack.length ? 'Rétablir : ' + redoStack[redoStack.length - 1].label + ' (Cmd+Maj+Z)' : 'Rien à rétablir';
  }
}

// ----- wiring -----
['pointerdown', 'pointermove', 'pointerup', 'keydown', 'wheel', 'input', 'change', 'click'].forEach(t => document.addEventListener(t, () => {
  undoInputAt = Date.now();
}, true));
document.getElementById('undo-btn').addEventListener('click', undoDo);
document.getElementById('redo-btn').addEventListener('click', redoDo);
document.addEventListener('keydown', function(e) {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
  const k = e.key.toLowerCase(),
    isUndo = k === 'z' && !e.shiftKey,
    isRedo = (k === 'z' && e.shiftKey) || (k === 'y' && !e.shiftKey);
  if (!isUndo && !isRedo) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;  // the field keeps its own undo
  if (uiDlg) return;
  if (kbFocus === 'editor') {
    // The USTa editor has its own (one-way) undo for its strokes.
    if (isUndo && animEdOpen && stageVisible('ae')) {
      e.preventDefault();
      undoAe();
    }
    return;
  }
  e.preventDefault();
  if (isUndo) undoDo();
  else redoDo();
});
setInterval(undoTick, 200);
setTimeout(undoReset, 1200);  // once the start-up (presets, autosave offer) has settled

