/* ════════════════════════════════════════════════════════════════════════════
 * 🟫 SECTION 14 — USTa EDITOR (frame-by-frame drawing)
 *
 * A modal overlay for drawing a hand-made animation. It edits a WORKING COPY (aeFrames); nothing is
 * written back to the USTa until 'Appliquer' (cAE(true)), so 'Fermer' discards the session.
 *
 * Data: a frame = { paths: [stroke...], img?: dataURL }  — a stroke = { points:[{x,y,w}...], color, size, opacity, brush, seed } (v43: brush gallery,
 * see SECTION 7b; w = width factor of the point; strokes without `brush` are the older uniform lines).
 * All stroke coordinates are fractions 0..1 of the canvas, so they are resolution independent.
 * The drawing canvas is 800 px (x devicePixelRatio) internally and scaled down with CSS.
 * Onion skin (underneath the drawing canvas): previous frames ghosted in one colour, next ones in another (or just transparent, own colours),
 * plus any PINNED reference frame; see dOnion. Frames can be selected in the strip and copied / cut / pasted / duplicated (SECTION 14c).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Opens the USTa editor for animation `id`: copies its frames into the working copy and builds the overlay.
 */
function oAE(id, force) {
  // v43: already open on this item = bring it forward; another item = ask before replacing the open working copy.
  if (animEdOpen && animEdId === id) {
    stageSync('ae');
    return;
  }
  if (animEdOpen && animEdId !== id && !force) {
    uiConfirm("Un éditeur USTa est déjà ouvert : ses modifications non appliquées seront perdues. Continuer ?", () => oAE(id, true));
    return;
  }
  animEdId = id;
  const u = uaL.find(x => x.id === id);
  if (!u) return;
  aeFrames = u.frames.map(f => ({
    paths: (f.paths || []).map(p => ({
      ...p,
      points: [...p.points]
    })),
    img: f.img
  }));
  aeCurFrame = 0;
  aeSel = new Set([0]);
  aeSelAnchor = 0;
  aeOnionPins = new Set();  // pins belong to the frames of one session
  aePressure = aeBrushSize[aeBrush];
  clearInterval(aePlayInt);
  aeFPS = u.fps || 12;
  if (aeMax) stageTab = 'ae';
  bAEDOM();
  stageSync('ae');
  aeApplyPrefs();  // parts that were floating last time float again
}

/**
 * (Re)builds the whole editor overlay and wires every button. Called again on maximise/restore, which
 * recreates the DOM — that is why the wiring lives here and not at start-up.
 */
