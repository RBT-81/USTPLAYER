/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13o — PIPETTE on every colour selector   (new in v102)
 * Each <input type="color"> of the app (player, USTp editor, USTa editor, FX, USTc…, also those created later: a
 * MutationObserver decorates them) gets a pipette button. With the browser's EyeDropper (Chrome / Edge) the pick works
 * anywhere on the screen (the board, the output window, another application); otherwise the next click on the BOARD picks the
 * colour of the scene at that place (rendered like the Main output). The colour goes into the selector as if typed (input +
 * change events: the app reacts as usual). Échap cancels.
 * ════════════════════════════════════════════════════════════════════════════ */
const PIP_SVG = '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M13.3 2.7a1.9 1.9 0 0 0-2.7 0L9 4.3 8.3 3.6 7.2 4.7l.7.7-5 5V13h2.6l5-5 .7.7 1.1-1.1-.7-.7 1.6-1.6a1.9 1.9 0 0 0 0-2.7zM4 12H3v-1l4.6-4.6 1 1L4 12z" fill="currentColor"/></svg>';
let pipTarget = null;
function pipSet(inp, hex) {
  if (!inp || !/^#[0-9a-f]{6}$/i.test(hex)) return;
  inp.value = hex.toLowerCase();
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  kbToast('Couleur ' + hex.toLowerCase());
}
/** Fallback: the colour of the scene (Main output render) at the clicked place of the board. */
function pipSceneAt(clientX, clientY) {
  const q = toOut(clientX, clientY), c = document.createElement('canvas');
  c.width = outW; c.height = outH;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = boardBgColor || '#080808';
  x.fillRect(0, 0, outW, outH);
  try { scenePaint(x, outW, outH, 'main'); } catch (e) {}
  const d = x.getImageData(Math.max(0, Math.min(outW - 1, Math.round(q.x))), Math.max(0, Math.min(outH - 1, Math.round(q.y))), 1, 1).data;
  return '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
}
function pipEnd() {
  pipTarget = null;
  document.documentElement.classList.remove('pip-on');
}
async function pipStart(inp) {
  if (window.EyeDropper) {
    try { const r = await new EyeDropper().open(); pipSet(inp, r.sRGBHex); } catch (e) {}   // cancelled: nothing
    return;
  }
  pipTarget = inp;
  document.documentElement.classList.add('pip-on');
  kbToast('Pipette : cliquez sur le board (Échap : annuler)');
}
document.addEventListener('pointerdown', e => {
  if (!pipTarget) return;
  if (e.target.closest && e.target.closest('.pip-btn')) return;
  const oa = getOA(), r = oa.getBoundingClientRect();
  e.preventDefault();
  e.stopPropagation();
  const inp = pipTarget;
  pipEnd();
  if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) pipSet(inp, pipSceneAt(e.clientX, e.clientY));
  else kbToast('Pipette annulée (cliquez sur le board)');
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pipTarget) { pipEnd(); kbToast('Pipette annulée'); } }, true);
/** Adds the pipette button after a colour input (after its swatch wrapper when it is hidden inside one). */
function pipDecorate(inp) {
  if (!inp || inp.dataset.pip) return;
  inp.dataset.pip = '1';
  const b = document.createElement('span');
  b.className = 'pip-btn';
  b.title = window.EyeDropper ? 'Pipette : prendre une couleur n\'importe où à l\'écran' : 'Pipette : prendre une couleur sur le board';
  b.innerHTML = PIP_SVG;
  b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); pipStart(inp); });
  // a selector hidden over a swatch (invisible / absolutely placed input): the button goes after the swatch
  let cs = null;
  try { cs = getComputedStyle(inp); } catch (e) {}
  const over = cs && (cs.position === 'absolute' || +cs.opacity < .1);
  const host = inp.parentElement && (over || /color-sw|swatch/.test(inp.parentElement.className)) && inp.parentElement.children.length <= 2 ? inp.parentElement : inp;
  host.after(b);
}
function pipScan(root) {
  (root.querySelectorAll ? root.querySelectorAll('input[type="color"]') : []).forEach(pipDecorate);
  if (root.matches && root.matches('input[type="color"]')) pipDecorate(root);
}
pipScan(document);
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) {
    if (n.nodeType !== 1 || n.namespaceURI === 'http://www.w3.org/2000/svg' || n.tagName === 'CANVAS') continue;   // the board's SVG / canvases change every frame
    if (n.tagName === 'INPUT' ? n.type === 'color' : n.querySelector('input[type="color"]')) pipScan(n);
  }
}).observe(document.body, { childList: true, subtree: true });


