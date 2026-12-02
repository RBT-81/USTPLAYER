/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13k — BLEND MODES, PLANES (multiplane), TIMELINE   (new in v98)
 *
 * BLEND MODES. Each sign (asgn[i].params.blend) and each plane has a blend mode: Normal, Addition, Écran, Multiplier, Différence,
 * Exclusion, Incrustation, Éclaircir, Obscurcir, Densité couleur − / +, Lumière tamisée / crue, Teinte, Saturation, Couleur,
 * Luminosité. Board: CSS mix-blend-mode; output window and snapshot: canvas globalCompositeOperation (same result).
 *
 * PLANES. A tableau holds a STACK of planes; each plane is a whole board (its own points, layout, figure, signs, rules), with
 * visibility, opacity and blend mode. Only the ACTIVE plane is edited (it is the live board); the others are drawn above / below
 * it (board: one canvas layer per plane; output: every plane composited in order, a plane with opacity < 100 % or a blend mode
 * is drawn apart then laid down with them). Inactive planes are shown at their points' places (no glide / rotation while
 * inactive). PL = { list: [{name, vis, opa, blend, st}], cur } ; st = plane state (plCapture), null for the active plane.
 * A tableau's state = { planes, pcur } (older single-board states are read as one plane).
 *
 * TIMELINE. The Edit bar shows either the points panel (Plans | Points d'ancrage | Point sélectionné | Master FX) or the
 * timeline: the tableaux in sequence as blocks (length = duration in bars), a play head, one row per plane showing the signs
 * of each tableau. Click a block = go to it (Passage), drag its right edge = duration, drag it = order, double-click = rename,
 * right-click = options; click a cell = edit that plane of that tableau.
 * ════════════════════════════════════════════════════════════════════════════ */
const BLENDS = [['normal', 'Normal', 'source-over', 'normal'], ['add', 'Addition', 'lighter', 'plus-lighter'], ['screen', 'Écran', 'screen', 'screen'],
  ['multiply', 'Multiplier', 'multiply', 'multiply'], ['difference', 'Différence', 'difference', 'difference'], ['exclusion', 'Exclusion', 'exclusion', 'exclusion'],
  ['overlay', 'Incrustation', 'overlay', 'overlay'], ['lighten', 'Éclaircir', 'lighten', 'lighten'], ['darken', 'Obscurcir', 'darken', 'darken'],
  ['color-dodge', 'Densité couleur −', 'color-dodge', 'color-dodge'], ['color-burn', 'Densité couleur +', 'color-burn', 'color-burn'],
  ['soft-light', 'Lumière tamisée', 'soft-light', 'soft-light'], ['hard-light', 'Lumière crue', 'hard-light', 'hard-light'],
  ['hue', 'Teinte', 'hue', 'hue'], ['saturation', 'Saturation', 'saturation', 'saturation'], ['color', 'Couleur', 'color', 'color'], ['luminosity', 'Luminosité', 'luminosity', 'luminosity']];
const BL = {};
BLENDS.forEach(b => { BL[b[0]] = { label: b[1], cv: b[2], css: b[3] }; });
try { if (!CSS.supports('mix-blend-mode', 'plus-lighter')) BL.add.css = 'screen'; } catch (e) { BL.add.css = 'screen'; }
const blCv = k => (BL[k] || BL.normal).cv, blCss = k => (BL[k] || BL.normal).css;
const BL_OPTS = BLENDS.map(b => '<option value="' + b[0] + '">' + b[1] + '</option>').join('');

/* ---- planes: state ---- */
function plMeta(name) {
  return { name: name || 'Plan 1', vis: true, opa: 100, blend: 'normal', st: null };
}
var PL = { list: [plMeta('Plan 1')], cur: 0 };
function plEmpty() {
  return { nPT: 9, gC: 3, disp: 'grid', vS, fig: figDefaults(), pTgt: projPts(gC2(9, outW, outH)), lRnd: [], asgn: {}, cfg: {}, def: { m: 'now', n: 2 } };
}
/** Tableau state = every plane (the active one captured live). */
function tbxCapture() {
  return { planes: PL.list.map((p, k) => ({ name: p.name, vis: p.vis, opa: p.opa, blend: p.blend, outs: p.outs, fx: p.fx, kind: p.kind, bg: p.bg ? JSON.parse(JSON.stringify(p.bg)) : undefined, st: k === PL.cur ? plCapture() : tbxClone(p.st) })), pcur: PL.cur };
}
function tbxEmptyLike() {
  const s = tbxCapture();
  s.planes.forEach(p => { if (p.st) { p.st.asgn = {}; p.st.cfg = {}; } });
  return s;
}
function tbxApply(st) {
  if (!st) st = tbxCapture();
  if (!st.planes) st = { planes: [Object.assign(plMeta('Plan 1'), { st })], pcur: 0 };   // an older single-board state
  PL.list = st.planes.map(p => Object.assign(plMeta(p.name), { vis: p.vis !== false, opa: p.opa == null ? 100 : p.opa, blend: p.blend || 'normal', outs: p.outs, fx: p.fx, kind: p.kind, bg: p.bg ? JSON.parse(JSON.stringify(p.bg)) : undefined, st: p.st ? tbxClone(p.st) : null }));
  if (!PL.list.length) PL.list = [plMeta('Plan 1')];
  PL.cur = Math.max(0, Math.min(PL.list.length - 1, st.pcur | 0));
  const s = PL.list[PL.cur].st || plEmpty();
  PL.list[PL.cur].st = null;
  plApply(s);
  plUI();
}
/** Makes plane k the active (edited) plane. */
function plSwitch(k) {
  if (k < 0 || k >= PL.list.length || k === PL.cur) return;
  PL.list[PL.cur].st = plCapture();
  PL.cur = k;
  const s = PL.list[k].st || plEmpty();
  PL.list[k].st = null;
  plApply(s);
  plUI();
}
function plNew(dup) {
  PL.list[PL.cur].st = plCapture();
  const src = PL.list[PL.cur], st = dup ? tbxClone(src.st) : plEmpty();
  if (!dup) { st.nPT = nPT; st.gC = gC; st.disp = disp; st.fig = tbxClone(FIG); st.pTgt = projPts(pTgt.slice(0, nPT)); }   // same points, no signs
  if (dup && src.kind === 'ustc') { st.asgn = {}; }   // v105: one ecosystem per tableau: a copy of the USTc plane keeps its points, not the individuals
  const p = Object.assign(plMeta(dup ? src.name + ' bis' : 'Plan ' + (PL.list.length + 1)), dup ? { vis: src.vis, opa: src.opa, blend: src.blend } : {}, { st });
  PL.list.splice(PL.cur + 1, 0, p);
  PL.cur++;
  const s = PL.list[PL.cur].st;
  PL.list[PL.cur].st = null;
  plApply(s);
  plUI();
}
function plDel() {
  if (PL.list.length < 2) { kbToast('Il reste un seul plan'); return; }
  const k = PL.cur;
  uiConfirm('Supprimer le plan « ' + PL.list[k].name + ' » et ses signes ?', () => {
    if (PL.list[k].kind === 'ustc' && typeof ucVide === 'function') ucVide();  // v105
    PL.list.splice(k, 1);
    PL.cur = Math.min(k, PL.list.length - 1);
    const s = PL.list[PL.cur].st || plEmpty();
    PL.list[PL.cur].st = null;
    plApply(s);
    plUI();
  }, null, 'Supprimer');
}
function plMove(d) {
  const k = PL.cur, j = k + d;
  if (j < 0 || j >= PL.list.length) return;
  [PL.list[k], PL.list[j]] = [PL.list[j], PL.list[k]];
  PL.cur = j;
  plUI();
}

/* ---- planes: UI (column « Plans » of the Edit panel) ---- */
function plUI() {
  const L = document.getElementById('pl-list');
  if (!L) return;
  L.innerHTML = '';
  for (let k = PL.list.length - 1; k >= 0; k--) {   // top plane first, like layers
    const p = PL.list[k], r = document.createElement('div');
    r.className = 'pl-row' + (k === PL.cur ? ' on' : '') + (p.vis ? '' : ' off');
    r.dataset.k = k;
    r.innerHTML = '<span class="pl-eye" title="Afficher / masquer le plan">' + (p.vis ? '◉' : '○') + '</span><span class="pl-nm"></span><span class="pl-inf"></span>';
    r.querySelector('.pl-nm').textContent = p.name;
    const n = k === PL.cur ? Object.keys(asgn).filter(i => asgn[i]).length : Object.keys((p.st && p.st.asgn) || {}).length;
    r.querySelector('.pl-inf').textContent = (p.blend !== 'normal' ? BL[p.blend].label + ' · ' : '') + (p.opa < 100 ? p.opa + '% · ' : '') + n;
    L.appendChild(r);
  }
  const cp = PL.list[PL.cur], o = document.getElementById('pl-opa');
  if (o && document.activeElement !== o) { o.value = cp.opa; document.getElementById('ev-pl-opa').textContent = cp.opa; if (typeof scrubRefresh === 'function') scrubRefresh(o); }
  const b = document.getElementById('pl-blend');
  if (b && document.activeElement !== b) b.value = cp.blend;
  const t = document.getElementById('pl-tbx');
  if (t && TBX && TBX.list[TBX.cur]) t.textContent = '— ' + TBX.list[TBX.cur].name;
  plBoardStyle();
  plLayersTick(true);
  if (TL_OPEN) tlRender();
}
document.getElementById('pl-list').addEventListener('click', e => {
  const r = e.target.closest('.pl-row');
  if (!r) return;
  const k = +r.dataset.k;
  if (e.target.closest('.pl-eye')) { PL.list[k].vis = !PL.list[k].vis; plUI(); return; }
  plSwitch(k);
});
document.getElementById('pl-list').addEventListener('dblclick', e => {
  const r = e.target.closest('.pl-row');
  if (!r) return;
  const k = +r.dataset.k;
  uiPrompt('Nom du plan', PL.list[k].name, v => { if (v && v.trim()) { PL.list[k].name = v.trim().slice(0, 40); plUI(); } });
});
document.getElementById('pl-add').addEventListener('click', () => plNew(false));
document.getElementById('pl-dup').addEventListener('click', () => plNew(true));
document.getElementById('pl-del').addEventListener('click', plDel);
document.getElementById('pl-up').addEventListener('click', () => plMove(1));
document.getElementById('pl-down').addEventListener('click', () => plMove(-1));
document.getElementById('pl-opa').addEventListener('input', function() {
  PL.list[PL.cur].opa = +this.value;
  document.getElementById('ev-pl-opa').textContent = this.value;
  plBoardStyle();
  plUIrows();
});
document.getElementById('pl-blend').innerHTML = BL_OPTS;
document.getElementById('pl-blend').addEventListener('change', function() {
  PL.list[PL.cur].blend = this.value;
  plBoardStyle();
  plUIrows();
});
function plUIrows() {   // light refresh of the list (no rebuild of the board)
  const L = document.getElementById('pl-list');
  if (!L) return;
  L.querySelectorAll('.pl-row').forEach(r => {
    const p = PL.list[+r.dataset.k];
    if (!p) return;
    const n = +r.dataset.k === PL.cur ? Object.keys(asgn).filter(i => asgn[i]).length : Object.keys((p.st && p.st.asgn) || {}).length;
    r.querySelector('.pl-inf').textContent = (p.blend !== 'normal' ? BL[p.blend].label + ' · ' : '') + (p.opa < 100 ? p.opa + '% · ' : '') + n;
  });
}

/* ---- sign blend mode (column « Point sélectionné », point menu) ---- */
document.getElementById('sl-blend').innerHTML = BL_OPTS;
document.getElementById('sl-blend').addEventListener('change', function() {
  const v = this.value;
  appToSel(a => { if (v === 'normal') delete a.params.blend; else a.params.blend = v; });
});
const _rH = rH;
rH = function() {
  _rH();
  const a = sPT !== null ? asgn[sPT] : null, s = document.getElementById('sl-blend');
  if (s && document.activeElement !== s) s.value = (a && a.params.blend) || 'normal';
};
/** Live board: blend mode and plane opacity on the item canvases (and their SVG copies, which follow the canvas style). */
function plBoardStyle() {
  const oa = getOA();
  if (!oa) return;
  const P = PL.list[PL.cur], po = P.vis ? P.opa / 100 : 0;
  oa.querySelectorAll('.ust-canvas').forEach(c => {
    const a = asgn[c.dataset.i];
    if (!a) return;
    const bm = a.params.blend && a.params.blend !== 'normal' ? a.params.blend : P.blend;
    c.style.mixBlendMode = bm && bm !== 'normal' ? blCss(bm) : '';
    c.style.opacity = String(a.params.opa / 100 * po);
  });
}
const _bPTs2 = bPTs;
bPTs = function() {
  _bPTs2();
  plBoardStyle();
};

/* ---- drawing: output window / snapshot ---- */
/** The active plane, as before (board item canvases, generator signs drawn in vector by genOut). */
function plLiveDraw(ctx, scl, ox, oy, outId, plane) {
  const oa = getOA();
  oa.querySelectorAll('.ust-canvas').forEach(uc => {
    const idx = parseInt(uc.dataset.i), a = asgn[idx];
    if (!a || !pPos[idx]) return;
    if (outId && typeof outRouted === 'function' && !outRouted(a, plane, outId)) return;  // v99
    const p = a.params, sz = BASE_SZ * p.size / 100 * scl, X = typeof trjCropX === 'function' ? (trjCropX(idx) || 0) : 0;
    // v108: the drawing goes through fxItemDraw (FX of the sign / point / plane / master; software fallback for SVG filters)
    fxItemDraw(ctx, a, plane, scl, ox + pPos[idx].x * scl, oy + pPos[idx].y * scl, p.rot * Math.PI / 180, p.opa / 100, blCv(p.blend), sz * Math.max(1.2, X || 1.2), c2 => {
      if (genOut(c2, idx, scl)) return;
      const logsz = +uc.dataset.logsz;
      if (logsz) {
        const c = usedCrop(uc, logsz, precompOf(uL.find(x => x.id === a.id)), p.size, scl, trjCropX(idx));
        c2.drawImage(uc, c.sx, c.sy, c.sw, c.sh, c.dx, c.dy, c.dw, c.dh);
      } else c2.drawImage(uc, -sz / 2, -sz / 2, sz, sz);
    });
  });
}
const plItemC = new WeakMap();
function plItemCv(doc, a, S) {
  let c = plItemC.get(a);
  if (!c || c.ownerDocument !== doc) { c = doc.createElement('canvas'); plItemC.set(a, c); }
  if (c.width !== S) { c.width = S; c.height = S; }
  return c;
}
/** An inactive plane, from its stored state (the board globals are swapped for the time of the drawing). */
function plStateDraw(ctx, st, scl, ox, oy, outId, plane) {
  if (!st) return;
  const sA = asgn, sP = pPos, sN = nPT;
  try {
    asgn = st.asgn || {};
    pPos = (st.pTgt || []).map(q => q ? { x: q.x, y: q.y } : null);
    nPT = st.nPT || pPos.length;
    const doc = ctx.canvas.ownerDocument || document;
    for (const k in asgn) {
      const a = asgn[k], i = +k;
      if (!a || !pPos[i]) continue;
      let ucc = null;
      if (a.type === 'ustc') { const ind = typeof ucW !== 'undefined' && ucW ? ucW.pop.find(x => 'c' + x.id === a.id) : null; ucc = ind && !ind.inside ? ucCv[ind.id] : null; if (!ucc) continue; }  // v105
      if (outId && typeof outRouted === 'function' && !outRouted(a, plane, outId)) continue;  // v99
      const p = a.params || { size: 100, rot: 0, opa: 100 }, sz = BASE_SZ * p.size / 100 * scl, X = typeof trjCropX === 'function' ? (trjCropX(i) || 0) : 0;
      try {
        fxItemDraw(ctx, a, plane, scl, ox + pPos[i].x * scl, oy + pPos[i].y * scl, p.rot * Math.PI / 180, p.opa / 100, blCv(p.blend), sz * Math.max(1.2, X || 1.2), c2 => {
          if (ucc) c2.drawImage(ucc, -sz / 2, -sz / 2, sz, sz);  // v105: a USTc individual of an inactive USTc plane
          else if (!genOut(c2, i, scl)) {
            if (a.type === 'anim' || a.type === 'usti') {
              const u = (a.type === 'anim' ? uaL : uiL).find(x => x.id === a.id);
              if (u) { const c = plItemCv(doc, a, Math.max(8, Math.min(1024, Math.ceil(sz)))); dA(c.getContext('2d'), c.width, u, mFx, a.color); c2.drawImage(c, -sz / 2, -sz / 2, sz, sz); }
            } else {
              const u = uL.find(x => x.id === a.id);
              if (u) { const c = plItemCv(doc, a, Math.max(16, Math.min(2048, Math.ceil(sz * 2)))), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); dU(x, c.width / 2, u.t, a.color ? { ...u, color: a.color } : u, mFx); c2.drawImage(c, -sz, -sz, sz * 2, sz * 2); }
            }
          }
        });
      } catch (e) {}
    }
  } finally {
    asgn = sA; pPos = sP; nPT = sN;
  }
}
const plOffC = new WeakMap();
function plOff(doc, W, H) {
  let c = plOffC.get(doc);
  if (!c) { c = doc.createElement('canvas'); plOffC.set(doc, c); }
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  return c;
}
/** The whole scene (every visible plane, in order) into ctx of size W×H (background already painted). */
/** v101: the scene with the MASTER chain (general FX / trails need the scene drawn apart first). */
const fxMOff = new WeakMap();
function scenePaint(ctx, W, H, outId) {
  const ML = typeof FXM !== 'undefined' && FXM ? fxList(FXM) : [];
  if (!ML.length || !fxNeedsOff(ML)) return scenePaintPlanes(ctx, W, H, outId);
  const doc = ctx.canvas.ownerDocument || document;
  let m = fxMOff.get(doc);
  if (!m) { m = doc.createElement('canvas'); fxMOff.set(doc, m); }
  if (m.width !== W || m.height !== H) { m.width = W; m.height = H; }
  const x = m.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  scenePaintPlanes(x, W, H, outId);
  const C = fxComposite(m, ML, 'master|' + (outId || '') + (typeof PV_TAG === 'string' ? PV_TAG : ''), Math.min(W / outW, H / outH));   // v111: own buffers for the programme / the board view
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (C.filter) ctx.filter = C.filter; ctx.drawImage(C.src, 0, 0); ctx.restore();
}
function scenePaintPlanes(ctx, W, H, outId) {
  const scl = Math.min(W / outW, H / outH), ox = (W - outW * scl) / 2, oy = (H - outH * scl) / 2;
  PL.list.forEach((p, k) => {
    if (!p.vis) return;
    const pfx = typeof fxPlaneList === 'function' ? fxPlaneList(p) : [], direct = p.opa >= 100 && (!p.blend || p.blend === 'normal') && !(pfx.length && fxNeedsOff(pfx));  // v101
    let t = ctx, off = null;
    if (!direct) { off = plOff(ctx.canvas.ownerDocument || document, W, H); t = off.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, W, H); }
    if (k === PL.cur) plLiveDraw(t, scl, ox, oy, outId, p);
    else plStateDraw(t, p.st, scl, ox, oy, outId, p);
    if (typeof ucResOn === 'function' && ucResOn(p, k) && (!outId || typeof outsOf !== 'function' || outsOf(null, p).includes(outId))) {  // v106: resources of the ecosystem
      t.save(); if (FX_CANVAS_FILTER) { const fl = fxFilter(t.canvas.ownerDocument || document, fxList(p.fx), scl); if (fl && t === ctx) t.filter = fl; } ucResDraw(t, scl, ox, oy); t.restore();
    }
    if (off) { const C = pfx.length ? fxComposite(off, pfx, p, scl, outId) : { src: off, filter: '' }; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = p.opa / 100; ctx.globalCompositeOperation = blCv(p.blend); if (C.filter) ctx.filter = C.filter; ctx.drawImage(C.src, 0, 0); ctx.restore(); }
  });
}