function bAEDOM() {
  document.getElementById('anim-ed-ov')?.remove();
  const ov = document.createElement('div');
  ov.className = 'anim-editor-overlay';
  ov.id = 'anim-ed-ov';
  const u = uaL.find(x => x.id === animEdId);
  // The whole editor is one template literal (French UI labels). Element ids (ae-*, tool-*, onion-*) are wired below.
  // v43: like the USTp editor, the window is a title bar + two PERSISTENT parts (VIEW: drawing + timeline, SETTINGS: tools, brushes,
  // colours, onion skin, export), each of which can float as its own window (SECTION 14b).
  const viewHtml = `<div class="syn-part-bar"><span>Vue &#8212; dessin</span><span class="win-grip in-panel" data-grip="aeview" title="Glisser pour détacher et placer la fenêtre">&#10303;</span><span class="win-ico in-panel" data-win="aeview" title="Fenêtre flottante (déplaçable, redimensionnable)">&#x29C9;</span></div>
    <div class="ae-canvas-area">
      <div class="ae-canvas-wrap" id="ae-wrap">
        <div class="canvas-bg-el" id="ae-bg" style="width:380px;height:380px;background:var(--board-bg,#080808)"></div>
        <canvas id="onion-canvas" width="380" height="380" style="position:absolute;pointer-events:none;z-index:0;width:380px;height:380px"></canvas>
        <canvas id="draw-canvas" width="380" height="380" style="position:absolute;z-index:1;cursor:crosshair;touch-action:none;width:380px;height:380px"></canvas>
      </div>
      <div class="ae-timeline">
        <div class="tl-top">
          <div class="tl-btns">
            <div class="tl-btn" id="ae-prev">&#x23EE;</div>
            <div class="tl-btn" id="ae-play-btn">&#x25B6;</div>
            <div class="tl-btn" id="ae-next">&#x23ED;</div>
            <div class="tl-btn" id="ae-copy" title="Copier les images sélectionnées (Cmd+C)">&#x2398;</div>
            <div class="tl-btn" id="ae-cut" title="Couper (Cmd+X)">&#x2702;</div>
            <div class="tl-btn" id="ae-paste" title="Coller après la sélection (Cmd+V)">&#x2399;</div>
            <div class="tl-btn" id="ae-dup" title="Dupliquer (Cmd+D)">&#x2295;</div>
            <div class="tl-btn" id="ae-del" title="Supprimer" style="color:rgba(255,80,80,.5)">&#x2715;</div>
          </div>
          <div class="onion-ctrl">
            <span>Onion</span>
            <div class="onion-tog ${aeOnionOn?'on':''}" id="onion-tog">&#x2299;</div>
            <span style="color:rgba(255,100,100,.4)">Avant</span>
            <div class="onion-num" id="ob-minus">&#8722;</div><span id="ob-val">${aeOnionBefore}</span><div class="onion-num" id="ob-plus">+</div>
            <span style="color:rgba(100,220,100,.4)">Après</span>
            <div class="onion-num" id="oa-minus">&#8722;</div><span id="oa-val">${aeOnionAfter}</span><div class="onion-num" id="oa-plus">+</div>
          </div>
          <div class="fps-row"><span>FPS</span><input id="ae-fps-inp" type="number" min="1" max="60" value="${aeFPS}"></div>
          <span id="ae-info" style="font-size:calc(9px * var(--ts, 1));color:rgba(180,130,255,.6);margin-left:auto">1/1</span>
        </div>
        <div class="frames-strip" id="ae-strip"></div>
      </div>
    </div>`;
  const ctrlHtml = aeCtrlHtml();
  ov.innerHTML = `<div class="anim-editor" id="ae-panel">
    <div class="ae-top">
    <span class="ae-title">&#x270E; USTa &#8212; ${u?.name||'Animation'}</span>
    <span class="syn-tog${aeShow.view?' on':''}" id="ae-tog-view" title="Afficher / masquer la vue (dessin et ligne de temps)">Vue</span><span class="syn-tog${aeShow.ctrl?' on':''}" id="ae-tog-ctrl" title="Afficher / masquer les réglages (brosses, couleurs, onion skin)">Réglages</span>
    <div style="display:flex;gap:5px;align-items:center">
      <span style="font-size:calc(9px * var(--ts, 1));color:rgba(255,255,255,.45)">Fond</span>
      <div style="width:18px;height:18px;border-radius:3px;background:#1a1a1a;border:1px solid rgba(255,255,255,.15);cursor:pointer" id="ae-bg-dark"></div>
      <div style="width:18px;height:18px;border-radius:3px;background:#ddd;border:1px solid rgba(255,255,255,.15);cursor:pointer" id="ae-bg-light"></div>
    </div>
    <div class="ae-max" id="ae-retract" title="Escamoter (Échap)">&#9601;</div>
    <div class="ae-max" id="ae-max" title="${aeMax?'Rendre flottante':'Intégrer dans le board (onglet)'}">&#x29C9;</div>
    <div class="ae-x" id="ae-close">&#x2715; Fermer</div>
    <div class="ae-apply" id="ae-apply-btn">&#x2713; Appliquer</div>
  </div>
  <div class="ae-parts" id="ae-parts"></div>
  ${aeMax?'':'<div class="ae-resize" id="ae-resize"></div>'}
</div>`;
  // v43: hosted in the board area, not over the whole window. It must be IN THE DOCUMENT before the parts are mounted:
  // aeMountParts looks its container (#ae-parts) up with document.getElementById, and the canvases are looked up right after.
  document.getElementById('board').appendChild(ov);
  aeMountParts(viewHtml, ctrlHtml);
  animEdOpen = true;
  stageApplyVis();
  {
    const ed = ov.querySelector('.anim-editor');
    if (aeMax) {
      // v43: docked = the whole board area (the drawing canvas re-fits itself, see aeFitCanvas)
      ed.style.width = '100%';
      ed.style.height = '100%';
      ed.style.borderRadius = '0';
      ed.style.border = 'none';
    } else if (aePanelW && aePanelH) {
      ed.style.width = aePanelW + 'px';
      ed.style.height = aePanelH + 'px';
    }
    // v43: floating = a window over the board, draggable by its title; docked = fills the board area (own tab).
    ov.classList.toggle('float', !aeMax);
    if (!aeMax && aePanelX != null) {
      ed.style.position = 'absolute';
      ed.style.left = aePanelX + 'px';
      ed.style.top = aePanelY + 'px';
    }
  }
  // Layers: #ae-bg (colour) < #onion-canvas (ghost frames) < #draw-canvas (what you draw on).
  animEdCanvas = document.getElementById('draw-canvas');
  animEdOnion = document.getElementById('onion-canvas');
  {
    const dpr = Math.min(2, window.devicePixelRatio || 1),
      phys = Math.round(800 * dpr);
    [animEdCanvas, animEdOnion].forEach(c => {
      c.width = phys;
      c.height = phys;
    });
  }
  animEdCtx = animEdCanvas.getContext('2d');
  animEdOnionCtx = animEdOnion.getContext('2d');
  // --- wiring of every button of the overlay (the DOM was just recreated) ---
  document.getElementById('ae-max').addEventListener('click', function() {
    const ed = document.querySelector('.anim-editor');
    if (aeMax) {
      aeMax = false;
      if (aePanelPrevGeom) {
        aePanelW = aePanelPrevGeom.w;
        aePanelH = aePanelPrevGeom.h;
      }
      aePanelPrevGeom = null;
    } else {
      const r = ed.getBoundingClientRect();
      aePanelPrevGeom = {
        w: r.width,
        h: r.height
      };
      aeMax = true;
    }
    bAEDOM();
    stageSync('ae');
  });
  document.getElementById('ae-close').addEventListener('click', () => cAE(false));
  document.getElementById('ae-apply-btn').addEventListener('click', () => cAE(true));
  document.getElementById('ae-bg-dark').addEventListener('click', () => sAeBG('var(--board-bg,#080808)'));
  document.getElementById('ae-bg-light').addEventListener('click', () => sAeBG('#dddddd'));
  document.getElementById('tool-pen').addEventListener('click', () => sAeTool('pen'));
  document.getElementById('tool-eraser').addEventListener('click', () => sAeTool('eraser'));
  document.getElementById('ae-color-inp').addEventListener('input', function() {
    aeSetColor(this.value);
  });
  document.getElementById('ae-size-sl').addEventListener('input', function() {
    aePressure = +this.value;
    aeBrushSize[aeBrush] = aePressure;  // each brush remembers its own size
    document.getElementById('ae-sz-v').textContent = this.value;
  });
  document.getElementById('ae-opa-sl').addEventListener('input', function() {
    aeOpacity = +this.value;
    const v = document.getElementById('ae-opa-v');
    if (v) v.textContent = Math.round(aeOpacity * 100) + '%';
  });
  document.getElementById('ae-clear').addEventListener('click', clearAeFrame);
  document.getElementById('ae-undo').addEventListener('click', undoAe);
  document.getElementById('ae-prev').addEventListener('click', () => aeGoFrame(Math.max(0, aeCurFrame - 1)));
  document.getElementById('ae-next').addEventListener('click', () => aeGoFrame(Math.min(aeFrames.length - 1, aeCurFrame + 1)));
  document.getElementById('ae-dup').addEventListener('click', aeDupFrame);
  document.getElementById('ae-del').addEventListener('click', aeDelFrame);
  document.getElementById('ae-play-btn').addEventListener('click', aeTogglePlay);
  document.getElementById('onion-tog').addEventListener('click', function() {
    aeOnionOn = !aeOnionOn;
    this.classList.toggle('on', aeOnionOn);
    dOnion();
  });
  document.getElementById('ob-minus').addEventListener('click', () => {
    if (aeOnionBefore > 0) {
      aeOnionBefore--;
      document.getElementById('ob-val').textContent = aeOnionBefore;
      dOnion();
    }
  });
  document.getElementById('ob-plus').addEventListener('click', () => {
    if (aeOnionBefore < 6) {
      aeOnionBefore++;
      document.getElementById('ob-val').textContent = aeOnionBefore;
      dOnion();
    }
  });
  document.getElementById('oa-minus').addEventListener('click', () => {
    if (aeOnionAfter > 0) {
      aeOnionAfter--;
      document.getElementById('oa-val').textContent = aeOnionAfter;
      dOnion();
    }
  });
  document.getElementById('oa-plus').addEventListener('click', () => {
    if (aeOnionAfter < 6) {
      aeOnionAfter++;
      document.getElementById('oa-val').textContent = aeOnionAfter;
      dOnion();
    }
  });
  document.getElementById('ae-fps-inp').addEventListener('change', function() {
    aeFPS = +this.value || 12;
  });
  document.getElementById('ae-export').addEventListener('click', aeExport);
  document.getElementById('ae-onion-opa').addEventListener('input', function() {
    aeOnionOpa = +this.value;
    document.getElementById('ae-opa-val-disp').textContent = (aeOnionOpa * 100).toFixed(0) + '%';
    dOnion();
  });
  // Corner handle: drag to resize the editor window (min 560 x 420).
  const aeRez = document.getElementById('ae-resize');
  if (aeRez) aeRez.addEventListener('pointerdown', function(e) {
    e.preventDefault();
    e.stopPropagation();
    const ed = document.querySelector('.anim-editor'),
      r = ed.getBoundingClientRect(),
      startX = e.clientX,
      startY = e.clientY,
      startW = r.width,
      startH = r.height;

    function mv(ev) {
      const nw = Math.max(560, Math.min(ed.parentElement.clientWidth - 8, startW + (ev.clientX - startX)));
      const nh = Math.max(420, Math.min(ed.parentElement.clientHeight - 8, startH + (ev.clientY - startY)));
      ed.style.width = nw + 'px';
      ed.style.height = nh + 'px';
      aeFitCanvas();
    }

    function up() {
      document.removeEventListener('pointermove', mv);
      document.removeEventListener('pointerup', up);
      const er = ed.getBoundingClientRect();
      aePanelW = er.width;
      aePanelH = er.height;
      aeMax = false;
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  });
  // v43: floating USTa editor = draggable by its title bar (grab the title or an empty part of the bar).
  const aeTopBar = document.querySelector('.ae-top');
  if (aeTopBar) aeTopBar.addEventListener('pointerdown', function(e) {
    if (aeMax || (e.target !== aeTopBar && !e.target.classList.contains('ae-title'))) return;
    e.preventDefault();
    const ed = document.querySelector('.anim-editor'),
      ovr = ed.parentElement.getBoundingClientRect(),
      r = ed.getBoundingClientRect(),
      offX = e.clientX - r.left,
      offY = e.clientY - r.top;
    ed.style.position = 'absolute';
    ed.style.left = (r.left - ovr.left) + 'px';
    ed.style.top = (r.top - ovr.top) + 'px';

    function mv(ev) {
      ed.style.left = Math.max(0, Math.min(ovr.width - 120, ev.clientX - ovr.left - offX)) + 'px';
      ed.style.top = Math.max(0, Math.min(ovr.height - 40, ev.clientY - ovr.top - offY)) + 'px';
    }

    function up() {
      document.removeEventListener('pointermove', mv);
      document.removeEventListener('pointerup', up);
      aePanelX = parseFloat(ed.style.left);
      aePanelY = parseFloat(ed.style.top);
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  });
  sAEEv();
  aeUiInit();  // brushes, dynamics, palette, onion settings, clipboard buttons (SECTION 14c)
  aeExportInit();  // export section: PNG sequence / video (SECTION 14d)
  rAEFrm();
  dOnion();
  bAeStrip();
  aeFitCanvas();
}

/**
 * Resizes the drawing/onion/background layers (CSS size) to the largest square that fits the canvas area.
 */
function aeFitCanvas() {
  const wrap = document.getElementById('ae-wrap');
  if (!wrap) return;
  const pad = 24,
    avail = Math.max(200, Math.min(wrap.clientWidth, wrap.clientHeight) - pad);
  const bg = document.getElementById('ae-bg');
  [bg, animEdOnion, animEdCanvas].forEach(el => {
    if (!el) return;
    el.style.width = avail + 'px';
    el.style.height = avail + 'px';
  });
}

/**
 * Sets the editor background colour (dark / light) — only a drawing aid, not saved.
 */
function sAeBG(c) {
  const el = document.getElementById('ae-bg');
  if (el) el.style.background = c;
}

/**
 * Selects the tool ('pen' | 'eraser') and updates the highlighted button.
 */
function sAeTool(t) {
  aeTool = t;
  ['pen', 'eraser'].forEach(x => {
    const el = document.getElementById('tool-' + x);
    if (el) el.classList.toggle('on', x === t);
  });
}

/**
 * Pointer events of the drawing canvas.
 *   down : start a stroke (pen) or start erasing. Stylus pressure scales the line width.
 *   move : append points (ignored if closer than 0.3% of the canvas to the last one)
 *   up   : commit the stroke to the current frame if it has 2+ points
 */
function sAEEv() {
  const cv = animEdCanvas;
  if (!cv) return;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (err) {}
    const pos = aePos(e, cv);
    if (aeTool === 'eraser') {
      aeErasing = true;
      aeErase(pos);
      return;
    }
    aeDrawing = true;
    aeLastT = e.timeStamp;
    aeLastV = .3;
    aeDwellBase = null;
    pos.w = aeDynW(aeDyn, aeDynAmt, {
      pressure: aePenPressure(e),
      v: .3,
      idle: 0
    });
    aeCurrentPath = {
      points: [pos],
      color: aeColor,
      size: aePressure,  // the base size (px); each point carries its own width factor
      opacity: aeOpacity,
      brush: aeBrush,
      seed: (Math.random() * 2147483647) | 0
    };
    clearInterval(aeDwellInt);
    if (aeDyn === 'dwell') aeDwellInt = setInterval(aeDwellTick, 50);
  });
  cv.addEventListener('pointermove', e => {
    if (!aeDrawing && !aeErasing) return;
    e.preventDefault();
    const pos = aePos(e, cv);
    if (aeErasing) {
      aeErase(pos);
      return;
    }
    if (!aeCurrentPath) return;
    const last = aeCurrentPath.points[aeCurrentPath.points.length - 1],
      dist = Math.hypot(pos.x - last.x, pos.y - last.y);
    if (dist < .003) return;
    const dt = Math.max(1, e.timeStamp - aeLastT);
    aeLastV = aeLastV * .5 + Math.min(1, dist / dt / .0012) * .5;  // smoothed speed, 1 = fast
    pos.w = aeDynW(aeDyn, aeDynAmt, {
      pressure: aePenPressure(e),
      v: aeLastV,
      idle: dt
    });
    aeLastT = e.timeStamp;
    aeDwellBase = null;
    aeCurrentPath.points.push(pos);
    rAEFrm();
  });
  cv.addEventListener('pointerup', e => {
    if (aeErasing) {
      aeErasing = false;
      return;
    }
    if (!aeDrawing || !aeCurrentPath) return;
    aeDrawing = false;
    clearInterval(aeDwellInt);
    if (aeCurrentPath.points.length > 1) {
      if (!aeFrames[aeCurFrame]) aeFrames[aeCurFrame] = {
        paths: []
      };
      if (!aeFrames[aeCurFrame].paths) aeFrames[aeCurFrame].paths = [];
      aeFrames[aeCurFrame].paths.push(aeCurrentPath);
      aeRecentColor(aeCurrentPath.color);
      aeUpdateThumb(aeCurFrame);
    }
    aeCurrentPath = null;
    aeUpdateInfo();
  });
  cv.addEventListener('pointercancel', () => {
    clearInterval(aeDwellInt);
    aeDrawing = false;
    aeErasing = false;
    aeCurrentPath = null;
  });
}

