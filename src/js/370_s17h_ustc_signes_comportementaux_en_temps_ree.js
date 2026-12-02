/* ════════════════════════════════════════════════════════════════════════════
 * 🧬 SECTION 17h — USTc: SIGNES COMPORTEMENTAUX EN TEMPS RÉEL   (new in v49)
 *
 * USTc = a third model next to USTp / USTa / USTi. A USTc is not drawn from a cycle: it is an INDIVIDUAL of a small ecosystem,
 * simulated live by the engine USTC (embedded just above, between the USTC:BEGIN / USTC:END markers — module kept apart in the
 * USTc_module folder). Each individual occupies a free anchor point of the board and MOVES that point in real time.
 *   - It avoids the points that hold a USTp / USTa / USTi (they are obstacles), and interacts with the other USTc.
 *   - Its behaviours come from J.-B. de Panafieu's list (21 interaction units, repertoire per species).
 *   - Birth/death mode and reproduction mode can be switched off; the population stays at its target (a death frees a slot).
 * Board side: asgn[i] = {type:'ustc', id:'c<n>'} (never saved: individuals are transient; species + settings are saved in the project).
 * Display: SVG over an invisible canvas (like the v46 USTp), canvas copy kept for snapshot / external window.
 * Resources (waste, carcasses, 'manne') and burrows are drawn in one SVG layer under the items (#uc-world).
 * USTc = an improved USTp: the BODY of a species is a SIGN of the USTp generator (species.gen, edited in the USTp editor); the engine
 * only adds the behaviour overlays (display spikes, digestion, links...). Tiles of the USTc tab are dragged onto the board like USTp tiles;
 * double-click a USTc: sign editor + 'Comportement' window (species + this very individual); 'Population' window = rules of the ecosystem.
 * ════════════════════════════════════════════════════════════════════════════ */
var ucW = null,        // the USTC world (null until first use)
  ucRun = true,        // simulation running (pause = freeze)
  ucActif = false,     // the ecosystem exists once 'Peupler' has been pressed (until then nothing is born)
  ucDedie = false,     // 'dedicated board mode'
  ucEsp = 0,           // species being edited
  ucCv = {},           // individual id -> its board canvas
  ucWsvg = null,       // the SVG layer of resources / burrows
  ucTickN = 0, ucInfoT = 0,
  ucForce = -1,        // slot imposed to the next birth (drag & drop onto a point)
  ucTarget = { sp: null, id: null },  // what the 'Comportement' window edits
  ucWins = {}, ucPtr = { x: 0, y: 0, x0: 0, y0: 0 };
const UC_NS = 'http://www.w3.org/2000/svg';

function ucInit() {
  if (ucW || typeof USTC === 'undefined') return ucW;
  ucW = USTC.monde({
    W: outW, H: outH, seed: (Math.random() * 1e9) | 0,
    hote: {
      prend() { if (ucForce >= 0 && !asgn[ucForce]) return ucForce; for (let i = 0; i < nPT; i++) if (!asgn[i] && !ucReserve(i)) return i; return -1; },
      libere(i, ind) { const a = asgn[i]; if (a && a.type === 'ustc' && a.id === 'c' + ind.id) { delete asgn[i]; } ucDrop(ind); uC(); },
      naissance(ind) { ucBirth(ind); },
      mort() { if (sPT !== null && !asgn[sPT]) { sPT = null; } },
      cache(ind, h) { const c = ucCv[ind.id]; if (c) { c.style.visibility = h && !ind.sous ? 'hidden' : ''; if (c._gsvg) c._gsvg.style.visibility = c.style.visibility; } }
    }
  });
  ucSeedGen();
  return ucW;
}
/* v82: STARTING FORMS of the species — point, line, polygon and the vibrancy of the stroke, nothing figurative. The morphology follows
   the role in the ecosystem and the way of moving:
     grain   (small scavenger, light, gregarious, hops and flies)   : a full POINT, restless stroke ;
     fauve   (fast solitary hunter, straight runs)                  : a TRIANGLE, taut stroke, pointing where it goes ;
     anneau  (elastic omnivore, sinuous, swarms and synchronises)   : an open CIRCLE that breathes, lively stroke ;
     chaine  (sticky scavenger, sinuous, links up in chains)        : an undulating LINE, lying along its path ;
     mime    (mimic, camouflage, freezes)                           : a SQUARE in dotted, very unsteady stroke, half faded ;
     colosse (heavy slow predator, dense)                           : a full HEXAGON, thick still stroke, slow swell.
   Specs in the generator's « relevé » format (releve()) ; `oriente` : the form turns toward the heading. */