/* ---- drawing: inactive planes on the board (one canvas layer each, below / above the live plane) ---- */
let plLayT = 0;
function plLayersTick(force) {
  const oa = getOA();
  if (!oa || !PL) return;
  const now = performance.now();
  if (!force && (now - plLayT < 40 || document.hidden)) return;
  plLayT = now;
  const keep = new Set(), k0 = Math.min(1, Math.max(.1, zoom * Math.min(2, window.devicePixelRatio || 1)));
  PL.list.forEach((p, k) => {
    if (k === PL.cur || !p.vis || !p.st || !Object.keys(p.st.asgn || {}).length) return;
    keep.add(p);
    let c = [...oa.querySelectorAll('canvas.pl-layer')].find(x => x._pl === p);
    if (!c) {
      c = document.createElement('canvas');
      c.className = 'pl-layer';
      c._pl = p;
      if (typeof FX_BUILD !== 'undefined') FX_BUILD++;  // v103: its FX are applied at the next frame
      oa.insertBefore(c, oa.firstChild);
    }
    const W = Math.max(1, Math.round(outW * k0)), H = Math.max(1, Math.round(outH * k0));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    c.style.width = outW + 'px';
    c.style.height = outH + 'px';
    c.style.zIndex = k < PL.cur ? '0' : '1';
    if (k < PL.cur && c !== oa.firstChild) oa.insertBefore(c, oa.firstChild);
    c.style.opacity = String(p.opa / 100);
    c.style.mixBlendMode = p.blend && p.blend !== 'normal' ? blCss(p.blend) : '';
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, H);
    plStateDraw(x, p.st, k0, 0, 0, null, p);  // v108: with its plane (developed FX of the plane)
    if (typeof ucResOn === 'function' && ucResOn(p, k)) ucResDraw(x, k0, 0, 0);  // v106
  });
  oa.querySelectorAll('canvas.pl-layer').forEach(c => { if (!keep.has(c._pl)) c.remove(); });
}