/** Pressure of a pen (0..1); a mouse or a finger reports none: 0.5 = neutral, so the width stays at its base. */
function aePenPressure(e) {
  return e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : .5;
}

/** Dwell dynamics: while the pen rests, the width of the last point swells (the ink pools); redraws the live stroke. */
function aeDwellTick() {
  if (!aeDrawing || !aeCurrentPath) return;
  const P = aeCurrentPath.points,
    last = P[P.length - 1],
    idle = performance.now() - aeLastT;
  if (idle < 90) return;
  if (aeDwellBase == null) aeDwellBase = last.w == null ? 1 : last.w;
  last.w = Math.max(aeDwellBase, aeDynW('dwell', aeDynAmt, {
    idle
  }));
  rAEFrm();
}

/**
 * Pointer event -> canvas fraction {x,y} in 0..1.
 */
function aePos(e, cv) {
  const r = cv.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width,
    y: (e.clientY - r.top) / r.height
  };
}

/**
 * Eraser: deletes every stroke that has a point within 6% of the canvas from `pos`.
 */
function aeErase(pos) {
  const fr = aeFrames[aeCurFrame];
  if (!fr || !fr.paths) return;
  fr.paths = fr.paths.filter(p => !p.points.some(pt => Math.hypot(pt.x - pos.x, pt.y - pos.y) < .06));
  rAEFrm();
  aeUpdateThumb(aeCurFrame);
  aeUpdateInfo();
}

