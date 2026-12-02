/* ════════════════════════════════════════════════════════════════════════════
 * 🟩 SECTION 12 — MAIN ANIMATION LOOP
 *
 * One requestAnimationFrame loop drives everything: it advances the clocks and redraws every
 * canvas that shows animated content. There is no other timer for animation.
 * ════════════════════════════════════════════════════════════════════════════ */

let prevT = null;  // previous frame timestamp
/* v95: is the output window full screen (projection)? Then the board's sign previews are lightened (option « board allégé »). */
let EW_LITE = true;
try { EW_LITE = localStorage.getItem('ustplayer.ewlite') !== '0'; } catch (e) {}
function ewLite() {
  if (!EW_LITE || !extW || extW.closed) return false;
  try {
    return !!extW.document.fullscreenElement || (extW.innerWidth >= extW.screen.width - 4 && extW.innerHeight >= extW.screen.height - 4);
  } catch (e) { return false; }
}
/* v80: the next turn of the main loop comes from the FIRST of: the main window's animation frame, the output window's animation frame
   (the one that keeps running when the output is full screen on a projector and the main window is covered), a 50 ms timer.
   The loop always gets the main window's clock (the two windows' frame timestamps do not share an origin). */
let loopPend = false, loopLast = 0;
function loopNext(cb) {
  if (loopPend) return;
  loopPend = true;
  let done = false;
  // a frame from the other window arriving right after a turn is skipped (at most one turn per ~12 ms: the loop never runs twice per frame)
  const go = loopNext._go = () => { if (done) return; const now = performance.now(); if (now - loopLast < 12) { setTimeout(go, 12 - (now - loopLast)); return; } done = true; loopPend = false; loopLast = now; cb(now); };
  requestAnimationFrame(go);
  try { if (extW && !extW.closed) extW.requestAnimationFrame(go); } catch (e) {}
  setTimeout(go, 50);
}
/* v95: pump called by the output window's OWN animation loop (a script inside that window). Firefox stops / throttles the main window
   when the full-screen output covers it, and a callback of the main window registered on the output window is not enough there. */