const UC_FORMES = {
  grain: { n: 20, couches: [{ type: 'anneau', set: { text: 'plein', plein: 1, taille: .1, epais: .003, tremble: .75, dyn: 0 }, anim: { taille: [[0, .1], [.5, .085]] } }] },
  fauve: { n: 24, oriente: true, couches: [{ type: 'polygone', set: { cotes: 3, anguleux: 1, text: 'vide', plein: 0, taille: .22, angle: 90, epais: .011, tremble: .12, dyn: 0 }, anim: { taille: [[0, .22], [.5, .2]] } }] },
  anneau: { n: 30, couches: [{ type: 'anneau', set: { text: 'vide', plein: 0, taille: .2, epais: .008, tremble: .6, dyn: 0 }, anim: { taille: [[0, .19], [.5, .235]] } }] },
  chaine: { n: 30, oriente: true, couches: [{ type: 'trait', set: { taille: .36, angle: 0, epais: .008, tremble: .4, turb: 1, turbT: .6, turbV: 2.2, dyn: 0 }, anim: {} }] },
  mime: { n: 30, couches: [{ type: 'polygone', set: { cotes: 4, anguleux: 1, text: 'vide', plein: 0, taille: .2, angle: 45, epais: .007, pointille: .9, tremble: .95, opac: .7, dyn: 0 }, anim: { opac: [[0, .7], [.5, .4]] } }] },
  colosse: { n: 40, couches: [{ type: 'polygone', set: { cotes: 6, anguleux: 1, text: 'plein', plein: 1, taille: .2, epais: .014, tremble: .04, dyn: 0 }, anim: { taille: [[0, .2], [.5, .215]] } }] }
};
const UC_EXEMPLES = { grain: 'Point Battement', fauve: 'Carré Flottement', anneau: 'Cercle Battement', chaine: 'Ligne Ondulation', mime: 'Trio Chaine', colosse: 'Trio Liaison' };
/** Gives each species without a sign one of the generator's built-in signs (the same graphic engine as the USTp). */
function ucSeedGen() {
  const w = typeof genWin === 'function' ? genWin() : null; if (!w || !ucW) return;
  let ex = null;
  ucW.especes.forEach((sp, i) => {
    const F = UC_FORMES[sp.id];
    if (F && w.releve && !sp.sansGen && (!sp.gen || (!sp.genEdite && sp.genSrc !== 'f82'))) {   // v82: the species' own form (replaces the old sample sign unless it was edited)
      try { sp.gen = JSON.parse(JSON.stringify(w.releve(F))); sp.genSrc = 'f82'; sp.oriente = !!F.oriente; USTC.matVersGen(sp.gen, Object.assign({}, USTC.MAT0, sp.mat)); return; } catch (err) { }
    }
    if (sp.gen || sp.sansGen) return;
    try { ex = ex || JSON.parse(w.GEN.exemples()); const e = ex.find(x => x.nom === UC_EXEMPLES[sp.id]) || ex[i % ex.length]; sp.gen = JSON.parse(JSON.stringify(e.signe)); USTC.matVersGen(sp.gen, Object.assign({}, USTC.MAT0, sp.mat)); } catch (err) { }
  });
}
function ucDrop(ind) {
  const c = ucCv[ind.id];
  if (c) { if (c._gsvg) c._gsvg.remove(); c.remove(); delete ucCv[ind.id]; }
  const d = mEl && mEl.querySelector('.pt-dot[data-i="' + ind.pt + '"]'); if (d && !asgn[ind.pt]) d.classList.remove('occ');
}
function ucBirth(ind) {
  const i = ind.pt;
  pPos[i] = { x: ind.x, y: ind.y }; pTgt[i] = { x: ind.x, y: ind.y };
  asgn[i] = { type: 'ustc', id: 'c' + ind.id, name: ind.sp.nom, params: { size: 100, rot: 0, opa: 100 }, color: null };
  ucSize(ind);
  const oa = getOA(); if (oa) ucMakeCv(i, oa);
  const d = !(typeof UC_OFF !== 'undefined' && UC_OFF) && mEl && mEl.querySelector('.pt-dot[data-i="' + i + '"]'); if (d) d.classList.add('occ');
  uC();
}
function ucInd(i) { const a = asgn[i]; return a && a.type === 'ustc' && ucW ? ucW.pop.find(x => 'c' + x.id === a.id) : null; }
/** Size % so that the canvas box (BASE_SZ * size / 100) is 3.6 radii wide (the cadre of the USTC drawing). */
function ucSize(ind) { const a = asgn[ind.pt]; if (a) a.params.size = 3.6 * ind.r / BASE_SZ * 100 * (ind.sp.echelle || 1); }
/** Creates the canvas of the individual placed on point i (called by births and by bPTs after a rebuild). */
function ucMakeCv(i, oa) {
  if (typeof UC_OFF !== 'undefined' && UC_OFF) return;  // v105: inactive USTc plane
  const ind = ucInd(i); if (!ind) return;
  if (ucCv[ind.id] && ucCv[ind.id].isConnected) return;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 192; cv.className = 'ust-canvas'; cv.dataset.i = i; cv.dataset.uc = ind.id;
  const px = BASE_SZ * asgn[i].params.size / 100;
  Object.assign(cv.style, { left: pPos[i].x + 'px', top: pPos[i].y + 'px', width: px + 'px', height: px + 'px', transform: 'translate(-50%,-50%)', opacity: 1 });
  ucCv[ind.id] = cv;
  oa.insertBefore(cv, mEl);
  if (typeof FX_BUILD !== 'undefined') FX_BUILD++;  // v106: a newborn gets the plane's / master FX at the next frame
}
function ucLayer() {
  const oa = getOA(); if (!oa) return null;
  if (!ucWsvg || ucWsvg.parentNode !== oa) {
    ucWsvg = document.createElementNS(UC_NS, 'svg');
    ucWsvg.setAttribute('id', 'uc-world'); ucWsvg.setAttribute('class', 'gen-svg'); ucWsvg.setAttribute('preserveAspectRatio', 'none');
    ucWsvg.style.cssText = 'left:0;top:0;pointer-events:none;overflow:hidden;z-index:0';
    oa.insertBefore(ucWsvg, oa.firstChild);
  }
  return ucWsvg;
}
/** Écosystème ancré : le point du board qui sert de centre (s'il est libre) n'est pas donné aux individus. */
function ucReserve(i) { const E = ucW && ucW.cfg.eco; return !!(E && E.on && E.pt === i && !asgn[i]); }
function ucFree() { let n = 0; for (let i = 0; i < nPT; i++) if (!asgn[i] && !ucReserve(i)) n++; return n; }
/** Centre de l'écosystème = un point du board (le point sélectionné) ; un point occupé par un individu USTc ne convient pas (il bouge). */
function ucSetCentre(i) {
  const E = ucW.cfg.eco; if (i === null || i === undefined || !pPos[i]) return false;
  const x = asgn[i]; if (x && x.type === 'ustc') { kbToast('Choisissez un point libre ou occupé par un USTp / USTa / USTi.'); return false; }
  E.pt = i; E.x = pPos[i].x; E.y = pPos[i].y; E.set = true; E.suit = false; return true;
}
/** Dedicated mode / population need free points: add some (max 20 points). */
function ucEnsureSlots() {
  if (!ucW) return;
  let guard = 20;
  while (ucFree() < ucW.cfg.N - ucW.pop.length && nPT < 20 && guard-- > 0) document.getElementById('pt-plus').click();
}
function ucPeuple() {
  if (!ucInit()) return;
  if (ucDedie) ucEnsureSlots();
  if (ucW.cfg.N < 1) { ucW.cfg.N = 8; }
  ucActif = true;
  const need = ucW.cfg.N - ucW.pop.length;
  if (need > 0) USTC.peuple(ucW, need);
  bUstc();
}
function ucVide() {
  if (!ucW) return;
  ucW.pop.slice().forEach(a => USTC.tue(ucW, a, 'vide'));
  ucW.dechets = []; ucW.terriers = []; ucActif = false;
  if (ucWsvg) ucWsvg.innerHTML = '';
  bPTs(); bUstc();
}
/** Called by the main loop, every frame. */
function ucTick(dt) {
  ucTiles(dt);
  if (!ucW || !ucActif) return;
  const w = ucW;
  if (w.W !== outW || w.H !== outH) { w.W = outW; w.H = outH; w.u = Math.min(outW, outH) / 1000; }
  // self-healing: undo / project load / point removal may have changed asgn under the individuals
  for (const a of w.pop.slice()) {
    const x = asgn[a.pt];
    if (a.pt >= nPT || (x && x.type !== 'ustc')) { USTC.tue(w, a, 'perdu'); continue; }
    if (!x || x.id !== 'c' + a.id) { asgn[a.pt] = { type: 'ustc', id: 'c' + a.id, name: a.sp.nom, params: { size: 100, rot: 0, opa: 100 }, color: null }; ucSize(a); const oa = getOA(); if (oa && (!ucCv[a.id] || !ucCv[a.id].isConnected)) ucMakeCv(a.pt, oa); }
  }
  // obstacles = the points holding a USTp / USTa / USTi
  w.obst.length = 0;
  for (let i = 0; i < nPT; i++) { const x = asgn[i]; if (x && x.type !== 'ustc' && pPos[i]) { const m = ptMetrics(i); w.obst.push({ x: pPos[i].x, y: pPos[i].y, r: Math.max(m.fw, m.fh) * .42 }); } }
  if (typeof ucOtherObst === 'function') ucOtherObst(w);  // v105: the signs of the other planes
  w.cfg.pause = !ucRun;
  const E = w.cfg.eco;
  if (E.on) {
    if (!E.set) { E.x = outW / 2; E.y = outH / 2; E.set = true; }
    const px = E.pt >= 0 && pPos[E.pt] ? asgn[E.pt] : undefined;
    if (E.pt >= nPT) E.pt = -1;
    if (E.mobile && px && px.type !== 'ustc') { E.suit = true; E.x = pPos[E.pt].x; E.y = pPos[E.pt].y; } else E.suit = false;   // suit un USTp / USTa / USTi qui bouge
  }
  USTC.pas(w, dt);
  if (E.on && E.pt >= 0 && pPos[E.pt] && !asgn[E.pt]) { pPos[E.pt].x = E.x; pPos[E.pt].y = E.y; if (pTgt[E.pt]) { pTgt[E.pt].x = E.x; pTgt[E.pt].y = E.y; } }   // le point libre porte le centre
  // the individuals drive their points
  const sv = UC_OFF ? null : ucLayer(), run = ucRun ? Math.min(dt, .1) * w.cfg.vitesse : 0;  // v105: an inactive USTc plane has no board DOM
  for (const a of w.pop) {
    const i = a.pt; if (!pPos[i]) continue;
    pPos[i].x = a.x; pPos[i].y = a.y; if (pTgt[i]) { pTgt[i].x = a.x; pTgt[i].y = a.y; }
    ucSize(a);
    let c = ucCv[a.id];
    if (UC_OFF && !c) { c = document.createElement('canvas'); c.width = c.height = 192; c.className = 'ust-canvas'; ucCv[a.id] = c; }  // v105: drawn apart (inactive USTc plane)
    if (!c || (!c.isConnected && !UC_OFF)) continue;
    const px = BASE_SZ * asgn[i].params.size / 100;
    if (c._px !== px) { c._px = px; c.style.width = c.style.height = px + 'px'; }
    if (a.inside) continue;
    ucDraw(c, a, run);
  }
  // resources, burrows, labels : one SVG layer
  if (sv) {
    const vb = '0 0 ' + outW + ' ' + outH; if (sv.getAttribute('viewBox') !== vb) { sv.setAttribute('viewBox', vb); sv.style.width = outW + 'px'; sv.style.height = outH + 'px'; }
    let h = '';
    for (const p of w.dechets) { const P = USTC.primsDechet(w, p); h += '<g transform="translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') rotate(' + (P.rot * 57.3).toFixed(0) + ') scale(' + Math.max(3, p.r).toFixed(1) + ')">' + USTC.svg(P, { couleur: '#fff' }) + '</g>'; }
    if (E.on) h += '<circle cx="' + E.x.toFixed(0) + '" cy="' + E.y.toFixed(0) + '" r="' + E.R.toFixed(0) + '" fill="rgba(255,255,255,.025)" stroke="rgba(255,255,255,.3)" stroke-dasharray="3 7"/><path d="M' + (E.x - 9).toFixed(0) + ' ' + E.y.toFixed(0) + 'h18M' + E.x.toFixed(0) + ' ' + (E.y - 9).toFixed(0) + 'v18" stroke="rgba(255,255,255,.55)"/>';
    for (const t of w.terriers) h += '<circle cx="' + t.x.toFixed(0) + '" cy="' + t.y.toFixed(0) + '" r="' + t.r.toFixed(0) + '" fill="none" stroke="rgba(255,255,255,.18)" stroke-dasharray="2 5"/>';
    if (w.cfg.etiq) for (const a of w.pop) if (!a.inside) h += '<text x="' + a.x.toFixed(0) + '" y="' + (a.y + a.r * 1.9 + 12).toFixed(0) + '" fill="rgba(255,255,255,.55)" font-size="13" text-anchor="middle">' + (USTC.COURT[a.m] || a.m) + (a.digest.length ? ' ◉' : '') + '</text>';
    sv.innerHTML = h;
  }
  if (++ucInfoT > 14) { ucInfoT = 0; ucInfo(); }
  if (++ucTickN > 180) { ucTickN = 0; const oa = getOA(); if (oa) oa.querySelectorAll('svg.gen-svg').forEach(v => { if (v._cv && !v._cv.isConnected) v.remove(); }); }
}
/** Markup of a generator sign (S = 1000) for cycle position f, memoised per image number (a sign is redrawn 12.5 times a second at most). */
const ucSvgCache = new WeakMap();
function ucSignSvg(g, f) {
  const w = genWin(); if (!w || !g) return '';
  let c = ucSvgCache.get(g); if (!c) { c = { m: new Map() }; ucSvgCache.set(g, c); }
  let k; try { k = w.GEN.image(g, f); } catch (e) { return ''; }
  let x = c.m.get(k);
  if (x == null) { try { x = w.GEN.svg(g, f, 1000); } catch (e) { x = ''; } if (c.m.size > 90) c.m.clear(); c.m.set(k, x); }
  return x;
}
/** Position in the sign's cycle (0..1): it breathes faster when the individual is active, almost stops when it freezes. */
function ucFase(a, sp, dt) {
  const D = Math.max(.3, +(sp.gen && sp.gen.duree) || 2.4), v = Math.hypot(a.vx, a.vy) / (a.vmax + 1);
  const rate = a.gele ? .05 : a.m === 'sursaut' ? 2 : .45 + v * 1.4;
  a._fase = ((a._fase || ((a.id * .37) % 1) * D) + dt * rate) % D;
  return a._fase / D;
}
const UC_K = 10 / 1000;  // the sign's 1000-px square covers 10 radii of the individual
/** Draws one individual: SVG over the invisible canvas + the canvas copy (snapshot / external window). Master FX applied. */
function ucDraw(c, a, dt) {
  const sp = a.mimic || a.sp, gen = sp.gen && genWin() ? sp.gen : null;
  const P = USTC.prims(ucW, a, { sansCorps: !!gen }), px = c._px || c.offsetWidth || 1, rpx = px / 3.6;   // rayon en px de sortie
  const f = gen ? ucFase(a, sp, dt) : 0;
  let hd = 0;   // v82: forms with a front turn (smoothly) toward where they go
  if (gen && sp.oriente) { const v = Math.hypot(a.vx || 0, a.vy || 0); if (a._hd == null) a._hd = Math.atan2(a.vy || 0, a.vx || 1); if (v > 4) { let d = Math.atan2(a.vy, a.vx) - a._hd; d = Math.atan2(Math.sin(d), Math.cos(d)); a._hd += d * Math.min(1, (dt || .016) * 6); } hd = a._hd; }
  const vib = (mFx && mFx.vib) || 0, def = (mFx && mFx.deform) || 0;
  const jx = (Math.random() - .5) * (vib * 2 + def * .5), jy = (Math.random() - .5) * (vib * 2 + def * .5);
  const sc = 1 + .55 * a.display, sx = sc * (a.air ? 1.18 : 1), sy = sc * (a.air ? .78 : 1), col = asgn[a.pt] && asgn[a.pt].color || null;
  // canvas copy
  const ctx = c.getContext('2d'), s = c.width;
  ctx.clearRect(0, 0, s, s);
  if (gen) {
    const S = s * 10 / 3.6;
    ctx.save(); ctx.globalAlpha = P.alpha; ctx.translate(s / 2 + jx * s / px, s / 2 + jy * s / px); if (P.squash > .01) { ctx.rotate(P.sqA); ctx.scale(1 - .3 * P.squash, 1 + .22 * P.squash); ctx.rotate(-P.sqA); } ctx.scale(sx, sy); ctx.rotate(hd); ctx.translate(-S / 2, -S / 2);
    try { genWin().GEN.dessine(ctx, S, gen, f); } catch (e) { }
    ctx.restore();
  }
  USTC.dessine(ctx, P, s / 2 + jx * s / px, s / 2 + jy * s / px, s / 3.6, col);
  // SVG
  const par = c.parentNode; if (!par) return;
  let v = c._gsvg;
  if (!v || v.parentNode !== par) {
    if (v) v.remove();
    v = document.createElementNS(UC_NS, 'svg'); v.setAttribute('class', 'gen-svg'); v.setAttribute('preserveAspectRatio', 'none'); v.setAttribute('viewBox', '-1.8 -1.8 3.6 3.6'); v.style.overflow = 'visible';
    v.innerHTML = '<g></g><g></g><g></g>'; v._cv = c; c._gsvg = v; c.style.filter = 'opacity(0)'; c.after(v);
  }
  const st = v.style, L = c.offsetLeft + 'px', T = c.offsetTop + 'px', W = c.offsetWidth + 'px', H = c.offsetHeight + 'px';
  if (st.left !== L) st.left = L; if (st.top !== T) st.top = T; if (st.width !== W) st.width = W; if (st.height !== H) st.height = H;
  st.transform = c.style.transform || ''; st.opacity = c.style.opacity || '';
  if (st.filter !== (c._fxCss || '')) st.filter = c._fxCss || '';  // v105: FX
  const g0 = v.childNodes[0], g1 = v.childNodes[1], g2 = v.childNodes[2], jt = 'translate(' + (jx / rpx).toFixed(3) + ' ' + (jy / rpx).toFixed(3) + ')';
  if (gen) {
    g0.setAttribute('transform', jt + (P.squash > .01 ? ' rotate(' + (P.sqA * 57.2958).toFixed(1) + ') scale(' + (1 - .3 * P.squash).toFixed(3) + ' ' + (1 + .22 * P.squash).toFixed(3) + ') rotate(' + (-P.sqA * 57.2958).toFixed(1) + ')' : '') + ' scale(' + (sx * UC_K).toFixed(5) + ' ' + (sy * UC_K).toFixed(5) + ')' + (hd ? ' rotate(' + (hd * 57.2958).toFixed(1) + ')' : '') + ' translate(-500 -500)');
    g0.setAttribute('opacity', P.alpha.toFixed(2));
    const k = sp.gen, key = ucSvgCache.get(k) ? '' : '';
    const m = ucSignSvg(gen, f);
    if (g0._m !== m) { g0.innerHTML = m; g0._m = m; }
  } else if (g0.firstChild) { g0.innerHTML = ''; g0._m = null; }
  g1.setAttribute('transform', jt);
  g1.innerHTML = USTC.svg(P, col ? { couleur: col } : null);
  const part = (mFx && mFx.particles) || 0;
  if (part > 0) {
    const pSz = mFx.pSize || 1.5, pSp = mFx.pSpread || 1, n = Math.max(1, Math.floor(part / 4)); let h = '';
    for (let k = 0; k < n; k++) { const an = Math.random() * 6.283, r = (.8 + Math.random() * 1.1) * pSp; h += '<circle cx="' + (Math.cos(an) * r).toFixed(3) + '" cy="' + (Math.sin(an) * r).toFixed(3) + '" r="' + Math.max(.01, pSz / rpx * (.5 + Math.random())).toFixed(3) + '" fill="' + (mFx.pColor || '#fff') + '" opacity="' + (.25 + Math.random() * .55).toFixed(2) + '"/>'; }
    g2.innerHTML = h;
  } else if (g2.firstChild) g2.innerHTML = '';
}
function ucKill(i) { const ind = ucInd(i); if (ind) USTC.tue(ucW, ind, 'retiree'); }
function ucMode() {   // dedicated board mode : hides the empty point dots, supplies the slots
  document.body.classList.toggle('ustc-mode', ucDedie);
  if (ucDedie) { ucInit(); ucEnsureSlots(); }
}

