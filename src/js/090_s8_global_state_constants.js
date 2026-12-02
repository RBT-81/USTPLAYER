/* ════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 8 — GLOBAL STATE & CONSTANTS
 *
 * All mutable application state lives here as plain top-level variables (no framework).
 * Names are short; the prefix tells you which part of the app owns the variable:
 *   u* / ua* / ui*   catalogue lists: USTp (procedural) / USTa (hand-drawn) / USTi (imported media)
 *   s*               USTp EDITOR ('synth panel') state — sSt is the draft being edited
 *   sCurve*, sBez*   curve-editor state            sWk*   workspace-preview zoom/pan
 *   ae*, animEd*     USTa (frame animation) editor state
 *   p*, nPT, asgn    anchor POINTS on the board and what is assigned to them
 *   m*               master/board selection + master FX       t* / g*  time (gT = global clock)
 * Functions follow a similar habit:  b* = (re)build DOM,  o* = open,  c* = close,
 *   d* = draw (dU, dA, dP) or delete (dUST, dAST, dUSTI),  s* = set/start,  k* = kill,  w* = wire events.
 * ════════════════════════════════════════════════════════════════════════════ */

let outW = 1920,  // output width in px
  outH = 1080,  // output height in px
  outFPS = 25,  // output frame rate
  zoom = .5,  // board view scale (1 = 100%)
  zMode = 'fit';  // 'fit' = auto-fit on resize | 'custom' = manual zoom
const BASE_SZ = 180;  // px size of a board item at 100% (item size slider scales it)
const ZSTEPS = [.05, .1, .15, .2, .25, .33, .5, .67, .75, 1, 1.25, 1.5, 2, 3];  // zoom presets for the +/- buttons
let uL = [],  // USTp instances (procedural)
  uaL = [],  // USTa animations (hand drawn)
  uiL = [],  // USTi sequences (imported video/images)
  cO = true,  // catalogue (left) panel open?
  oO = false,  // output (right) panel open?
  bO = false;  // bottom edit panel open?
const HD_SZ = 512;  // internal resolution (px) of an item canvas on the board
const PROC_OVERSCAN = 2;  // USTp board canvases are drawn 2x larger than their box so moving shapes aren't clipped

// ---- PRECOMP HELPERS (v43) ----
/**
 * PRECOMPOSITION: the frame a USTp is composed in = its box on the board, in OUTPUT px at size 100%.
 * Stored on the instance as precomp {w, h}; missing = the BASE_SZ x BASE_SZ square used until v42.
 * Everything dU() draws is a fraction of the reference side ref = max(w, h); the frame sits centred in that square.
 */
function precompOf(u) {
  const p = u && u.precomp;
  return {
    w: p && p.w > 0 ? p.w : BASE_SZ,
    h: p && p.h > 0 ? p.h : BASE_SZ
  };
}

function precompRef(pc) {
  return Math.max(pc.w, pc.h);
}

/** Pixel side of a board canvas' logical square: grows with the box so big precomps stay sharp, capped for speed. */
function procHd(refCss) {
  return Math.max(HD_SZ, Math.min(1024, Math.round(refCss)));
}

/**
 * Rectangles to draw a USTp board canvas (overscan) into an output: the precomp frame, centred in the canvas, at
 * size% and scaled by k (1 for the snapshot, the window scale for the external window).
 * Use: ctx.drawImage(uc, c.sx, c.sy, c.sw, c.sh, c.dx, c.dy, c.dw, c.dh) after translating to the item's centre.
 */
function usedCrop(uc, logsz, pc, sizePct, k, X) {   // X (v76): square crop of X drawing sides, for a stretched trajet
  const ref = precompRef(pc),
    sw = X ? logsz * X : logsz * pc.w / ref,
    sh = X ? logsz * X : logsz * pc.h / ref,
    dw = (X ? ref * X : pc.w) * sizePct / 100 * k,
    dh = (X ? ref * X : pc.h) * sizePct / 100 * k;
  return {
    sx: (uc.width - sw) / 2,
    sy: (uc.height - sh) / 2,
    sw,
    sh,
    dx: -dw / 2,
    dy: -dh / 2,
    dw,
    dh
  };
}
// ---- end PRECOMP HELPERS ----
let mFx = {
    vib: 0,  // master FX: vibration amount
    particles: 0,  // master FX: particle amount
    deform: 0,  // master FX: deformation amount
    pSize: 1.5,
    pSpread: 1,
    pColor: '#ffffff'
  },
  vS = 0;  // point glide speed (0 = points jump instantly)
