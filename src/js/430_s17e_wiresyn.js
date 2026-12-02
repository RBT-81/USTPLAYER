/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17e — wireSyn() — PANEL EVENT HANDLERS
 *
 * Attaches every handler of the editor panel. Because bSyn() recreates the DOM, wireSyn() runs again
 * after every rebuild (the old elements and their listeners are gone).
 *
 * TWO UPDATE STYLES — pick the right one when adding a control:
 *   1. value-only change (a slider):   write into sSt, update the number label, return. NO rebuild,
 *                                      so the drag stays smooth (a rebuild would drop pointer capture).
 *   2. structural change (a choice):   write into sSt, then call bSyn() to re-render the panel.
 * The live preview needs no explicit refresh: the main loop redraws it from sSt every frame.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Attaches all event handlers of the editor panel (see the section banner for the two update styles).
 * @param pW       panel width in px      @param physSize  preview canvas bitmap size (px)
 * @param cssSize  preview canvas on-screen size (px)
 */
function wireSyn(pW, physSize, cssSize) {
  // Current preview sizes read from the DOM (the user may have resized the preview since the last rebuild).
  function wkDims() {
    const cv = document.getElementById('syn-cv'),
      wrap = document.getElementById('wk-wrap');
    // v43: the viewport (wrap) is full width now; the WORLD canvas keeps its own square CSS size.
    return {
      physSize: cv ? cv.width : physSize,
      cssSize: cv ? (parseFloat(cv.style.width) || cssSize) : cssSize
    };
  }
  document.getElementById('syn-close').addEventListener('click', () => cSyn(false));
  document.getElementById('syn-cancel').addEventListener('click', () => cSyn(false));
  document.getElementById('syn-apply').addEventListener('click', () => cSyn(true));
  document.getElementById('syn-max').addEventListener('click', function() {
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
      const sp = document.getElementById('syn-panel'),
        r = sp.getBoundingClientRect(),
        br = bEl.getBoundingClientRect();
      sPanelPrevGeom = {
        w: r.width,
        h: r.height,
        x: r.left - br.left,
        y: r.top - br.top
      };
      sPanelMax = true;
    }
    bSyn();
    stageSync('syn');
  });
  document.getElementById('syn-name-inp').addEventListener('input', function() {
    sSt.name = this.value;
    document.getElementById('syn-ttl').textContent = this.value;
    stageTabsRender();
  });
  document.getElementById('syn-color-inp').addEventListener('input', function() {
    sSt.color = this.value;
    document.getElementById('syn-color-sw').style.background = this.value;
    const dot = document.querySelector('#syn-panel .syn-bar-dot');
    if (dot) dot.style.background = this.value;
  });
  document.getElementById('syn-color-reset').addEventListener('click', () => {
    sSt.color = '#ffffff';
    document.getElementById('syn-color-inp').value = '#ffffff';
    document.getElementById('syn-color-sw').style.background = '#ffffff';
    const dot = document.querySelector('#syn-panel .syn-bar-dot');
    if (dot) dot.style.background = '#ffffff';
  });
  // Shape selector: choose which shape the tabs edit (structural -> rebuild).
  synAll('[data-stab]').forEach(btn => btn.addEventListener('click', function() {
    sSelShapeIdx = +this.dataset.stab;
    bSyn();
  }));
  // Solo / Mute toggles. stopPropagation so clicking them doesn't also select the shape.
  synAll('[data-smtoggle]').forEach(btn => btn.addEventListener('click', function(e) {
    e.stopPropagation();
    const idx = +this.dataset.smidx,
      k = this.dataset.smtoggle,
      s = sSt.shapes[idx];
    if (!s) return;
    s[k] = !s[k];
    bSyn();
  }));
  // Add / delete a shape (delete only exists when there are 2+).
  const addBtn = document.getElementById('shape-add');
  if (addBtn) addBtn.addEventListener('click', () => {
    sSt.shapes.push(shDefault());
    sSelShapeIdx = sSt.shapes.length - 1;
    bSyn();
  });
  const delBtn = document.getElementById('shape-del');
  if (delBtn) delBtn.addEventListener('click', () => {
    sSt.shapes.splice(sSelShapeIdx, 1);
    sSelShapeIdx = Math.max(0, sSelShapeIdx - 1);
    bSyn();
  });
  const typeSel = document.getElementById('shape-type-sel');
  if (typeSel) typeSel.addEventListener('change', function() {
    const k = this.value;
    const s = sSt.shapes[sSelShapeIdx];
    s.shapeType = k;
    if (k === 'polygone' && !s.sides) s.sides = 5;
    bSyn();
  });
  const dashSel = document.getElementById('stroke-dash-sel');
  if (dashSel) dashSel.addEventListener('change', function() {
    const s = sSt.shapes[sSelShapeIdx];
    if (!s.strokeFx) s.strokeFx = {};
    s.strokeFx.dashType = this.value;
    bSyn();
  });
  // From here: one handler per control of the Forme tab. Pattern: find the shape, write the value, update its label.
  synAll('[data-sdashk]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.sdashk,
      s = sSt.shapes[sSelShapeIdx];
    if (!s.strokeFx) s.strokeFx = {};
    s.strokeFx[k] = +this.value;
    const el = synOne('[data-sdashv="' + k + '"]');
    if (el) el.textContent = this.value;
  }));
  // Accordion headers. NOTE: no element carries data-collapse any more (the curve header uses its own handler
  // below), so this handler is currently dead code kept for future accordion sections.
  synAll('[data-collapse]').forEach(el => el.addEventListener('click', function() {
    const k = this.dataset.collapse;
    sCollapsed[k] = !sCollapsed[k];
    bSyn();
  }));
  // Tab bar: switch tab (rebuild).
  synAll('[data-syntab]').forEach(el => el.addEventListener('click', function() {
    sSynTab = this.dataset.syntab;
    bSyn();
  }));
  // 'Courbe' header: expands / collapses the curve graph (oCurveEd / cCurveEd).
  const ceToggleHeader = document.getElementById('ce-toggle-header');
  if (ceToggleHeader) ceToggleHeader.addEventListener('click', () => {
    if (sCollapsed.courbe) oCurveEd();
    else cCurveEd();
  });
  synAll('[data-bptsel]').forEach(el => el.addEventListener('click', function() {
    sSelBeatIdx = +this.dataset.bptsel;
    bSyn();
  }));
  // Curve point sliders (value / ease in / ease out) of the SELECTED keyframe (sSelBeatIdx).
  // Ease In is mirrored to Ease Out while the point is 'linked'. If keyframes were missing they would be created
  // here with the default .35 peak, but motionEditorHtml always seeds them first, so that can't happen in practice.
  synAll('[data-bpk]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.bpk,
      v = +this.value;
    const tgt = ceCurTarget();
    const bpCyc = {
        ...cycleDefault(),
        ...(sSt.cycle || {})
      },
      bpCd = cycDurSec(bpCyc);
    if (!tgt.motionParams.keyframes || !tgt.motionParams.keyframes.length) tgt.motionParams.keyframes = ensureKeyframes(tgt.motionParams, bpCd);
    const pt = tgt.motionParams.keyframes[sSelBeatIdx];
    if (!pt) return;
    if (k === 'value') pt.value = v;
    else if (k === 'easeInX') {
      pt.easeIn.x = v;
      if (pt.linked) pt.easeOut.x = v;
    } else if (k === 'easeOutX') pt.easeOut.x = v;
    const el = synOne('[data-bpv="' + k + '"]');
    if (el) el.textContent = v.toFixed(2);
    if (sCurveEdOpen) curveEdRedraw();
  }));
  const bpLinkBtn = document.getElementById('bp-link');
  if (bpLinkBtn) bpLinkBtn.addEventListener('click', function() {
    const tgt = ceCurTarget();
    const bpCyc = {
        ...cycleDefault(),
        ...(sSt.cycle || {})
      },
      bpCd = cycDurSec(bpCyc);
    if (!tgt.motionParams.keyframes || !tgt.motionParams.keyframes.length) tgt.motionParams.keyframes = ensureKeyframes(tgt.motionParams, bpCd);
    const pt = tgt.motionParams.keyframes[sSelBeatIdx];
    if (!pt) return;
    pt.linked = !pt.linked;
    if (pt.linked) pt.easeOut.x = pt.easeIn.x;
    bSyn();
  });
  const cycModeSel = document.getElementById('cycle-mode-sel');
  if (cycModeSel) cycModeSel.addEventListener('change', function() {
    if (!sSt.cycle) sSt.cycle = cycleDefault();
    sSt.cycle.mode = this.value;
    bSyn();
  });
  // Changing the unit CONVERTS the number so the real duration stays the same (4 s <-> 8 beats at 120 BPM).
  const cycUnitSel = document.getElementById('cycle-unit-sel');
  if (cycUnitSel) cycUnitSel.addEventListener('change', function() {
    if (!sSt.cycle) sSt.cycle = cycleDefault();
    const oldSec = cycDurSec(sSt.cycle);
    sSt.cycle.unit = this.value;
    sSt.cycle.duration = this.value === 'beats' ? Math.max(1, Math.round(Clock.secToBeats(oldSec))) : +oldSec.toFixed(1);
    bSyn();
  });
  synAll('[data-ck]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.ck;
    if (!sSt.cycle) sSt.cycle = cycleDefault();
    sSt.cycle[k] = +this.value;
    const el = synOne('[data-cv="' + k + '"]');
    if (el) el.textContent = sSt.cycle.unit === 'beats' ? Math.round(+this.value) : (+this.value).toFixed(1);
    if (k === 'duration') {
      const cycDurUi = cycDurSec(sSt.cycle);
      const scrubSl2 = document.getElementById('syn-scrub-sl');
      if (scrubSl2) {
        scrubSl2.max = cycDurUi;
        scrubSl2.step = cycDurUi / 500;
        if (+scrubSl2.value > cycDurUi) scrubSl2.value = cycDurUi;
        const val = synOne('[data-scrubv]');
        if (val) val.textContent = (+scrubSl2.value).toFixed(2) + 's/' + cycDurUi.toFixed(1) + 's';
      }
      if (sCurveEdOpen) curveEdRedraw();
    }
  }));
  const entTypeSel = document.getElementById('entrance-type-sel');
  if (entTypeSel) entTypeSel.addEventListener('change', function() {
    const s = sSt.shapes[sSelShapeIdx];
    if (!s.entrance) s.entrance = {
      delay: 1,
      type: 'opacity',
      duration: .5
    };
    s.entrance.type = this.value;
  });
  synAll('[data-entk]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.entk,
      s = sSt.shapes[sSelShapeIdx];
    if (!s.entrance) s.entrance = {
      delay: 1,
      type: 'opacity',
      duration: .5
    };
    s.entrance[k] = +this.value;
    const el = synOne('[data-entv="' + k + '"]');
    if (el) el.textContent = (+this.value).toFixed(1);
  }));
  synAll('[data-ssides]').forEach(sl => sl.addEventListener('input', function() {
    sSt.shapes[sSelShapeIdx].sides = +this.value;
    const el = synOne('[data-ssidesv]');
    if (el) el.textContent = this.value;
  }));

  // Width/height link: while linkWH is on, changing one dimension copies it to the other (slider + label too).
  function syncLinkedDim(s, srcKey, dstKey, dstInpSel, dstValSel) {
    if (!s.linkWH) return;
    s[dstKey] = s[srcKey];
    const dstInp = synOne(dstInpSel);
    if (dstInp) {
      const min = parseFloat(dstInp.min),
        max = parseFloat(dstInp.max);
      if (!isNaN(max) && s[dstKey] > max) dstInp.max = s[dstKey];
      if (!isNaN(min) && s[dstKey] < min) dstInp.min = s[dstKey];
      dstInp.value = s[dstKey];
    }
    const dstVal = synOne(dstValSel);
    if (dstVal) dstVal.textContent = (+s[dstKey]).toFixed(2);
  }
  synAll('[data-sw]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.w = +this.value;
    const el = synOne('[data-swv]');
    if (el) el.textContent = (+this.value).toFixed(2);
    syncLinkedDim(s, 'w', 'h', '[data-shh]', '[data-shhv]');
  }));
  synAll('[data-shh]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.h = +this.value;
    const el = synOne('[data-shhv]');
    if (el) el.textContent = (+this.value).toFixed(2);
    syncLinkedDim(s, 'h', 'w', '[data-sw]', '[data-swv]');
  }));
  // Preview size slider: resizes canvas + wrapper IN PLACE (no rebuild) and resets zoom/pan.
  const prevSizeSl = document.getElementById('syn-preview-size-sl');
  if (prevSizeSl) prevSizeSl.addEventListener('input', function() {
    sPreviewSize = +this.value;
    const cv = document.getElementById('syn-cv'),
      wrap = document.getElementById('wk-wrap');
    if (cv) {
      const dpr = Math.min(2, window.devicePixelRatio || 1),
        newPhys = Math.round(sPreviewSize * dpr);
      cv.style.width = sPreviewSize + 'px';
      cv.style.height = sPreviewSize + 'px';
      cv.width = newPhys;
      cv.height = newPhys;
      if (wrap) wrap.style.height = sPreviewSize + 'px';  // v43: the viewport is full width; the slider sets its height
      sPCV = cv;
      sWkAuto = true;
      wkFitView();
      wkRedrawCanvas(newPhys);
      wkUpdateOverlay(newPhys, sPreviewSize);
    }
    const val = synOne('[data-preview-sizev]');
    if (val) val.textContent = sPreviewSize;
  });
  const whLink = document.getElementById('wh-link');
  if (whLink) whLink.addEventListener('click', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.linkWH = !s.linkWH;
    if (s.linkWH) s.h = s.w;
    bSyn();
  });
  const texSel = document.getElementById('fill-texture-sel');
  if (texSel) texSel.addEventListener('change', function() {
    const s = sSt.shapes[sSelShapeIdx];
    if (!s.fillFx) s.fillFx = {};
    s.fillFx.texture = this.value;
    bSyn();
  });
  const ctypeSel = document.getElementById('crayon-type-sel');
  if (ctypeSel) ctypeSel.addEventListener('change', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.fillFx.crayonType = this.value;
  });
  synAll('[data-sstrk]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    if (!s.strokeFx) s.strokeFx = {};
    s.strokeFx.turb = +this.value;
    const el = synOne('[data-sstrkv]');
    if (el) el.textContent = this.value;
  }));
  synAll('[data-sturbspeed]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    if (!s.strokeFx) s.strokeFx = {};
    s.strokeFx.turbSpeed = +this.value;
    const el = synOne('[data-sturbspeedv]');
    if (el) el.textContent = (+this.value).toFixed(1);
  }));
  synAll('[data-swidth]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    if (!s.strokeFx) s.strokeFx = {};
    s.strokeFx.width = +this.value;
    const el = synOne('[data-swidthv]');
    if (el) el.textContent = (+this.value).toFixed(3);
  }));
  synAll('[data-sfillk]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.sfillk,
      s = sSt.shapes[sSelShapeIdx];
    if (!s.fillFx) s.fillFx = {};
    s.fillFx[k] = +this.value;
    const el = synOne('[data-sfillv="' + k + '"]');
    if (el) el.textContent = this.value;
  }));

  // Moves the anchor-pad dot and updates its X/Y labels. Anchor is a fraction of the canvas; the pad spans +/-0.4.
  function updAnchorUI(sh2) {
    const dot = document.getElementById('anchor-dot'),
      xv = document.getElementById('anchor-xv'),
      yv = document.getElementById('anchor-yv');
    if (dot) {
      dot.style.left = (50 + (sh2.anchor.x / .4) * 50) + '%';
      dot.style.top = (50 + (sh2.anchor.y / .4) * 50) + '%';
    }
    if (xv) xv.textContent = sh2.anchor.x.toFixed(2);
    if (yv) yv.textContent = sh2.anchor.y.toFixed(2);
  }
  // Forme tab 'Position' pad: press/drag the dot to set the shape's anchor.
  const aPad = document.getElementById('anchor-pad');
  if (aPad) aPad.addEventListener('pointerdown', function(e) {
    e.preventDefault();

    function setFromEvent(ev) {
      const r = aPad.getBoundingClientRect(),
        nx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)),
        ny = Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      const s = sSt.shapes[sSelShapeIdx];
      if (!s.anchor) s.anchor = {
        x: 0,
        y: 0
      };
      s.anchor.x = (nx - .5) * .8;
      s.anchor.y = (ny - .5) * .8;
      updAnchorUI(s);
    }
    setFromEvent(e);

    function mv(ev) {
      setFromEvent(ev);
    }

    function up() {
      document.removeEventListener('pointermove', mv);
      document.removeEventListener('pointerup', up);
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  });
  const aReset = document.getElementById('anchor-reset');
  if (aReset) aReset.addEventListener('click', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.anchor = {
      x: 0,
      y: 0
    };
    updAnchorUI(s);
  });
  // Play / Pause of the preview. Pausing freezes the time at gT and makes the selection overlay appear.
  const playBtn = document.getElementById('syn-play');
  if (playBtn) playBtn.addEventListener('click', function() {
    if (sPreviewPaused) {
      sPreviewPaused = false;
    } else {
      sPreviewPaused = true;
      sPreviewFrozenT = gT;
    }
    this.innerHTML = sPreviewPaused ? '&#9654;' : '&#10074;&#10074;';
    this.title = sPreviewPaused ? 'Lecture' : 'Pause';
    const {
      physSize: ps,
      cssSize: cs
    } = wkDims();
    wkUpdateOverlay(ps, cs);
  });
  // Time scrubber: using it pauses the preview and shows that exact moment of the cycle.
  const scrubSl = document.getElementById('syn-scrub-sl');
  if (scrubSl) {
    scrubSl.addEventListener('pointerdown', function() {
      sScrubDragging = true;

      function up() {
        sScrubDragging = false;
        document.removeEventListener('pointerup', up);
      }
      document.addEventListener('pointerup', up);
    });
    scrubSl.addEventListener('input', function() {
      sPreviewPaused = true;
      sPreviewFrozenT = +this.value;
      const pb = document.getElementById('syn-play');
      if (pb) {
        pb.innerHTML = '&#9654;';
        pb.title = 'Lecture';
      }
      const {
        physSize: ps,
        cssSize: cs
      } = wkDims();
      wkRedrawCanvas(ps);
      wkUpdateOverlay(ps, cs);
      const cycDurUi = cycDurSec({
        ...cycleDefault(),
        ...(sSt.cycle || {})
      });
      const val = synOne('[data-scrubv]');
      if (val) val.textContent = (+this.value).toFixed(2) + 's/' + cycDurUi.toFixed(1) + 's';
    });
  }
  // WORKSPACE interactions (see section 17c): press = select/move a shape or pan; right-click = add; wheel = zoom.
  const wkWrap = document.getElementById('wk-wrap');
  if (wkWrap) wkWrap.addEventListener('pointerdown', function(e) {
    if (e.button !== 0 || !sSt.shapes.length) return;
    const {
      physSize: ps,
      cssSize: cs
    } = wkDims();
    const r = wkWrap.getBoundingClientRect(),
      wx0 = e.clientX - r.left,
      wy0 = e.clientY - r.top;
    if (!sPreviewPaused) {
      sPreviewPaused = true;
      sPreviewFrozenT = gT;
      const pb = document.getElementById('syn-play');
      if (pb) {
        pb.innerHTML = '&#9654;';
        pb.title = 'Lecture';
      }
    }
    // The first press pauses the preview (shapes hold still), then hit-test:
    // hit -> select that shape and drag its anchor;  miss -> pan the view.
    const hitIdx = wkHitTest(wx0, wy0, ps, cs);
    e.preventDefault();
    if (hitIdx >= 0) {
      if (hitIdx !== sSelShapeIdx) {
        sSelShapeIdx = hitIdx;
        bSyn();
      }
      const s = sSt.shapes[hitIdx];
      if (!s.anchor) s.anchor = {
        x: 0,
        y: 0
      };
      const x0 = s.anchor.x,
        y0 = s.anchor.y,
        startX = e.clientX,
        startY = e.clientY;
      let moved = false;

      function mv(ev) {
        const dx = (ev.clientX - startX),
          dy = (ev.clientY - startY);
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
        // Screen px -> anchor fraction: divide by the on-screen size of the canvas (cssSize x zoom).
        s.anchor.x = x0 + dx / (cs * sWkZoom);
        s.anchor.y = y0 + dy / (cs * sWkZoom);
        updAnchorUI(s);
        const {
          physSize: ps2,
          cssSize: cs2
        } = wkDims();
        wkRedrawCanvas(ps2);
        wkUpdateOverlay(ps2, cs2);
      }

      function up() {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
        // After a drag, rebuild once so the Forme tab (anchor pad, labels) shows the new position.
        if (moved) bSyn();
      }
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
    } else {
      const startX = e.clientX,
        startY = e.clientY,
        startPanX = sWkPanX,
        startPanY = sWkPanY;

      function mv(ev) {
        sWkAuto = false;
        sWkPanX = startPanX + (ev.clientX - startX);
        sWkPanY = startPanY + (ev.clientY - startY);
        applyWkTransform();
        const {
          physSize: ps2,
          cssSize: cs2
        } = wkDims();
        wkUpdateOverlay(ps2, cs2);
      }

      function up() {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
      }
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
    }
  });
  // Right-click on the workspace: context menu to add a shape of any type (max 3 shapes).
  if (wkWrap) wkWrap.addEventListener('contextmenu', function(e) {
    e.preventDefault();
    if (sSt.shapes.length >= 3) return;
    sCtxMenu(e.clientX, e.clientY, SHAPE_TYPES.map(st => ({
      label: 'Ajouter ' + st.label,
      action: () => {
        if (sSt.shapes.length >= 3) return;
        const ns = shDefault();
        ns.shapeType = st.id;
        sSt.shapes.push(ns);
        sSelShapeIdx = sSt.shapes.length - 1;
        bSyn();
      }
    })));
  });
  // Wheel zoom anchored at the cursor: the point under the mouse (worldX/Y) stays under the mouse (zoom 0.2x .. 6x).
  if (wkWrap) wkWrap.addEventListener('wheel', function(e) {
    e.preventDefault();
    const {
      cssSize: cs
    } = wkDims();
    const r = wkWrap.getBoundingClientRect(),
      mx = e.clientX - r.left,
      my = e.clientY - r.top;
    sWkAuto = false;
    const worldX = (mx - sWkPanX) / sWkZoom,
      worldY = (my - sWkPanY) / sWkZoom;
    const factor = e.deltaY > 0 ? 1 / 1.1 : 1.1;
    const nz = Math.max(.05, Math.min(6, sWkZoom * factor));
    sWkPanX = mx - worldX * nz;
    sWkPanY = my - worldY * nz;
    sWkZoom = nz;
    applyWkTransform();
    const {
      physSize: ps2,
      cssSize: cs2
    } = wkDims();
    wkUpdateOverlay(ps2, cs2);
  }, {
    passive: false
  });

  // + / - buttons: same maths as the wheel, but around the centre of the preview.
  function wkStepZoom(factor) {
    const {
      cssSize: cs
    } = wkDims();
    // v43: the viewport is full width, so the centre is the viewport's, not the canvas'.
    const wrapEl = document.getElementById('wk-wrap'),
      cx = (wrapEl ? wrapEl.clientWidth : cs) / 2,
      cy = (wrapEl ? wrapEl.clientHeight : cs) / 2;
    sWkAuto = false;
    const worldX = (cx - sWkPanX) / sWkZoom,
      worldY = (cy - sWkPanY) / sWkZoom;
    const nz = Math.max(.05, Math.min(6, sWkZoom * factor));
    sWkPanX = cx - worldX * nz;
    sWkPanY = cy - worldY * nz;
    sWkZoom = nz;
    applyWkTransform();
    const {
      physSize: ps2,
      cssSize: cs2
    } = wkDims();
    wkUpdateOverlay(ps2, cs2);
  }
  const wkZoomIn = document.getElementById('wk-zoom-in');
  if (wkZoomIn) wkZoomIn.addEventListener('click', () => wkStepZoom(1.25));
  const wkZoomOut = document.getElementById('wk-zoom-out');
  if (wkZoomOut) wkZoomOut.addEventListener('click', () => wkStepZoom(1 / 1.25));
  const wkZoomFit = document.getElementById('wk-zoom-fit');
  if (wkZoomFit) wkZoomFit.addEventListener('click', () => {
    sWkAuto = true;
    wkFitView();
    const {
      physSize: ps2,
      cssSize: cs2
    } = wkDims();
    wkUpdateOverlay(ps2, cs2);
  });

  // Which object a motion control edits: the shape index in data-ceshape. The `sSt` fallback is legacy from when
  // motion was instance-level; every control is now rendered with a shape index.
  function motionTargetFor(el) {
    const v = el.dataset.ceshape;
    return (v === undefined || v === '') ? sSt : sSt.shapes[+v];
  }
  // Picking a motion RESETS its parameters (motionParams = {}) and rebuilds the panel.
  synAll('[data-motion]').forEach(btn => btn.addEventListener('click', function() {
    const tgt = motionTargetFor(this);
    tgt.motionId = this.dataset.motion;
    tgt.motionParams = {};
    bSyn();
  }));
  synAll('[data-mk]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.mk,
      tgt = motionTargetFor(this);
    tgt.motionParams[k] = +this.value;
    const el = synOne('[data-mv="' + k + '"]');
    if (el) el.textContent = (+this.value).toFixed(2);
    if (sCurveEdOpen) curveEdRedraw();
  }));
  synAll('[data-hmode]').forEach(btn => btn.addEventListener('click', function() {
    sSt.hierarchy.mode = this.dataset.hmode;
    bSyn();
  }));
  synAll('[data-hk]').forEach(sl => sl.addEventListener('input', function() {
    const k = this.dataset.hk;
    sSt.hierarchy[k] = +this.value;
    const el = synOne('[data-hv="' + k + '"]');
    if (el) el.textContent = (+this.value).toFixed(2);
  }));
  const followDirBtn = document.getElementById('follow-dir-btn');
  if (followDirBtn) followDirBtn.addEventListener('click', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.followDir = !s.followDir;
    bSyn();
  });
  synAll('[data-sscale]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.scale = +this.value;
    const el = synOne('[data-sscalev]');
    if (el) el.textContent = (+this.value).toFixed(2);
  }));
  synAll('[data-srot]').forEach(sl => sl.addEventListener('input', function() {
    const s = sSt.shapes[sSelShapeIdx];
    s.rotation = +this.value;
    const el = synOne('[data-srotv]');
    if (el) el.textContent = this.value;
  }));
  // PARENTING SCAFFOLDING handlers: just store parentIdx / followDelay / followReactivity (no rendering effect yet).
  synAll('[data-parentsel]').forEach(sel => sel.addEventListener('change', function() {
    const idx = +this.dataset.parentsel,
      s = sSt.shapes[idx];
    if (!s) return;
    s.parentIdx = this.value === '' ? null : +this.value;
  }));
  synAll('[data-followk]').forEach(inp => inp.addEventListener('change', function() {
    const idx = +this.dataset.followidx,
      k = this.dataset.followk,
      s = sSt.shapes[idx];
    if (!s) return;
    s[k] = +this.value;
  }));
  // Title bar = drag handle of the window (the move itself is in synMouseMove); the corner handle below resizes it.
  const bar = document.getElementById('syn-bar');
  bar.addEventListener('pointerdown', function(e) {
    if (sPanelMax) return;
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
      startY = e.clientY,
      startW = r.width,
      startH = r.height;

    function mv(ev) {
      const br = bEl.getBoundingClientRect();
      const nw = Math.max(280, Math.min(br.width - 16, startW + (ev.clientX - startX)));
      const nh = Math.max(220, Math.min(br.height - 16, startH + (ev.clientY - startY)));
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
      sPanelMax = false;
      bSyn();
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  });
}