/* ── Drag & drop of USTc tiles onto the board ─────────────────────────────────────────────────────────────────── */
/** Pointer-down on a tile: a drag (same ghost / drop logic as the USTp tiles); a plain click selects the species. */
function ucTileDown(e, i) {
  if (e.button) return;
  const sp = ucW.especes[i]; if (!sp) return;
  ucPtr.x0 = e.clientX; ucPtr.y0 = e.clientY; ucPtr.x = e.clientX; ucPtr.y = e.clientY; ucPtr.i = i;
  const mv = ev => { ucPtr.x = ev.clientX; ucPtr.y = ev.clientY; };
  document.addEventListener('pointermove', mv);
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (Math.hypot(ucPtr.x - ucPtr.x0, ucPtr.y - ucPtr.y0) < 4) { ucEsp = ucPtr.i; ucTarget = { sp: ucW.especes[ucEsp], id: null }; if (ucWins.comp && ucWins.comp.style.display !== 'none' && !genOpen) ucWinComp(); } };
  document.addEventListener('pointerup', up);
  sDrg(e, { type: 'ustc', id: sp.id, name: sp.nom });
}
/** Drop: onto a free point = the individual takes that point; elsewhere on the board = it is placed under the pointer. */
function ucDropEnd(item, ptIdx) {
  if (!ucInit()) return;
  const isPre = String(item.id).startsWith('pre:');   // v50: a relevé SETPA
  let sp = isPre ? ucPreOf(item.id) : USTC.especeDe(ucW, item.id); if (!sp || sp.id !== item.id) return;
  if (Math.hypot(ucPtr.x - ucPtr.x0, ucPtr.y - ucPtr.y0) < 4) return;   // a click, not a drop
  let x, y, slot = -1;
  if (ptIdx !== null && ptIdx !== undefined && !asgn[ptIdx] && !ucReserve(ptIdx) && pPos[ptIdx]) { slot = ptIdx; x = pPos[ptIdx].x; y = pPos[ptIdx].y; }
  else {
    const oa = getOA(); if (!oa) return; const r = oa.getBoundingClientRect(), z = r.width / outW || 1;
    x = (ucPtr.x - r.left) / z; y = (ucPtr.y - r.top) / z;
    if (x < 0 || y < 0 || x > outW || y > outH) return;   // dropped outside the board
  }
  if (!ucActif) ucW.cfg.N = 0;   // first manual drop: the population is what the user places (births only replace deaths)
  ucActif = true;
  if (slot < 0 && ucFree() === 0 && nPT < 20) document.getElementById('pt-plus').click();
  if (slot < 0 && ucFree() === 0) { kbToast('Plus de point libre : retirez un item ou un individu.'); return; }
  if (ucW.pop.length >= ucW.cfg.N) ucW.cfg.N = Math.min(19, ucW.pop.length + 1);
  if (isPre) { sp = ucAddPreset(item.id); if (!sp) return; }
  ucForce = slot;
  const a = USTC.pose(ucW, sp, x, y, { E: .8 });
  ucForce = -1;
  if (a) { a.apparu = 0; sPT = a.pt; mSel = new Set([a.pt]); rH(); }
  bUstc();
}
/** The drag ghost (44 px) of a USTc tile. */
function ucGhost(ctx) {
  if (!ucW || !dI) return; const sp = String(dI.id).startsWith('pre:') ? ucPreOf(dI.id) : USTC.especeDe(ucW, dI.id), w = genWin();
  if (sp && sp.gen && w) { try { ctx.save(); ctx.translate(22, 22); ctx.scale(.15, .15); ctx.translate(-500, -500); w.GEN.dessine(ctx, 1000, sp.gen, (ucW.t / Math.max(.3, +sp.gen.duree || 2.4)) % 1); ctx.restore(); } catch (e) { } }
  else if (sp) { const P = USTC.prims(ucW, Object.assign({}, UC_FAKE, { sp, id: 98, h: 0 })); USTC.dessine(ctx, P, 22, 22, 15, sp.couleur); }
}

