// ===== 13r PREVIEW / PROGRAMME + FX ON THE BOARD (v111) =====
// PREVIEW: the outputs keep showing the programme (the scene as it was when PREVIEW was switched on: planes, signs, FX
// settings, still animated) while the board is free: prepare a tableau, edit, test a sequence. « Envoyer ▶ » sends the
// board to the outputs (cross-fade of « Fondu » beats) and leaves PREVIEW: the outputs follow the board again.
// FX BOARD: shows on the board the composed image (composition FX of the planes / master: écho, rémanence, miroir…),
// at reduced resolution, over the live items (point frames and handles stay on top).
var PV = { on: false, prog: null, fade: null, fxOn: false, dur: 1, n: 0 };
var PV_LIVE = false, PV_TAG = '';
function pvCapture() {
  const st = tbxClone(tbxCapture());
  return {
    n: ++PV.n,
    planes: st.planes.map(p => Object.assign(plMeta(p.name), { vis: p.vis !== false, opa: p.opa == null ? 100 : p.opa, blend: p.blend || 'normal', outs: p.outs, fx: p.fx, kind: p.kind, bg: p.bg ? JSON.parse(JSON.stringify(p.bg)) : undefined, st: p.st })),
    fxb: JSON.parse(JSON.stringify(FXB || [])),
    fxm: (FXM || []).slice()
  };
}
/** Paints one source into ctx: null = the live board, else a programme (globals swapped for the time of the drawing). */
function pvDraw(ctx, W, H, outId, prog) {
  if (!prog) { PV_TAG = ''; try { return _pvScene(ctx, W, H, outId); } finally { PV_TAG = ''; } }
  const sPL = PL, sB = FXB, sM = FXM;
  try {
    PL = { list: prog.planes, cur: -1 };
    FXB = prog.fxb; FXM = prog.fxm; fxMasterG = null; PV_TAG = '|pgm' + prog.n;
    _pvScene(ctx, W, H, outId);
  } finally { PL = sPL; FXB = sB; FXM = sM; fxMasterG = null; PV_TAG = ''; }
}
const pvOffC = new WeakMap();
function pvOff(doc, k, W, H) {
  let m = pvOffC.get(doc);
  if (!m) { m = {}; pvOffC.set(doc, m); }
  let c = m[k];
  if (!c) c = m[k] = doc.createElement('canvas');
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  return c;
}
const _pvScene = scenePaint;
scenePaint = function (ctx, W, H, outId) {
  if (PV_LIVE || (!PV.on && !PV.fade)) return _pvScene(ctx, W, H, outId);
  const cur = PV.on ? PV.prog : null, F = PV.fade;
  if (F) {
    const a = (performance.now() - F.t0) / Math.max(1, F.ms);
    if (a < 1) {
      const doc = ctx.canvas.ownerDocument || document, A = pvOff(doc, 'a', W, H), B = pvOff(doc, 'b', W, H);
      pvDraw(A.getContext('2d'), W, H, outId, F.from);
      pvDraw(B.getContext('2d'), W, H, outId, cur);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1 - a; ctx.drawImage(A, 0, 0);
      ctx.globalAlpha = a; ctx.drawImage(B, 0, 0);
      ctx.restore();
      return;
    }
    PV.fade = null;
  }
  pvDraw(ctx, W, H, outId, cur);
};
function pvFadeFrom(from) {
  const ms = Math.max(0, +PV.dur || 0) * 60 / Math.max(1, bpm) * 1000;
  PV.fade = ms > 0 ? { from, t0: performance.now(), ms } : null;
}
function pvSet(on) {
  on = !!on;
  if (on === PV.on) return;
  if (on) { PV.prog = pvCapture(); PV.on = true; PV.fade = null; kbToast('PREVIEW : la sortie garde le programme, le board est libre'); }
  else { const from = PV.prog; PV.on = false; pvFadeFrom(from); PV.prog = null; kbToast('Sortie = board'); }
  pvUI();
}
/** Envoyer ▶ : the board goes to the outputs, PREVIEW ends. */
function pvGo() {
  if (!PV.on) return;
  pvSet(false);
}
function pvUI() {
  const oa = getOA();
  if (oa) { oa.classList.toggle('pv-on', PV.on); oa.classList.toggle('pv-fxon', PV.fxOn); }
  document.querySelectorAll('[data-pv]').forEach(b => {
    const k = b.dataset.pv;
    if (k === 'pv') b.classList.toggle('on', PV.on);
    else if (k === 'fx') b.classList.toggle('on', PV.fxOn);
    else if (k === 'go') b.classList.toggle('dim', !PV.on);
  });
  let bd = document.getElementById('pv-badge');
  const board = document.getElementById('board');
  if (PV.on && board) {
    if (!bd) { bd = document.createElement('div'); bd.id = 'pv-badge'; board.appendChild(bd); }
    bd.textContent = 'PREVIEW — la sortie montre le programme · « Envoyer ▶ » pour jouer le board';
  } else if (bd) bd.remove();
  if (!PV.fxOn) { const c = document.getElementById('pv-fx'); if (c) c.remove(); }
}
/* ---- FX board: the composed image over the live board ---- */
let pvFxT = 0;
function pvFxTick() {
  if (!PV.fxOn) return;
  const now = performance.now();
  if (now - pvFxT < 45) return;   // about 20 images / s
  pvFxT = now;
  const oa = getOA();
  if (!oa) return;
  let c = document.getElementById('pv-fx');
  if (!c) {
    c = document.createElement('canvas');
    c.id = 'pv-fx';
    oa.insertBefore(c, document.getElementById('meta-layer'));
  }
  const k = Math.max(.15, Math.min(1, zoom * (window.devicePixelRatio || 1), 1280 / Math.max(1, outW)) * (window.PERF_READY ? perfScale() : 1)), W = Math.max(2, Math.round(outW * k)), H = Math.max(2, Math.round(outH * k));
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  c.style.width = outW + 'px'; c.style.height = outH + 'px';
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
  x.fillStyle = oa.style.background || getComputedStyle(oa).backgroundColor || '#080808';
  x.fillRect(0, 0, W, H);
  PV_LIVE = true; PV_TAG = '|board';
  try { _pvScene(x, W, H); } catch (e) {} finally { PV_LIVE = false; PV_TAG = ''; }
}
const _pvBrdTick = brdTick;
brdTick = function () { _pvBrdTick.apply(this, arguments); try { pvFxTick(); } catch (e) {} };
/* ---- buttons in the board bar (after the tableaux) ---- */
const _pvTbxRender = tbxRender;
tbxRender = function (bar) {
  _pvTbxRender(bar);
  if (!bar) return;
  const s = document.createElement('div');
  s.className = 'pv-strip';
  s.innerHTML = '<span class="pv-sep"></span>' +
    '<div class="pvb" data-pv="fx" title="Montrer sur le board l\'image composée (FX de composition des plans et du master : écho, rémanence, miroir…), pour vérifier">FX board</div>' +
    '<div class="pvb pv" data-pv="pv" title="PREVIEW : la sortie garde le programme (la scène telle qu\'au passage en preview), le board est libre pour préparer un tableau ou une séquence">PREVIEW</div>' +
    '<input class="pv-dur" type="number" min="0" max="32" step="0.25" value="' + PV.dur + '" title="Fondu vers la sortie, en temps (0 = coupure)"><span class="pv-u">t</span>' +
    '<div class="pvb go" data-pv="go" title="Envoyer le board à la sortie (fondu) et quitter la preview">Envoyer ▶</div>';
  bar.appendChild(s);
  pvUI();
};
document.getElementById('stage-tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-pv]');
  if (!b) return;
  e.stopPropagation();
  const k = b.dataset.pv;
  if (k === 'fx') { PV.fxOn = !PV.fxOn; pvUI(); }
  else if (k === 'pv') pvSet(!PV.on);
  else if (k === 'go') pvGo();
});
document.getElementById('stage-tabs').addEventListener('change', e => {
  if (e.target.classList && e.target.classList.contains('pv-dur')) PV.dur = Math.max(0, Math.min(32, +e.target.value || 0));
});
if (typeof stageTabsRender === 'function') stageTabsRender();