let nPT = 9,  // number of anchor points on the board
  gC = 3,  // grid columns
  disp = 'grid',  // layout mode: 'grid' | 'rand'
  pPos = [],  // current point positions [{x,y}] in output px
  pTgt = [],  // target positions the points glide toward
  lRnd = [];  // last random layout (reused when switching back)
let pPre = Array(10).fill(null);  // 10 saved layout presets (null = empty slot)
let asgn = {},  // point index -> assigned item {type:'proc'|'anim'|'usti', id, name, params:{size,rot,opa}, color}
  sPT = null,  // primary selected point (index) or null
  mSel = new Set();  // multi-selected point indices
let mTmr = null,  // timer that hides the marker overlay
  mVis = false;  // marker overlay visible?
let sO = false,  // USTp editor open?
  sId = null,  // id of the instance being edited
  sSt = {},  // THE DRAFT: deep copy of the instance being edited (written back only on 'Appliquer')
  sPCV = null,  // the editor's preview canvas
  sPDrg = false;  // editor window being dragged?
let sPanelX = null,  // editor window geometry (null = default placement)
  sPanelY = null,
  sPanelW = null,
  sPanelH = null,
  sPanelMax = true,  // editor window maximized? (v43: opens full board area by default)
  sPanelPrevGeom = null,  // geometry to restore after un-maximize
  sDOff = {  // drag offset inside the title bar
    x: 0,
    y: 0
  };
let sPreviewSize = null;  // preview canvas side in CSS px (user slider)
// v44 — board transform box (SECTION 13l). Declared HERE, not in that section: the main loop (aPTs -> xfSync) and applyZoom run at load time,
// before the section is reached, and a `let` read before its declaration throws and stops the whole app.
let xfEl = null,
  xfDrag = false,  // true while a gesture is moving things (the main loop keeps running)
  xfOn = false,  // transform handles on? (turned on by a double-click on an item, off by Escape or any change of selection)
  xfPT = null;  // the point they were turned on for

// v43 — catalogue view, selection, clipboard (SECTION 13b). Declared here because the main loop starts at load time.
/* v81: catalogue thumbnails are STILL (an iconic image of the sign); the hovered one plays from the start of its cycle; "Tout lire"
   plays them all at catFps images per second. */