/* ── Editing: sign (USTp editor) + behaviour windows ──────────────────────────────────────────────────────────── */
function ucSpOf(id) { return ucW && ucW.especes.find(e => e.id === id); }
/** Opens the sign of a species in the USTp editor (the generator): the same graphic engine as the USTp. Apply writes species.gen. */
function ucOpenSign(sp, force) {
  if (!genWin()) { kbToast("Éditeur USTp indisponible : le signe n'est pas modifiable."); return; }
  ucSeedGen();
  const id = 'uc:' + sp.id;
  if (sO && sId === id) { stageSync('syn'); return; }
  if (sO && !force) { uiConfirm("Un éditeur USTp est déjà ouvert : ses modifications non appliquées seront perdues. Continuer ?", () => ucOpenSign(sp, true)); return; }
  oGen({ id, name: sp.nom, color: '#ffffff', shapes: [], hierarchy: hierDefault(), cycle: cycleDefault(), gen: sp.gen || JSON.parse(genWin().GEN.neuf()) });
}
function ucApplyGen(id, signe) {
  const sp = ucSpOf(String(id).slice(3)); if (!sp) return;
  sp.gen = signe; sp.sansGen = false; sp.genEdite = 1;
  sp.mat = USTC.matiereDe(signe); ucW.pop.forEach(a => { if (a.sp === sp) a.g.mat = Object.assign({}, sp.mat); });   // la matière du signe devient celle de l'espèce
  bUstc(); if (ucWins.comp) ucWinComp();
}
/** Double-click on a USTc (board point or tile): sign editor + 'Comportement' window on this individual / species. */
function ucEdit(id) {
  ucInit(); if (!ucW) return;
  let ind = null, sp = null;
  if (/^c\d+$/.test(id)) { ind = ucW.pop.find(x => 'c' + x.id === id); sp = ind && ind.sp; } else sp = ucSpOf(id);
  if (!sp) return;
  ucTarget = { sp, id: ind ? ind.id : null };
  ucWinComp();
  ucOpenSign(sp);
}

/* ── Floating windows ─────────────────────────────────────────────────────────────────────────────────────────── */
function ucWin(id, titre, w, h) {
  let el = ucWins[id];
  if (!el || !el.isConnected) {
    el = document.createElement('div'); el.className = 'uc-win';
    const n = Object.keys(ucWins).length;
    el.style.cssText = 'left:' + (270 + n * 40) + 'px;top:' + (80 + n * 30) + 'px;width:' + w + 'px;height:' + h + 'px';
    el.innerHTML = '<div class="ucw-h"><b></b><span class="ucw-x" title="Fermer">✕</span></div><div class="ucw-b"></div>';
    const hd = el.firstChild;
    hd.onpointerdown = e => {
      if (e.target.classList.contains('ucw-x')) return;
      const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = ev => { el.style.left = Math.max(0, Math.min(innerWidth - 60, ev.clientX - dx)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 30, ev.clientY - dy)) + 'px'; };
      const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    };
    el.querySelector('.ucw-x').onclick = () => { el.style.display = 'none'; };
    document.body.appendChild(el); ucWins[id] = el;
  }
  el.style.display = ''; el.querySelector('.ucw-h b').textContent = titre;
  return el.querySelector('.ucw-b');
}
const ucSl = (id, lbl, min, max, step, val, fmt) => '<div class="sr ucr"><span class="sl">' + lbl + '</span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><span class="ev' + (/^(sm|im)-/.test(id) ? ' p' : /^ui-/.test(id) ? ' t' : /^uw-e/.test(id) ? ' o' : '') + '" id="' + id + 'v">' + (fmt ? fmt(val) : val) + '</span></div>';   // v49b: the board's Max-style value boxes (scrubified)
function ucBind(box, specs) { specs.forEach(([id, f]) => { const el = box.querySelector('#' + id); if (el) el.oninput = () => { const v = +el.value; const o = box.querySelector('#' + id + 'v'); if (o) o.textContent = v; f(v); }; }); }

