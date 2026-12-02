/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17g (suite) — SIGN GENERATOR BRIDGE: boots the embedded USTp.1 generator (page in <script id="gen-src">,
 * decoded into its iframe), hands it the host document and the project's operator bank (projOps), and keeps both in sync.
 * genDiag collects start-up diagnostics. See also 100_… (the editor tab) and 110_… (USTp.2, same pattern).
 * ════════════════════════════════════════════════════════════════════════════ */
const genDiag = {};
(function genBoot() {
  try {
    const src = document.getElementById('gen-src');
    if (!genFrame || !src || typeof atob !== 'function' || typeof TextDecoder === 'undefined') return;
    const bin = atob(src.textContent.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    genFrame.addEventListener('load', () => {
      const w = genWin();
      if (!w) return;
      w.GEN.hote(window);  // v47: the generator's elements live in this document (parked until the editor opens)
      w.GEN.veille(!genOpen);
      genPresets(w);
      w.GEN.tempo(bpm);
      w.GEN.banque(projOps);  // v55: the project's operator bank
      w.GEN.surBanque(b => {
        projOps = b;
        { const w2 = u2Win(); if (w2) try { w2.USTP2.banque(projOps); } catch (e) {} }
        uL.forEach(u => { if (u.gen && w.GEN.rafraichit(u.gen)) genSvgCache.delete(u.gen); });  // every USTp using an edited operator follows
      });
    });
    document.getElementById('btn-ops')?.addEventListener('click', e => {
      const w = genWin();
      if (!w || !w.GEN.ops) return;
      e.currentTarget.classList.toggle('on', !!w.GEN.ops(null, e.currentTarget.getBoundingClientRect()));
    });
    // v84: record the editor's own errors (a script that fails to parse or to start), for the notice in the catalogue
    const spy = '<scr' + 'ipt>window.__err=[];window.addEventListener("error",function(e){window.__err.push((e.message||"erreur")+" (ligne "+(e.lineno||"?")+":"+(e.colno||"?")+")")});<\/script>';
    genFrame.srcdoc = spy + new TextDecoder('utf-8').decode(bytes);
  } catch (e) {
    console.warn('USTp editor (generator) not loaded:', e);
    genDiag.boot = String(e && e.message || e);
  }
})();
/* v84: the signs of the catalogue come from the editor. Retry while it is not there; after 5 s say why in the catalogue. */
(function genGuet() {
  let n = 0;
  const t = setInterval(() => {
    n++;
    const w = genWin(), ok = uL.some(u => u.gen);
    if (w && !ok) genPresets(w);
    if (uL.some(u => u.gen) && document.querySelectorAll('#proc-grid .pi').length) { const d = document.getElementById('gen-diag'); if (d) d.remove(); clearInterval(t); return; }
    if (n < 5) return;
    let why = genDiag.boot || genDiag.presets || '';
    try { const fw = genFrame && genFrame.contentWindow; if (fw && fw.__err && fw.__err.length) why = fw.__err.slice(0, 3).join(' · '); else if (!why) why = !genFrame ? 'cadre absent' : !fw ? 'cadre inaccessible' : !fw.GEN ? 'éditeur non démarré (état : ' + (fw.document && fw.document.readyState) + ', scripts peut-être bloqués)' : 'éditeur chargé, signes non ajoutés'; } catch (e) { why = why || 'cadre bloqué : ' + e.message; }
    const g = document.getElementById('proc-grid'); if (!g) return;
    let d = document.getElementById('gen-diag');
    if (!d) { d = document.createElement('div'); d.id = 'gen-diag'; d.style.cssText = 'grid-column:1/-1;margin:6px;padding:8px;border:1px solid #ff9a3c;border-radius:6px;color:#ffb36b;font-size:11px;line-height:1.4;user-select:text;white-space:normal'; g.prepend(d); }
    d.textContent = 'Les signes USTp n\'ont pas pu être chargés. Raison : ' + why + ' — ' + navigator.userAgent;
    if (n > 40) clearInterval(t);
  }, 1000);
})();

/** Draws a USTp item that carries a generator sign (u.gen). Same contract as dU: clears the canvas, s = reference side.
 *  On screen the sign is shown as SVG over the (invisible) canvas; the canvas copy feeds the snapshot and the external window. */
function dUgen(ctx, s, t, inst, gFx) {
  const c = ctx.canvas,
    cw = c.width,
    ch = c.height;
  if (document.hidden && c.isConnected) return;   // v80: main window hidden (output full screen): nothing to show here
  const w = genWin();
  if (!w) return;
  const g = inst.gen,
    D = Math.max(.1, +g.duree || 2.4),
    f = (((t % D) + D) % D) / D,
    clk = { sec: t, bpm };  // v55: the item's clock, for operators in tempo / seconds
  if (w.GEN.tempo) w.GEN.tempo(bpm);
  // master FX: one jitter for both renderings
  const vib = (gFx && gFx.vib) || 0,
    def = (gFx && gFx.deform) || 0,
    jx = (Math.random() - .5) * (vib * 2 + def * .5),
    jy = (Math.random() - .5) * (vib * 2 + def * .5);
  const vec = c.isConnected && genSvgDraw(c, w, s, f, g, gFx, jx, jy, clk);
  if (vec === 'cache') return;   // v79: not on screen
  // v79: a sign shown in SVG gets no bitmap copy any more (the output window and the snapshot draw it themselves, genOut)
  if (!vec) {
    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate((cw - s) / 2 + jx, (ch - s) / 2 + jy);
    try {
      w.GEN.dessine(ctx, s, g, f, clk);
    } catch (e) {}
    ctx.restore();
    fxPart(ctx, s, {}, gFx);
    ctx.globalAlpha = 1;
  }
}

const GEN_SVG_S = 1000;  // the sign is generated once per image at this size, then scaled: SVG has no resolution
const genSvgCache = new WeakMap();  // sign object -> {k: image number + content stamp, x: svg markup}
let genSvgList = [],
  genSvgTick = 0;

/** Shows sign `g` (cycle position f, 0..1) as SVG exactly over canvas `c`. Returns false when it could not (canvas not laid out). */
function genSvgDraw(c, w, s, f, g, gFx, jx, jy, clk) {
  const par = c.parentNode;
  if (!par) return false;
  // v79: no layout read per frame (it forced a re-layout per canvas per frame): visibility and tile geometry are re-read every 0.5 s,
  // board canvases copy their inline style.
  const now = performance.now(), onB = c.classList.contains('ust-canvas');
  if (!c._vt || now - c._vt > 500) {
    c._vt = now;
    c._vis = !!c.offsetParent;
    c._geo = c._vis && !onB ? [c.offsetLeft + 'px', c.offsetTop + 'px', c.offsetWidth + 'px', c.offsetHeight + 'px'] : null;
  }
  if (!c._vis) return 'cache';
  let v = c._gsvg;
  if (!v || v.parentNode !== par) {
    if (v) v.remove();
    v = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    v.setAttribute('class', 'gen-svg');
    v.setAttribute('preserveAspectRatio', 'none');
    v.innerHTML = '<g></g><g></g>';
    v._cv = c;
    c._gsvg = v;
    c.style.filter = 'opacity(0)';  // invisible but still the event target
    c.after(v);
    genSvgList.push(v);
  }
  // geometry: the same box as the canvas (its inline transform and opacity included)
  const cs = c.style, G = onB ? [cs.left, cs.top, cs.width, cs.height] : (c._geo || ['0px', '0px', c.width + 'px', c.height + 'px']);
  const st = v.style,
    L = G[0],
    T = G[1],
    W = G[2],
    H = G[3],
    tr = c.style.transform || '',
    op = c.style.opacity || '';
  if (st.left !== L) st.left = L;
  if (st.top !== T) st.top = T;
  if (st.width !== W) st.width = W;
  if (st.height !== H) st.height = H;
  if (st.transform !== tr) st.transform = tr;
  if (st.opacity !== op) st.opacity = op;
  const mb = c.style.mixBlendMode || '';
  if (st.mixBlendMode !== mb) st.mixBlendMode = mb;  // v98
  const fc = c._fxCss || '';
  if (st.filter !== fc) st.filter = fc;  // v101: FX of the sign on its SVG copy
  const vb = '0 0 ' + c.width + ' ' + c.height;
  if (v.getAttribute('viewBox') !== vb) v.setAttribute('viewBox', vb);
  // content: regenerated only when the image number or the sign changes
  let e = genSvgCache.get(g);
  const k = w.GEN.image(g, f, clk);
  if (!e || e.k !== k) {
    let x = '';
    try {
      x = w.GEN.svg(g, f, GEN_SVG_S, clk);
    } catch (err) {}
    e = {
      k,
      x,
      n: (e ? e.n : 0) + 1
    };
    genSvgCache.set(g, e);
  }
  const g0 = v.firstChild,
    g1 = v.lastChild,
    sc = s / GEN_SVG_S;
  if (v._g !== g || v._n !== e.n) {
    g0.innerHTML = e.x;
    v._g = g;
    v._n = e.n;
  }
  g0.setAttribute('transform', 'translate(' + ((c.width - s) / 2 + jx).toFixed(1) + ' ' + ((c.height - s) / 2 + jy).toFixed(1) + ') scale(' + sc + ')');
  // master particles, as SVG circles
  const part = (gFx && gFx.particles) || 0;
  if (part > 0) {
    const pSz = gFx.pSize || 1.5,
      pSp = gFx.pSpread || 1,
      pCo = gFx.pColor || '#fff',
      n = Math.max(1, Math.floor(part / 3));
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        r = s * .2 * (.4 + Math.random() * 1.6) * pSp;
      h += '<circle cx="' + (c.width * .5 + Math.cos(a) * r * .7).toFixed(1) + '" cy="' + (c.height * .5 + Math.sin(a) * r * .7).toFixed(1) + '" r="' + Math.max(.3, pSz * (.5 + Math.random())).toFixed(2) + '" fill="' + pCo + '" opacity="' + (.25 + Math.random() * .55).toFixed(2) + '"/>';
    }
    g1.innerHTML = h;
  } else if (g1.firstChild) g1.innerHTML = '';
  // now and then: remove the SVGs whose canvas left the page
  if (++genSvgTick > 240) {
    genSvgTick = 0;
    genSvgList = genSvgList.filter(x => {
      if (x._cv.isConnected && x._cv._gsvg === x) return true;
      x.remove();
      return false;
    });
  }
  return true;
}