let catTileHov = null, catHovT0 = 0, catPlayAll = false, catFps = 6;
document.addEventListener('pointerover', e => { const t = e.target.closest && e.target.closest('.pi'), c = t ? t.querySelector('canvas.cat-canvas') : null; if (c !== catTileHov) { if (catTileHov) catTileHov._lt = 0; catTileHov = c; catHovT0 = performance.now(); } }, true);
try { catPlayAll = localStorage.getItem('ustplayer.catplay') === '1'; catFps = +localStorage.getItem('ustplayer.catfps') || 6; } catch (e) {}
function catPlayUI() {
  const b = document.getElementById('cv-play'), f = document.getElementById('cv-fps'); if (!b || !f) return;
  b.classList.toggle('on', catPlayAll); f.style.display = catPlayAll ? '' : 'none'; f.value = String(catFps);
}
document.addEventListener('DOMContentLoaded', catPlayUI); setTimeout(catPlayUI, 0);
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#cv-play')) return; catPlayAll = !catPlayAll; uL.forEach(u => u.cvs.forEach(c => { c._lt = 0; })); try { localStorage.setItem('ustplayer.catplay', catPlayAll ? '1' : '0'); } catch (x) {} catPlayUI(); });
document.addEventListener('change', e => { if (!e.target || e.target.id !== 'cv-fps') return; catFps = +e.target.value || 6; try { localStorage.setItem('ustplayer.catfps', String(catFps)); } catch (x) {} });
/** Iconic time (s) of a USTp: for a generator sign, the fullest of 12 sampled images of its cycle (the one with the most drawing). */
const catIcoC = new WeakMap();
function catIcoT(u) {
  if (!u.gen) return .6;
  const D = Math.max(.1, +u.gen.duree || 2.4), key = D + '|' + (u.gen.couches ? u.gen.couches.length : 0);
  let e = catIcoC.get(u.gen);
  if (e && e.key === key) return e.t;
  let best = D / 3;
  try {
    const w = genWin();
    if (!w) return best;   // editor not ready yet: provisional, not cached
    let bl = -1;
    for (let k = 0; k < 12; k++) { const f = (k + .5) / 12, x = w.GEN.svg(u.gen, f, 200, { sec: f * D, bpm }); if (x && x.length > bl) { bl = x.length; best = f * D; } }
  } catch (x) {}
  catIcoC.set(u.gen, { key, t: best });
  return best;
}
let catList = false,  // catalogue display: false = grid of tiles, true = compact list + ONE live preview
  catTile = {  // tile side (grid mode) / preview side (list mode), CSS px; each mode remembers its own value
    grid: 64,
    list: 150
  },
  catSel = null,  // selected catalogue item {type:'proc'|'anim'|'usti', id}
  catHover = null,  // item under the mouse (shown in the single preview in list mode)
  catLast = {  // last press on a tile (double-press detection)
    id: null,
    t: 0
  },
  ptLastDown = {  // last press on a board point (double-press detection)
    i: -1,
    t: 0
  },
  kbFocus = 'board',  // keyboard shortcuts act on 'cat' (selected tile) or 'board' (selected points): the area clicked last
  kbClip = null,  // internal clipboard: {kind:'item', ...} or {kind:'assign', list:[...]}
  stageTab = 'board',  // DOCKED view shown in the stage: 'board' | 'syn' (USTp editor) | 'ae' (USTa editor). Floating editors ignore it.
  aePanelX = null,  // USTa editor window position when floating (null = centred in the board area)
  aePanelY = null,
  edHidden = { u2: false,  // FLOATING editors tucked away (escamotes); a docked editor is hidden by changing tab instead
    syn: false,
    ae: false
  },
  stageFront = 'ae',  // editor brought forward last ('syn' | 'ae'): Escape tucks this one away first
  boardBgColor = '#080808';  // board background colour, also used for the editors' work surfaces (CSS var --board-bg)
let sSelShapeIdx = 0;  // index of the shape being edited
let sCollapsed = {  // collapsed/expanded state of accordion sections (only the curve section now)
  courbe: true
};
let sSynTab = 'forme';  // active editor tab: 'forme' | 'motion' | 'interaction' | 'cycle'
let sBezGridMode = 'time';  // curve-editor grid: 'time' (seconds) | 'bpm' (beats)
let sTimeSigNum = 4,  // time signature numerator
  sTimeSigDenom = 4,  // time signature denominator
  sBezGridSub = 1;  // grid subdivisions per beat/second
let sSelBeatIdx = 0;  // index of the selected curve keyframe
let sCurveEdOpen = false,  // curve section expanded?
  sCurveZoomPxPerSec = 140,  // horizontal zoom: px per second
  sCurveZoomV = 1,  // vertical zoom factor
  sCurveSel = new Set([0]),  // selected keyframe indices (shift-click adds)
  sCurveSnap = true;  // snap handle drags to a 0.05 grid
let sCurveAddArmed = false;  // armed: the next click on the graph inserts a keyframe there
let sCurveBoxZoomArmed = false;  // armed: the next drag draws a zoom rectangle
let sPreviewPaused = false,  // workspace preview paused? (selection overlay is shown only while paused)
  sPreviewFrozenT = 0,  // time shown while paused
  sScrubDragging = false;  // user is dragging the time scrubber
let sWkZoom = 1,  // workspace zoom
  sWkPanX = 0,  // workspace pan X (px)
  sWkPanY = 0,  // workspace pan Y (px)
  sWkAuto = true;  // v43: the view is 'fit in window' (frame centred with a margin) until the user zooms or pans
let bpm = 120,  // tempo in beats per minute (the single source of truth)
  tU = 'bpm',  // tempo display unit: 'bpm' | 'fps' | 'ms'
  tapTms = [],  // timestamps of recent tap-tempo clicks
  gT = 0,  // global clock in seconds since start (drives the editor preview)
  gBeat = 0;  // beats elapsed (integrated, so tempo changes don't make it jump)