/** 'Population' window: the rules of the whole ecosystem. */
function ucWinPop() {
  ucInit(); const w = ucW; if (!w) return;
  const box = ucWin('pop', 'Population — règles générales', 300, 470), c = w.cfg;
  let h = '<div class="ucbar"><div class="uc-b" id="uw-run">' + (ucRun ? '⏸ Pause' : '▶ Lecture') + '</div><div class="uc-b" id="uw-pop">Peupler</div><div class="uc-b" id="uw-vide">Vider</div></div>';
  h += '<div class="ucsec">Effectif</div>' + ucSl('uw-N', 'Population cible', 1, 19, 1, c.N) + ucSl('uw-V', 'Temps ×', 0, 4, .1, c.vitesse) + ucSl('uw-M', 'Manne (apport)', 0, 2, .05, c.manne);
  h += '<div class="ucn">Un mort libère un point du board, une naissance en prend un : l\'effectif revient à la cible.</div>';
  h += '<div class="ucsec">Écosystème autour d\'un point</div>';
  h += '<label class="ucr"><span title="La population vit dans un territoire circulaire autour d\'un point du board ; naissances et manne arrivent par le bord du territoire">Écosystème ancré</span><input type="checkbox" id="uw-eo"' + (c.eco.on ? ' checked' : '') + '></label>';
  h += '<label class="ucr"><span title="Désactivé : le centre reste fixe. Activé : le centre dérive et emporte tout l\'écosystème ; s\'il est posé sur un USTp / USTa / USTi, il le suit">Centre mobile</span><input type="checkbox" id="uw-em"' + (c.eco.mobile ? ' checked' : '') + '></label>';
  h += ucSl('uw-eR', 'Rayon du territoire', 60, Math.max(400, Math.round(Math.min(outW, outH))), 5, Math.round(c.eco.R)) + ucSl('uw-ed', 'Dérive du centre', 0, 150, 1, Math.round(c.eco.vit));
  h += '<div class="ucbar"><div class="uc-b" id="uw-ec" title="Prend le point du board sélectionné comme centre">⌖ Centre = point sélectionné</div><div class="uc-b" id="uw-e0" title="Centre au milieu du board">Centre du board</div></div>';
  h += '<div class="ucn" id="uw-ei"></div>';
  h += '<div class="ucsec">Cycle de vie</div><label class="ucr"><span>Naissance-mort</span><input type="checkbox" id="uw-nm"' + (c.mort ? ' checked' : '') + (c.repro ? ' disabled' : '') + '></label>';
  h += '<label class="ucr"><span>Reproduction</span><input type="checkbox" id="uw-rp"' + (c.repro ? ' checked' : '') + '></label>';
  h += '<div class="ucn">La reproduction enclenche la naissance-mort. Sans naissance-mort : nul ne meurt, l\'avalé est rendu vivant après digestion.</div>';
  h += ucSl('uw-mu', 'Mutation', 0, 3, .1, c.mutation);
  h += '<div class="ucsec">Rapports de force</div>' + ucSl('uw-ra', 'Seuil d\'absorption ×', 1.02, 2.5, .01, c.ratio) + ucSl('uw-di', 'Digestion (vitesse)', .3, 3, .1, c.digestion);
  h += '<label class="ucr"><span>Éviter USTp / USTa / USTi</span><input type="checkbox" id="uw-ev"' + (c.evit ? ' checked' : '') + '></label>';
  h += '<label class="ucr"><span>Afficher les comportements</span><input type="checkbox" id="uw-et"' + (c.etiq ? ' checked' : '') + '></label>';
  h += '<div class="ucsec">État</div><div id="uc-info" class="ucinfo"></div>';
  box.innerHTML = h;
  const $ = id => box.querySelector('#' + id);
  $('uw-run').onclick = () => { ucRun = !ucRun; $('uw-run').textContent = ucRun ? '⏸ Pause' : '▶ Lecture'; bUstc(); };
  $('uw-pop').onclick = ucPeuple; $('uw-vide').onclick = ucVide;
  ucBind(box, [['uw-N', v => { c.N = v; if (ucDedie) ucEnsureSlots(); }], ['uw-V', v => c.vitesse = v], ['uw-M', v => c.manne = v], ['uw-mu', v => c.mutation = v], ['uw-ra', v => c.ratio = v], ['uw-di', v => c.digestion = v]]);
  const eiTxt = () => { const e = c.eco; $('uw-ei').textContent = (e.on ? 'Centre : ' + (e.pt >= 0 ? 'point ' + (e.pt + 1) + (asgn[e.pt] ? ' (occupé : ' + (e.mobile ? 'l\'écosystème le suit' : 'position figée') + ')' : ' (libre' + (e.mobile ? ', il se déplace avec l\'écosystème' : ', fixe') + ')') : 'libre') + ' · ' + Math.round(e.x) + ', ' + Math.round(e.y) : 'Désactivé : les individus se répartissent sur tout le board.'); };
  $('uw-eo').onchange = () => { const e = c.eco; e.on = $('uw-eo').checked; if (e.on) { if (sPT !== null && pPos[sPT] && !(asgn[sPT] && asgn[sPT].type === 'ustc')) ucSetCentre(sPT); else if (!e.set) { e.x = outW / 2; e.y = outH / 2; e.set = true; } } eiTxt(); };
  $('uw-em').onchange = () => { c.eco.mobile = $('uw-em').checked; eiTxt(); };
  $('uw-ec').onclick = () => { if (ucSetCentre(sPT)) { c.eco.on = true; $('uw-eo').checked = true; } else if (sPT === null) kbToast('Sélectionnez d\'abord un point du board.'); eiTxt(); };
  $('uw-e0').onclick = () => { const e = c.eco; e.pt = -1; e.x = outW / 2; e.y = outH / 2; e.set = true; e.suit = false; eiTxt(); };
  ucBind(box, [['uw-eR', v => c.eco.R = v], ['uw-ed', v => c.eco.vit = v]]);
  eiTxt();
  $('uw-nm').onchange = () => { c.mort = $('uw-nm').checked; };
  $('uw-rp').onchange = () => { c.repro = $('uw-rp').checked; if (c.repro) c.mort = true; ucWinPop(); };
  $('uw-ev').onchange = () => { c.evit = $('uw-ev').checked; };
  $('uw-et').onchange = () => { c.etiq = $('uw-et').checked; };
  ucInfo();
}
/** 'Comportement' window: the species (template of the tile) and, if one is selected, THIS individual. */
function ucWinComp() {
  ucInit(); const w = ucW; if (!w) return;
  let sp = ucTarget.sp && w.especes.includes(ucTarget.sp) ? ucTarget.sp : w.especes[ucEsp] || w.especes[0];
  ucTarget.sp = sp;
  const ind = ucTarget.id != null ? w.pop.find(x => x.id === ucTarget.id) : null;
  const box = ucWin('comp', 'Comportement — ' + sp.nom + (ind ? ' #' + ind.id : ''), 320, 640);
  const UC_MAT = [['el', 'elas', 'Élasticité'], ['de', 'dens', 'Densité'], ['pe', 'perm', 'Perméabilité'], ['ad', 'adh', 'Adhérence'], ['ma', 'masse', 'Masse'], ['di', 'disp', 'Fragments : dispersion'], ['re', 'rec', 'Fragments : recomposition']];
  const matSl = (pre, m) => UC_MAT.map(([c, k, l]) => k === 'masse' ? ucSl(pre + c, l, 10, 500, 5, Math.round(m[k] * 100)) : ucSl(pre + c, l, 0, 100, 1, Math.round(m[k] * 100))).join('');
  let h = '<div class="ucbar"><div class="uc-b" id="uw-sign" title="Ouvre le signe dans l\'éditeur USTp (même moteur graphique)">✎ Éditer le signe…</div></div>';
  if (ind) {
    h += '<div class="ucsec">Cet individu · #' + ind.id + '</div><div id="uc-ind" class="ucinfo"></div>';
    h += ucSl('ui-vi', 'Vitesse ×', 60, 160, 1, Math.round(ind.g.vit * 100)) + ucSl('ui-pe', 'Perception ×', 60, 150, 1, Math.round(ind.g.sens * 100)) + ucSl('ui-au', 'Audace', 5, 95, 1, Math.round(ind.g.audace * 100)) + ucSl('ui-so', 'Sociabilité', 0, 100, 1, Math.round(ind.g.social * 100));
    h += '<div class="ucsec">Matière de cet individu</div>' + matSl('im-', ind.g.mat || sp.mat);
    h += '<div class="ucsec">Répertoire de cet individu</div><div class="ucrep" id="ui-rep">' + ucRepHtml(ind.rep, 'ui') + '</div><div class="ucbar"><div class="uc-b" id="ui-her" title="Reprendre répertoire et matière de l\'espèce">↺ Hériter de l\'espèce</div></div>';
  } else h += '<div class="ucn">Sélectionnez un individu sur le board pour régler son comportement propre.</div>';
  h += '<div class="ucsec">Espèce · ' + sp.nom + (w.especes.length > 1 ? ' <span class="ucx" id="uw-del" title="Supprimer l\'espèce et ses individus">✕</span>' : '') + '</div>';
  h += '<label class="ucr"><span>Nom</span><input type="text" id="us-nom" value="' + sp.nom.replace(/"/g, '&quot;') + '" style="width:120px"></label>';
  h += '<label class="ucr"><span>Couleur (rejets, liens)</span><input type="color" id="us-cl" value="' + sp.couleur + '"></label>';
  h += '<label class="ucr"><span>Régime</span><select id="us-rg">' + UC_REGIMES.map(f => '<option' + (f === sp.regime ? ' selected' : '') + '>' + f + '</option>').join('') + '</select></label>';
  h += ucSl('us-ta', 'Taille', 20, 200, 1, sp.taille) + ucSl('us-vi', 'Vitesse', 30, 320, 1, sp.vitesse) + ucSl('us-pe', 'Perception', 100, 800, 1, sp.perception) + ucSl('us-ar', 'Défense', 0, 100, 1, Math.round(sp.arme * 100)) + ucSl('us-as', 'Assimilation', 20, 90, 1, Math.round(sp.assim * 100)) + ucSl('us-vf', 'Durée de vie s', 40, 600, 5, sp.vie) + ucSl('us-so', 'Sociabilité', 0, 100, 1, Math.round(sp.social * 100));
  h += '<div class="ucsec">Matière de l\'espèce <span class="ucn" style="display:inline">(= menu Matière du signe)</span></div>' + matSl('sm-', sp.mat || USTC.MAT0);
  h += '<div class="ucsec">Répertoire de l\'espèce <span class="ucn" style="display:inline">(liste J.-B. de Panafieu)</span></div><div class="ucrep" id="us-rep">' + ucRepHtml(new Set(sp.repertoire), 'us') + '</div>';
  box.innerHTML = h;
  const $ = id => box.querySelector('#' + id);
  $('uw-sign').onclick = () => ucOpenSign(sp);
  if (ind) {
    ucBind(box, [['ui-vi', v => { ind.g.vit = v / 100; ind.vmax = ind.sp.vitesse * ucW.u * ind.g.vit; }], ['ui-pe', v => ind.g.sens = v / 100], ['ui-au', v => ind.g.audace = v / 100], ['ui-so', v => ind.g.social = v / 100]]);
    box.querySelectorAll('#ui-rep input[data-k]').forEach(x => x.onchange = () => { x.checked ? ind.rep.add(x.dataset.k) : ind.rep.delete(x.dataset.k); });
    ucBind(box, UC_MAT.map(([c, k]) => ['im-' + c, v => { ind.g.mat = ind.g.mat || Object.assign({}, sp.mat); ind.g.mat[k] = v / 100; }]));
    $('ui-her').onclick = () => { ind.rep = new Set(sp.repertoire); ind.g.mat = Object.assign({}, sp.mat); ucWinComp(); };
  }
  const del = $('uw-del'); if (del) del.onclick = () => ucDelSp(sp.id);
  $('us-nom').onchange = () => { sp.nom = $('us-nom').value || sp.nom; bUstc(); ucWinComp(); };
  $('us-cl').oninput = () => { sp.couleur = $('us-cl').value; };
  $('us-rg').onchange = () => { sp.regime = $('us-rg').value; };
  ucBind(box, [['us-ta', v => sp.taille = v], ['us-vi', v => sp.vitesse = v], ['us-pe', v => sp.perception = v], ['us-ar', v => sp.arme = v / 100], ['us-as', v => { sp.assim = v / 100; w.pop.forEach(a => { if (a.sp === sp) a.g.assim = v / 100; }); }], ['us-vf', v => sp.vie = v], ['us-so', v => sp.social = v / 100]]);
  sp.mat = sp.mat || Object.assign({}, USTC.MAT0);
  ucBind(box, UC_MAT.map(([c, k]) => ['sm-' + c, v => { sp.mat[k] = v / 100; if (sp.gen) USTC.matVersGen(sp.gen, sp.mat); w.pop.forEach(a => { if (a.sp === sp) { a.g.mat = a.g.mat || {}; a.g.mat[k] = v / 100; } }); }]));
  box.querySelectorAll('#us-rep input[data-k]').forEach(x => x.onchange = () => { const k = x.dataset.k, r = sp.repertoire; if (x.checked && !r.includes(k)) r.push(k); if (!x.checked) { const j = r.indexOf(k); if (j >= 0) r.splice(j, 1); } w.pop.forEach(a => { if (a.sp === sp) a.rep = new Set(r); }); });
  ucInfo();
}
function ucRepHtml(set, pre) {
  let h = '', cat = 0;
  USTC.BEH.forEach(b => { if (b.cat !== cat) { cat = b.cat; h += '<div class="uccat">' + cat + ' · ' + USTC.CATS[cat] + '</div>'; } h += '<label class="ucr1"><input type="checkbox" data-k="' + b.cle + '"' + (set.has(b.cle) ? ' checked' : '') + '>' + b.id + ' ' + b.nom + '</label>'; });
  return h;
}

/* ── USTc pane (left catalogue): tiles to drag onto the board ─────────────────────────────────────────────────── */
const UC_REGIMES = ['detritivore', 'omnivore', 'carnivore'];
function ucNomMode(m) { const b = USTC.BEH.find(x => x.cle === m); return b ? b.nom : m === 'errance' ? 'Errance' : m === 'cueillette' ? 'Cueillette de ressource' : m; }
/* ════════════════════════════════════════════════════════════════════════════
 * v50 — RELEVÉS SETPA as USTc presets. The generator (v0.27) carries 12 signs of SETPA/422 reproduced frame by frame
 * (GEN.releves()). In the USTc tab they are shown as a second grid : dragging one onto the board adds the species to the
 * ecosystem (a copy : sign + behaviour profile + matter) and places an individual ; double-click / « e » adds it and opens it.
 * ════════════════════════════════════════════════════════════════════════════ */
const UC_PROFILS = {
  '3_elans_dvx_1': { regime: 'omnivore', taille: 58, vitesse: 200, perception: 380, arme: .15, social: .4, rep: ['lineaire', 'saut', 'evasion', 'feinte', 'fourragement', 'parade'], mat: { elas: .9, dens: .4, perm: .05, adh: 0, masse: .8, disp: .4, rec: .7 } },
  'CHUTE_dvx_1': { regime: 'detritivore', taille: 70, vitesse: 70, perception: 300, arme: .3, social: .3, rep: ['lineaire', 'immobilite', 'terrier', 'fourragement', 'parade'], mat: { elas: .2, dens: .8, perm: 0, adh: .2, masse: 3, disp: .3, rec: .5 } },
  'ELAN_dvx_1': { regime: 'carnivore', taille: 80, vitesse: 140, perception: 420, arme: .45, social: .2, rep: ['lineaire', 'sursaut', 'agonistique', 'chasse', 'parade'], mat: { elas: .6, dens: .5, perm: .1, adh: 0, masse: 1.4, disp: .8, rec: .4 } },
  'EN_FLOTTEMENT_dvx_1': { regime: 'omnivore', taille: 60, vitesse: 90, perception: 340, arme: .1, social: .8, rep: ['sinueux', 'vol', 'essaim', 'evasion', 'fourragement', 'parade'], mat: { elas: .4, dens: .2, perm: .7, adh: 0, masse: .3, disp: .9, rec: .3 } },
  'ETIREMENT_dvx_1': { regime: 'omnivore', taille: 90, vitesse: 80, perception: 360, arme: .35, social: .7, rep: ['chaine', 'toilettage', 'escalade', 'sursaut', 'parade'], mat: { elas: .8, dens: .5, perm: .2, adh: .5, masse: 1.2, disp: .4, rec: .8 } },
  'FREINAGE_dvx_1': { regime: 'omnivore', taille: 60, vitesse: 120, perception: 360, arme: .2, social: .4, rep: ['lineaire', 'evasion', 'feinte', 'camouflage', 'fourragement', 'parade'], mat: { elas: .5, dens: .5, perm: .1, adh: .7, masse: 1, disp: .4, rec: .6 } },
  'OBSESSIONEL_dvx_1': { regime: 'detritivore', taille: 66, vitesse: 110, perception: 280, arme: .25, social: .1, rep: ['fourragement', 'immobilite', 'terrier', 'evasion', 'parade'], mat: { elas: .3, dens: .7, perm: 0, adh: .1, masse: 1.5, disp: .2, rec: .7 } },
  '__E_DIVERGENCE_B_1_1': { regime: 'omnivore', taille: 46, vitesse: 130, perception: 320, arme: .05, social: .5, rep: ['sinueux', 'evasion', 'essaim', 'fourragement', 'parade'], mat: { elas: .5, dens: .3, perm: .4, adh: 0, masse: .5, disp: .7, rec: .4 } },
  '__P_IN_C_1_1': { regime: 'omnivore', taille: 52, vitesse: 110, perception: 360, arme: .1, social: .95, rep: ['synchro', 'vol', 'chaine', 'toilettage', 'fourragement', 'parade'], mat: { elas: .5, dens: .4, perm: .3, adh: .6, masse: .7, disp: .4, rec: .9 } },
  'flotte_tombe_dvx_1': { regime: 'detritivore', taille: 56, vitesse: 100, perception: 320, arme: .15, social: .4, rep: ['saut', 'immobilite', 'sursaut', 'fourragement', 'parade'], mat: { elas: .7, dens: .4, perm: .1, adh: 0, masse: 1.2, disp: .5, rec: .6 } },
  'lourdeur_03_dvx_1': { regime: 'carnivore', taille: 100, vitesse: 55, perception: 300, arme: .5, social: .1, rep: ['lineaire', 'agonistique', 'chasse', 'immobilite', 'parade'], mat: { elas: .1, dens: .9, perm: 0, adh: .3, masse: 4, disp: .2, rec: .4 } },
  'qui_veut_freiner_dvx_1': { regime: 'carnivore', taille: 64, vitesse: 170, perception: 440, arme: .25, social: .2, rep: ['lineaire', 'chasse', 'feinte', 'outil', 'parade'], mat: { elas: .5, dens: .5, perm: .1, adh: .4, masse: 1.1, disp: .5, rec: .5 } }
};
let ucPre = null;   // the preset species (not in the ecosystem until used)
function ucPresets() {
  if (ucPre) return ucPre;
  const w = typeof genWin === 'function' ? genWin() : null;
  if (!w || !w.GEN.releves) return [];
  try {
    ucPre = JSON.parse(w.GEN.releves()).map((r, i) => {
      const p = UC_PROFILS[r.clip] || UC_PROFILS['CHUTE_dvx_1'];
      const sp = { id: 'pre:' + r.clip, nom: r.nom, forme: 'disque', cotes: 0, couleur: '#ffffff', taille: p.taille, vitesse: p.vitesse, perception: p.perception, regime: p.regime, arme: p.arme,
        assim: .55, vie: 220, maturite: 25, social: p.social, cannibale: false, repertoire: p.rep.slice(), mat: Object.assign({}, p.mat), gen: r.signe, releve: r.clip };
      if (typeof USTC !== 'undefined') USTC.matVersGen(sp.gen, sp.mat);
      return ucNm(sp);
    });
  } catch (e) { ucPre = []; }
  return ucPre;
}
function ucPreOf(id) { return ucPresets().find(p => p.id === id); }
/** Adds a copy of preset `id` to the ecosystem (or reuses the copy already added) and returns it. */
function ucAddPreset(id) {
  ucInit(); const p = ucPreOf(id); if (!p || !ucW) return null;
  let sp = ucW.especes.find(s => s.releve === p.releve && s.depuis === p.id);
  if (!sp) { sp = ucCloneSp(p); sp.depuis = p.id; sp.id = 's' + Date.now() + '.' + Math.floor(Math.random() * 1e6); ucW.especes.push(sp); }
  return sp;
}
function ucPreDown(e, id) {
  if (e.button) return;
  const p = ucPreOf(id); if (!p) return;
  ucPtr.x0 = e.clientX; ucPtr.y0 = e.clientY; ucPtr.x = e.clientX; ucPtr.y = e.clientY;
  const mv = ev => { ucPtr.x = ev.clientX; ucPtr.y = ev.clientY; };
  document.addEventListener('pointermove', mv);
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); };
  document.addEventListener('pointerup', up);
  sDrg(e, { type: 'ustc', id, name: p.nom });
}
function ucPreEdit(id) {
  const sp = ucAddPreset(id); if (!sp) return;
  ucEsp = ucW.especes.indexOf(sp); catSelect('ustc', sp.id); bUstc(); ucEdit(sp.id);
}
function ucPreGrid(box) {
  const g = box.querySelector('#ustc-pre-grid'); if (!g) return;
  const L = ucPresets();
  if (!L.length) { g.outerHTML = '<div class="ucn">Relevés indisponibles (éditeur USTp non chargé).</div>'; return; }
  L.forEach((sp, i) => {
    const el = document.createElement('div');
    el.className = 'pi' + (catSel && catSel.type === 'ustcp' && catSel.id === sp.id ? ' sel' : '');
    el.dataset.id = sp.id; el.title = 'Relevé SETPA/422 « ' + sp.nom + ' » — glisser sur le board : ajoute l\'espèce et pose un individu · double-clic : l\'ajouter et l\'éditer';
    const cv = document.createElement('canvas'); cv.width = cv.height = 80; cv.className = 'cat-canvas'; cv.dataset.ucp = sp.id;
    const nm = document.createElement('div'); nm.className = 'pnm'; nm.textContent = sp.nom;
    const acts = document.createElement('div'); acts.className = 'pi-actions';
    const eb = document.createElement('div'); eb.className = 'pi-btn'; eb.textContent = 'e'; eb.title = 'Ajouter à l\'écosystème et éditer';
    eb.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); ucPreEdit(sp.id); });
    acts.append(eb); el.append(cv, nm, acts);
    el.addEventListener('pointerdown', e => { if (e.target.closest('.pi-actions')) return; ucPreDown(e, sp.id); });
    g.appendChild(el);
    sizeTileCanvas(cv, () => ucTileDraw(cv, sp, i + 7));
  });
}