/**
 * Redraws the CURRENT frame (bitmap if any, then its strokes, then the stroke being drawn).
 */
function rAEFrm() {
  if (!animEdCtx || !animEdCanvas) return;
  const ctx = animEdCtx,
    s = animEdCanvas.width;
  ctx.clearRect(0, 0, s, s);
  const fr = aeFrames[aeCurFrame];
  if (fr?.img) {
    const im = fr._im || (fr._im = Object.assign(new Image(), {
      src: fr.img
    }));
    if (im.complete) ctx.drawImage(im, 0, 0, s, s);
  }
  fr?.paths?.forEach(p => dP(ctx, s, p));
  if (aeCurrentPath?.points.length > 1) dP(ctx, s, aeCurrentPath);
}

/**
 * Draws one frame (its bitmap and its strokes) as a ghost into the onion layer. tint = a colour replacing the frame's own (null = keep
 * the frame's own colours); alpha = the ghost's opacity. (Before v43 the opacity had no effect: dP reset the alpha itself.)
 */
function aeGhost(ctx, s, fr, alpha, tint) {
  if (!fr) return;
  if (fr.img) {
    const im = fr._im || (fr._im = Object.assign(new Image(), {
      src: fr.img
    }));
    if (im.complete) {
      ctx.save();
      ctx.globalAlpha = alpha;
      if (!tint) ctx.drawImage(im, 0, 0, s, s);
      else {
        const t = document.createElement('canvas');
        t.width = t.height = s;
        const c = t.getContext('2d');
        c.drawImage(im, 0, 0, s, s);
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = tint;
        c.fillRect(0, 0, s, s);
        ctx.drawImage(t, 0, 0);
      }
      ctx.restore();
    }
  }
  (fr.paths || []).forEach(p => dP(ctx, s, p, tint, alpha));
}