/* ---- point menu: blend row ---- */
function pmBlendRow(T) {
  const cur = (asgn[T[0]] && asgn[T[0]].params.blend) || 'normal';
  return { html: '<div class="pm-row">' + ['normal', 'add', 'screen', 'multiply', 'difference', 'exclusion', 'overlay', 'lighten', 'darken'].map(k => '<span data-b="' + k + '"' + (k === cur ? ' class="on"' : '') + '>' + BL[k].label + '</span>').join('') + '</div>', bind: el => el.addEventListener('click', e => {
    const b = e.target.dataset.b;
    if (!b) return;
    T.forEach(i => { const a = asgn[i]; if (a) { if (b === 'normal') delete a.params.blend; else a.params.blend = b; } });
    bPTs(); rH();
    pmReopen();
  }) };
}

/* ---- Edit panel: Points / Timeline ---- */
var TL_OPEN = false, TL = { z: 26, drag: null };
function edMode(tl) {
  TL_OPEN = !!tl;
  document.getElementById('edm-pts').classList.toggle('on', !TL_OPEN);
  document.getElementById('edm-tl').classList.toggle('on', TL_OPEN);
  document.querySelector('.bot-body').style.display = TL_OPEN ? 'none' : '';
  document.getElementById('tl-body').hidden = !TL_OPEN;
  document.querySelectorAll('.bot-edit .em-pts-only').forEach(e => { e.style.display = TL_OPEN ? 'none' : ''; });
  try { localStorage.setItem('ustplayer.edmode', TL_OPEN ? 'tl' : 'pts'); } catch (e) {}
  if (TL_OPEN) tlRender();
}
document.getElementById('edm-pts').addEventListener('click', () => edMode(false));
document.getElementById('edm-tl').addEventListener('click', () => edMode(true));

