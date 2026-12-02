/* ════════════════════════════════════════════════════════════════════════════
 * 🟪 SECTION 18b — CURVE EDITOR — RENDERING
 *
 * bCurveEdDOM (full rebuild) and curveEdRedraw (live update during drags).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * FULL rebuild of the graph + toolbar + side panel into #ce-docked-host (does nothing if the host isn't on screen).
 * Builds the grid (BPM mode: bar / beat / sub-beat lines; time mode: 0.5 / 1 / 2 s), axis labels, markers and the
 * two handles of the active point, then wires everything and restores the previous scroll position.
 * Use after structural changes; use curveEdRedraw() during drags.
 */
function bCurveEdDOM() {
  // Remember the scroll position: the DOM is rebuilt below and the view must not jump.
  const prevScroll = document.getElementById('ce-graph-scroll');
  const prevScrollLeft = prevScroll ? prevScroll.scrollLeft : null,
    prevScrollTop = prevScroll ? prevScroll.scrollTop : null;
  const {
    m,
    mpz,
    cd,
    beatsN,
    keyframes,
    activeK,
    activePt
  } = curveEdGeom();
  ceRecomputeAmp();
  // GW = width of one cycle in px. Capped at 8000: bigger SVGs render with visible corruption in browsers.
  const GW = Math.min(8000, Math.max(300, Math.round(cd * sCurveZoomPxPerSec))),
    GH = ceGH();
  const GWT = GW + CE_PAD_H * 2;
  const {
    left: pathLeft,
    core: pathD,
    right: pathRight
  } = ceBuildPaths(m, mpz, cd, GW, GWT, GH);
  const gy0 = 0,
    gy1 = CE_PAD_TOP + GH;
  const GTOT = CE_PAD_TOP + GH + CE_PAD_BOTTOM;
  // Vertical grid lines + X labels. BPM mode: bar lines (strong), beat lines, then sub-beat lines (faint).
  let gridLines = '';
  const xAxisLabels = [];
  const sub = Math.max(1, Math.round(sBezGridSub));
  if (sBezGridMode === 'bpm') {
    const subSec = (60 / (bpm || 120)) * (4 / sTimeSigDenom),
      barSec = subSec * sTimeSigNum,
      fineSec = subSec / sub;
    const tBefore = (CE_PAD_H / GW) * cd,
      tAfter = tBefore;
    const startGi = Math.floor(-tBefore / fineSec) - 1,
      endGi = Math.ceil((cd + tAfter) / fineSec) + 1;
    for (let gi = startGi; gi <= endGi; gi++) {
      const gt = gi * fineSec,
        gx = CE_PAD_H + (gt / cd) * GW;
      if (gx < -5 || gx > GWT + 5) continue;
      const subIdx = Math.round(gt / subSec);
      const isSub = Math.abs(gt - subIdx * subSec) < fineSec * .4;
      const isBar = isSub && Math.abs(subIdx % sTimeSigNum) < .01;
      const op = isBar ? .4 : (isSub ? .16 : .06);
      gridLines += `<line x1="${gx.toFixed(1)}" y1="${gy0}" x2="${gx.toFixed(1)}" y2="${GTOT}" stroke="rgba(120,180,255,${op})" stroke-width="${isBar?1.3:1}" vector-effect="non-scaling-stroke"/>`;
      if (isBar) xAxisLabels.push({
        x: gx,
        label: String(Math.round(subIdx / sTimeSigNum))
      });
    }
  } else {
    const step = cd > 16 ? 2 : (cd > 4 ? 1 : .5),
      fine = step / sub;
    const tBefore = (CE_PAD_H / GW) * cd,
      tAfter = tBefore;
    for (let gt = -Math.ceil(tBefore / fine) * fine; gt <= cd + tAfter + .001; gt += fine) {
      const gx = CE_PAD_H + (gt / cd) * GW;
      const isMain = Math.abs(gt / step - Math.round(gt / step)) < .001;
      gridLines += `<line x1="${gx.toFixed(1)}" y1="${gy0}" x2="${gx.toFixed(1)}" y2="${GTOT}" stroke="rgba(255,255,255,${isMain?.09:.035})" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
      if (isMain) xAxisLabels.push({
        x: gx,
        label: gt.toFixed(step < 1 ? 1 : 0) + 's'
      });
    }
  }
  gridLines += `<line x1="${CE_PAD_H}" y1="${gy0}" x2="${CE_PAD_H}" y2="${GTOT}" stroke="rgba(122,180,255,.5)" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`;
  gridLines += `<line x1="${CE_PAD_H+GW}" y1="${gy0}" x2="${CE_PAD_H+GW}" y2="${GTOT}" stroke="rgba(122,180,255,.5)" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`;
  // Horizontal grid lines + Y labels (step chosen from the amplitude so labels don't crowd).
  const yAxisLabels = [];
  const amp = ceAmp();
  const yStep = amp > 40 ? 10 : (amp > 16 ? 4 : (amp > 6 ? 2 : (amp > 2.5 ? 1 : .5)));
  const yFine = yStep / sub;
  for (let v = -amp; v <= amp + .001; v += yFine) {
    const yy = CE_PAD_TOP + GH - (v / amp) * GH;
    const isMain = Math.abs(v / yStep - Math.round(v / yStep)) < .001;
    gridLines += `<line x1="0" y1="${yy.toFixed(1)}" x2="${GWT}" y2="${yy.toFixed(1)}" stroke="rgba(255,255,255,${isMain?.08:.03})" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  }
  for (let v = -amp; v <= amp + .001; v += yStep) {
    yAxisLabels.push({
      y: CE_PAD_TOP + GH - (v / amp) * GH,
      label: v.toFixed(yStep < 1 ? 1 : 0)
    });
  }
  // One circle per keyframe: white = active, light blue = selected, grey = other.
  let markers = '';
  for (let i = 0; i < beatsN; i++) {
    const kx = kfPixelX(keyframes[i], cd, GW),
      ky = ceValToY(keyframes[i].value || 0, GH);
    const isSel = sCurveSel.has(i),
      isActive = i === activeK;
    markers += `<circle class="ce-pt" data-pt="${i}" cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" r="${isActive?4.5:(isSel?3.6:2.8)}" fill="${isActive?'#fff':(isSel?'#bcdcff':'rgba(255,255,255,.5)')}" stroke="${isSel?'#7ab4ff':'#0d1117'}" stroke-width="1.3" vector-effect="non-scaling-stroke" style="cursor:pointer"/>`;
  }
  const kfX = kfPixelX(activePt, cd, GW),
    kfY = ceValToY(activePt.value || 0, GH);
  const hin = ceHandlePx(keyframes, activeK, cd, GW, GH, 'in');
  const hout = ceHandlePx(keyframes, activeK, cd, GW, GH, 'out');
  const hix = hin.x,
    hiy = hin.y,
    hox = hout.x,
    hoy = hout.y;
  // The graph only renders when the Motion tab has its host element on screen.
  const ceh = document.getElementById('ce-docked-host');
  if (!ceh) return;
  // Template: toolbar | graph (SVG + axes + Reaper-style scrollbars) | vertical zoom column | side panel.
  // Every stroked SVG element carries vector-effect="non-scaling-stroke" so line thickness stays constant at any zoom.
  ceh.innerHTML = `<div class="curve-editor" id="curve-editor-win">
    <div class="ce-top" id="ce-bar">
      <span class="ce-title">&#9782; Éditeur de courbe — Battement</span>
      <div class="ce-toolbar">
        <label title="Aligner le temps des points sur la grille"><input type="checkbox" id="ce-snap-toggle" ${sCurveSnap?'checked':''}/> Snap grille</label>
        <label><input type="checkbox" id="ce-bpm-toggle" ${sBezGridMode==='bpm'?'checked':''}/> Grille BPM (${bpm||120})</label>
        <span style="color:rgba(255,255,255,.45)" title="Signature rythmique (reglable dans la barre principale)">${sTimeSigNum}/${sTimeSigDenom}</span>
        <label style="gap:4px" title="Sous-divisions de la grille">Subdiv.<input type="number" id="ce-subdiv-num" class="ce-num" style="width:32px" min="1" max="8" step="1" value="${sBezGridSub}"></label>
        <span style="color:rgba(255,255,255,.45)">${beatsN} point${beatsN>1?'s':''}</span>
        <label style="gap:4px" title="Durée du cycle (boucle)">Durée<input type="number" id="ce-cycdur-num" class="ce-num" style="width:44px" min=".5" max="60" step=".1" value="${cd.toFixed(2)}">s</label>
        <div class="ce-zoom-btn" id="ce-zoom-fit" style="width:auto;padding:0 6px">Fit</div>
        <div class="ce-tool-group" style="display:flex;gap:2px">
          <div class="ce-zoom-btn" id="ce-add-peak" title="Ajouter un pic (valeur par défaut, place dans le plus grand intervalle)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1 16c2-9 5-9 7 0s5 9 7 0"/><path d="M19 2v6M16 5h6"/></svg></div>
          <div class="ce-zoom-btn ${sCurveAddArmed?'on':''}" id="ce-add-point" style="${sCurveAddArmed?'background:#7ab4ff;color:#0d1117':''}" title="Cliquer, puis cliquer sur la courbe pour y placer un point"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 19Q8 19 11 11T20 3"/><circle cx="11" cy="12" r="2.5" fill="currentColor" stroke="none"/></svg></div>
          <div class="ce-zoom-btn" id="ce-del-point" title="Supprimer le point actif"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="15" r="4" fill="currentColor" stroke="none"/><path d="M15 6h7"/></svg></div>
          <div class="ce-zoom-btn" id="ce-break-tangent" title="Delier la tangente du point actif"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="15" r="4" fill="currentColor" stroke="none"/><path d="M15 3l7 7M22 3l-7 7"/></svg></div>
          <div class="ce-zoom-btn ${sCurveBoxZoomArmed?'on':''}" id="ce-box-zoom" style="${sCurveBoxZoomArmed?'background:#7ab4ff;color:#0d1117':''}" title="Glisser un rectangle sur le graphe pour zoomer dessus"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="10" rx="1" stroke-dasharray="3 2.5"/><path d="M19 2v6M16 5h6"/></svg></div>
        </div>
      </div>
      <div class="ae-x" id="ce-close">&#10005; Fermer</div>
    </div>
    <div class="ce-body">
      <div class="ce-graph-scroll" id="ce-graph-scroll">
        <div class="ce-grow">
          <div class="ce-yaxis" style="height:${GTOT}px">${yAxisLabels.map(l=>`<span style="top:${l.y.toFixed(1)}px">${l.label}</span>`).join('')}</div>
          <svg width="${GWT}" height="${GTOT}" viewBox="0 0 ${GWT} ${GTOT}" id="ce-svg" style="display:block">
            <rect x="0" y="${CE_PAD_TOP}" width="${GW}" height="${GH}" fill="rgba(255,255,255,.02)"/>
            <rect x="0" y="${gy1}" width="${GW}" height="${GH}" fill="rgba(255,120,120,.025)"/>
            ${gridLines}
            <line x1="0" y1="${gy1}" x2="${GW}" y2="${gy1}" stroke="rgba(255,255,255,.4)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
            <path id="ce-curve-left" d="${pathLeft}" stroke="#7ab4ff" stroke-width="1.5" fill="none" opacity=".25" vector-effect="non-scaling-stroke"/>
            <path id="ce-curve" d="${pathD}" stroke="#7ab4ff" stroke-width="1.5" fill="none" vector-effect="non-scaling-stroke"/>
            <path id="ce-curve-right" d="${pathRight}" stroke="#7ab4ff" stroke-width="1.5" fill="none" opacity=".25" vector-effect="non-scaling-stroke"/>
            ${markers}
            <line id="ce-h1-line" x1="${kfX.toFixed(1)}" y1="${kfY.toFixed(1)}" x2="${hix.toFixed(1)}" y2="${hiy.toFixed(1)}" stroke="rgba(120,180,255,.6)" stroke-width="1" vector-effect="non-scaling-stroke"/>
            <line id="ce-h2-line" x1="${kfX.toFixed(1)}" y1="${kfY.toFixed(1)}" x2="${hox.toFixed(1)}" y2="${hoy.toFixed(1)}" stroke="rgba(255,180,100,.6)" stroke-width="1" vector-effect="non-scaling-stroke"/>
            <circle id="ce-h1" cx="${hix.toFixed(1)}" cy="${hiy.toFixed(1)}" r="4.5" fill="#7ab4ff" stroke="#0d1117" stroke-width="1" vector-effect="non-scaling-stroke" style="cursor:pointer"/>
            <circle id="ce-h2" cx="${hox.toFixed(1)}" cy="${hoy.toFixed(1)}" r="4.5" fill="#ffb464" stroke="#0d1117" stroke-width="1" vector-effect="non-scaling-stroke" style="cursor:pointer"/>
            <rect id="ce-boxzoom-rect" x="0" y="0" width="0" height="0" fill="rgba(122,180,255,.15)" stroke="#7ab4ff" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" style="display:none;pointer-events:none"/>
          </svg>
        </div>
        <div class="ce-xrow">
          <div class="ce-corner"></div>
          <div class="ce-xaxis" style="width:${GWT}px">${xAxisLabels.map(l=>`<span style="left:${l.x.toFixed(1)}px">${l.label}</span>`).join('')}</div>
        </div>
        <div class="ce-hscroll-row" id="ce-hscroll-row">
          <div class="ce-hscroll-track" id="ce-hscroll-track">
            <div class="ce-hscroll-thumb" id="ce-hscroll-thumb">
              <div class="ce-hscroll-handle ce-hscroll-handle-l" id="ce-hscroll-l"></div>
              <div class="ce-hscroll-handle ce-hscroll-handle-r" id="ce-hscroll-r"></div>
            </div>
          </div>
          <div class="ce-scroll-btns">
            <div class="ce-scroll-btn" id="ce-hzoom-in" title="Zoom avant">+</div>
            <div class="ce-scroll-btn" id="ce-hzoom-out" title="Zoom arrière">&#8722;</div>
            <div class="ce-scroll-btn" id="ce-hpan-left" title="Déplacer à gauche">&#9664;</div>
            <div class="ce-scroll-btn" id="ce-hpan-right" title="Déplacer à droite">&#9654;</div>
          </div>
        </div>
      </div>
      <div class="ce-vscroll-col" id="ce-vscroll-col">
        <div class="ce-vscroll-track" id="ce-vscroll-track" title="Zoom vertical (valeur)">
          <div class="ce-vscroll-thumb" id="ce-vscroll-thumb">
            <div class="ce-vscroll-handle ce-vscroll-handle-t" id="ce-vscroll-t"></div>
            <div class="ce-vscroll-handle ce-vscroll-handle-b" id="ce-vscroll-b"></div>
          </div>
        </div>
        <div class="ce-scroll-btns-v">
          <div class="ce-scroll-btn" id="ce-vzoom-in" title="Zoom avant">+</div>
          <div class="ce-scroll-btn" id="ce-vzoom-out" title="Zoom arrière">&#8722;</div>
          <div class="ce-scroll-btn" id="ce-vpan-up" title="Déplacer vers le haut">&#9650;</div>
          <div class="ce-scroll-btn" id="ce-vpan-down" title="Déplacer vers le bas">&#9660;</div>
        </div>
      </div>
      <div class="ce-side" id="ce-side">
        ${ceSidePanelHtml(activeK,beatsN,activePt,keyframes,cd)}
      </div>
    </div>
  </div>`;
  wireCurveEd();
  if (prevScrollLeft != null) {
    const newScroll = document.getElementById('ce-graph-scroll');
    if (newScroll) {
      newScroll.scrollLeft = prevScrollLeft;
      newScroll.scrollTop = prevScrollTop;
    }
  }
}

/**
 * LIGHT update: only rewrites SVG attributes (curve paths, point markers, handles) and the side-panel numbers
 * (skipping a field the user is typing in). Used while dragging so the pointer capture isn't lost.
 */
function curveEdRedraw() {
  const svg = document.getElementById('ce-svg');
  if (!svg) return;
  const {
    m,
    mpz,
    cd,
    beatsN,
    keyframes,
    activeK,
    activePt
  } = curveEdGeom();
  const GWT = +svg.getAttribute('width'),
    GW = GWT - CE_PAD_H * 2,
    GH = ceGH();
  const {
    left: pathLeft,
    core: pathD,
    right: pathRight
  } = ceBuildPaths(m, mpz, cd, GW, GWT, GH);
  document.getElementById('ce-curve')?.setAttribute('d', pathD);
  document.getElementById('ce-curve-left')?.setAttribute('d', pathLeft);
  document.getElementById('ce-curve-right')?.setAttribute('d', pathRight);
  document.querySelectorAll('.ce-pt').forEach(el => {
    const i = +el.dataset.pt,
      kx = kfPixelX(keyframes[i], cd, GW),
      ky = ceValToY(keyframes[i].value || 0, GH);
    el.setAttribute('cx', kx);
    el.setAttribute('cy', ky);
    const isSel = sCurveSel.has(i),
      isActive = i === activeK;
    el.setAttribute('r', isActive ? 4.5 : (isSel ? 3.6 : 2.8));
    el.setAttribute('fill', isActive ? '#fff' : (isSel ? '#bcdcff' : 'rgba(255,255,255,.5)'));
    el.setAttribute('stroke', isSel ? '#7ab4ff' : '#0d1117');
  });
  const kfX = kfPixelX(activePt, cd, GW),
    kfY = ceValToY(activePt.value || 0, GH);
  const hin = ceHandlePx(keyframes, activeK, cd, GW, GH, 'in');
  const hout = ceHandlePx(keyframes, activeK, cd, GW, GH, 'out');
  const hix = hin.x,
    hiy = hin.y,
    hox = hout.x,
    hoy = hout.y;
  const h1 = document.getElementById('ce-h1'),
    h2 = document.getElementById('ce-h2'),
    l1 = document.getElementById('ce-h1-line'),
    l2 = document.getElementById('ce-h2-line');
  if (h1) {
    h1.setAttribute('cx', hix);
    h1.setAttribute('cy', hiy);
  }
  if (h2) {
    h2.setAttribute('cx', hox);
    h2.setAttribute('cy', hoy);
  }
  if (l1) {
    l1.setAttribute('x1', kfX);
    l1.setAttribute('y1', kfY);
    l1.setAttribute('x2', hix);
    l1.setAttribute('y2', hiy);
  }
  if (l2) {
    l2.setAttribute('x1', kfX);
    l2.setAttribute('y1', kfY);
    l2.setAttribute('x2', hox);
    l2.setAttribute('y2', hoy);
  }
  const {
    prevKf,
    nextKf
  } = kfNeighbors(keyframes, activeK);
  const val = activePt.value || 0,
    dIn = val - (prevKf.value || 0),
    dOut = (nextKf.value || 0) - val;
  const ampNum = document.getElementById('ce-amp-num');
  if (ampNum && document.activeElement !== ampNum) {
    ampNum.value = val.toFixed(2);
    scrubRefresh(ampNum);
  }
  const posxNum = document.getElementById('ce-posx-num');
  if (posxNum && document.activeElement !== posxNum) {
    posxNum.value = activePt.t.toFixed(2);
    scrubRefresh(posxNum);
  }
  const inX = document.getElementById('ce-in-x'),
    inY = document.getElementById('ce-in-y');
  if (inX && document.activeElement !== inX) {
    inX.value = activePt.easeIn.x.toFixed(2);
    scrubRefresh(inX);
  }
  if (inY && document.activeElement !== inY) {
    inY.value = ceNormToVal(activePt.easeIn.y, dIn).toFixed(2);
    scrubRefresh(inY);
  }
  const outX = document.getElementById('ce-out-x'),
    outY = document.getElementById('ce-out-y');
  if (outX && document.activeElement !== outX) {
    outX.value = activePt.easeOut.x.toFixed(2);
    scrubRefresh(outX);
  }
  if (outY && document.activeElement !== outY) {
    outY.value = ceNormToVal(activePt.easeOut.y, dOut).toFixed(2);
    scrubRefresh(outY);
  }
}

/**
 * Scrolls the graph so the active keyframe is in the middle of the view.
 */
function ceCenterOnActive() {
  const scroll = document.getElementById('ce-graph-scroll'),
    svg = document.getElementById('ce-svg');
  if (!scroll || !svg) return;
  const {
    cd,
    activePt
  } = curveEdGeom();
  const GWT = +svg.getAttribute('width'),
    GW = GWT - CE_PAD_H * 2,
    GH = ceGH();
  const px = kfPixelX(activePt, cd, GW),
    py = ceValToY(activePt.value || 0, GH);
  scroll.scrollLeft = Math.max(0, px - scroll.clientWidth / 2);
  scroll.scrollTop = Math.max(0, py - scroll.clientHeight / 2);
}