/**
 * Redraws the onion-skin layer. Two looks (aeOnionMode): 'color' = the frames before are tinted aeOnionColB, those after aeOnionColA;
 * 'trans' = every ghost keeps its own colours and is just transparent. Both fade with the distance. PINNED frames (aeOnionPins, chosen
 * with the ◎ of a thumbnail or the 'Épingler' field) are always ghosted too, tinted aeOnionColP, whatever their distance.
 */
function dOnion() {
  if (!animEdOnionCtx || !animEdOnion) return;
  const ctx = animEdOnionCtx,
    s = animEdOnion.width,
    trans = aeOnionMode === 'trans';
  ctx.clearRect(0, 0, s, s);
  if (!aeOnionOn) return;
  for (let d = 1; d <= aeOnionBefore; d++) {
    const fi = aeCurFrame - d;
    if (fi >= 0) aeGhost(ctx, s, aeFrames[fi], aeOnionOpa * (1 - d * .15), trans ? null : aeOnionColB);
  }
  for (let d = 1; d <= aeOnionAfter; d++) {
    const fi = aeCurFrame + d;
    if (fi < aeFrames.length) aeGhost(ctx, s, aeFrames[fi], aeOnionOpa * (1 - d * .15), trans ? null : aeOnionColA);
  }
  aeOnionPins.forEach(fr => {
    const fi = aeFrames.indexOf(fr);
    if (fi >= 0 && fi !== aeCurFrame) aeGhost(ctx, s, fr, Math.min(1, aeOnionOpa * 1.6 + .1), trans ? null : aeOnionColP);
  });
}