/**
 * Facade over the tempo globals (bpm, gT, gBeat). All time-dependent code should read tempo through it
 * (cycDurSec uses Clock.beatsToSec) so a different clock source (e.g. incoming MIDI clock) can be
 * swapped in later without touching callers. `mode` is 'internal' for now.
 */
const Clock = {
  mode: 'internal',
  get bpm() {
    return bpm;
  },
  set bpm(v) {
    sBPM(v);
  },
  get t() {
    return gT;
  },
  get beat() {
    return gBeat;
  },
  beatsToSec(b) {
    return (b || 0) * (60 / bpm);
  },
  secToBeats(s) {
    return (s || 0) / (60 / bpm);
  },
};
let dI = null,  // item currently being dragged from a tile or a point
  dPTi = null,  // board point currently under the dragged item
  snapD = null,  // last snapshot as a PNG data URL
  extW = null,  // external output window (or null)
  sends = [];  // network send targets (IP:port)
let bxSel = false,  // box-selecting on the board?
  bxSt = {  // box selection start point
    x: 0,
    y: 0
  },
  mvArm = null;  // point armed for 'double-click to move' (index) or null
let animEdOpen = false,  // USTa editor open?
  animEdId = null,  // id of the USTa being edited
  aeFrames = [{  // frames of the animation being edited: [{paths:[...], img?}]
    paths: []
  }],
  aeCurFrame = 0,  // current frame index
  aeFPS = 12;  // playback speed
let aeMax = true,  // USTa editor window maximized? (v43: opens full window by default)
  aePanelPrevGeom = null,
  aePanelW = null,
  aePanelH = null;
let aeDrawing = false,  // pen is down
  aeErasing = false,  // eraser is down
  aeCurrentPath = null,  // stroke being drawn
  aeTool = 'pen',  // 'pen' | 'eraser'
  aeColor = '#ffffff',
  aePressure = 2,  // pen width
  aeOpacity = 1;
let aeOnionBefore = 2,  // onion skin: frames shown before
  aeOnionAfter = 2,  // onion skin: frames shown after
  aeOnionOn = true,  // onion skin enabled
  aeOnionOpa = .3;  // onion skin opacity
let aeOnionMode = 'color',  // onion skin: 'color' (before / after tinted) or 'trans' (own colours, just transparent)
  aeOnionColB = '#ff5050',  // tint of the frames before
  aeOnionColA = '#50dc50',  // tint of the frames after
  aeOnionColP = '#5aa0ff',  // tint of the pinned reference frames
  aeOnionPins = new Set(),  // pinned reference frames (the frame OBJECTS, so inserting / deleting frames cannot shift them)
  aeSel = new Set(),  // selected frames in the strip (indices)
  aeSelAnchor = 0,
  aeClip = [],  // frame clipboard (survives closing / opening the editor)
  aeRecent = [],  // colours of the last strokes
  aeShow = {view: true, ctrl: true},  // which parts of the editor are shown
  aeCtrlW = null,  // width (px) of the settings column when docked; null = 270
  aeBrush = 'pen',  // v43: current brush of the gallery (BRUSHES)
  aeDyn = 'pressure',  // how the width varies: 'none' | 'pressure' | 'speed' | 'dwell'
  aeDynAmt = .6,  // how much (0..1)
  aeLastT = 0,  // time of the last recorded point (ms)
  aeLastV = 0,  // smoothed normalised speed
  aeDwellInt = 0,  // timer that swells the end of the line while the pen rests (dwell dynamics)
  aeDwellBase = null;
const aeBrushSize = {  // each brush remembers its own size
  pen: 2.5,
  pencil: 2,
  brush: 12,
  charcoal: 16
};
let animEdCanvas = null,  // drawing canvas
  animEdOnion = null,  // onion-skin canvas (underneath)
  animEdCtx = null,
  animEdOnionCtx = null;
let aePlayInt = null,  // playback interval id
  aeFrameThumbs = [];  // thumbnail canvases of the frame strip
const bEl = document.getElementById('board'),  // #board element
  mEl = document.getElementById('meta-layer');  // #meta-layer: point markers + selection frames drawn over the board
const sHost = document.getElementById('synth-host');  // container the USTp editor panel is rendered into

