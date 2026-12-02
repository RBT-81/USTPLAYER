/* ════════════════════════════════════════════════════════════════════════════
 * 🟪 SECTION 18c — CURVE EDITOR — INTERACTIONS
 *
 * Everything you can do in the graph:
 *   drag a point          : moves its time (x) and value (y), clamped between its neighbours; Shift+click multi-selects
 *   drag an ease handle   : in (blue) / out (orange); Alt+drag breaks the tangent link first
 *   toolbar               : Pic (add a peak), 'Point sur courbe' (click to insert a keyframe ON the curve),
 *                           delete point, break tangent, box-zoom, snap, BPM grid, subdivisions, cycle duration
 *   navigation            : Ctrl+wheel = zoom both axes at the cursor, Shift+wheel = vertical zoom,
 *                           drag empty space = pan, Reaper-style scrollbars: drag the thumb ends to zoom
 *                           (horizontal) / drag the thumb to pan, + / - / arrow buttons
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Attaches every handler of the curve editor (called at the end of bCurveEdDOM). See the section banner for the full list of gestures.
 */
function wireCurveEd() {
  document.getElementById('ce-close').addEventListener('click', cCurveEd);
  document.getElementById('ce-snap-toggle').addEventListener('change', function() {
    sCurveSnap = this.checked;
  });
  document.getElementById('ce-bpm-toggle').addEventListener('change', function() {
    sBezGridMode = this.checked ? 'bpm' : 'time';
    bCurveEdDOM();
  });
  const subNum = document.getElementById('ce-subdiv-num');
  if (subNum) subNum.addEventListener('change', function() {
    sBezGridSub = Math.max(1, Math.min(8, Math.round(+this.value || 1)));
    bCurveEdDOM();
  });
  const cycDurNum = document.getElementById('ce-cycdur-num');
  if (cycDurNum) cycDurNum.addEventListener('change', function() {
    const v = Math.max(.5, Math.min(60, +this.value || 4));
    if (!sSt.cycle) sSt.cycle = cycleDefault();
    sSt.cycle.unit = 'sec';
    sSt.cycle.duration = v;
    bCurveEdDOM();
  });

  // NOTE: setZoom / setZoomV below are local and currently UNUSED (zoom goes through ceZoomAtMouse / the scrollbars).
  // The local setZoom also shadows the global board setZoom inside this function — harmless because it isn't called.
  function setZoom(z) {
    sCurveZoomPxPerSec = Math.max(4, Math.min(1200, Math.round(z)));
    bCurveEdDOM();
    ceCenterOnActive();
  }

  function setZoomV(v) {
    sCurveZoomV = Math.max(.25, Math.min(4, v));
    bCurveEdDOM();
    ceCenterOnActive();
  }

  function selectIdx(i) {
    sSelBeatIdx = i;
    sCurveSel = new Set([i]);
  }
  // 'Pic' button: compress every existing keyframe into the first N/(N+1) of the cycle and append a new
  // rest + peak pair in the freed last slot (so the existing shape is kept and a new pulse is added).
  const addPeakBtn = document.getElementById('ce-add-peak');
  if (addPeakBtn) addPeakBtn.addEventListener('click', function() {
    const {
      cd,
      keyframes
    } = curveEdGeom();
    const k = Math.max(.5, keyframes.length / 2);
    const scale = k / (k + 1);
    keyframes.forEach(kf => {
      kf.t = kf.t * scale;
    });
    const slotStart = cd * scale,
      slotW = cd - slotStart;
    const trough = defaultKeyframe(slotStart, 0);
    const peak = defaultKeyframe(slotStart + slotW * .5, .35);
    keyframes.push(trough, peak);
    keyframes.sort((a, b) => a.t - b.t);
    const minGap = cd * .015;
    for (let i = 1; i < keyframes.length; i++) {
      if (keyframes[i].t - keyframes[i - 1].t < minGap) keyframes[i].t = Math.min(cd - .001, keyframes[i - 1].t + minGap);
    }
    selectIdx(keyframes.indexOf(peak));
    bCurveEdDOM();
  });
  // Toggles 'armed' mode: the next click on the graph inserts a keyframe there (handled in the svg pointerdown below).
  const addPtBtn = document.getElementById('ce-add-point');
  if (addPtBtn) addPtBtn.addEventListener('click', function() {
    sCurveAddArmed = !sCurveAddArmed;
    bCurveEdDOM();
  });
  const boxZoomBtn = document.getElementById('ce-box-zoom');
  if (boxZoomBtn) boxZoomBtn.addEventListener('click', function() {
    sCurveBoxZoomArmed = !sCurveBoxZoomArmed;
    bCurveEdDOM();
  });
  // Delete the active keyframe (the last remaining one cannot be deleted).
  const delPtBtn = document.getElementById('ce-del-point');
  if (delPtBtn) delPtBtn.addEventListener('click', function() {
    const {
      keyframes
    } = curveEdGeom();
    if (keyframes.length <= 1) return;
    keyframes.splice(sSelBeatIdx, 1);
    selectIdx(Math.max(0, Math.min(keyframes.length - 1, sSelBeatIdx)));
    bCurveEdDOM();
  });
  // Un-link the active point's tangents (same as Alt+drag on a handle).
  const breakBtn = document.getElementById('ce-break-tangent');
  if (breakBtn) breakBtn.addEventListener('click', function() {
    const {
      activePt
    } = curveEdGeom();
    activePt.linked = false;
    bCurveEdDOM();
  });
  document.getElementById('ce-zoom-fit').addEventListener('click', function() {
    const {
      cd
    } = curveEdGeom();
    const scroll = document.getElementById('ce-graph-scroll');
    if (!scroll) return;
    sCurveZoomPxPerSec = Math.max(4, Math.min(1200, Math.round(scroll.clientWidth / cd)));
    sCurveZoomV = 1;
    bCurveEdDOM();
    const scroll2 = document.getElementById('ce-graph-scroll');
    scroll2.scrollLeft = 0;
    scroll2.scrollTop = Math.max(0, (CE_PAD_TOP + ceGH() / 2) - scroll2.clientHeight / 2);
  });
  const graphScroll = document.getElementById('ce-graph-scroll');

  // Zoom keeping the time/value under the cursor fixed: remember them, rebuild at the new zoom, then scroll so
  // they are under the cursor again. factorH / factorV = null leaves that axis unchanged.
  function ceZoomAtMouse(e, factorH, factorV) {
    const scroll = document.getElementById('ce-graph-scroll'),
      svg = document.getElementById('ce-svg');
    const rect = scroll.getBoundingClientRect();
    const mouseX = e.clientX - rect.left,
      mouseY = e.clientY - rect.top;
    const contentX = scroll.scrollLeft + mouseX,
      contentY = scroll.scrollTop + mouseY;
    const GWT0 = +svg.getAttribute('width'),
      GW0 = GWT0 - CE_PAD_H * 2,
      GH0 = ceGH();
    const {
      cd
    } = curveEdGeom();
    const tAtMouse = ceXToTime(contentX, cd, GW0),
      valAtMouse = ceYToVal(contentY, GH0);
    if (factorH != null) sCurveZoomPxPerSec = Math.max(4, Math.min(1200, Math.round(sCurveZoomPxPerSec * factorH)));
    if (factorV != null) sCurveZoomV = Math.max(.25, Math.min(4, sCurveZoomV * factorV));
    bCurveEdDOM();
    const scroll2 = document.getElementById('ce-graph-scroll'),
      svg2 = document.getElementById('ce-svg');
    const GWT2 = +svg2.getAttribute('width'),
      GW2 = GWT2 - CE_PAD_H * 2,
      GH2 = ceGH();
    const {
      cd: cd2
    } = curveEdGeom();
    if (factorH != null) scroll2.scrollLeft = Math.max(0, CE_PAD_H + (tAtMouse / cd2) * GW2 - mouseX);
    if (factorV != null) scroll2.scrollTop = Math.max(0, ceValToY(valAtMouse, GH2) - mouseY);
  }

  function ceZoomAtCenter(factorH, factorV) {
    const scroll = document.getElementById('ce-graph-scroll'),
      rect = scroll.getBoundingClientRect();
    ceZoomAtMouse({
      clientX: rect.left + scroll.clientWidth / 2,
      clientY: rect.top + scroll.clientHeight / 2
    }, factorH, factorV);
  }

  function cePanStep(axis, dir) {
    const scroll = document.getElementById('ce-graph-scroll');
    if (axis === 'x') {
      scroll.scrollLeft = Math.max(0, Math.min(scroll.scrollWidth - scroll.clientWidth, scroll.scrollLeft + dir * scroll.clientWidth * .2));
    } else {
      scroll.scrollTop = Math.max(0, Math.min(scroll.scrollHeight - scroll.clientHeight, scroll.scrollTop + dir * scroll.clientHeight * .2));
    }
    syncHScrollbar();
    syncVScrollbar();
  }

  // Zoom + scroll so the rectangle (t1..t2, v1..v2) fills the view (used by the box-zoom tool).
  function ceBoxZoomTo(t1, t2, v1, v2) {
    const scroll = document.getElementById('ce-graph-scroll');
    const clientWidth = scroll.clientWidth,
      clientHeight = scroll.clientHeight;
    const tSpan = Math.max(.05, t2 - t1),
      vSpan = Math.max(.05, v2 - v1);
    sCurveZoomPxPerSec = Math.max(4, Math.min(1200, Math.round(clientWidth / tSpan)));
    const amp = ceAmp();
    sCurveZoomV = Math.max(.25, Math.min(4, (clientHeight * (2 * amp) / vSpan) / CE_GH));
    bCurveEdDOM();
    const scroll2 = document.getElementById('ce-graph-scroll'),
      svg2 = document.getElementById('ce-svg');
    const GWT2 = +svg2.getAttribute('width'),
      GW2 = GWT2 - CE_PAD_H * 2,
      GH2 = ceGH();
    const {
      cd: cd2
    } = curveEdGeom();
    const tMid = (t1 + t2) / 2,
      vMid = (v1 + v2) / 2;
    scroll2.scrollLeft = Math.max(0, CE_PAD_H + (tMid / cd2) * GW2 - clientWidth / 2);
    scroll2.scrollTop = Math.max(0, ceValToY(vMid, GH2) - clientHeight / 2);
  }
  const hzi = document.getElementById('ce-hzoom-in');
  if (hzi) hzi.addEventListener('click', () => ceZoomAtCenter(1.25, null));
  const hzo = document.getElementById('ce-hzoom-out');
  if (hzo) hzo.addEventListener('click', () => ceZoomAtCenter(.8, null));
  const hpl = document.getElementById('ce-hpan-left');
  if (hpl) hpl.addEventListener('click', () => cePanStep('x', -1));
  const hpr = document.getElementById('ce-hpan-right');
  if (hpr) hpr.addEventListener('click', () => cePanStep('x', 1));
  const vzi2 = document.getElementById('ce-vzoom-in');
  if (vzi2) vzi2.addEventListener('click', () => ceZoomAtCenter(null, 1.25));
  const vzo2 = document.getElementById('ce-vzoom-out');
  if (vzo2) vzo2.addEventListener('click', () => ceZoomAtCenter(null, .8));
  const vpu = document.getElementById('ce-vpan-up');
  if (vpu) vpu.addEventListener('click', () => cePanStep('y', -1));
  const vpd = document.getElementById('ce-vpan-down');
  if (vpd) vpd.addEventListener('click', () => cePanStep('y', 1));
  // Ctrl+wheel = zoom both axes, Shift+wheel = vertical zoom only. Plain wheel is left alone (normal scroll).
  graphScroll.addEventListener('wheel', function(e) {
    if (e.ctrlKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      ceZoomAtMouse(e, factor, factor);
    } else if (e.shiftKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      ceZoomAtMouse(e, null, factor);
    }
  }, {
    passive: false
  });
  const svgEl = document.getElementById('ce-svg');
  // Press on the graph background (points and handles stop the event themselves). Three modes:
  //   1. armed 'add point'  -> insert a keyframe at that time, valued ON the current curve (no visual jump)
  //   2. armed 'box zoom'   -> draw a rectangle, zoom to it on release
  //   3. default            -> drag to pan (scrolls the container)
  svgEl.addEventListener('pointerdown', function(e) {
    if (e.target.closest('.ce-pt,#ce-h1,#ce-h2')) return;
    e.preventDefault();
    if (sCurveAddArmed) {
      const {
        cd,
        mpz,
        m,
        keyframes
      } = curveEdGeom();
      const GW = +svgEl.getAttribute('width') - CE_PAD_H * 2;
      const pt = svgEl.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const ctm = svgEl.getScreenCTM();
      if (!ctm) return;
      const loc = pt.matrixTransform(ctm.inverse());
      let t = Math.max(0, Math.min(cd - .001, ceSnapTime(ceXToTime(loc.x, cd, GW))));
      const minGap = cd * .01;
      if (keyframes.some(k => Math.abs(k.t - t) < minGap)) {
        sCurveAddArmed = false;
        bCurveEdDOM();
        return;
      }
      // Sample the existing curve at t so the new point lies exactly on it.
      const val = m.apply(t, mpz, cd).scale - 1;
      const kf = defaultKeyframe(t, val);
      keyframes.push(kf);
      keyframes.sort((a, b) => a.t - b.t);
      selectIdx(keyframes.indexOf(kf));
      sCurveAddArmed = false;
      bCurveEdDOM();
      return;
    }
    if (sCurveBoxZoomArmed) {
      const startPt = svgEl.createSVGPoint();
      startPt.x = e.clientX;
      startPt.y = e.clientY;
      const ctm0 = svgEl.getScreenCTM();
      if (!ctm0) return;
      const startLoc = startPt.matrixTransform(ctm0.inverse());
      const rectEl = document.getElementById('ce-boxzoom-rect');
      let moved = false;
      if (rectEl) {
        rectEl.setAttribute('x', startLoc.x);
        rectEl.setAttribute('y', startLoc.y);
        rectEl.setAttribute('width', 0);
        rectEl.setAttribute('height', 0);
        rectEl.style.display = 'block';
      }

      function mv2(ev) {
        const pt = svgEl.createSVGPoint();
        pt.x = ev.clientX;
        pt.y = ev.clientY;
        const ctm = svgEl.getScreenCTM();
        if (!ctm) return;
        const loc = pt.matrixTransform(ctm.inverse());
        const x = Math.min(startLoc.x, loc.x),
          y = Math.min(startLoc.y, loc.y);
        const w = Math.abs(loc.x - startLoc.x),
          h = Math.abs(loc.y - startLoc.y);
        if (w > 3 || h > 3) moved = true;
        if (rectEl) {
          rectEl.setAttribute('x', x);
          rectEl.setAttribute('y', y);
          rectEl.setAttribute('width', w);
          rectEl.setAttribute('height', h);
        }
      }

      function up2(ev) {
        document.removeEventListener('pointermove', mv2);
        document.removeEventListener('pointerup', up2);
        if (rectEl) rectEl.style.display = 'none';
        sCurveBoxZoomArmed = false;
        if (moved) {
          const pt = svgEl.createSVGPoint();
          pt.x = ev.clientX;
          pt.y = ev.clientY;
          const ctm = svgEl.getScreenCTM();
          const endLoc = ctm ? pt.matrixTransform(ctm.inverse()) : startLoc;
          const {
            cd
          } = curveEdGeom();
          const GW = +svgEl.getAttribute('width') - CE_PAD_H * 2,
            GH = ceGH();
          const t1 = ceXToTime(Math.min(startLoc.x, endLoc.x), cd, GW),
            t2 = ceXToTime(Math.max(startLoc.x, endLoc.x), cd, GW);
          const v1 = ceYToVal(Math.max(startLoc.y, endLoc.y), GH),
            v2 = ceYToVal(Math.min(startLoc.y, endLoc.y), GH);
          ceBoxZoomTo(t1, t2, v1, v2);
        } else {
          bCurveEdDOM();
        }
      }
      document.addEventListener('pointermove', mv2);
      document.addEventListener('pointerup', up2);
      return;
    }
    const startX = e.clientX,
      startY = e.clientY,
      startL = graphScroll.scrollLeft,
      startT = graphScroll.scrollTop;

    function mv(ev) {
      graphScroll.scrollLeft = startL - (ev.clientX - startX);
      graphScroll.scrollTop = startT - (ev.clientY - startY);
    }

    function up() {
      document.removeEventListener('pointermove', mv);
      document.removeEventListener('pointerup', up);
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  });

  function snap(v, step) {
    return sCurveSnap ? Math.round(v / step) * step : v;
  }

  // Keeps the two handles of a LINKED point collinear (one straight tangent through the point):
  // the partner gets the exact opposite DIRECTION but keeps its own LENGTH.
  // Works in normalised space, so it is independent of how many places the point is drawn.
  function alignTangentNorm(sD, ndx, ndy, sP, opx, opy) {
    const dirDx = sD * ndx,
      dirDy = 1 - ndy,
      magD = Math.hypot(dirDx, dirDy);
    if (magD < 1e-9) return {
      x: opx,
      y: opy
    };
    const ux = dirDx / magD,
      uy = dirDy / magD;
    const pMag = Math.hypot(opx, 1 - opy);
    const newDirX = -ux * pMag,
      newDirY = -uy * pMag;
    return {
      x: newDirX * sP,
      y: 1 - newDirY
    };
  }

  // Dragging an ease handle: convert the mouse position to normalised (x,y) relative to the point and its neighbour,
  // clamp (x 0..1, y -0.2..1.2), snap to 0.05, write it, and mirror the partner handle if the point is linked.
  function wireHandle(handleEl, side) {
    if (!handleEl) return;
    handleEl.addEventListener('pointerdown', function(e) {
      e.preventDefault();
      e.stopPropagation();
      const svg = document.getElementById('ce-svg');
      let brokeLink = false;

      function update(ev) {
        const {
          cd,
          activePt,
          keyframes
        } = curveEdGeom();
        const GW = +svg.getAttribute('width') - CE_PAD_H * 2,
          GH = ceGH();
        const g = kfGeomFor(keyframes, sSelBeatIdx, cd, GW);
        const kfX = g.kfX,
          kfY = ceValToY(activePt.value || 0, GH);
        const refKf = side === 'in' ? g.prevKf : g.nextKf;
        const refY = ceValToY(refKf.value || 0, GH);
        if (ev.altKey && activePt.linked) {
          activePt.linked = false;
          brokeLink = true;
        }
        const pt = svg.createSVGPoint();
        pt.x = ev.clientX;
        pt.y = ev.clientY;
        const ctm = svg.getScreenCTM();
        if (!ctm) return;
        const loc = pt.matrixTransform(ctm.inverse());
        const half = side === 'in' ? g.halfIn : g.halfOut;
        let nx = side === 'in' ? Math.max(0, Math.min(1, (kfX - loc.x) / half)) : Math.max(0, Math.min(1, (loc.x - kfX) / half));
        const denom = kfY - refY;
        let ny = Math.abs(denom) < 1e-6 ? 1 : Math.max(-.2, Math.min(1.2, (loc.y - refY) / denom));
        nx = snap(nx, .05);
        ny = snap(ny, .05);
        const target = side === 'in' ? activePt.easeIn : activePt.easeOut;
        target.x = nx;
        target.y = ny;
        if (activePt.linked) {
          const partner = side === 'in' ? activePt.easeOut : activePt.easeIn;
          const sD = side === 'in' ? -1 : 1,
            sP = -sD;
          const aligned = alignTangentNorm(sD, nx, ny, sP, partner.x, partner.y);
          const pnx = snap(Math.max(0, Math.min(1, aligned.x)), .05);
          const pny = snap(Math.max(-.2, Math.min(1.2, aligned.y)), .05);
          partner.x = pnx;
          partner.y = pny;
        }
        curveEdRedraw();
      }
      update(e);

      function mv(ev) {
        update(ev);
      }

      function up() {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
        if (brokeLink) bCurveEdDOM();
      }
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
    });
  }
  wireHandle(document.getElementById('ce-h1'), 'in');
  wireHandle(document.getElementById('ce-h2'), 'out');

  // Apply a change to every selected keyframe (multi-select) — or just the active one.
  function applyToSelected(fn) {
    const {
      keyframes
    } = curveEdGeom();
    const targets = sCurveSel.size ? Array.from(sCurveSel) : [sSelBeatIdx];
    targets.forEach(i => {
      if (keyframes[i]) fn(keyframes[i]);
    });
  }
  // Press on a keyframe marker: a movement over 3 px becomes a DRAG (time + value), otherwise it is a CLICK (select;
  // Shift toggles multi-select). With several selected points a drag moves their VALUE only; a single point also moves in time,
  // clamped between its neighbours (circularly) with a small margin.
  document.querySelectorAll('.ce-pt').forEach(el => el.addEventListener('pointerdown', function(e) {
    e.preventDefault();
    e.stopPropagation();
    const i = +this.dataset.pt;
    const startX = e.clientX,
      startY = e.clientY;
    let dragged = false;
    const svg = document.getElementById('ce-svg');

    function update(ev) {
      if (!dragged && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 3) dragged = true;
      if (!dragged) return;
      const {
        keyframes,
        cd
      } = curveEdGeom();
      const GW = +svg.getAttribute('width') - CE_PAD_H * 2,
        GH = ceGH();
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const loc = pt.matrixTransform(ctm.inverse());
      const localY = loc.y - CE_PAD_TOP;
      let newVal = ceAmp() * ((GH - localY) / GH);
      const multi = sCurveSel.has(i) && sCurveSel.size > 1;
      let newT = null,
        loT = 0,
        hiT = cd;
      if (!multi) {
        const n = keyframes.length;
        const prevIdx = (i - 1 + n) % n,
          nextIdx = (i + 1) % n;
        const margin = cd * .01;
        loT = prevIdx === i ? 0 : (prevIdx > i ? keyframes[prevIdx].t - cd : keyframes[prevIdx].t) + margin;
        hiT = nextIdx === i ? cd : (nextIdx < i ? keyframes[nextIdx].t + cd : keyframes[nextIdx].t) - margin;
        newT = Math.max(loT, Math.min(hiT, ceXToTime(loc.x, cd, GW)));
        if (((newT % cd) + cd) % cd < 0) newT = ((newT % cd) + cd) % cd;
      }
      if (sCurveSnap) {
        newVal = Math.round(newVal / .05) * .05;
        if (newT != null) newT = Math.max(loT, Math.min(hiT, ceSnapTime(newT)));
      }
      const targets = multi ? Array.from(sCurveSel) : [i];
      targets.forEach(k => {
        if (keyframes[k]) {
          keyframes[k].value = newVal;
          if (!multi && k === i && newT != null) keyframes[k].t = ((newT % cd) + cd) % cd;
        }
      });
      curveEdRedraw();
    }

    function mv(ev) {
      update(ev);
    }

    function up() {
      document.removeEventListener('pointermove', mv);
      document.removeEventListener('pointerup', up);
      if (!dragged) {
        if (e.shiftKey) {
          if (sCurveSel.has(i)) sCurveSel.delete(i);
          else sCurveSel.add(i);
          if (sCurveSel.size === 0) sCurveSel.add(i);
        } else sCurveSel = new Set([i]);
        sSelBeatIdx = i;
      }
      bCurveEdDOM();
    }
    document.addEventListener('pointermove', mv);
    document.addEventListener('pointerup', up);
  }));
  const ampNumEl = document.getElementById('ce-amp-num');
  if (ampNumEl) {
    ampNumEl.addEventListener('input', function() {
      const v = +this.value || 0;
      applyToSelected(p => p.value = v);
      curveEdRedraw();
    });
    ampNumEl.addEventListener('change', function() {
      bCurveEdDOM();
    });
  }
  const posxNumEl = document.getElementById('ce-posx-num');
  if (posxNumEl) posxNumEl.addEventListener('change', function() {
    const {
      cd,
      keyframes
    } = curveEdGeom();
    const n = keyframes.length,
      i = sSelBeatIdx;
    const prevIdx = (i - 1 + n) % n,
      nextIdx = (i + 1) % n;
    const margin = cd * .01;
    let loT = prevIdx === i ? 0 : (prevIdx > i ? keyframes[prevIdx].t - cd : keyframes[prevIdx].t) + margin;
    let hiT = nextIdx === i ? cd : (nextIdx < i ? keyframes[nextIdx].t + cd : keyframes[nextIdx].t) - margin;
    const v = Math.max(loT, Math.min(hiT, +this.value || 0));
    keyframes[i].t = ((v % cd) + cd) % cd;
    bCurveEdDOM();
  });

  // Side-panel ease fields: X is written as is; Y is typed in value units and converted back to the normalised handle y.
  function wireEaseNum(id, key, axis) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', function() {
      if (axis === 'x') {
        const v = Math.max(0, Math.min(1, +this.value || 0));
        applyToSelected(p => {
          p[key].x = v;
        });
      } else {
        const dispV = +this.value || 0;
        const {
          keyframes
        } = curveEdGeom();
        applyToSelected(p => {
          const idx = keyframes.indexOf(p);
          const {
            prevKf,
            nextKf
          } = kfNeighbors(keyframes, idx);
          const delta = key === 'easeIn' ? (p.value || 0) - (prevKf.value || 0) : (nextKf.value || 0) - (p.value || 0);
          p[key].y = Math.max(-.2, Math.min(1.2, ceValToNorm(dispV, delta)));
        });
      }
      curveEdRedraw();
    });
  }
  wireEaseNum('ce-in-x', 'easeIn', 'x');
  wireEaseNum('ce-in-y', 'easeIn', 'y');
  wireEaseNum('ce-out-x', 'easeOut', 'x');
  wireEaseNum('ce-out-y', 'easeOut', 'y');
  const ceLink = document.getElementById('ce-link');
  if (ceLink) ceLink.addEventListener('click', function() {
    applyToSelected(p => {
      p.linked = !p.linked;
    });
    bCurveEdDOM();
  });

  // Reaper-style scrollbars: the thumb mirrors the native scroll position of the graph (thumb = visible window).
  function syncHScrollbar() {
    const scroll = document.getElementById('ce-graph-scroll'),
      thumb = document.getElementById('ce-hscroll-thumb'),
      track = document.getElementById('ce-hscroll-track'),
      row = document.getElementById('ce-hscroll-row');
    if (!scroll || !thumb || !track || !row) return;
    row.style.width = scroll.clientWidth + 'px';
    const trackW = track.clientWidth || 1,
      sw = scroll.scrollWidth || 1;
    const leftFrac = scroll.scrollLeft / sw,
      widthFrac = Math.min(1, scroll.clientWidth / sw);
    thumb.style.left = Math.max(0, leftFrac * trackW) + 'px';
    thumb.style.width = Math.max(16, widthFrac * trackW) + 'px';
  }

  function syncVScrollbar() {
    const scroll = document.getElementById('ce-graph-scroll'),
      track = document.getElementById('ce-vscroll-track'),
      thumb = document.getElementById('ce-vscroll-thumb');
    if (!scroll || !track || !thumb) return;
    const trackH = track.clientHeight || 1,
      sh = scroll.scrollHeight || 1;
    const topFrac = scroll.scrollTop / sh,
      heightFrac = Math.min(1, scroll.clientHeight / sh);
    thumb.style.top = Math.max(0, topFrac * trackH) + 'px';
    thumb.style.height = Math.max(16, heightFrac * trackH) + 'px';
  }
  const hTrack = document.getElementById('ce-hscroll-track'),
    hThumb = document.getElementById('ce-hscroll-thumb'),
    hL = document.getElementById('ce-hscroll-l'),
    hR = document.getElementById('ce-hscroll-r');
  if (hTrack && hThumb) {
    // Horizontal scrollbar drag. mode 'mid' = pan; 'left' / 'right' = drag one END of the thumb to ZOOM while the other
    // end's time stays fixed. The zoom is applied live as a number and the DOM is rebuilt once on release.
    function beginHDrag(mode, e) {
      e.preventDefault();
      e.stopPropagation();
      const scroll = document.getElementById('ce-graph-scroll');
      const trackRect = hTrack.getBoundingClientRect();
      const startX = e.clientX,
        startScrollLeft = scroll.scrollLeft,
        startScrollWidth = scroll.scrollWidth;
      const svg = document.getElementById('ce-svg');
      const GWT0 = +svg.getAttribute('width'),
        GW0 = GWT0 - CE_PAD_H * 2;
      const {
        cd
      } = curveEdGeom();
      const clientWidth = scroll.clientWidth;
      const tLeftFixed = ceXToTime(startScrollLeft, cd, GW0),
        tRightFixed = ceXToTime(startScrollLeft + clientWidth, cd, GW0);
      let lastTLeft = tLeftFixed,
        lastTRight = tRightFixed;

      function move(ev) {
        const contentDx = (ev.clientX - startX) * (startScrollWidth / (trackRect.width || 1));
        if (mode === 'mid') {
          scroll.scrollLeft = Math.max(0, Math.min(startScrollWidth - clientWidth, startScrollLeft + contentDx));
          syncHScrollbar();
        } else if (mode === 'left') {
          let tLeftNew = Math.max(0, Math.min(tRightFixed - .05, ceXToTime(startScrollLeft + contentDx, cd, GW0)));
          lastTLeft = tLeftNew;
          sCurveZoomPxPerSec = Math.max(4, Math.min(1200, Math.round(clientWidth / (tRightFixed - tLeftNew))));
        } else {
          let tRightNew = Math.max(tLeftFixed + .05, Math.min(cd * 4, ceXToTime(startScrollLeft + clientWidth + contentDx, cd, GW0)));
          lastTRight = tRightNew;
          sCurveZoomPxPerSec = Math.max(4, Math.min(1200, Math.round(clientWidth / (tRightNew - tLeftFixed))));
        }
      }

      function up() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        if (mode !== 'mid') {
          bCurveEdDOM();
          const scroll2 = document.getElementById('ce-graph-scroll'),
            svg2 = document.getElementById('ce-svg');
          const GWT2 = +svg2.getAttribute('width'),
            GW2 = GWT2 - CE_PAD_H * 2;
          const {
            cd: cd2
          } = curveEdGeom();
          if (mode === 'left') scroll2.scrollLeft = Math.max(0, CE_PAD_H + (lastTLeft / cd2) * GW2);
          else scroll2.scrollLeft = Math.max(0, CE_PAD_H + (lastTRight / cd2) * GW2 - scroll2.clientWidth);
          const hTrack2 = document.getElementById('ce-hscroll-track'),
            hThumb2 = document.getElementById('ce-hscroll-thumb');
          if (hTrack2 && hThumb2) {
            const sc = document.getElementById('ce-graph-scroll'),
              tw = hTrack2.clientWidth || 1,
              sw = sc.scrollWidth || 1;
            hThumb2.style.left = Math.max(0, (sc.scrollLeft / sw) * tw) + 'px';
            hThumb2.style.width = Math.max(16, Math.min(1, sc.clientWidth / sw) * tw) + 'px';
          }
        }
      }
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    }
    if (hL) hL.addEventListener('pointerdown', e => beginHDrag('left', e));
    if (hR) hR.addEventListener('pointerdown', e => beginHDrag('right', e));
    hThumb.addEventListener('pointerdown', function(e) {
      if (e.target === hL || e.target === hR) return;
      beginHDrag('mid', e);
    });
  }
  const vTrack = document.getElementById('ce-vscroll-track'),
    vThumb = document.getElementById('ce-vscroll-thumb'),
    vT = document.getElementById('ce-vscroll-t'),
    vB = document.getElementById('ce-vscroll-b');
  if (vTrack && vThumb) {
    // Vertical scrollbar: dragging either end of the thumb = vertical zoom (exponential, so it feels even).
    function beginVZoomDrag(e) {
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY,
        startZoom = sCurveZoomV,
        trackH = vTrack.clientHeight || 1;

      function move(ev) {
        const factor = Math.pow(2, (startY - ev.clientY) / trackH * 2);
        sCurveZoomV = Math.max(.25, Math.min(4, startZoom * factor));
        syncVScrollbar();
      }

      function up() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        bCurveEdDOM();
        ceCenterOnActive();
      }
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    }

    function beginVPanDrag(e) {
      e.preventDefault();
      e.stopPropagation();
      const scroll = document.getElementById('ce-graph-scroll');
      const trackRect = vTrack.getBoundingClientRect();
      const startY = e.clientY,
        startScrollTop = scroll.scrollTop,
        startScrollHeight = scroll.scrollHeight,
        clientHeight = scroll.clientHeight;

      function move(ev) {
        const contentDy = (ev.clientY - startY) * (startScrollHeight / (trackRect.height || 1));
        scroll.scrollTop = Math.max(0, Math.min(startScrollHeight - clientHeight, startScrollTop + contentDy));
        syncVScrollbar();
      }

      function up() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
      }
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    }
    if (vT) vT.addEventListener('pointerdown', beginVZoomDrag);
    if (vB) vB.addEventListener('pointerdown', beginVZoomDrag);
    vThumb.addEventListener('pointerdown', function(e) {
      if (e.target === vT || e.target === vB) return;
      beginVPanDrag(e);
    });
  }
  const graphScroll2 = document.getElementById('ce-graph-scroll');
  if (graphScroll2) graphScroll2.addEventListener('scroll', function() {
    syncHScrollbar();
    syncVScrollbar();
  });
  syncHScrollbar();
  syncVScrollbar();
}