/**
 * Rebuilds the thumbnail strip at the bottom (one thumb per frame + a '+' button).
 */
function bAeStrip() {
  const strip = document.getElementById('ae-strip');
  if (!strip) return;
  strip.innerHTML = '';
  aeFrameThumbs = [];
  aeFrames.forEach((fr, i) => {
    const th = document.createElement('div');
    th.className = 'frame-thumb' + (i === aeCurFrame ? ' active' : '') + (aeSel.has(i) ? ' sel' : '');
    const cv = document.createElement('canvas');
    cv.width = 40;
    cv.height = 40;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, 40, 40);
    if (fr?.img && fr._im?.complete) ctx.drawImage(fr._im, 0, 0, 40, 40);
    fr?.paths?.forEach(p => dP(ctx, 40, p));
    const nm = document.createElement('div');
    nm.className = 'frame-num';
    nm.textContent = i + 1;
    const pin = document.createElement('div');
    pin.className = 'frame-pin' + (aeOnionPins.has(fr) ? ' on' : '');
    pin.textContent = '\u25CE';
    pin.title = 'Image de référence pour l\'onion skin';
    pin.addEventListener('click', ev => {
      ev.stopPropagation();
      aeTogglePin(i);
    });
    th.append(cv, nm, pin);
    th.addEventListener('click', e => aeStripClick(i, e));
    strip.appendChild(th);
    aeFrameThumbs[i] = cv;
  });
  const add = document.createElement('div');
  add.className = 'add-frame-btn';
  add.textContent = '+';
  add.addEventListener('click', aeAddFrame);
  strip.appendChild(add);
}