/** A canvas that showed a generator sign is reused for something else: drop its SVG. */
function genSvgDrop(c) {
  if (c._gsvg) {
    c._gsvg.remove();
    c._gsvg = null;
    c.style.filter = '';
  }
}

/** v46: the built-in presets become generator signs (same names), so every preview comes from the generator. Done once, at load. */
function genPresets(w) {
  try {
    const ex = JSON.parse(w.GEN.exemples());
    let n = 0;
    uL.forEach(u => {
      const e = ex.find(x => x.nom === u.name);
      if (e && !u.gen) {
        u.gen = e.signe;
        n++;
      }
    });
    // v50: the relevés SETPA (generator v0.27) become USTp presets of the catalogue
    if (w.GEN.releves) JSON.parse(w.GEN.releves()).forEach((r, i) => {
      const nm = 'SETPA · ' + r.nom;
      const old = uL.find(u => u.name === nm);
      if (old) { if (!old.genEdite && JSON.stringify(old.gen) !== JSON.stringify(r.signe)) { old.gen = r.signe; n++; } return; }   // v70: a SETPA preset follows the generator's current relevé unless you edited it
      uL.push({ id: uL.some(u => u.id === 'u_setpa_' + i) ? 'u_setpa_' + i + '_' + Date.now().toString(36) + i : 'u_setpa_' + i, name: nm, color: '#ffffff', shapes: [shDefault()], motionId: 'ondulation', motionParams: {}, hierarchy: hierDefault(), cycle: cycleDefault(), gen: r.signe, cvs: [], t: Math.random() * 3 });
      n++;
    });
    if (n) {
      bProc();
      bPTs();
      if (document.getElementById('ustc-grid')) bUstc();
    }
  } catch (e) { genDiag.presets = 'signes : ' + (e && e.message || e); console.warn(e); }
}

