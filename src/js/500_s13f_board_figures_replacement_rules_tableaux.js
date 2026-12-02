/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13f — BOARD : FIGURES, REPLACEMENT RULES, TABLEAUX   (new in v89)
 *
 * 1. FIGURES. Besides Grille / Rnd, the anchor points can be laid out on a figure (disp = 'fig'): line, circle, square,
 *    polygon, star, spiral, arc, wave, infinity, cross, concentric circles. The points are spread at equal distances ALONG
 *    the figure (arc length), in order (⇄ reverses the order). Size, rotation, centre, one figure parameter (sides,
 *    branches, turns, opening, periods, rings), « étirer » (fit the output format) and « Tourne » = continuous rotation in
 *    turns per bar (BPM sync). Changing figure glides the points at the « Vit. » speed, like the other layouts.
 * 2. REPLACEMENT. Each point has a rule for what happens when a NEW item is dropped from the catalogue onto it while it is
 *    occupied: immediately (as before), at the end of the current item's cycle, in x cycles, in x beats, in x bars (the
 *    beat / bar grid of the global clock). A waiting swap shows a ring that fills up + the incoming name; a tag on the frame
 *    gives the rule. The rule applies to the selected points, or to all points when nothing is selected.
 *    Moving an item from one point to another, paste, undo… stay immediate. A deferred item starts its cycle at the swap.
 * 3. TABLEAUX. Several boards in one project (strip at the right of the stage tab bar): click = go to that tableau
 *    (immediately, on the next beat or on the next bar: « Passage »), + = duplicate the current one, right-click /
 *    long press = rename, duration, empty new, move, delete. A tableau keeps: points (count, layout, figure, positions),
 *    glide speed, assignments, replacement rules. « ▶ Séq. » plays the tableaux in order, each for its duration in bars
 *    (loops when ↻ is on). Points glide from one tableau's layout to the next at the « Vit. » speed.
 * State is saved with the project (board.brd) and goes through undo.
 * `var` on purpose: the main loop and stageTabsRender run at load time, before this section is reached.
 * ════════════════════════════════════════════════════════════════════════════ */
var FIG = { type: '', size: 70, rot: 0, spin: 0, cx: 0, cy: 0, str: false, rev: false,
  par: { polygon: 5, star: 5, spiral: 3, arc: 180, wave: 2, rings: 3 } };
var RP = { def: { m: 'now', n: 2 }, cfg: {}, pend: {} };
var TBX = { list: [{ name: 'Tableau 1', dur: 4, st: null }], cur: 0, pass: 'now', seqOn: false, seqLoop: true, seqEnd: 0, next: null };
const FIG_PAR = {
  polygon: { l: 'Côtés', min: 3, max: 12, step: 1 },
  star: { l: 'Branches', min: 3, max: 12, step: 1 },
  spiral: { l: 'Tours', min: .5, max: 8, step: .25 },
  arc: { l: 'Ouvert.', min: 30, max: 360, step: 5 },
  wave: { l: 'Périodes', min: .5, max: 6, step: .25 },
  rings: { l: 'Anneaux', min: 2, max: 5, step: 1 }
};
const NPT_MAX = 32;

/* ---------- 1. figures (v92: buttons beside Grille / Rnd, drawn figures, shape shown on the board) ---------- */
/* v92: the layout buttons (Grille, Rnd, every figure, Main levée, Bézier) sit in one row. Two DRAWN figures:
   - 'free' : a free-hand stroke drawn on the board, smoothed by « Lissage » (0 = raw stroke … 100 = very smooth);
   - 'bez'  : a Bézier path: click = node, click-drag = node with symmetric handles, drag a node / handle to edit it, click the
              first node to close; Entrée / « Terminer » ends, Échap leaves, « Annuler point » removes the last node.
   Drawings are stored in output fractions (0..1), so they follow resolution changes. Size (100 % = as drawn), rotation,
   centre and « Tourne » apply around the drawing's centre. Points are spread at equal distances along the path.
   The figure's shape can be shown on the board (metadata, never in the output): FIG_META, saved in the browser. */
const FIG_DRAWN = { free: 1, bez: 1 };
const FIG_LAYS = [['grid', 'Grille'], ['rand', 'Rnd'], ['line', 'Ligne'], ['circle', 'Cercle'], ['square', 'Carré'], ['polygon', 'Polyg.'], ['star', 'Étoile'],
  ['spiral', 'Spirale'], ['arc', 'Arc'], ['wave', 'Vague'], ['lemni', '∞'], ['cross', 'Croix'], ['rings', 'Anneaux'], ['free', '✎ Main levée'], ['bez', '⌇ Bézier']];
var FIG_META = true;
try { FIG_META = localStorage.getItem('ustplayer.figmeta') !== '0'; } catch (e) {}
function figDefaults() {
  return { type: '', size: 70, rot: 0, spin: 0, cx: 0, cy: 0, str: false, rev: false,
    par: { polygon: 5, star: 5, spiral: 3, arc: 180, wave: 2, rings: 3 },
    free: { raw: [], smooth: 35, closed: false }, bez: { nodes: [], closed: false },
    shift: 0, slide: true, sdur: 1 };   // v93: order shift, glide along the shape, its duration (beats)
}
FIG = Object.assign(figDefaults(), FIG || {});