/**
 * Redraws the thumbnail of frame i only (cheaper than rebuilding the strip).
 */
function aeUpdateThumb(i) {
  const cv = aeFrameThumbs[i];
  if (!cv) return;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, 40, 40);
  const fr = aeFrames[i];
  if (fr?.img && fr._im?.complete) ctx.drawImage(fr._im, 0, 0, 40, 40);
  fr?.paths?.forEach(p => dP(ctx, 40, p));
}

/**
 * Updates the 'current/total' frame counter.
 */
function aeUpdateInfo() {
  const el = document.getElementById('ae-info');
  if (el) el.textContent = `${aeCurFrame+1}/${aeFrames.length}`;
}

/**
 * Jumps to frame i and refreshes canvas, onion skin, strip and counter.
 */
function aeGoFrame(i, keepSel) {
  aeCurFrame = i;
  if (!keepSel) {
    aeSel = new Set([i]);  // a plain jump selects just that frame (Shift / Cmd-click extend it)
    aeSelAnchor = i;
  }
  rAEFrm();
  dOnion();
  bAeStrip();
  aeUpdateInfo();
  aeRenderPins();
}

/**
 * Appends an empty frame and jumps to it.
 */
function aeAddFrame() {
  aeFrames.push({
    paths: []
  });
  aeGoFrame(aeFrames.length - 1);
}

/** Duplicates the selected frames right after the last of them (Cmd+D); the copies become the selection. */
function aeDupFrame() {
  const idx = aeSelIdx(),
    at = idx[idx.length - 1] + 1,
    copies = idx.map(i => aeCloneFrame(aeFrames[i]));
  aeFrames.splice(at, 0, ...copies);
  aeSelectRange(at, copies.length);
  aeGoFrame(at, true);
  kbToast('Dupliqué : ' + aeNImg(copies.length));
}

/** Deletes the selected frames (Delete); the last remaining frame cannot be deleted. */
function aeDelFrame() {
  const idx = aeSelIdx();
  if (idx.length >= aeFrames.length) {
    kbToast('Il faut garder au moins une image');
    return;
  }
  aeRemoveFrames(idx);
  const at = Math.max(0, Math.min(idx[0] - 1, aeFrames.length - 1));
  aeGoFrame(at);
}

/**
 * Empties the current frame.
 */