/** Species carry a `name` (= nom) so the shared catalogue code (selection, copy, preview) can handle them like USTp items. */
function ucNm(sp) {
  const d = Object.getOwnPropertyDescriptor(sp, 'name');
  if (d && d.get) return sp;
  if (d) { if (d.value && !sp.nom) sp.nom = d.value; delete sp.name; }
  Object.defineProperty(sp, 'name', { get() { return this.nom; }, set(v) { this.nom = v; }, enumerable: true, configurable: true });
  return sp;
}
function ucNewSp() {
  const w = ucW, g = genWin(); let gen = null; try { gen = g ? JSON.parse(g.GEN.neuf()) : null; } catch (e) { }
  const n = w.especes.length + 1, c = { id: 's' + Date.now(), nom: 'Espèce ' + n, forme: 'disque', cotes: 0, couleur: '#ffffff', taille: 60, vitesse: 110, perception: 330, regime: 'omnivore', arme: .2, assim: .55, vie: 220, maturite: 25, social: .5, cannibale: false,
    repertoire: ['lineaire', 'evasion', 'fourragement', 'parade'], mat: Object.assign({}, USTC.MAT0) };
  if (gen) { USTC.matVersGen(gen, c.mat); c.gen = gen; } else c.sansGen = true;
  w.especes.push(ucNm(c)); ucEsp = w.especes.length - 1; catSelect('ustc', c.id); bUstc(); ucEdit(c.id);
}
/** Copy of a species for the catalogue (Cmd+D / Cmd+C, Cmd+V / ⧉) : new id, same sign, matter and repertoire. */
function ucCloneSp(src) {
  const c = JSON.parse(JSON.stringify(Object.assign({}, src, { cvs: undefined, _inst: undefined })));
  delete c.cvs; delete c._inst; delete c.playT;
  c.id = 's' + Date.now() + '.' + Math.floor(Math.random() * 1e6);
  return ucNm(c);
}
function ucDelSp(id, force) {
  const w = ucW; if (!w) return; const sp = ucSpOf(id); if (!sp) return;
  if (w.especes.length < 2) { kbToast('Il faut garder au moins une espèce.'); return; }
  const n = w.pop.filter(a => a.sp === sp).length;
  if (n && !force) { uiConfirm('Supprimer l\'espèce « ' + sp.nom + ' » et ses ' + n + ' individu(s) ?', () => ucDelSp(id, true)); return; }
  w.pop.filter(a => a.sp === sp).forEach(a => USTC.tue(w, a, 'retiree'));
  w.especes.splice(w.especes.indexOf(sp), 1); ucEsp = 0; ucTarget = { sp: null, id: null };
  if (catSel && catSel.type === 'ustc' && catSel.id === id) catSelect(null);
  bUstc(); if (ucWins.comp && ucWins.comp.style.display !== 'none') ucWinComp();
}
function bUstc() {
  const box = document.getElementById('ustc-body'); if (!box) return;
  ucInit(); const w = ucW; if (!w) { box.textContent = 'Module USTc absent.'; return; }
  w.especes.forEach(ucNm);
  if (ucEsp >= w.especes.length) ucEsp = 0;
  const onB = new Set(w.pop.map(a => a.sp));
  let h = '';
  h += '<div class="proc-grid" id="ustc-grid" style="padding:0 0 4px"></div>';
  h += '<div class="ucn">Glisser une vignette sur le board pose un individu. Double-clic ou « e » : éditeur du signe + comportement de l\'espèce. Double-clic sur un individu du board : son comportement propre.</div>';
  h += '<div class="ucbar"><div class="uc-b" id="uc-run" title="Lecture / pause de la simulation">' + (ucRun ? '⏸' : '▶') + '</div><div class="uc-b" id="uc-pop" title="Remplir la population jusqu\'à la cible">Peupler</div><div class="uc-b" id="uc-vide" title="Retirer tous les individus">Vider</div><div class="uc-b' + (w.cfg.etiq ? ' on' : '') + '" id="uc-et" title="Afficher le comportement en cours près de chaque individu">Étiq.</div></div>';
  h += '<div class="ucbar"><div class="uc-b" id="uc-rules" title="Règles de toute la population">⚙ Population…</div><div class="uc-b" id="uc-comp" title="Comportement de l\'espèce / de l\'individu sélectionné">Comportement…</div></div>';
  h += '<label class="ucr"><span title="Le board se consacre à l\'écosystème : points vides masqués, points d\'ancrage ajoutés au besoin">Mode board USTc</span><input type="checkbox" id="uc-ded"' + (ucDedie ? ' checked' : '') + '></label>';
  h += '<div class="ucsec">État</div><div id="uc-info" class="ucinfo"></div>';
  box.innerHTML = h;
  // the tiles : same structure and classes as the USTp catalogue (.pi / canvas.cat-canvas / .pnm / .pi-actions)
  const grid = box.querySelector('#ustc-grid');
  w.especes.forEach((sp, i) => {
    const el = document.createElement('div');
    el.className = 'pi' + (onB.has(sp) ? ' playing' : '') + (catSel && catSel.type === 'ustc' && catSel.id === sp.id ? ' sel' : '');
    el.dataset.id = sp.id; el.title = sp.nom + ' — glisser sur le board · double-clic : éditer';
    const cv = document.createElement('canvas'); cv.width = cv.height = 80; cv.className = 'cat-canvas'; cv.dataset.uc = sp.id;
    const nm = document.createElement('div'); nm.className = 'pnm'; nm.textContent = sp.nom;
    const acts = document.createElement('div'); acts.className = 'pi-actions';
    const eb = document.createElement('div'); eb.className = 'pi-btn'; eb.textContent = 'e'; eb.title = 'Éditer le signe et le comportement';
    eb.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); ucEsp = i; catSelect('ustc', sp.id); ucEdit(sp.id); });
    const xb = document.createElement('div'); xb.className = 'pi-btn del'; xb.textContent = 'x'; xb.title = 'Supprimer l\'espèce';
    xb.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); ucDelSp(sp.id); });
    acts.append(eb, xb); el.append(cv, nm, acts);
    el.addEventListener('pointerdown', e => { if (e.target.closest('.pi-actions')) return; ucTileDown(e, i); });
    grid.appendChild(el);
    sizeTileCanvas(cv, () => ucTileDraw(cv, sp, i));
  });
  const $ = id => document.getElementById(id);
  $('uc-run').onclick = () => { ucRun = !ucRun; $('uc-run').textContent = ucRun ? '⏸' : '▶'; if (ucWins.pop) ucWinPopRefreshRun(); };
  $('uc-pop').onclick = ucPeuple; $('uc-vide').onclick = ucVide;
  $('uc-et').onclick = () => { w.cfg.etiq = !w.cfg.etiq; $('uc-et').classList.toggle('on', w.cfg.etiq); };
  $('uc-rules').onclick = ucWinPop;
  $('uc-comp').onclick = () => { ucTarget = { sp: w.especes[ucEsp], id: (sPT !== null && ucInd(sPT)) ? ucInd(sPT).id : null }; ucWinComp(); };
  $('uc-ded').onchange = () => { ucDedie = $('uc-ded').checked; ucMode(); };
  $('uc-new').onclick = () => { const src = (catSel && catSel.type === 'ustc' && ucSpOf(catSel.id)) || w.especes[ucEsp]; const c = ucCloneSp(src); c.nom = catCopyName('ustc', src.nom); w.especes.splice(w.especes.indexOf(src) + 1, 0, c); ucEsp = w.especes.indexOf(c); catSelect('ustc', c.id); bUstc(); };
  $('uc-new0').onclick = ucNewSp;
  ucInfo();
}
function ucWinPopRefreshRun() { const b = ucWins.pop && ucWins.pop.querySelector('#uw-run'); if (b) b.textContent = ucRun ? '⏸ Pause' : '▶ Lecture'; }
const UC_FAKE = { id: 99, m: 'errance', apparu: 1, camo: 0, h: 0, display: 0, digest: [], stun: 0, gele: 0, sous: 0, submit: 0, mimic: null, air: false, outil: null, lienA: null };
/** One tile preview : the species' sign drawn by the generator exactly like a USTp tile (dU -> SVG), on its own clock. */
var ucTT = 0;  // var: the main loop may tick before this section runs
function ucTileDraw(cv, sp, i) {
  if (sp.gen && genWin()) {
    if (!sp._inst || sp._inst.gen !== sp.gen) Object.defineProperty(sp, '_inst', { value: { gen: sp.gen, color: null }, writable: true, configurable: true, enumerable: false });
    dU(cv.getContext('2d'), cv.width, ucTT + i * .37, sp._inst, {});
  } else {
    if (cv._gsvg) genSvgDrop(cv);
    const ctx = cv.getContext('2d'), s = cv.width; ctx.clearRect(0, 0, s, s);
    const P = USTC.prims(ucW, Object.assign({}, UC_FAKE, { sp, id: 99 + i, h: ucTT * .6 }));
    USTC.dessine(ctx, P, s / 2, s / 2, s / 4, sp.couleur);
  }
}
/** Called every frame (from ucTick, even when the simulation is off) : animates the tiles. */
function ucTiles(dt) {
  ucTT += dt || 0;
  if (!ucW || catList) return;
  const grid = document.getElementById('ustc-grid'); if (!grid || !grid.offsetParent) return;
  grid.querySelectorAll('canvas[data-uc]').forEach((cv, i) => { const sp = ucSpOf(cv.dataset.uc); if (sp) ucTileDraw(cv, sp, ucW.especes.indexOf(sp)); });
  document.querySelectorAll('#ustc-pre-grid canvas[data-ucp]').forEach((cv, i) => { const sp = ucPreOf(cv.dataset.ucp); if (sp) ucTileDraw(cv, sp, i + 7); });  // v50
}
function ucInfo() {
  if (!ucW) return;
  const w = ucW, s = w.stats, sp = {}; w.pop.forEach(a => sp[a.sp.nom] = (sp[a.sp.nom] || 0) + 1);
  const t = 'population ' + w.pop.length + '/' + w.cfg.N + ' · points libres ' + ucFree() + '\n' + (Object.entries(sp).map(([k, v]) => k + ' ' + v).join(' · ') || '—') + '\nnaissances ' + s.naiss + ' · morts ' + s.morts + ' (faim ' + s.faim + ', âge ' + s.age + ', absorbés ' + s.proie + ')\nabsorptions ' + s.absorb + ' · rejets ' + s.rejets + ' · reproductions ' + s.repro + '\nressources ' + w.dechets.length;
  document.querySelectorAll('#uc-info').forEach(el => el.textContent = t);
  // the 'Comportement' window follows the selected individual and shows its live state
  const cw = ucWins.comp;
  if (cw && cw.style.display !== 'none') {
    const sel = sPT !== null ? ucInd(sPT) : null;
    if (sel && sel.id !== ucTarget.id && !cw.matches(':hover')) { ucTarget = { sp: sel.sp, id: sel.id }; ucWinComp(); return; }
    const ind = ucTarget.id != null ? w.pop.find(x => x.id === ucTarget.id) : null, el = cw.querySelector('#uc-ind');
    if (el) el.textContent = ind ? ucNomMode(ind.m) + '\nénergie ' + ind.E.toFixed(2) + ' · surface ' + Math.round(ind.area) + ' · âge ' + Math.round(ind.age) + ' s' + (ind.digest.length ? ' · digère ' + ind.digest.length : '') + (ind.mimic ? ' · imite ' + ind.mimic.nom : '') + (ind.sous ? ' · sous terre' : '') : '(individu disparu)';
  }
}
/** Project: species (with their signs) + settings are saved (the individuals are not: press Peupler). */
function ucSave() { return ucW ? USTC.exporte(ucW) : null; }
function ucLoad(d) {
  if (!d) return; ucInit(); if (!ucW) return;
  ucW.pop.slice().forEach(a => USTC.tue(ucW, a, 'vide')); ucW.dechets = []; ucW.terriers = []; ucActif = false;
  USTC.importe(ucW, d); ucEsp = 0; ucSeedGen(); bUstc();
}


