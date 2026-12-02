/* ════════════════════════════════════════════════════════════════════════════
 * 🟥 SECTION 19 — OUTPUT (snapshot, external window, sends)
 *
 * Ways to get the board out of the app.
 *   Snapshot         : composes the board into a PNG at the output resolution (tkSnap / dlSnap)
 *   External window  : a pop-up with one canvas that mirrors the board every frame (togEW / rEW)
 *   Syphon / Spout / Sends : UI placeholders only for now (no code sends anything yet)
 *
 * KNOWN ISSUES noticed while documenting (not changed here):
 *   - the board background colour (BG picker) is ignored by the snapshot and the external window,
 *     which both paint a fixed #080808
 *   - (fixed in v43) rEW() used to draw each USTp canvas WHOLE into its box, so USTp items looked half size; it now
 *     crops the precomp frame exactly like tkSnap() (see usedCrop).
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Snapshot: paints a #080808 background, then every item canvas at its point (position, size, rotation, opacity)
 * onto an offscreen canvas of the OUTPUT resolution, stores it as a PNG data URL (snapD) and draws a small preview.
 * USTp canvases are cropped to their central logical area (see PROC_OVERSCAN).
 */
function tkSnap() {
  const off = document.createElement('canvas');
  off.width = outW;
  off.height = outH;
  const ctx = off.getContext('2d');
  ctx.fillStyle = '#080808';
  ctx.fillRect(0, 0, outW, outH);
  scenePaint(ctx, outW, outH, 'main');  // v98: planes, blend modes; v99: the snapshot is the Main output
  snapD = off.toDataURL('image/png');
  const prev = document.getElementById('snap-cv');
  if (!prev) return;
  prev.width = prev.parentElement.clientWidth || 180;
  prev.height = Math.round(prev.width * outH / outW);
  const pc = prev.getContext('2d');
  pc.clearRect(0, 0, prev.width, prev.height);
  const img = new Image();
  img.onload = () => {
    pc.drawImage(img, 0, 0, prev.width, prev.height);
  };
  img.src = snapD;
}

/**
 * Downloads the last snapshot as ust-<timestamp>.png (takes one first if there is none).
 */
function dlSnap() {
  if (!snapD) tkSnap();
  const a = document.createElement('a');
  a.href = snapD;
  a.download = 'ust-' + Date.now() + '.png';
  a.click();
}

/**
 * Opens / closes the external output window (a pop-up with a single <canvas id=ec>). The button label shows
 * the state ('Ouvrir' / 'Fermer' / 'Bloque' when the browser blocked the pop-up).
 */
function togEW() {
  const btn = document.getElementById('ext-btn');
  if (extW && !extW.closed) {
    extW.close();
    extW = null;
    if (btn) btn.textContent = 'Ouvrir';
    return;
  }
  const asp = outW / outH;
  const ww = Math.min(1280, screen.width * .8),
    wh = Math.round(ww / asp);
  extW = window.open('', '_blank', 'width=' + ww + ',height=' + wh + ',resizable=yes');
  if (!extW) {
    if (btn) btn.textContent = 'Bloque';
    return;
  }
  extW.document.write('<!DOCTYPE html><html><head><title>UST Player — sortie</title><style>*{margin:0;padding:0}body{overflow:hidden;background:#000}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="ec"></canvas>' +
    '<scr' + 'ipt>(function f(){try{if(window.opener&&window.opener.__ustPump)window.opener.__ustPump();}catch(e){}requestAnimationFrame(f);})();' +   // v95: this window paces the main loop itself
    'document.addEventListener("dblclick",function(){try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();}catch(e){}});<\/script></body></html>');
  extW.document.close();
  if (btn) btn.textContent = 'Fermer';
}

/**
 * Called every frame by the main loop while the external window is open: scales the board to fit and redraws every item canvas into it.
 */
function rEW() { ewPaint(extW, rEW, 'main'); }
/** v99: paints output window `win` (state object S: cadence, signature, context) with what is routed to output outId. */
function ewPaint(win, S, outId) {
  try {
    const ec = win?.document.getElementById('ec');
    if (!ec) return;
    // v95: the bitmap never has more pixels than the output resolution (a full screen on a large / retina display is stretched by
    // the browser instead of painted pixel by pixel: Firefox paints canvases in software on many Macs).
    if (win.document.hidden) return;   // v126: a minimised / hidden output window is not painted
    const vw = win.innerWidth, vh = win.innerHeight, q = Math.min(1, Math.sqrt((outW * outH) / Math.max(1, vw * vh))) * (window.PERF_READY ? perfScale() : 1);   // v126: render scale (SECTION 22)
    const W = Math.max(1, Math.round(vw * q)),
      H = Math.max(1, Math.round(vh * q));
    if (ec.width !== W || ec.height !== H) {
      ec.width = W;
      ec.height = H;
      S._sig = null;
    }
    const ctx = S._ctx && S._ctx.canvas === ec ? S._ctx : (S._ctx = ec.getContext('2d', { alpha: false }));
    // v95: outFPS paints per second ON AVERAGE (a fixed minimum interval fell on every 3rd frame of a 60 Hz screen: 20 images/s for 25)
    const nowP = performance.now(), per = 1000 / Math.max(1, outFPS || 25);
    if (nowP < (S._next || 0) - 4) return;
    S._next = Math.max((S._next || 0) + per, nowP - per);
    const sig = genOutSig(W, H);   // v79: nothing changed since the last paint (same images, same places) -> nothing to do
    if (sig && sig === S._sig) return;
    S._sig = sig;
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, W, H);
    scenePaint(ctx, W, H, outId);  // v98: planes, blend modes; v99: routing
  } catch (e) {}
}

/**
 * 'Sends' list: adds the typed 'IP:port' address (stored only — nothing is transmitted yet).
 */
function addS() {
  const inp = document.getElementById('send-inp');
  const v = inp?.value.trim();
  if (!v) return;
  sends.push({
    addr: v
  });
  inp.value = '';
  bSends();
}

/**
 * Rebuilds the 'Sends' list with a delete button per row.
 */
function bSends() {
  const list = document.getElementById('sends-list');
  if (!list) return;
  list.innerHTML = '';
  sends.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'send-row';
    row.innerHTML = '<span>o</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis">' + s.addr + '</span><span class="send-del" data-i="' + i + '">x</span>';
    list.appendChild(row);
  });
  list.querySelectorAll('.send-del').forEach(el => el.addEventListener('click', function() {
    sends.splice(+this.dataset.i, 1);
    bSends();
  }));
}