function clearAeFrame() {
  aeFrames[aeCurFrame] = {
    paths: []
  };
  rAEFrm();
  aeUpdateThumb(aeCurFrame);
  aeUpdateInfo();
}

/**
 * Removes the last stroke of the current frame.
 */
function undoAe() {
  const fr = aeFrames[aeCurFrame];
  if (fr?.paths?.length > 0) {
    fr.paths.pop();
    rAEFrm();
    aeUpdateThumb(aeCurFrame);
    aeUpdateInfo();
  }
}

/**
 * Play/pause the animation inside the editor (a setInterval at aeFPS; separate from the main loop).
 */
function aeTogglePlay() {
  clearInterval(aePlayInt);
  const btn = document.getElementById('ae-play-btn');
  if (!btn) return;
  // The button's own text doubles as the play state flag.
  const playing = btn.textContent === '⏸';
  if (playing) {
    btn.textContent = '▶';
  } else {
    btn.textContent = '⏸';
    aePlayInt = setInterval(() => {
      aeCurFrame = (aeCurFrame + 1) % aeFrames.length;
      rAEFrm();
      dOnion();
      bAeStrip();
      aeUpdateInfo();
    }, 1000 / aeFPS);
  }
}

/**
 * Downloads the working copy as '<name>.usta.json' (type 'USTa', fps, frames). Re-importable with impUsta().
 */
function aeExport() {
  const u = uaL.find(x => x.id === animEdId);
  if (!u) return;
  const data = JSON.stringify({
    type: 'USTa',
    name: u.name,
    fps: aeFPS,
    frames: aeFrames.map(f => ({
      paths: f.paths,
      img: f.img
    }))
  }, null, 2);
  const a = document.createElement('a');
  a.href = 'data:application/json,' + encodeURIComponent(data);
  a.download = (u.name || 'usta').replace(/\s+/g, '_') + '.usta.json';
  a.click();
}

/**
 * Closes the editor. apply=true writes the working copy back to the USTa (frames, fps) first.
 * Then refreshes the catalogue and the board.
 */
function cAE(apply) {
  clearInterval(aePlayInt);
  if (apply && animEdId) {
    const u = uaL.find(x => x.id === animEdId);
    if (u) {
      u.frames = aeFrames.map(f => ({
        paths: (f.paths || []).map(p => ({
          ...p,
          points: [...p.points]
        })),
        img: f.img
      }));
      u.fps = aeFPS;
      u.playT = 0;
    }
  }
  aePartsRelease();  // floating parts go back to the window (their choice is remembered)
  document.getElementById('anim-ed-ov')?.remove();
  animEdOpen = false;
  animEdCanvas = null;
  animEdCtx = null;
  animEdOnion = null;
  animEdOnionCtx = null;
  bAnim();
  bPTs();
  stageSync();
}

/**
 * Creates a USTa from the text of a '.usta.json' file; shows an alert if it can't be parsed.
 */
function impUsta(json) {
  try {
    const d = JSON.parse(json);
    const id = 'a' + Date.now();
    uaL.push({
      id,
      name: d.name || 'USTa importee',
      frames: (d.frames || [{
        paths: []
      }]).map(f => ({
        paths: f.paths || [],
        img: f.img
      })),
      fps: d.fps || 12,
      playT: 0,
      cvs: []
    });
    bAnim();
  } catch (e) {
    uiAlert('Fichier .usta.json invalide : ' + e.message);
  }
}
// '+ .usta.json' button -> opens the hidden file picker.
document.getElementById('new-usta-imp').addEventListener('click', () => document.getElementById('usta-file-inp').click());
// File chosen -> read as text -> impUsta().
document.getElementById('usta-file-inp').addEventListener('change', function() {
  const f = this.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => impUsta(r.result);
  r.readAsText(f);
  this.value = '';
});
// 'Video / images...' button -> opens the hidden file picker (USTi tab).
document.getElementById('vid-pick-btn').addEventListener('click', () => document.getElementById('vid-file-inp').click());
// Files chosen -> runVidImport().
document.getElementById('vid-file-inp').addEventListener('change', function() {
  if (!this.files.length) return;
  runVidImportMulti([...this.files]);  // v97: several videos / sequences at once
  this.value = '';
});