/** Opens the new editor on USTp `u`, in the editor panel of the app (docked tab or floating window, like the v44 editor). */
function oGen(u) {
  sId = u.id;
  sSt = {
    name: u.name,
    color: u.color,
    shapes: u.shapes,
    hierarchy: u.hierarchy,
    cycle: u.cycle,
    precomp: precompOf(u)
  };
  if (sPanelMax) stageTab = 'syn';
  sHost.style.display = '';
  sO = true;
  genOpen = true;
  bGen();
  const w = genWin();
  let txt = null;
  if (u.gen) txt = JSON.stringify(u.gen);
  else try {
    txt = w.GEN.ancien(JSON.stringify(projItem(u, 'proc')));  // v48: an item without a sign is translated
  } catch (e) {}
  w.GEN.charge(txt, u.name);
  w.GEN.veille(false);
  stageSync('syn');
  synApplyPrefs();  // parts that were floating last time float again
  if (!u.gen && typeof kbToast === 'function') kbToast("USTp d'ancienne génération : traduit en signe (équivalent approché). « Appliquer » remplace l'ancien, « Annuler » le garde.");
}

/**
 * Builds the editor panel shell for the generator: the same markup as bSyn() (title bar, #syn-parts, resize corner), with the
 * generator's elements mounted in the two parts instead of the v44 controls. Called again whenever the panel must be rebuilt
 * (docked <-> floating, board resized...): the generator's elements are parked first, so a rebuild never destroys them.
 */