/** Planes of tableau k (the current one is live). */
function tlPlanes(k) {
  if (k === TBX.cur) return PL.list.map((p, j) => ({ name: p.name, vis: p.vis, blend: p.blend, opa: p.opa, asgn: j === PL.cur ? asgn : ((p.st && p.st.asgn) || {}) }));
  const st = TBX.list[k] && TBX.list[k].st;
  if (!st) return [{ name: 'Plan 1', vis: true, asgn: {} }];
  if (!st.planes) return [{ name: 'Plan 1', vis: true, asgn: st.asgn || {} }];
  return st.planes.map(p => ({ name: p.name, vis: p.vis !== false, blend: p.blend, opa: p.opa, asgn: (p.st && p.st.asgn) || {} }));
}
function tlEsc(t) { return String(t).replace(/[<&"]/g, c => c === '<' ? '&lt;' : c === '&' ? '&amp;' : '&quot;'); }
function tlRender() {
  const B = document.getElementById('tl-body');
  if (!B || !TL_OPEN) return;
  const z = TL.z, L = TBX.list, starts = [];
  let tot = 0;
  L.forEach(t => { starts.push(tot); tot += t.dur; });
  const planesBy = L.map((_, k) => tlPlanes(k)), rows = Math.max(1, ...planesBy.map(p => p.length));
  const W = Math.max(tot + 8, 32) * z;
  let h = '<div class="tl-bar"><div class="tbx seq' + (TBX.seqOn ? ' on' : '') + '" data-tl="seq">' + (TBX.seqOn ? '■' : '▶') + ' Séq.</div><div class="tbx loop' + (TBX.seqLoop ? ' on' : '') + '" data-tl="loop" title="Séquence en boucle">↻</div>' +
    '<select class="tl-pass" title="Passage d\'un tableau à l\'autre"><option value="now">⚡ immédiat</option><option value="beat">♩ au temps</option><option value="bar">‖ à la mesure</option></select>' +
    '<div class="tbx" data-tl="zout" title="Dézoomer">−</div><div class="tbx" data-tl="zin" title="Zoomer">+</div><div class="tbx add" data-tl="add" title="Nouveau tableau (copie du courant)">+ tableau</div>' +
    '<span class="tl-info">' + L.length + ' tableaux · ' + tot + ' mesures · ' + Math.round(tot * Math.max(1, sTimeSigNum) * 60 / bpm) + ' s à ' + bpm + ' BPM</span></div>';
  h += '<div class="tl-scroll"><div class="tl-grid" style="width:' + (W + 96) + 'px">';
  h += '<div class="tl-row tl-ruler"><div class="tl-lab"></div><div class="tl-lane" style="width:' + W + 'px">';
  for (let b = 0; b <= tot + 8; b++) h += '<span class="tl-tick' + (b % 4 ? '' : ' major') + '" style="left:' + (b * z) + 'px">' + (b % 4 ? '' : (b + 1)) + '</span>';
  h += '</div></div>';
  h += '<div class="tl-row tl-tbx"><div class="tl-lab">Tableaux</div><div class="tl-lane" style="width:' + W + 'px">';
  L.forEach((t, k) => {
    h += '<div class="tl-blk' + (k === TBX.cur ? ' on' : '') + (TBX.next && TBX.next.k === k ? ' next' : '') + '" data-k="' + k + '" style="left:' + (starts[k] * z) + 'px;width:' + (t.dur * z - 2) + 'px" title="Clic : aller · glisser : déplacer · bord droit : durée · double-clic : renommer · clic droit : options">' +
      '<span class="tl-nm">' + (k + 1) + ' ' + tlEsc(t.name) + '</span><span class="tl-d">' + t.dur + 'm</span><span class="tl-prog"></span><span class="tl-rs" data-rs="' + k + '"></span></div>';
  });
  h += '<div class="tl-head" id="tl-head"></div></div></div>';
  for (let r = rows - 1; r >= 0; r--) {
    h += '<div class="tl-row"><div class="tl-lab">Plan ' + (r + 1) + '</div><div class="tl-lane" style="width:' + W + 'px">';
    L.forEach((t, k) => {
      const p = planesBy[k][r];
      if (!p) return;
      const names = Object.keys(p.asgn).filter(i => p.asgn[i]).map(i => p.asgn[i].name || '?');
      const act = k === TBX.cur && r === PL.cur;
      h += '<div class="tl-cell' + (act ? ' on' : '') + (p.vis ? '' : ' off') + '" data-k="' + k + '" data-p="' + r + '" style="left:' + (starts[k] * z) + 'px;width:' + (t.dur * z - 2) + 'px" title="' + tlEsc(p.name + ' — ' + (names.length ? names.join(', ') : 'vide') + ' · clic : éditer ce plan') + '">' +
        '<span class="tl-pn">' + tlEsc(p.name) + (p.blend && p.blend !== 'normal' ? ' · ' + BL[p.blend].label : '') + '</span><span class="tl-sg">' + (names.length ? names.length + ' · ' + tlEsc(names.slice(0, 4).join(', ')) + (names.length > 4 ? '…' : '') : '—') + '</span></div>';
    });
    h += '</div></div>';
  }
  h += '</div></div>';
  const sc = B.querySelector('.tl-scroll'), sl = sc ? sc.scrollLeft : 0;
  B.innerHTML = h;
  B.querySelector('.tl-pass').value = TBX.pass;
  if (sl) B.querySelector('.tl-scroll').scrollLeft = sl;
  tlTick();
}
/** Play head and progress (every frame while the timeline is shown). */
function tlTick() {
  if (!TL_OPEN) return;
  const hd = document.getElementById('tl-head');
  if (!hd) return;
  const bar = Math.max(1, sTimeSigNum);
  let st = 0;
  for (let k = 0; k < TBX.cur; k++) st += TBX.list[k].dur;
  const D = TBX.list[TBX.cur].dur, pr = TBX.seqOn ? Math.max(0, Math.min(1, 1 - (TBX.seqEnd - gBeat) / (D * bar))) : 0;
  hd.style.left = ((st + pr * D) * TL.z) + 'px';
  hd.classList.toggle('run', !!TBX.seqOn);
  const pg = document.querySelector('.tl-blk.on .tl-prog');
  if (pg) pg.style.width = (pr * 100).toFixed(1) + '%';
}
(function tlWire() {
  const B = document.getElementById('tl-body');
  B.addEventListener('click', e => {
    const a = e.target.closest('[data-tl]');
    if (a) {
      const v = a.dataset.tl;
      if (v === 'seq') tbxSeq(!TBX.seqOn);
      else if (v === 'loop') { TBX.seqLoop = !TBX.seqLoop; stageTabsRender(); }
      else if (v === 'zin') { TL.z = Math.min(120, TL.z * 1.4); tlRender(); }
      else if (v === 'zout') { TL.z = Math.max(8, TL.z / 1.4); tlRender(); }
      else if (v === 'add') tbxNew(true);
      return;
    }
    if (TL.moved) { TL.moved = false; return; }
    const c = e.target.closest('.tl-cell');
    if (c) { const k = +c.dataset.k, p = +c.dataset.p; TBX.next = null; if (k !== TBX.cur) tbxSwitch(k); plSwitch(p); tlRender(); return; }
    const b = e.target.closest('.tl-blk');
    if (b && !e.target.closest('.tl-rs')) tbxGo(+b.dataset.k);
  });
  B.addEventListener('change', e => { if (e.target.classList.contains('tl-pass')) { TBX.pass = e.target.value; stageTabsRender(); } });
  B.addEventListener('dblclick', e => {
    const b = e.target.closest('.tl-blk');
    if (!b) return;
    const k = +b.dataset.k;
    uiPrompt('Nom du tableau', TBX.list[k].name, v => { if (v && v.trim()) { TBX.list[k].name = v.trim().slice(0, 40); stageTabsRender(); } });
  });
  B.addEventListener('contextmenu', e => {
    const b = e.target.closest('.tl-blk, .tl-cell');
    if (!b) return;
    e.preventDefault();
    const k = +b.dataset.k, t = TBX.list[k];
    sCtxMenu(e.clientX, e.clientY, [
      { label: 'Aller à ce tableau (immédiat)', action: () => { TBX.next = null; tbxSwitch(k); } },
      { label: 'Renommer…', action: () => uiPrompt('Nom du tableau', t.name, v => { if (v && v.trim()) { t.name = v.trim().slice(0, 40); stageTabsRender(); } }) },
      { label: 'Durée : ' + t.dur + ' mesure' + (t.dur > 1 ? 's' : '') + '…', action: () => uiPrompt('Durée dans la séquence (mesures)', String(t.dur), v => { const n = Math.round(+v); if (n >= 1) { t.dur = Math.min(256, n); stageTabsRender(); } }) },
      { label: 'Dupliquer', action: () => { if (k !== TBX.cur) tbxSwitch(k); tbxNew(true); } },
      { label: 'Nouveau tableau vide après', action: () => { if (k !== TBX.cur) tbxSwitch(k); tbxNew(false); } },
      { label: 'Supprimer', action: () => tbxDel(k) }
    ]);
  });
  B.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const rs = e.target.closest('.tl-rs'), b = e.target.closest('.tl-blk');
    if (!b) return;
    const k = +b.dataset.k;
    TL.drag = { k, x0: e.clientX, rs: !!rs, d0: TBX.list[k].dur, moved: false, el: b };
    b.setPointerCapture && b.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  B.addEventListener('pointermove', e => {
    const D = TL.drag;
    if (!D) return;
    const dx = e.clientX - D.x0;
    if (Math.abs(dx) > 5) D.moved = true;
    if (!D.moved) return;
    if (D.rs) {
      const n = Math.max(1, Math.min(256, Math.round(D.d0 + dx / TL.z)));
      if (n !== TBX.list[D.k].dur) { TBX.list[D.k].dur = n; tlRender(); TL.drag.el = document.querySelector('.tl-blk[data-k="' + D.k + '"]'); }
    } else if (D.el) { D.el.style.transform = 'translateX(' + dx + 'px)'; D.el.style.zIndex = 5; D.el.style.opacity = .85; }
  });
  B.addEventListener('pointerup', e => {
    const D = TL.drag;
    TL.drag = null;
    if (!D || !D.moved) return;
    TL.moved = true;
    setTimeout(() => { TL.moved = false; }, 0);
    if (D.rs) { stageTabsRender(); return; }
    // drop position: the block whose middle the dragged block's middle passed
    const L = TBX.list, starts = [];
    let tot = 0;
    L.forEach(t => { starts.push(tot); tot += t.dur; });
    const mid = starts[D.k] + L[D.k].dur / 2 + (e.clientX - D.x0) / TL.z;
    let j = 0;
    for (let k = 0; k < L.length; k++) if (k !== D.k && mid > starts[k] + L[k].dur / 2) j++;
    if (j !== D.k) {
      const cur = L[TBX.cur], it = L.splice(D.k, 1)[0];
      L.splice(j, 0, it);
      TBX.cur = L.indexOf(cur);
    }
    stageTabsRender();
  });
})();
try { if (localStorage.getItem('ustplayer.edmode') === 'tl') setTimeout(() => edMode(true), 0); } catch (e) {}
plUI();