document.addEventListener('DOMContentLoaded', () => {});
setTimeout(() => {
  const c = document.getElementById('ew-lite');
  if (!c) return;
  c.checked = EW_LITE;
  c.addEventListener('change', () => { EW_LITE = c.checked; try { localStorage.setItem('ustplayer.ewlite', EW_LITE ? '1' : '0'); } catch (e) {} });
}, 0);
window.__ustPump = () => { const g = loopNext._go; if (g) g(); };
(function loop(ts) {
  // dt in seconds, capped at 50 ms so a background tab doesn't cause one giant time jump.
  const dt = prevT ? Math.min((ts - prevT) / 1000, .05) : 0.016;
  if (window.PERF_READY) perfFrameStart(ts);   // v126: monitor (SECTION 22)
  prevT = ts;
  // Advance the clocks. gBeat is INTEGRATED from the tempo (not gT*bpm/60) so changing BPM live never makes it jump.
  gT += dt;
  gBeat += dt * (bpm / 60);
  // v120: the params linked to an operator at the graph level (MIDI / OSC / graph panel) follow it — SECTION 90
  if (graphTick) try { graphTick(); } catch (e) { console.warn('graphTick', e); }
  // Every USTp instance owns a private clock u.t (they start at random offsets so copies don't move in sync).
  uL.forEach(u => u.t += dt);
  // Redraw every canvas showing a USTp: catalogue thumbnails ('cat-canvas') and board copies ('ust-canvas').
  // Board copies also get the master FX and the per-point colour override (asgn[i].color).
  const nowT = performance.now();
  uL.forEach(u => u.cvs.forEach(c => {
    if (!c.isConnected || (catList && c.classList.contains('cat-canvas'))) return;
    const isCat = c.classList.contains('cat-canvas'), hov = isCat && c === catTileHov;
    if (isCat && !hov) { if (nowT - (c._lt || 0) < (catPlayAll ? 1000 / catFps : 1000)) return; c._lt = nowT; }
    if (!isCat && u.gen && ewLite()) { if (nowT - (c._lb || 0) < 83) return; c._lb = nowT; }   // v95: full-screen output -> board at 12 images/s   // v81: still (re-checked every second) or all playing at catFps
    const tDraw = !isCat ? u.t : hov ? (nowT - catHovT0) / 1000 : catPlayAll ? u.t : catIcoT(u);
    const onB = c.classList.contains('ust-canvas'),
      a = onB ? asgn[c.dataset.i] : null;
    const inst = a && a.color ? {
      ...u,
      color: a.color
    } : u;
    if (onB) trjCheck(+c.dataset.i, c);
    dU(c.getContext('2d'), +c.dataset.logsz || c.width, tDraw, onB ? trjInst(+c.dataset.i, inst) : inst, onB ? fxGi(+c.dataset.i) : {});
  }));
  // USTa/USTi advance a frame counter (playT) at their own fps; dA() picks the frame from it.
  uaL.forEach(u => u.playT = (u.playT || 0) + dt * (u.fps || 12));
  uaL.forEach(u => u.cvs.forEach(c => {
    if (!c.isConnected || (catList && c.classList.contains('cat-canvas'))) return;
    const onB = c.classList.contains('ust-canvas'),
      a = onB ? asgn[c.dataset.i] : null;
    dA(c.getContext('2d'), c.width, u, onB ? fxGi(+c.dataset.i) : {}, a?.color);
  }));
  uiL.forEach(u => u.playT = (u.playT || 0) + dt * (u.fps || 25));
  u2LiveTick(dt);   // v121: live USTp.2 signs (SECTION 17g, USTp.2 host)
  if (window.TMN_READY) tmnTick(dt);   // v122: TMN blocks of score sound and move their cursor (SECTION 21)
  uiL.forEach(u => u.cvs.forEach(c => {
    if (!c.isConnected || (catList && c.classList.contains('cat-canvas'))) return;
    const onB = c.classList.contains('ust-canvas'),
      a = onB ? asgn[c.dataset.i] : null;
    dA(c.getContext('2d'), c.width, u, onB ? fxGi(+c.dataset.i) : {}, a?.color);
  }));
  // Drag ghost: keep the small thumbnail that follows the cursor animated.
  if (dI) {
    const ctx = gc.getContext('2d');
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, 44, 44);
    if (dI.type === 'anim') {
      const u = uaL.find(x => x.id === dI.id);
      if (u) dA(ctx, 44, u, {});
    } else if (dI.type === 'usti') {
      const u = uiL.find(x => x.id === dI.id);
      if (u) dA(ctx, 44, u, {});
    } else {
      const u = uL.find(x => x.id === dI.id);
      if (u) dU(ctx, 44, u.t, u, {});
    }
    if (dI.type === 'ustc') ucGhost(ctx);  // v49
  }
  // Editor preview: draws the DRAFT (sSt), so every edit is visible immediately, then syncs the time scrubber.
  if (sO && sPCV && synViewShown()) {
    const sz = sPCV.width;
    const ctx = sPCV.getContext('2d');
    const dispT = sPreviewPaused ? sPreviewFrozenT : gT;
    dU(ctx, sz, dispT, sSt, {});
    wkDrawFrame(ctx, sz);
    if (!sPreviewPaused && !sScrubDragging) {
      const scrubSl = document.getElementById('syn-scrub-sl');
      if (scrubSl) {
        const cycDurUi = cycDurSec({
            ...cycleDefault(),
            ...(sSt.cycle || {})
          }),
          disp = dispT % cycDurUi;
        scrubSl.max = cycDurUi;
        scrubSl.step = cycDurUi / 500;
        scrubSl.value = disp;
        const val = synOne('[data-scrubv]');
        if (val) val.textContent = disp.toFixed(2) + 's/' + cycDurUi.toFixed(1) + 's';
      }
    }
  }
  // List mode of the catalogue: draw the single preview (hovered or selected item).
  catDrawPreview();
  // Mirror the board into the external output window if it is open.
  if (extW && !extW.closed) rEW();
  if (typeof outsPaint === 'function') outsPaint();  // v99: separate output windows
  ucTick(dt);  // v49: USTc individuals move their points
  // Glide the anchor points toward their target positions.
  aPTs(dt);
  brdTick();  // v89: rotating figure, deferred replacements, tableaux / sequence
  if (window.PERF_READY) perfFrameEnd();
  loopNext(loop);   // v80: paced by whichever window is visible
})();