/** The figure as unit paths (radius 1, y down): [{p:[[x,y]…], mode:'closed'|'open'|'arm'}]. */
function figPaths(type, par) {
  const S = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n)), TAU = Math.PI * 2;
  const poly = (k, r2) => {
    const v = [];
    for (let j = 0; j < k * (r2 ? 2 : 1); j++) {
      const a = -Math.PI / 2 + j * TAU / (k * (r2 ? 2 : 1)), r = r2 && j % 2 ? r2 : 1;
      v.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return v;
  };
  switch (type) {
    case 'line': return [{ p: [[-1, 0], [1, 0]], mode: 'open' }];
    case 'circle': return [{ p: S(128, s => [Math.cos(TAU * s - Math.PI / 2), Math.sin(TAU * s - Math.PI / 2)]).slice(0, -1), mode: 'closed' }];
    case 'square': return [{ p: [[-1, -1], [1, -1], [1, 1], [-1, 1]], mode: 'closed' }];
    case 'polygon': return [{ p: poly(Math.round(par) || 5), mode: 'closed' }];
    case 'star': return [{ p: poly(Math.round(par) || 5, .45), mode: 'closed' }];
    case 'spiral': return [{ p: S(240, s => { const r = .08 + .92 * s, a = TAU * par * s - Math.PI / 2; return [r * Math.cos(a), r * Math.sin(a)]; }), mode: 'open' }];
    case 'arc': {
      const A = par * Math.PI / 180;
      return [{ p: S(120, s => { const a = -Math.PI / 2 - A / 2 + A * s; return [Math.cos(a), Math.sin(a) + (par < 200 ? .5 : 0)]; }).slice(0, par >= 360 ? -1 : undefined), mode: par >= 360 ? 'closed' : 'open' }];
    }
    case 'wave': return [{ p: S(200, s => [-1 + 2 * s, .45 * Math.sin(TAU * par * s)]), mode: 'open' }];
    case 'lemni': return [{ p: S(240, s => { const t = TAU * s, d = 1 + Math.sin(t) ** 2; return [Math.cos(t) / d, 1.4 * Math.sin(t) * Math.cos(t) / d]; }).slice(0, -1), mode: 'closed' }];
    case 'cross': return [[1, 0], [0, 1], [-1, 0], [0, -1]].map(e => ({ p: [[0, 0], e], mode: 'arm' }));
    case 'rings': {
      const k = Math.round(par) || 3;
      return Array.from({ length: k }, (_, j) => { const r = (j + 1) / k; return { p: S(96, s => [r * Math.cos(TAU * s - Math.PI / 2), r * Math.sin(TAU * s - Math.PI / 2)]).slice(0, -1), mode: 'closed' }; });
    }
  }
  return [{ p: [[0, 0]], mode: 'open' }];
}
function figPathLen(P) {
  const p = P.p;
  let L = 0;
  const seg = [];
  for (let k = 1; k < p.length + (P.mode === 'closed' ? 1 : 0); k++) {
    const a = p[k - 1], b = p[k % p.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push(d);
    L += d;
  }
  return { L, seg };
}
function figAt(P, lens, d) {   // point at distance d along path P
  const p = P.p;
  if (!lens.seg.length) return p[0];
  for (let k = 0; k < lens.seg.length; k++) {
    if (d <= lens.seg[k] || k === lens.seg.length - 1) {
      const a = p[k], b = p[(k + 1) % p.length], f = lens.seg[k] ? Math.max(0, Math.min(1, d / lens.seg[k])) : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    d -= lens.seg[k];
  }
  return p[0];
}
/** n points spread at equal distances along the paths (counts per path proportional to their lengths). */
function figSpread(P, n) {
  const Ls = P.map(figPathLen), tot = Ls.reduce((s, l) => s + l.L, 0);
  if (!tot) return Array.from({ length: n }, () => P[0].p[0] || [0, 0]);
  const raw = Ls.map(l => n * l.L / tot), cnt = raw.map(Math.floor);
  let rest = n - cnt.reduce((s, c) => s + c, 0);
  raw.map((r, k) => [r - cnt[k], k]).sort((a, b) => b[0] - a[0]).forEach(([, k]) => { if (rest > 0) { cnt[k]++; rest--; } });
  const out = [];
  P.forEach((path, k) => {
    const m = cnt[k], L = Ls[k].L;
    for (let j = 0; j < m; j++) {
      const d = path.mode === 'closed' ? L * j / m : path.mode === 'arm' ? L * (j + 1) / m : m === 1 ? L / 2 : L * j / (m - 1);
      out.push(figAt(path, Ls[k], d));
    }
  });
  return out;
}
const figPathC = { key: '', paths: null };
function figUnitPaths(type, par) {
  const key = type + '|' + par;
  if (figPathC.key !== key) { figPathC.key = key; figPathC.paths = figPaths(type, par); }
  return figPathC.paths;
}

/* ---- drawn figures ---- */
/** Free-hand stroke in px: resampled every ~4 px, then smoothed (moving average, endpoints kept unless closed). */
function figFreePx(W, H) {
  const f = FIG.free, raw = (f && f.raw) || [];
  if (raw.length < 2) return raw.map(q => [q[0] * W, q[1] * H]);
  const pts = raw.map(q => [q[0] * W, q[1] * H]), step = Math.max(2, Math.min(W, H) / 270), rs = [pts[0]];
  let acc = 0;
  for (let k = 1; k < pts.length; k++) {
    let a = pts[k - 1];
    const b = pts[k];
    let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc + d >= step) {
      const t = (step - acc) / d;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      rs.push(a);
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      acc = 0;
    }
    acc += d;
  }
  rs.push(pts[pts.length - 1]);
  const sm = Math.max(0, Math.min(100, f.smooth || 0)), w = Math.round(sm / 100 * 28), it = sm > 0 ? 1 + Math.round(sm / 34) : 0;
  let cur = rs;
  const N = cur.length, cl = !!f.closed;
  for (let r = 0; r < it && w > 0; r++) {
    const nx = cur.map((q, k) => {
      if (!cl && (k === 0 || k === N - 1)) return q;
      let sx = 0, sy = 0, c = 0;
      for (let j = -w; j <= w; j++) {
        let kk = k + j;
        if (cl) kk = (kk % N + N) % N;
        else if (kk < 0 || kk >= N) continue;
        sx += cur[kk][0]; sy += cur[kk][1]; c++;
      }
      return [sx / c, sy / c];
    });
    cur = nx;
  }
  return cur;
}
/** Bézier path in px: nodes {x,y,hx,hy} (fractions; handle = offset of the outgoing handle, the incoming one is mirrored). */
function figBezPx(W, H) {
  const b = FIG.bez, N = (b && b.nodes) || [];
  if (N.length < 2) return N.map(q => [q.x * W, q.y * H]);
  const out = [], segs = N.length - 1 + (b.closed ? 1 : 0);
  for (let s = 0; s < segs; s++) {
    const A = N[s], B = N[(s + 1) % N.length];
    const p0 = [A.x * W, A.y * H], p1 = [(A.x + (A.hx || 0)) * W, (A.y + (A.hy || 0)) * H], p2 = [(B.x - (B.hx || 0)) * W, (B.y - (B.hy || 0)) * H], p3 = [B.x * W, B.y * H];
    for (let k = 0; k < 32; k++) {
      const t = k / 32, u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    }
  }
  if (!b.closed) out.push([N[N.length - 1].x * W, N[N.length - 1].y * H]);
  return out;
}
const figDrawnC = { key: '', px: null };
function figDrawnPx(W, H) {
  const key = FIG.type + '|' + W + 'x' + H + '|' + JSON.stringify(FIG.type === 'free' ? FIG.free : FIG.bez);
  if (figDrawnC.key !== key) { figDrawnC.key = key; figDrawnC.px = FIG.type === 'free' ? figFreePx(W, H) : figBezPx(W, H); }
  return figDrawnC.px;
}
function figHasDrawing(t) {
  t = t || FIG.type;
  return t === 'free' ? FIG.free && FIG.free.raw && FIG.free.raw.length > 1 : t === 'bez' ? FIG.bez && FIG.bez.nodes && FIG.bez.nodes.length > 1 : true;
}

/** The current figure as paths in output px (W×H), with an extra rotation (deg) for « Tourne ». */
function figGeom(W, H, extraRot) {
  const f = FIG || {}, a = ((f.rot || 0) + (extraRot || 0)) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const ox = (f.cx || 0) / 100 * W, oy = (f.cy || 0) / 100 * H;
  if (FIG_DRAWN[f.type]) {
    const px = figDrawnPx(W, H);
    if (!px.length) return [{ p: [[W / 2, H / 2]], mode: 'open' }];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    px.forEach(q => { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = (f.size || 100) / 100;
    const closed = f.type === 'free' ? f.free.closed : f.bez.closed;
    return [{ p: px.map(q => { const dx = (q[0] - cx) * s, dy = (q[1] - cy) * s; return [cx + ox + dx * ca - dy * sa, cy + oy + dx * sa + dy * ca]; }), mode: closed ? 'closed' : 'open' }];
  }
  const par = f.par ? f.par[f.type] : 0, U = figUnitPaths(f.type || 'circle', par);
  const base = Math.min(W, H) / 2 * .9, sx = (f.str ? W / 2 * .9 : base) * (f.size || 70) / 100, sy = (f.str ? H / 2 * .9 : base) * (f.size || 70) / 100;
  const cx = W / 2 + ox, cy = H / 2 + oy;
  return U.map(P => ({ mode: P.mode, p: P.p.map(([x, y]) => [cx + (x * ca - y * sa) * sx, cy + (x * sa + y * ca) * sy]) }));
}
/** Slot (position along the figure) taken by point i: order reversed (⇄) and shifted (◀ ▶). */
function figSlotOf(i, n) {
  const s = (FIG.rev ? n - 1 - i : i) + (FIG.shift | 0);
  return ((s % n) + n) % n;
}
/** n points of the current figure in output px. */
function figPts(n, W, H, extraRot) {
  const slots = figSpread(figGeom(W, H, extraRot), n);
  return Array.from({ length: n }, (_, i) => { const q = slots[figSlotOf(i, n)] || slots[0]; return { x: q[0], y: q[1] }; });
}
/* v93 — a change of ORDER (⇄, ◀ ▶) can move the points ALONG the shape (« glisser le long de la forme », duration in beats);
   single-path figures only (rings and cross: straight glide at the « Vit. » speed). */
var FIG_ANIM = null;
function figSlotD(mode, L, n) {
  return Array.from({ length: n }, (_, j) => mode === 'closed' ? L * j / n : n === 1 ? L / 2 : L * j / (n - 1));
}
function figReorder(fn) {
  const n = nPT, before = Array.from({ length: n }, (_, i) => figSlotOf(i, n));
  fn();
  const G = disp === 'fig' && FIG.type && figHasDrawing() ? figGeom(outW, outH, figSpinRot()) : null;
  if (!FIG.slide || !G || G.length !== 1 || n < 2) { figApply(); figUI(); return; }
  const P = G[0], L = figPathLen(P).L, d = figSlotD(P.mode, L, n), from = [], delta = [];
  for (let i = 0; i < n; i++) {
    const a = d[before[i]], b = d[figSlotOf(i, n)];
    let dd = b - a;
    if (P.mode === 'closed') { dd = ((dd % L) + L) % L; if (dd > L / 2) dd -= L; }
    from.push(a);
    delta.push(dd);
  }
  FIG_ANIM = { from, delta, t0: gBeat, dur: Math.max(.05, +FIG.sdur || 1), L, closed: P.mode === 'closed' };
  figUI();
}
/** Moves the points along the shape while a reorder glides (called every frame). true = it handled the positions. */
function figSlideTick() {
  const A = FIG_ANIM;
  if (!A) return false;
  if (disp !== 'fig') { FIG_ANIM = null; return false; }
  const k = (gBeat - A.t0) / A.dur, e = k >= 1 ? 1 : k <= 0 ? 0 : k * k * (3 - 2 * k);
  const G = figGeom(outW, outH, figSpinRot());
  if (G.length !== 1) { FIG_ANIM = null; figApply(); return false; }
  const P = G[0], lens = figPathLen(P), sc = A.L ? lens.L / A.L : 1;
  for (let i = 0; i < nPT && i < A.from.length; i++) {
    let d = (A.from[i] + A.delta[i] * e) * sc;
    if (A.closed) d = ((d % lens.L) + lens.L) % lens.L;
    const q = figAt(P, lens, d);
    pTgt[i] = { x: q[0], y: q[1] };
    if (pPos[i]) { pPos[i].x = q[0]; pPos[i].y = q[1]; }
  }
  if (k >= 1) { FIG_ANIM = null; figApply(); }
  return true;
}
function figSpinRot() {
  return FIG.spin ? 360 * FIG.spin * gBeat / Math.max(1, sTimeSigNum) : 0;
}
/** Lays the points out on the current figure (they glide there at the « Vit. » speed). */
function figApply() {
  if (!FIG.type || !figHasDrawing()) return;
  disp = 'fig';
  FIG_VER++;
  FIG_ANIM = null;
  mvTo(figPts(nPT, outW, outH, figSpinRot()));
  updD();
  figMetaDraw(true);
}
/** A layout button: grid / rand / a figure / a drawn figure (draws first when there is no drawing yet). */
function figLay(k) {
  if (k === 'grid') { figDrawOff(); aGrid(); }
  else if (k === 'rand') { figDrawOff(); aRnd(); }
  else if (FIG_DRAWN[k]) {
    if (FIG.type === k && disp === 'fig' && figHasDrawing(k)) { figDrawOn(k); return; }   // already active: edit / redraw
    if (figHasDrawing(k)) {
      if (!FIG_DRAWN[FIG.type]) FIG.size = 100;   // a drawing at 100 % = as drawn
      FIG.type = k;
      figApply();
    } else figDrawOn(k);
  } else {
    figDrawOff();
    if (FIG_DRAWN[FIG.type]) FIG.size = 70;   // back from a drawing: the usual size of the geometric figures
    FIG.type = k;
    figApply();
  }
  figUI();
}
var FIG_VER = 0;   // bumped at every change of figure (the board's shape is redrawn when it moves)
function figUI() {
  FIG_VER++;
  const grid = document.getElementById('lay-grid');
  if (!grid) return;
  const on = disp === 'fig' && !!FIG.type, drawn = !!FIG_DRAWN[FIG.type];
  const fsel = document.getElementById('fig-sel');
  if (fsel) {
    const v = FIG_DRAW ? FIG_DRAW.k : on ? FIG.type : '';
    if (fsel.value !== v) fsel.value = v;
    fsel.classList.toggle('on', !!v);
  }
  document.querySelectorAll('.fig-ctl').forEach(r => {
    const only = r.dataset.only;
    r.hidden = !on || (only === 'geo' && drawn) || (only === 'drawn' && !drawn) || (only === 'free' && FIG.type !== 'free') || (only === 'slide' && !FIG.slide);
  });
  document.querySelectorAll('.grid-ctl').forEach(r => { r.hidden = disp !== 'grid'; });
  document.getElementById('fig-rev').classList.toggle('fig', !!FIG.rev);
  const set = (id, v) => { const e = document.getElementById(id); if (!e) return; e.value = v; const ev = document.getElementById('ev-' + id); if (ev) ev.textContent = v; if (typeof scrubRefresh === 'function') scrubRefresh(e); };
  const sz = document.getElementById('fig-size');
  if (sz) sz.max = drawn ? 200 : 100;
  set('fig-size', FIG.size); set('fig-rot', FIG.rot); set('fig-spin', FIG.spin); set('fig-cx', FIG.cx); set('fig-cy', FIG.cy);
  set('fig-smooth', FIG.free ? FIG.free.smooth : 35);
  document.getElementById('fig-str').checked = !!FIG.str;
  document.getElementById('fig-closed').checked = drawn ? !!(FIG.type === 'free' ? FIG.free.closed : FIG.bez.closed) : false;
  const vf = document.getElementById('vue-forme');
  if (vf) vf.classList.toggle('on', !!FIG_META);
  document.getElementById('fig-slide').checked = FIG.slide !== false;
  set('fig-sdur', FIG.sdur || 1);
  const shv = document.getElementById('fig-shv');
  if (shv) shv.textContent = String(FIG.shift | 0);
  const pc = FIG_PAR[FIG.type], pr = document.getElementById('fig-prow');
  if (pr) pr.hidden = !on || !pc;
  if (pc) {
    const e = document.getElementById('fig-par');
    e.min = pc.min; e.max = pc.max; e.step = pc.step;
    document.getElementById('fig-plbl').textContent = pc.l;
    set('fig-par', FIG.par[FIG.type]);
  }
  document.getElementById('fo-str').style.display = drawn ? 'none' : '';
  document.getElementById('fo-closed').style.display = drawn ? '' : 'none';
  const ed = document.getElementById('fig-edit');
  if (ed) ed.style.display = drawn ? '' : 'none';
  if (ed) ed.textContent = FIG.type === 'bez' ? '⌇ Éditer les nœuds' : '✎ Retracer';
}
const _updD = updD;
updD = function() {
  _updD();
  figUI();
};
document.getElementById('lay-grid').addEventListener('click', e => {
  const b = e.target.closest('[data-lay]');
  if (b) figLay(b.dataset.lay);
});
document.getElementById('fig-sel').addEventListener('change', function() {
  if (this.value) figLay(this.value);
  else figUI();
});
document.getElementById('fig-rev').addEventListener('click', () => figReorder(() => { FIG.rev = !FIG.rev; }));
document.getElementById('fig-shl').addEventListener('click', () => figReorder(() => { FIG.shift = ((FIG.shift | 0) - 1) % Math.max(1, nPT); }));
document.getElementById('fig-shr').addEventListener('click', () => figReorder(() => { FIG.shift = ((FIG.shift | 0) + 1) % Math.max(1, nPT); }));
document.getElementById('fig-slide').addEventListener('change', function() { FIG.slide = this.checked; figUI(); });
document.getElementById('fig-sdur').addEventListener('input', function() { FIG.sdur = +this.value; document.getElementById('ev-fig-sdur').textContent = this.value; });
document.getElementById('fig-edit').addEventListener('click', () => { if (FIG_DRAWN[FIG.type]) figDrawOn(FIG.type); });
[['fig-size', 'size'], ['fig-rot', 'rot'], ['fig-spin', 'spin'], ['fig-cx', 'cx'], ['fig-cy', 'cy'], ['fig-par', 'par'], ['fig-smooth', 'smooth']].forEach(([id, k]) => {
  document.getElementById(id).addEventListener('input', function() {
    const v = +this.value;
    if (k === 'par') FIG.par[FIG.type] = v;
    else if (k === 'smooth') FIG.free.smooth = v;
    else FIG[k] = v;
    const ev = document.getElementById('ev-' + id);
    if (ev) ev.textContent = v;
    if (FIG.type) figApply();
    if (FIG_DRAW) figDrawRender();
  });
});
document.getElementById('fig-str').addEventListener('change', function() {
  FIG.str = this.checked;
  if (FIG.type) figApply();
});
document.getElementById('fig-closed').addEventListener('change', function() {
  if (FIG.type === 'free') FIG.free.closed = this.checked;
  else if (FIG.type === 'bez') FIG.bez.closed = this.checked;
  if (FIG.type) figApply();
  if (FIG_DRAW) figDrawRender();
});
document.getElementById('vue-forme').addEventListener('click', () => figMetaSet(!FIG_META));
// re-layout of a figure when the number of points changes
document.getElementById('pt-plus').addEventListener('click', () => {
  if (disp === 'fig') figApply();
});
document.getElementById('pt-minus').addEventListener('click', () => {
  if (disp === 'fig') figApply();
  rpClean();
});

/* ---- the figure's shape on the board (metadata) ---- */
let figMetaEl = null, figMetaK = '';
function figMetaSet(on) {
  FIG_META = !!on;
  try { localStorage.setItem('ustplayer.figmeta', FIG_META ? '1' : '0'); } catch (e) {}
  figMetaDraw(true);
  figUI();
}
function figMetaDraw(force) {
  const oa = getOA();
  if (!oa) return;
  const gridOn = typeof GRID_META !== 'undefined' && GRID_META && disp === 'grid' && stageTab === 'board';  // v94
  const show = gridOn || (FIG_META && disp === 'fig' && FIG.type && figHasDrawing() && stageTab === 'board');
  if (!figMetaEl || !figMetaEl.isConnected) {
    figMetaEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    figMetaEl.setAttribute('class', 'fig-meta');
    figMetaEl.innerHTML = '<path class="fm-glow"></path><path class="fm-line"></path>';
    const ml = document.getElementById('meta-layer');
    oa.insertBefore(figMetaEl, ml || null);
    figMetaK = '';
  }
  figMetaEl.style.display = show ? '' : 'none';
  if (!show) return;
  const rot = figSpinRot(), k = outW + 'x' + outH + '|' + zoom.toFixed(3) + '|' + FIG_VER + '|' + disp + '|' + gC + '|' + nPT + '|' + (FIG.spin ? rot.toFixed(1) : '');
  if (!force && k === figMetaK) return;
  figMetaK = k;
  figMetaEl.setAttribute('viewBox', '0 0 ' + outW + ' ' + outH);
  figMetaEl.setAttribute('width', outW);
  figMetaEl.setAttribute('height', outH);
  const d = gridOn ? gridMetaD() : figGeom(outW, outH, rot).map(P => {
    if (!P.p.length) return '';
    return 'M' + P.p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + (P.mode === 'closed' ? 'Z' : '');
  }).join('');
  const iz = 1 / Math.max(.05, zoom);
  figMetaEl.querySelectorAll('path').forEach(p => p.setAttribute('d', d));
  const ln = figMetaEl.querySelector('.fm-line');
  ln.setAttribute('stroke-width', (1.2 * iz).toFixed(2));
  ln.setAttribute('stroke-dasharray', (5 * iz).toFixed(1) + ' ' + (4 * iz).toFixed(1));
  figMetaEl.querySelector('.fm-glow').setAttribute('stroke-width', (5 * iz).toFixed(2));
}

/* ---- drawing on the board (free hand / Bézier) ---- */
var FIG_DRAW = null;   // {k:'free'|'bez', el, bar, stroke, drag}
function figToFrac(e) {
  const q = toOut(e.clientX, e.clientY);
  return [q.x / outW, q.y / outH];
}
function figDrawOn(k) {
  figDrawOff(true);
  if (stageTab !== 'board') stageSync('board');
  const oa = getOA();
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('class', 'fig-draw');
  el.setAttribute('viewBox', '0 0 ' + outW + ' ' + outH);
  el.setAttribute('width', outW);
  el.setAttribute('height', outH);
  oa.appendChild(el);
  const bar = document.createElement('div');
  bar.className = 'fig-draw-bar';
  bar.innerHTML = k === 'free' ?
    '<span class="fdb-t">✎ Main levée — tracez sur le board</span><label>Lissage <input type="range" min="0" max="100" data-fd="smooth"></label><label><input type="checkbox" data-fd="closed">fermée</label><span class="fdb-b" data-fd="clear">Effacer</span><span class="fdb-b ok" data-fd="done">Terminer</span><span class="fdb-b" data-fd="quit">✕</span>' :
    '<span class="fdb-t">⌇ Bézier — clic : nœud · clic-glisser : courbe · glisser un nœud / une poignée</span><label><input type="checkbox" data-fd="closed">fermée</label><span class="fdb-b" data-fd="undo">Annuler point</span><span class="fdb-b" data-fd="clear">Effacer</span><span class="fdb-b ok" data-fd="done">Terminer</span><span class="fdb-b" data-fd="quit">✕</span>';
  document.getElementById('board').appendChild(bar);
  FIG_DRAW = { k, el, bar, stroke: null, drag: null };
  const sm = bar.querySelector('[data-fd="smooth"]');
  if (sm) sm.value = FIG.free.smooth;
  bar.querySelector('[data-fd="closed"]').checked = !!(k === 'free' ? FIG.free.closed : FIG.bez.closed);
  bar.addEventListener('pointerdown', e => e.stopPropagation());
  bar.addEventListener('input', e => {
    const a = e.target.dataset.fd;
    if (a === 'smooth') { FIG.free.smooth = +e.target.value; figDrawChanged(); }
  });
  bar.addEventListener('change', e => {
    if (e.target.dataset.fd === 'closed') { (k === 'free' ? FIG.free : FIG.bez).closed = e.target.checked; figDrawChanged(); }
  });
  bar.addEventListener('click', e => {
    const a = e.target.closest('[data-fd]') && e.target.closest('[data-fd]').dataset.fd;
    if (a === 'done' || a === 'quit') figDrawOff();
    else if (a === 'clear') { if (k === 'free') FIG.free.raw = []; else FIG.bez.nodes = []; figDrawChanged(); }
    else if (a === 'undo') { FIG.bez.nodes.pop(); figDrawChanged(); }
  });
  el.addEventListener('pointerdown', figDrawDown);
  figUI();
  figDrawRender();
  kbToast(k === 'free' ? 'Tracez la figure sur le board' : 'Cliquez pour poser les nœuds (clic-glisser = courbe)');
}
function figDrawOff(silent) {
  if (!FIG_DRAW) return;
  FIG_DRAW.el.remove();
  FIG_DRAW.bar.remove();
  FIG_DRAW = null;
  if (!silent) { figUI(); figMetaDraw(true); }
}
/** The drawing changed: the points follow at once (when there is something to follow). */
function figDrawChanged() {
  const k = FIG_DRAW ? FIG_DRAW.k : FIG.type;
  if (figHasDrawing(k)) {
    if (FIG.type !== k) { FIG.type = k; FIG.size = 100; FIG.rot = 0; FIG.cx = 0; FIG.cy = 0; }
    figApply();
  }
  figUI();
  figDrawRender();
}
function figDrawDown(e) {
  if (e.button !== 0) return;
  e.stopPropagation();
  e.preventDefault();
  const D = FIG_DRAW, q = figToFrac(e);
  if (D.k === 'free') {
    D.stroke = [q];
    FIG.free.raw = D.stroke;
    // while drawing, the transforms are neutral: the stroke is shown where it is drawn
    FIG.size = 100; FIG.rot = 0; FIG.cx = 0; FIG.cy = 0; FIG.spin = 0;
  } else {
    const N = FIG.bez.nodes, tol = 12 / Math.max(.05, zoom) / outW;
    const hit = (x, y) => Math.hypot((x - q[0]) * outW, (y - q[1]) * outH) < tol * outW;
    let h = null;
    for (let j = 0; j < N.length && !h; j++) {
      const n = N[j];
      if (hit(n.x + (n.hx || 0), n.y + (n.hy || 0)) && (n.hx || n.hy)) h = { j, part: 'out' };
      else if (hit(n.x - (n.hx || 0), n.y - (n.hy || 0)) && (n.hx || n.hy)) h = { j, part: 'in' };
      else if (hit(n.x, n.y)) h = { j, part: 'node' };
    }
    if (h && h.part === 'node' && h.j === 0 && N.length >= 3 && !FIG.bez.closed) { FIG.bez.closed = true; D.bar.querySelector('[data-fd="closed"]').checked = true; figDrawChanged(); return; }
    if (!h) {
      if (!N.length) { FIG.size = 100; FIG.rot = 0; FIG.cx = 0; FIG.cy = 0; FIG.spin = 0; }
      N.push({ x: q[0], y: q[1], hx: 0, hy: 0 });
      h = { j: N.length - 1, part: 'new' };
    }
    D.drag = Object.assign(h, { q0: q, n0: Object.assign({}, N[h.j]) });
  }
  document.addEventListener('pointermove', figDrawMove);
  document.addEventListener('pointerup', figDrawUp);
  figDrawRender();
}
function figDrawMove(e) {
  const D = FIG_DRAW;
  if (!D) return;
  const q = figToFrac(e);
  if (D.k === 'free' && D.stroke) {
    const l = D.stroke[D.stroke.length - 1];
    if (Math.hypot((q[0] - l[0]) * outW, (q[1] - l[1]) * outH) > 1.5) D.stroke.push(q);
    figDrawRender();
  } else if (D.drag) {
    const n = FIG.bez.nodes[D.drag.j], g = D.drag;
    if (!n) return;
    if (g.part === 'node') { n.x = g.n0.x + q[0] - g.q0[0]; n.y = g.n0.y + q[1] - g.q0[1]; }
    else if (g.part === 'new' || g.part === 'out') { n.hx = q[0] - n.x; n.hy = q[1] - n.y; }
    else if (g.part === 'in') { n.hx = n.x - q[0]; n.hy = n.y - q[1]; }
    figDrawChanged();
  }
}
function figDrawUp() {
  document.removeEventListener('pointermove', figDrawMove);
  document.removeEventListener('pointerup', figDrawUp);
  const D = FIG_DRAW;
  if (!D) return;
  if (D.k === 'free' && D.stroke) {
    const s = D.stroke;
    D.stroke = null;
    if (s.length > 1) {
      const a = s[0], b = s[s.length - 1];
      FIG.free.closed = Math.hypot((a[0] - b[0]) * outW, (a[1] - b[1]) * outH) < Math.min(outW, outH) * .04;   // ends meet: closed
      D.bar.querySelector('[data-fd="closed"]').checked = FIG.free.closed;
    }
    figDrawChanged();
  }
  D.drag = null;
}
/** Draws the edited figure (smoothed path, raw stroke while drawing, Bézier nodes and handles). */
function figDrawRender() {
  const D = FIG_DRAW;
  if (!D) return;
  const iz = 1 / Math.max(.05, zoom), W = outW, H = outH;
  let h = '';
  if (D.k === 'free') {
    const raw = FIG.free.raw || [];
    if (D.stroke && raw.length > 1) h += '<path class="fd-raw" stroke-width="' + (1 * iz) + '" d="M' + raw.map(q => (q[0] * W).toFixed(1) + ' ' + (q[1] * H).toFixed(1)).join('L') + '"/>';
    if (!D.stroke && raw.length > 1) {
      const px = figFreePx(W, H);
      h += '<path class="fd-path" stroke-width="' + (2 * iz) + '" d="M' + px.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + (FIG.free.closed ? 'Z' : '') + '"/>';
    }
  } else {
    const N = FIG.bez.nodes;
    if (N.length > 1) {
      const px = figBezPx(W, H);
      h += '<path class="fd-path" stroke-width="' + (2 * iz) + '" d="M' + px.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + (FIG.bez.closed ? 'Z' : '') + '"/>';
    }
    N.forEach((n, j) => {
      const x = n.x * W, y = n.y * H;
      if (n.hx || n.hy) {
        const ax = (n.x + n.hx) * W, ay = (n.y + n.hy) * H, bx = (n.x - n.hx) * W, by = (n.y - n.hy) * H;
        h += '<line class="fd-h" stroke-width="' + iz + '" x1="' + bx + '" y1="' + by + '" x2="' + ax + '" y2="' + ay + '"/>';
        h += '<circle class="fd-hd" r="' + (4 * iz) + '" cx="' + ax + '" cy="' + ay + '"/><circle class="fd-hd" r="' + (4 * iz) + '" cx="' + bx + '" cy="' + by + '"/>';
      }
      h += '<rect class="fd-n' + (j === 0 ? ' first' : '') + '" x="' + (x - 5 * iz) + '" y="' + (y - 5 * iz) + '" width="' + (10 * iz) + '" height="' + (10 * iz) + '" stroke-width="' + iz + '"/>';
    });
  }
  D.el.innerHTML = h;
}
document.addEventListener('keydown', e => {
  if (!FIG_DRAW) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
  if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); figDrawOff(); }
  else if ((e.key === 'Backspace' || e.key === 'Delete') && FIG_DRAW.k === 'bez') { e.preventDefault(); e.stopPropagation(); FIG.bez.nodes.pop(); figDrawChanged(); }
}, true);

/* ---------- 2. replacement rules ---------- */
const RP_TAG = { cycle: '↻', cycles: '↻', beats: '♩', bars: '‖' };
function rpMode(i) {
  return RP.cfg[i] || RP.def;
}
/** Phase 0..1 of the item's cycle (null: no cycle, e.g. a USTc). */
function rpPhase(a) {
  if (!a) return null;
  if (a.type === 'proc' || !a.type) {
    const u = uL.find(x => x.id === a.id);
    if (!u) return null;
    const D = u.gen ? Math.max(.1, +u.gen.duree || 2.4) : cycDurSec({ ...cycleDefault(), ...(u.cycle || {}) });
    return (((u.t % D) + D) % D) / D;
  }
  if (a.type === 'anim' || a.type === 'usti') {
    const u = (a.type === 'anim' ? uaL : uiL).find(x => x.id === a.id), n = u && u.frames && u.frames.length;
    if (!n) return null;
    return ((u.playT || 0) % n) / n;
  }
  return null;
}
/** Called by the drop on an occupied point: true = the swap is deferred (RP.pend), false = assign now. */
function rpDefer(i, a) {
  const r = rpMode(i);
  if (!r || r.m === 'now') return false;
  const n = Math.max(1, Math.round(r.n) || 1), bar = Math.max(1, sTimeSigNum);
  const p = { a, m: r.m, n, t0: gBeat, wraps: 0, lastPh: null, target: null };
  if (r.m === 'beats') p.target = Math.floor(gBeat) + n;
  else if (r.m === 'bars') p.target = (Math.floor(gBeat / bar) + n) * bar;
  else if (rpPhase(asgn[i]) === null) { p.m = 'beats'; p.n = 1; p.target = Math.floor(gBeat) + 1; }   // nothing cycles there: next beat
  RP.pend[i] = p;
  const how = r.m === 'cycle' ? 'à la fin du cycle' : r.m === 'cycles' ? 'dans ' + n + ' cycles' : r.m === 'beats' ? 'dans ' + n + ' temps' : 'dans ' + n + ' mesure' + (n > 1 ? 's' : '');
  kbToast('Point ' + (i + 1) + ' : « ' + (a.name || '') + ' » ' + how);
  return true;
}
function rpSwap(i) {
  const p = RP.pend[i];
  delete RP.pend[i];
  if (!p || i >= nPT) return;
  const a = p.a, elsewhere = Object.keys(asgn).some(k => +k !== i && asgn[k] && asgn[k].id === a.id && asgn[k].type === a.type);
  asgn[i] = a;
  if (!elsewhere) {   // the new item starts at the beginning of its cycle, on the beat
    if (a.type === 'proc') { const u = uL.find(x => x.id === a.id); if (u) u.t = 0; }
    else if (a.type === 'anim' || a.type === 'usti') { const u = (a.type === 'anim' ? uaL : uiL).find(x => x.id === a.id); if (u) u.playT = 0; }
  }
  bPTs();
  rH();
  uC();
}
function rpClean() {
  Object.keys(RP.pend).forEach(k => { if (+k >= nPT) delete RP.pend[k]; });
  Object.keys(RP.cfg).forEach(k => { if (+k >= nPT) delete RP.cfg[k]; });
}
/** Advances the waiting swaps (called every frame) and draws their rings. */
function rpTick() {
  const oa = getOA();
  if (!oa) return;
  const bar = Math.max(1, sTimeSigNum), seen = new Set();
  Object.keys(RP.pend).forEach(k => {
    const i = +k, p = RP.pend[k], cur = asgn[i];
    if (!cur || i >= nPT) { rpSwap(i); return; }
    let prog = 0, txt = '';
    if (p.m === 'cycle' || p.m === 'cycles') {
      const ph = rpPhase(cur), need = p.m === 'cycle' ? 1 : p.n;
      if (ph === null) { rpSwap(i); return; }
      if (p.lastPh !== null && ph < p.lastPh - .5) p.wraps++;
      p.lastPh = ph;
      if (p.wraps >= need) { rpSwap(i); return; }
      prog = Math.min(1, (p.wraps + ph) / need);
      txt = String(need - p.wraps);
    } else {
      if (gBeat >= p.target) { rpSwap(i); return; }
      prog = (gBeat - p.t0) / Math.max(1e-3, p.target - p.t0);
      txt = p.m === 'bars' ? String(Math.ceil((p.target - gBeat) / bar)) : String(Math.ceil(p.target - gBeat));
    }
    seen.add(i);
    let el = oa.querySelector('.rp-pend[data-i="' + i + '"]');
    if (!el) {
      el = document.createElement('div');
      el.className = 'rp-pend';
      el.dataset.i = i;
      el.innerHTML = '<div class="rp-ring"></div><div class="rp-txt"></div><div class="rp-nm"></div>';
      oa.appendChild(el);
    }
    if (!pPos[i]) return;
    el.style.left = pPos[i].x + 'px';
    el.style.top = pPos[i].y + 'px';
    el.style.fontSize = (12 / Math.max(.05, zoom)) + 'px';
    el.querySelector('.rp-ring').style.setProperty('--p', prog.toFixed(3));
    const t = el.querySelector('.rp-txt');
    if (t.textContent !== txt) t.textContent = txt;
    const nm = el.querySelector('.rp-nm'), lab = (p.m === 'beats' ? '♩ ' : p.m === 'bars' ? '‖ ' : '↻ ') + (p.a.name || '');
    if (nm.textContent !== lab) nm.textContent = lab;
  });
  oa.querySelectorAll('.rp-pend').forEach(el => { if (!seen.has(+el.dataset.i)) el.remove(); });
}
/** Frame tags (rule of each point), added after every rebuild of the board. */
function rpTags() {
  mEl.querySelectorAll('.pt-frame').forEach(fr => {
    const r = rpMode(+fr.dataset.i);
    fr.querySelector('.rp-tag')?.remove();
    if (!r || r.m === 'now' || !RP_TAGS_ON) return;
    const s = document.createElement('span');
    s.className = 'rp-tag';
    s.textContent = RP_TAG[r.m] + (r.m === 'cycle' ? '' : r.n);
    s.style.fontSize = (11 / Math.max(.05, zoom)) + 'px';
    s.title = r.m === 'cycle' ? 'Remplacement à la fin du cycle' : 'Remplacement dans ' + r.n + ' ' + ({ cycles: 'cycles', beats: 'temps', bars: 'mesures' })[r.m];
    fr.appendChild(s);
  });
}
var RP_TAGS_ON = true;   // v93: « Règles » toggle of the Vue group
try { RP_TAGS_ON = localStorage.getItem('ustplayer.rptags') !== '0'; } catch (e) {}
function rpTagsUI() { const b = document.getElementById('vue-regles'); if (b) b.classList.toggle('on', RP_TAGS_ON); }
document.getElementById('vue-regles').addEventListener('click', () => {
  RP_TAGS_ON = !RP_TAGS_ON;
  try { localStorage.setItem('ustplayer.rptags', RP_TAGS_ON ? '1' : '0'); } catch (e) {}
  rpTagsUI();
  rpTags();
});
rpTagsUI();
const _bPTs = bPTs;
bPTs = function() {
  _bPTs();
  rpTags();
};
let rpUIk = '';
function rpUI(force) {
  const sel = document.getElementById('rp-mode'), ni = document.getElementById('rp-n'), who = document.getElementById('rp-who');
  if (!sel) return;
  const pts = [...mSel].filter(i => i < nPT), r = pts.length ? rpMode(sPT != null && mSel.has(sPT) ? sPT : pts[0]) : RP.def;
  const k = pts.join(',') + '|' + r.m + r.n;
  if (!force && k === rpUIk) return;
  rpUIk = k;
  if (document.activeElement !== sel) sel.value = r.m;
  if (document.activeElement !== ni) { ni.value = r.n; if (typeof scrubRefresh === 'function') scrubRefresh(ni); }
  const vis = r.m === 'now' || r.m === 'cycle' ? 'hidden' : '';
  ni.style.visibility = vis;
  if (ni.nextElementSibling && ni.classList.contains('scrub-src')) ni.nextElementSibling.style.visibility = vis;
  who.textContent = pts.length ? 'sélection : ' + (pts.length > 1 ? pts.length + ' points' : 'point ' + (pts[0] + 1)) : 'tous les points (rien de sélectionné)';
}
function rpSet() {
  const m = document.getElementById('rp-mode').value, n = Math.max(1, Math.min(64, Math.round(+document.getElementById('rp-n').value) || 1));
  const pts = [...mSel].filter(i => i < nPT);
  if (pts.length) pts.forEach(i => { RP.cfg[i] = { m, n }; });
  else { RP.def = { m, n }; RP.cfg = {}; }
  rpTags();
  rpUI(true);
}
document.getElementById('rp-mode').addEventListener('change', rpSet);
document.getElementById('rp-n').addEventListener('change', rpSet);

/* ---------- 3. tableaux ---------- */
const tbxClone = o => JSON.parse(JSON.stringify(o));
function plCapture() {
  return {
    nPT, gC, disp, vS,
    fig: tbxClone(FIG),
    pTgt: projPts(pTgt.slice(0, nPT)),
    lRnd: projPts(lRnd),
    asgn: tbxClone(asgn),
    cfg: tbxClone(RP.cfg),
    def: tbxClone(RP.def)
  };
}
function plApply(st) {
  nPT = Math.max(1, Math.min(NPT_MAX, st.nPT | 0 || 9));
  document.getElementById('nv').textContent = nPT;
  FIG = Object.assign(figDefaults(), tbxClone(st.fig || {}));
  figDrawOff(true);
  disp = st.disp || 'grid';
  gC = st.gC || 3;
  projCommit('sl-cols', gC);
  disp = st.disp || 'grid';
  vS = st.vS || 0;
  projCommit('sl-v', vS);
  lRnd = projPts(st.lRnd || []).filter(Boolean);
  asgn = {};
  Object.keys(st.asgn || {}).forEach(k => { const a = st.asgn[k]; if (+k < nPT && a && (a.type === 'ustc' || catFind(a.type, a.id))) asgn[k] = tbxClone(a); });  // v105: USTc individuals are not catalogue items
  RP.cfg = tbxClone(st.cfg || {});
  RP.def = tbxClone(st.def || { m: 'now', n: 2 });
  RP.pend = {};
  const tg = disp === 'fig' && FIG.type ? figPts(nPT, outW, outH, figSpinRot()) :
    disp === 'rand' && lRnd.length === nPT ? lRnd :
    disp === 'grid' ? gC2(nPT, outW, outH) : projPts(st.pTgt || []).map((q, j) => q || gC2(nPT, outW, outH)[j]);
  if (tg.length < nPT) gC2(nPT, outW, outH).slice(tg.length).forEach(q => tg.push(q));
  mvTo(tg.slice(0, nPT));
  mSel = new Set();
  sPT = null;
  updD();
  bPTs();
  bProc();
  rH();
  uC();
  rpUI(true);
}
/** Immediate switch to tableau k (the current state is stored in the current tableau first). */
function tbxSwitch(k) {
  if (k < 0 || k >= TBX.list.length) return;
  TBX.list[TBX.cur].st = tbxCapture();
  TBX.cur = k;
  const t = TBX.list[k];
  if (!t.st) t.st = tbxEmptyLike();
  tbxApply(t.st);
  stageTabsRender();
}
/** Go to tableau k with the « Passage » quantization. */
function tbxGo(k) {
  if (k === TBX.cur && !TBX.next) return;
  const bar = Math.max(1, sTimeSigNum);
  if (TBX.pass === 'now') { TBX.next = null; tbxSwitch(k); if (TBX.seqOn) TBX.seqEnd = gBeat + TBX.list[k].dur * bar; return; }
  TBX.next = { k, at: TBX.pass === 'beat' ? Math.floor(gBeat) + 1 : (Math.floor(gBeat / bar) + 1) * bar };
  stageTabsRender();
}
function tbxNew(dup) {
  TBX.list[TBX.cur].st = tbxCapture();
  const st = dup ? tbxCapture() : tbxEmptyLike();
  const n = TBX.list.length + 1;
  TBX.list.splice(TBX.cur + 1, 0, { name: dup ? TBX.list[TBX.cur].name + ' bis' : 'Tableau ' + n, dur: TBX.list[TBX.cur].dur || 4, st });
  TBX.next = null;
  TBX.cur++;
  tbxApply(st);
  stageTabsRender();
}
function tbxDel(k) {
  if (TBX.list.length < 2) { kbToast('Il reste un seul tableau'); return; }
  uiConfirm('Supprimer le tableau « ' + TBX.list[k].name + ' » ?', () => {
    const wasCur = k === TBX.cur;
    if (!wasCur) TBX.list[TBX.cur].st = tbxCapture();
    TBX.list.splice(k, 1);
    TBX.next = null;
    if (wasCur) { TBX.cur = Math.min(k, TBX.list.length - 1); tbxApply(TBX.list[TBX.cur].st || tbxCapture()); }
    else if (k < TBX.cur) TBX.cur--;
    stageTabsRender();
  }, null, 'Supprimer');
}
function tbxMove(k, d) {
  const j = k + d;
  if (j < 0 || j >= TBX.list.length) return;
  const L = TBX.list;
  [L[k], L[j]] = [L[j], L[k]];
  if (TBX.cur === k) TBX.cur = j;
  else if (TBX.cur === j) TBX.cur = k;
  stageTabsRender();
}
function tbxSeq(on) {
  TBX.seqOn = on;
  const bar = Math.max(1, sTimeSigNum);
  if (on) TBX.seqEnd = (Math.floor(gBeat / bar) + (TBX.list[TBX.cur].dur || 4)) * bar;
  TBX.next = null;
  stageTabsRender();
}
/** Builds the strip (called at the end of stageTabsRender). */
function tbxRender(bar) {
  if (!TBX || !bar) return;
  if (typeof TL_OPEN !== 'undefined' && TL_OPEN && typeof tlRender === 'function') setTimeout(tlRender, 0);  // v98: the timeline follows
  const s = document.createElement('div');
  s.className = 'tbx-strip';
  s.innerHTML = '<span class="tbx-lbl">Tableaux</span>' + TBX.list.map((t, k) =>
    '<div class="tbx' + (k === TBX.cur ? ' on' : '') + (TBX.next && TBX.next.k === k ? ' next' : '') + '" data-k="' + k + '" title="Clic : aller à ce tableau · double-clic : renommer · clic droit / appui long : options">' +
    (k + 1) + ' ' + t.name.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;') + (TBX.seqOn ? '<span class="tbx-d">' + t.dur + 'm</span>' : '') + '<span class="tbx-prog"></span></div>').join('') +
    '<div class="tbx add" title="Nouveau tableau (copie du tableau courant) · clic droit : tableau vide">+</div>' +
    '<select class="tbx-pass" title="Passage d\'un tableau à l\'autre"><option value="now">⚡ immédiat</option><option value="beat">♩ au temps</option><option value="bar">‖ à la mesure</option></select>' +
    '<div class="tbx seq' + (TBX.seqOn ? ' on' : '') + '" title="Séquence : enchaîne les tableaux, chacun pendant sa durée en mesures">' + (TBX.seqOn ? '■' : '▶') + ' Séq.</div>' +
    '<div class="tbx loop' + (TBX.seqLoop ? ' on' : '') + '" title="Séquence en boucle">↻</div>';
  s.querySelector('.tbx-pass').value = TBX.pass;
  bar.appendChild(s);
}
const tbxBarEl = document.getElementById('stage-tabs');
tbxBarEl.addEventListener('click', e => {
  const c = e.target.closest('.tbx');
  if (!c) return;
  e.stopPropagation();
  if (c.dataset.k != null) tbxGo(+c.dataset.k);
  else if (c.classList.contains('add')) tbxNew(true);
  else if (c.classList.contains('seq')) tbxSeq(!TBX.seqOn);
  else if (c.classList.contains('loop')) { TBX.seqLoop = !TBX.seqLoop; stageTabsRender(); }
});
tbxBarEl.addEventListener('change', e => {
  if (e.target.classList && e.target.classList.contains('tbx-pass')) TBX.pass = e.target.value;
});
tbxBarEl.addEventListener('dblclick', e => {
  const c = e.target.closest('.tbx[data-k]');
  if (!c) return;
  const k = +c.dataset.k;
  uiPrompt('Nom du tableau', TBX.list[k].name, v => { if (v && v.trim()) { TBX.list[k].name = v.trim().slice(0, 40); stageTabsRender(); } });
});
tbxBarEl.addEventListener('contextmenu', e => {
  const c = e.target.closest('.tbx');
  if (!c) return;
  e.preventDefault();
  if (c.classList.contains('add')) { sCtxMenu(e.clientX, e.clientY, [{ label: 'Nouveau tableau vide (même disposition)', action: () => tbxNew(false) }, { label: 'Copie du tableau courant', action: () => tbxNew(true) }]); return; }
  if (c.dataset.k == null) return;
  const k = +c.dataset.k, t = TBX.list[k];
  sCtxMenu(e.clientX, e.clientY, [
    { label: 'Aller à ce tableau (immédiat)', action: () => { TBX.next = null; tbxSwitch(k); } },
    { label: 'Renommer…', action: () => uiPrompt('Nom du tableau', t.name, v => { if (v && v.trim()) { t.name = v.trim().slice(0, 40); stageTabsRender(); } }) },
    { label: 'Durée dans la séquence : ' + t.dur + ' mesure' + (t.dur > 1 ? 's' : '') + '…', action: () => uiPrompt('Durée dans la séquence (mesures)', String(t.dur), v => { const n = Math.round(+v); if (n >= 1) { t.dur = Math.min(256, n); stageTabsRender(); } }) },
    { label: 'Dupliquer', action: () => { if (k !== TBX.cur) tbxSwitch(k); tbxNew(true); } },
    { label: '← Déplacer avant', action: () => tbxMove(k, -1) },
    { label: '→ Déplacer après', action: () => tbxMove(k, 1) },
    { label: 'Supprimer', action: () => tbxDel(k) }
  ]);
});
function tbxTick() {
  const bar = Math.max(1, sTimeSigNum);
  if (TBX.next && gBeat >= TBX.next.at) {
    const k = TBX.next.k, at = TBX.next.at;
    TBX.next = null;
    tbxSwitch(k);
    if (TBX.seqOn) TBX.seqEnd = at + TBX.list[k].dur * bar;
  }
  if (TBX.seqOn) {
    if (gBeat >= TBX.seqEnd) {
      let k = TBX.cur + 1;
      if (k >= TBX.list.length) { if (TBX.seqLoop) k = 0; else { tbxSeq(false); return; } }
      const end = TBX.seqEnd;
      if (k !== TBX.cur) tbxSwitch(k);
      TBX.seqEnd = end + TBX.list[k].dur * bar;
    }
    const pr = tbxBarEl.querySelector('.tbx.on .tbx-prog');
    if (pr) {
      const D = TBX.list[TBX.cur].dur * bar;
      pr.style.width = Math.max(0, Math.min(100, (1 - (TBX.seqEnd - gBeat) / D) * 100)).toFixed(1) + '%';
    }
  }
}

/* ---------- loop, persistence ---------- */
/** Called by the main loop after aPTs. */
function brdTick() {
  if (!RP || !TBX) return;
  if (typeof ptAnimTick === 'function') ptAnimTick();  // v100: points sent to a target
  if (!figSlideTick() && disp === 'fig' && FIG.type && FIG.spin) {  // v93: a reorder gliding along the shape comes first
    const t = figPts(nPT, outW, outH, figSpinRot());
    t.forEach((q, i) => { pTgt[i] = q; if (vS === 0 && pPos[i]) { pPos[i].x = q.x; pPos[i].y = q.y; } });
  }
  rpTick();
  tbxTick();
  rpUI();
  figMetaDraw();  // v92: the figure's shape on the board
  if (PL) { plLayersTick(); tlTick(); }  // v98: inactive planes on the board, timeline play head
  if (typeof fxBoardTick === 'function' && FXB) fxBoardTick();  // v101: FX on the board
}
/** Board state of this section, for the project file and undo. */
function brdSave() {
  if (!TBX || !RP || !FIG) return null;   // called before this section ran (load time)
  return {
    fig: tbxClone(FIG),
    rp: { def: tbxClone(RP.def), cfg: tbxClone(RP.cfg) },
    tbx: { cur: TBX.cur, pass: TBX.pass, seqLoop: TBX.seqLoop, list: TBX.list.map((t, k) => ({ name: t.name, dur: t.dur, st: k === TBX.cur ? null : t.st })) },
    fxb: typeof FXB !== 'undefined' && FXB ? JSON.parse(JSON.stringify(FXB)) : null, fxm: typeof FXM !== 'undefined' && FXM ? FXM.slice() : null,   // v101
    outs: typeof OUTS !== 'undefined' && OUTS ? OUTS.map(o => ({ id: o.id, name: o.name, kind: o.kind, addr: o.addr })) : null,   // v99
    pl: PL ? { cur: PL.cur, list: PL.list.map((p, k) => ({ name: p.name, vis: p.vis, opa: p.opa, blend: p.blend, st: k === PL.cur ? null : p.st, outs: p.outs, fx: p.fx, kind: p.kind, bg: p.bg ? JSON.parse(JSON.stringify(p.bg)) : undefined })) } : null   // v98
  };
}
function brdLoad(o) {
  if (!TBX || !RP || !PL) { setTimeout(() => brdLoad(o), 0); return; }   // a project restored before this section ran
  o = o || {};
  FIG = Object.assign(figDefaults(), tbxClone(o.fig || {}));
  figDrawOff(true);
  RP.def = tbxClone((o.rp && o.rp.def) || { m: 'now', n: 2 });
  RP.cfg = tbxClone((o.rp && o.rp.cfg) || {});
  RP.pend = {};
  const t = o.tbx;
  TBX.list = t && Array.isArray(t.list) && t.list.length ? t.list.map(x => ({ name: String(x.name || 'Tableau'), dur: Math.max(1, x.dur | 0 || 4), st: x.st ? tbxClone(x.st) : null })) : [{ name: 'Tableau 1', dur: 4, st: null }];
  TBX.cur = t ? Math.max(0, Math.min(TBX.list.length - 1, t.cur | 0)) : 0;
  TBX.pass = t && t.pass || 'now';
  TBX.seqLoop = t ? t.seqLoop !== false : true;
  TBX.seqOn = false;
  TBX.next = null;
  const pl = o.pl;   // v98: planes of the current tableau (the active one is the live board)
  PL.list = pl && Array.isArray(pl.list) && pl.list.length ? pl.list.map(p => Object.assign(plMeta(p.name), { vis: p.vis !== false, opa: p.opa == null ? 100 : p.opa, blend: p.blend || 'normal', st: p.st ? tbxClone(p.st) : null, outs: p.outs, fx: p.fx, kind: p.kind, bg: p.bg ? JSON.parse(JSON.stringify(p.bg)) : undefined })) : [plMeta('Plan 1')];
  if (typeof FXB !== 'undefined') { FXB = Array.isArray(o.fxb) ? JSON.parse(JSON.stringify(o.fxb)) : []; FXM = Array.isArray(o.fxm) ? o.fxm.slice() : []; if (!o.fxb) fxMigrateMaster(); FX_VER++; setTimeout(() => { if (typeof fxUI === 'function') fxUI(); }, 0); }  // v101
  if (typeof OUTS !== 'undefined') { OUTS = Array.isArray(o.outs) && o.outs.length ? o.outs.map(x => ({ id: x.id, name: x.name, kind: x.kind || 'window', addr: x.addr || '' })) : [{ id: 'main', name: 'Main', kind: 'window', addr: '' }]; if (!OUTS.some(x => x.id === 'main')) OUTS.unshift({ id: 'main', name: 'Main', kind: 'window', addr: '' }); setTimeout(() => { if (typeof outUI === 'function') outUI(); }, 0); }  // v99
  PL.cur = pl ? Math.max(0, Math.min(PL.list.length - 1, pl.cur | 0)) : 0;
  PL.list[PL.cur].st = null;
  setTimeout(plUI, 0);
  figUI();
  rpTags();
  rpUI(true);
  stageTabsRender();
}
figUI();
rpUI(true);
stageTabsRender();

