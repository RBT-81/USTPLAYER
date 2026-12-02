/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 22 — PERFORMANCE: render scale of the outputs + monitor (v126)
 *
 * Where the time goes: every output window (main + separate outputs) and the « FX board » view repaint the whole scene, and
 * the FX (SVG filters of the canvas, composition FX: echo, trails, mirror…, software pixels in Safari / Firefox) cost in
 * proportion to the PIXELS painted. So:
 *   • RENDER SCALE of the outputs and of the FX board view: 100 / 75 / 50 / 35 %, or AUTO (lowered when the frames run late,
 *     raised again when there is room). The windows stretch the image to their size (the browser's upscale is free).
 *   • Software pixel FX (Safari / Firefox) computed at ½ resolution if asked.
 *   • A hidden / minimised output window is not painted at all.
 * Monitor (top bar ⚡ Perf): frames per second, time of the main loop per frame (JS « CPU ») and its share of the frame budget,
 * the time of the outputs and of the scene painting, late frames (pressure on the GPU / compositor), long tasks, JS memory
 * (Chrome), memory of the canvases on screen, GPU name. A browser cannot read the GPU load itself: late frames with a low
 * JS time point to the GPU.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
const PERF = { mode: 'auto', scale: 1, pix: 1, mon: false, el: null, t0: 0, last: 0, hist: [], intv: [], loopMs: 0, outMs: {}, sceneMs: 0, scenes: 0, late: 0, long: 0, frames: 0, sec: { t: 0 }, stat: {}, lowCount: 0, highCount: 0 };
try { const s = JSON.parse(localStorage.getItem('ustplayer.perf') || '{}'); if (s.mode) PERF.mode = s.mode; if (s.pix) PERF.pix = s.pix; } catch (e) {}
function perfSave() { try { localStorage.setItem('ustplayer.perf', JSON.stringify({ mode: PERF.mode, pix: PERF.pix })); } catch (e) {} }
function perfScale() { return PERF.mode === 'auto' ? PERF.scale : +PERF.mode; }
function perfPixScale() { return PERF.pix; }
function perfFrameStart(ts) {
  const now = performance.now();
  if (PERF.last) { const iv = now - PERF.last; PERF.intv.push(iv); if (iv > 1000 / 60 * 1.6) PERF.late++; }
  PERF.last = now; PERF.t0 = now; PERF.frames++;
}
function perfFrameEnd() {
  const ms = performance.now() - PERF.t0;
  PERF.hist.push(ms); if (PERF.hist.length > 180) PERF.hist.shift();
  if (PERF.intv.length > 180) PERF.intv.splice(0, PERF.intv.length - 180);
  const now = performance.now();
  if (now - PERF.sec.t >= 1000) perfSecond(now);
  if (PERF.mon && now - (PERF._draw || 0) > 250) { PERF._draw = now; perfDraw(); }
}
/** Once a second: statistics, and the AUTO render scale (lowered when frames are late and the outputs cost, raised when there is room). */
function perfSecond(now) {
  const dt = (now - PERF.sec.t) / 1000 || 1, H = PERF.hist.slice(-Math.max(1, Math.round(PERF.frames))), avg = H.reduce((s, x) => s + x, 0) / Math.max(1, H.length);
  const S = PERF.stat;
  S.fps = PERF.frames / dt; S.loop = avg; S.max = Math.max(0, ...H); S.late = PERF.late / dt; S.long = PERF.long;
  S.out = Object.fromEntries(Object.entries(PERF.outMs).map(([k, v]) => [k, v / Math.max(1, PERF.frames)]));
  S.scene = PERF.sceneMs / Math.max(1, PERF.frames); S.scenes = PERF.scenes / dt;
  PERF.frames = 0; PERF.late = 0; PERF.outMs = {}; PERF.sceneMs = 0; PERF.scenes = 0; PERF.long = 0; PERF.sec.t = now;
  if (PERF.mode === 'auto') {
    const outCost = S.scene, busy = S.loop;
    if ((S.fps < 42 || busy > 14) && outCost > 2) { if (++PERF.lowCount >= 2) { PERF.scale = Math.max(.35, +(PERF.scale * .8).toFixed(2)); PERF.lowCount = 0; } PERF.highCount = 0; }
    else if (S.fps > 55 && busy < 7) { if (++PERF.highCount >= 4 && PERF.scale < 1) { PERF.scale = Math.min(1, +(PERF.scale * 1.15).toFixed(2)); PERF.highCount = 0; } PERF.lowCount = 0; }
    else { PERF.lowCount = 0; PERF.highCount = 0; }
  }
  // memory
  const m = performance.memory; S.heap = m ? m.usedJSHeapSize : null; S.heapMax = m ? m.jsHeapSizeLimit : null;
  if (PERF.mon || !S.cvT || now - S.cvT > 5000) { S.cvT = now; let px = 0, n = 0; const docs = [document]; try { if (extW && !extW.closed) docs.push(extW.document); } catch (e) {} try { for (const id in OUTW) if (OUTW[id] && !OUTW[id].closed) docs.push(OUTW[id].document); } catch (e) {} for (const d of docs) for (const c of d.querySelectorAll('canvas')) { px += c.width * c.height; n++; } S.cvMB = px * 4 / 1048576; S.cvN = n; }
}
// time spent in the outputs and in the scene painting (all outputs + FX board)
{ const _ew = ewPaint; ewPaint = function (win, S, outId) { const t = performance.now(); try { return _ew.apply(this, arguments); } finally { PERF.outMs[outId || 'main'] = (PERF.outMs[outId || 'main'] || 0) + performance.now() - t; } }; }
{ const _sp = scenePaint; scenePaint = function () { const t = performance.now(); try { return _sp.apply(this, arguments); } finally { PERF.sceneMs += performance.now() - t; PERF.scenes++; } }; }
try { new PerformanceObserver(l => { PERF.long += l.getEntries().length; }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
const PERF_GPU = (() => { try { const c = document.createElement('canvas'), g = c.getContext('webgl'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : (g ? g.getParameter(g.RENDERER) : 'WebGL indisponible'); } catch (e) { return '?'; } })();

/* ---- the monitor panel ---- */
function perfBuild() {
  const el = document.createElement('div'); el.id = 'perf-mon'; el.className = 'perf-mon'; el.style.display = 'none';
  el.innerHTML = `<div class="pf-h"><b>⚡ Performance</b><span class="pf-x" title="Fermer">×</span></div>
    <canvas class="pf-cv" width="300" height="70"></canvas>
    <div class="pf-g"></div>
    <div class="pf-ctl">
      <label title="Résolution de calcul des sorties et de la vue « FX board » (les fenêtres agrandissent l'image). AUTO : baisse quand les images sont en retard, remonte quand il y a de la marge.">Rendu des sorties <select data-p="mode"><option value="auto">Auto</option><option value="1">100 %</option><option value=".75">75 %</option><option value=".5">50 %</option><option value=".35">35 %</option></select></label>
      <label title="FX calculés pixel par pixel (Safari, Firefox : filtres SVG non pris en charge par le canvas)">FX logiciels <select data-p="pix"><option value="1">pleine résolution</option><option value=".5">½ résolution</option></select></label>
      <label title="Quand la sortie est en plein écran, les aperçus du board tournent à 12 images/s"><input type="checkbox" data-p="lite"> board allégé en projection</label>
    </div>`;
  document.body.appendChild(el); PERF.el = el;
  el.querySelector('.pf-x').onclick = () => perfToggle(false);
  el.addEventListener('change', e => {
    const k = e.target.dataset.p; if (!k) return;
    if (k === 'mode') { PERF.mode = e.target.value; if (PERF.mode === 'auto') PERF.scale = 1; }
    else if (k === 'pix') PERF.pix = +e.target.value;
    else if (k === 'lite') { EW_LITE = e.target.checked; try { localStorage.setItem('ustplayer.ewlite', EW_LITE ? '1' : '0'); } catch (er) {} const c = document.getElementById('ew-lite'); if (c) c.checked = EW_LITE; }
    perfSave(); perfDraw();
  });
  el.querySelector('.pf-h').addEventListener('pointerdown', e => {
    if (e.target.closest('.pf-x')) return; const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => { el.style.left = Math.max(0, ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
}
function perfToggle(on) {
  if (!PERF.el) perfBuild();
  PERF.mon = on == null ? !PERF.mon : on;
  PERF.el.style.display = PERF.mon ? 'flex' : 'none';
  document.getElementById('btn-perf')?.classList.toggle('on', PERF.mon);
  if (PERF.mon) { PERF.stat.cvT = 0; perfDraw(); }
}
const pfMB = b => (b / 1048576).toFixed(0) + ' Mo';
function perfDraw() {
  if (!PERF.el || !PERF.mon) return;
  const S = PERF.stat, el = PERF.el, budget = 1000 / 60;
  // graph: time of the main loop per frame (bars) and frame interval (line), budget at 16.7 ms
  const c = el.querySelector('.pf-cv'), g = c.getContext('2d'), W = c.width, H = c.height, max = 50, y = v => H - Math.min(1, v / max) * H;
  g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, 0, W, H);
  const h = PERF.hist, iv = PERF.intv, n = 180, bw = W / n;
  h.forEach((v, i) => { const x = (n - h.length + i) * bw; g.fillStyle = v > budget ? 'rgba(255,120,90,.85)' : v > budget * .6 ? 'rgba(255,200,100,.8)' : 'rgba(120,200,255,.7)'; g.fillRect(x, y(v), Math.max(1, bw - .3), H - y(v)); });
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); iv.forEach((v, i) => { const x = (n - iv.length + i) * bw + bw / 2; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); }); g.stroke();
  g.strokeStyle = 'rgba(123,224,138,.8)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, y(budget)); g.lineTo(W, y(budget)); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '9px sans-serif'; g.fillText('16,7 ms (60 i/s)', 4, y(budget) - 3); g.fillText('50 ms', 4, 10);
  const pct = v => Math.round(100 * v / budget) + ' %', col = (v, a, b) => v > b ? 'bad' : v > a ? 'mid' : 'ok';
  const outs = Object.entries(S.out || {}).map(([k, v]) => `<span>${k === 'main' ? 'Sortie principale' : (typeof OUTS !== 'undefined' && (OUTS.find(o => o.id === k) || {}).name) || k}</span><b>${v.toFixed(1)} ms</b>`).join('');
  el.querySelector('.pf-g').innerHTML = `
    <span>Images / s</span><b class="${S.fps < 40 ? 'bad' : S.fps < 55 ? 'mid' : 'ok'}">${(S.fps || 0).toFixed(0)}</b>
    <span title="Temps de calcul JavaScript de la boucle principale par image (moyenne / pire)">CPU (boucle)</span><b class="${col(S.loop || 0, 8, 14)}">${(S.loop || 0).toFixed(1)} ms · ${pct(S.loop || 0)} <i>max ${(S.max || 0).toFixed(0)}</i></b>
    <span title="Peinture de la scène (planes, FX) pour les sorties et la vue FX board">dont scène + FX</span><b class="${col(S.scene || 0, 5, 10)}">${(S.scene || 0).toFixed(1)} ms <i>${(S.scenes || 0).toFixed(0)}/s</i></b>
    ${outs}
    <span title="Images arrivées en retard (intervalle > 1,6 × 16,7 ms) : charge du GPU / du compositeur quand le CPU est bas">Images en retard</span><b class="${(S.late || 0) > 6 ? 'bad' : (S.late || 0) > 1 ? 'mid' : 'ok'}">${(S.late || 0).toFixed(0)} /s</b>
    <span title="Tâches de plus de 50 ms (Chrome)">Tâches longues</span><b class="${S.long ? 'mid' : 'ok'}">${S.long || 0} /s</b>
    <span>Mémoire JS</span><b>${S.heap != null ? pfMB(S.heap) + ' / ' + pfMB(S.heapMax) : '<i>Chrome seulement</i>'}</b>
    <span title="Pixels des canvas à l'écran (board, sorties, éditeurs) × 4 octets : une approximation de la mémoire d'images (souvent en GPU)">Mémoire images</span><b>${(S.cvMB || 0).toFixed(0)} Mo <i>${S.cvN || 0} canvas</i></b>
    <span>GPU</span><b class="pf-gpu" title="${PERF_GPU}">${PERF_GPU}</b>
    <span>Rendu des sorties</span><b class="${perfScale() < 1 ? 'mid' : 'ok'}">${Math.round(perfScale() * 100)} %${PERF.mode === 'auto' ? ' <i>auto</i>' : ''} · ${outW}×${outH} → ${Math.round(outW * perfScale())}×${Math.round(outH * perfScale())}</b>`;
  const q = k => el.querySelector(`[data-p="${k}"]`); q('mode').value = String(PERF.mode); q('pix').value = String(PERF.pix); q('lite').checked = !!EW_LITE;
}
(function () {
  const g = document.getElementById('btn-graph'); if (!g) return;
  const b = document.createElement('button'); b.className = 'toggle-btn'; b.id = 'btn-perf'; b.textContent = '⚡ Perf';
  b.title = 'Performance : images/s, CPU, mémoire, GPU, coût des sorties et des FX ; résolution de rendu des sorties (auto)';
  g.insertAdjacentElement('afterend', b); b.addEventListener('click', () => perfToggle());
})();
window.PERF_READY = true;