function bGen() {
  const w = genWin();
  if (!w) return;
  w.GEN.demonte();
  const bw = bEl.clientWidth,
    bh = bEl.clientHeight;
  let pW, pH, px, py;
  if (sPanelMax) {
    pW = Math.max(280, bw);
    pH = Math.max(220, bh);
    px = 0;
    py = 0;
  } else {
    pW = Math.min(sPanelW || Math.min(900, bw * .8), Math.max(200, bw - 8));
    pH = Math.min(sPanelH || Math.min(640, bh * .85), Math.max(160, bh - 8));
    px = sPanelX != null ? Math.max(0, Math.min(bw - pW - 4, sPanelX)) : Math.max(4, bw / 2 - pW / 2);
    py = sPanelY != null ? Math.max(0, Math.min(bh - 60, sPanelY)) : Math.min(14, bh * .02);
  }
  const bar = id => `<span class="win-grip in-panel" data-grip="${id}" title="Glisser pour détacher et placer la fenêtre">&#10303;</span><span class="win-ico in-panel" data-win="${id}" title="Fenêtre flottante (déplaçable, redimensionnable)">&#x29C9;</span>`;
  const viewHtml = `<div class="syn-part-bar"><span>Vue &#8212; signe</span>${bar('synview')}</div><div class="genui gen-slot" id="gen-slot-view"></div>`;
  const ctrlHtml = `<div class="syn-part-bar"><span>Éditeur</span>${bar('synctrl')}</div><div class="genui gen-slot" id="gen-slot-ctrl"></div>
  <div class="syn-footer"><button class="sbtn c" id="syn-cancel">Annuler</button><button class="sbtn a" id="syn-apply">Appliquer</button></div>`;
  sHost.style.pointerEvents = 'none';
  sHost.innerHTML = `<div class="syn-panel split${sPanelMax?' max':''}" id="syn-panel" style="left:${px}px;top:${py}px;pointer-events:all;width:${pW}px;height:${pH}px;max-height:${pH}px;">
  <div class="syn-bar" id="syn-bar"><div class="syn-bar-dot" style="background:${sSt.color||'#fff'}"></div><span class="syn-title" id="syn-ttl">${sSt.name}</span><span class="sgsz-ed" id="sgsz-bar" style="display:flex;align-items:center;gap:3px;margin:0 6px;cursor:default" title="Taille du signe : son cadre en px de sortie à 100 % (toutes ses copies sur le plateau suivent, chacune garde sa taille %)"><span style="font-size:9px;color:rgba(255,255,255,.4);text-transform:uppercase">Taille</span><input class="tempo-input" id="sgsz-w" type="number" min="8" max="7680" step="1" style="width:50px" title="Largeur du cadre (px)"><span style="color:rgba(255,255,255,.45)">×</span><input class="tempo-input" id="sgsz-h" type="number" min="8" max="7680" step="1" style="width:50px" title="Hauteur du cadre (px)"><span style="font-size:9px;color:rgba(255,255,255,.4)">px</span><button class="toggle-btn" id="sgsz-fit" title="Le cadre du signe prend la taille du plateau">Plateau</button><button class="toggle-btn" id="sgsz-anim" title="Le cadre est mis à l'échelle pour que toute l'animation (tout le cycle, telle qu'éditée) tienne juste dans le plateau">Anim.</button><button class="toggle-btn" id="xp-open" title="Exporter ce signe en vidéo ProRes (ou en images PNG)" style="margin-left:6px">Exporter…</button></span><span class="syn-tog${synShow.view?' on':''}" id="syn-tog-view" title="Afficher / masquer la vue (signe)">Vue</span><span class="syn-tog${synShow.ctrl?' on':''}" id="syn-tog-ctrl" title="Afficher / masquer l'éditeur (réglages)">Éditeur</span><span class="syn-x" id="syn-apply-bar" title="Appliquer et fermer" style="color:rgba(80,220,120,.85)">&#10003;</span><span class="syn-x" id="syn-retract" title="Escamoter (Échap)">&#9601;</span><span class="syn-x" id="syn-max" title="${sPanelMax?'Rendre flottante':'Intégrer dans le board (onglet)'}">&#x29C9;</span><span class="syn-x" id="syn-close" title="Fermer">&#10005;</span></div>
  <div class="syn-parts" id="syn-parts"></div>
  ${sPanelMax?'':'<div class="syn-resize" id="syn-resize"></div>'}
  </div>`;
  synMountParts(viewHtml, ctrlHtml);
  w.GEN.monte(synOne('#gen-slot-view'), synOne('#gen-slot-ctrl'));
  // wiring of the shell (the same gestures as wireSyn)
  const on = (sel, fn) => synAll(sel).forEach(el => el.addEventListener('click', fn));
  on('#syn-close', () => cSyn(false));
  on('#syn-cancel', () => cSyn(false));
  on('#syn-apply', () => cSyn(true));
  on('#syn-max', () => {
    if (sPanelMax) {
      sPanelMax = false;
      if (sPanelPrevGeom) {
        sPanelW = sPanelPrevGeom.w;
        sPanelH = sPanelPrevGeom.h;
        sPanelX = sPanelPrevGeom.x;
        sPanelY = sPanelPrevGeom.y;
      }
      sPanelPrevGeom = null;
    } else {
      const r = document.getElementById('syn-panel').getBoundingClientRect(),
        br = bEl.getBoundingClientRect();
      sPanelPrevGeom = {
        w: r.width,
        h: r.height,
        x: r.left - br.left,
        y: r.top - br.top
      };
      sPanelMax = true;
    }
    bGen();
    stageSync('syn');
  });
  document.getElementById('syn-bar').addEventListener('pointerdown', function(e) {
    if (sPanelMax || e.target.closest('.syn-x, .syn-tog, .sgsz-ed')) return;
    sPDrg = true;
    const r = document.getElementById('syn-panel').getBoundingClientRect();
    sDOff = {
      x: e.clientX - r.left,
      y: e.clientY - r.top
    };
    e.preventDefault();
  });
  const rez = document.getElementById('syn-resize');
  if (rez) rez.addEventListener('pointerdown', function(e) {
    e.preventDefault();
    e.stopPropagation();
    const sp = document.getElementById('syn-panel'),
      r = sp.getBoundingClientRect(),
      startX = e.clientX,
      startY = e.clientY;

    function mv(ev) {
      const br = bEl.getBoundingClientRect();
      const nw = Math.max(420, Math.min(br.width - 16, r.width + (ev.clientX - startX)));
      const nh = Math.max(260, Math.min(br.height - 16, r.height + (ev.clientY - startY)));
      sp.style.width = nw + 'px';
      sp.style.height = nh + 'px';
      sp.style.maxHeight = nh + 'px';
    }

    function up() {
      document.removeEventListener('pointermove', mv);
      document.removeEventListener('pointerup', up);
      const spr = sp.getBoundingClientRect();
      sPanelW = spr.width;
      sPanelH = spr.height;
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  });
}

/** Closes the new editor; apply = true stores the edited sign in the item. */
function cGen(apply) {
  const w = genWin();
  if (apply && sId && w) {
    if (String(sId).startsWith('uc:')) ucApplyGen(sId, JSON.parse(w.GEN.lit()));  // v49: the sign of a USTc species
    else {
      const u = uL.find(x => x.id === sId);
      if (u) { u.gen = JSON.parse(w.GEN.lit()); u.genEdite = true; }   // v70: edited by hand : no longer refreshed from the relevés
    }
  }
  if (w) {
    w.GEN.veille(true);
    w.GEN.demonte();  // park the generator's elements BEFORE the panel is torn down
  }
  synPartsRelease();
  sHost.innerHTML = '';
  genOpen = false;
  sO = false;
  sPCV = null;
  bProc();
  bPTs();
  stageSync();
}
const gh = document.getElementById('ghost'),  // drag ghost element (follows the cursor while dragging a tile)
  gc = document.getElementById('gc'),
  glbl = document.getElementById('glbl'),
  bxEl = document.getElementById('box-select');  // box-selection rectangle element


