/* ════════════════════════════════════════════════════════════════════════════
 * 🧭 SECTION 13l — SEPARATE OUTPUTS (routing)   (new in v99)
 *
 * OUTS = the outputs: « Main » (the output window of before, always there) + outputs the user creates (OUT 2, OUT 3…).
 * Kind of an output: 'window' (a browser window, works now), 'ip' (network address) and 'tablet' (direct tablet): the last two
 * are recorded but not transmitted yet (to come).
 * Routing: a sign goes to the outputs of its point (asgn[i].outs, set from the point menu or the « Point sélectionné » column),
 * otherwise to the outputs of its plane (PL.list[k].outs, « Plans » column), otherwise to Main. Example: point 3 of plane 2 =
 * Main + OUT 2. The board always shows everything; each output window draws only what is routed to it. Snapshot = Main.
 * Saved with the project (board.brd.outs); the plane and point settings with planes / tableaux.
 * ════════════════════════════════════════════════════════════════════════════ */
var OUTS = [{ id: 'main', name: 'Main', kind: 'window', addr: '' }];
var OUTW = {};   // id -> window (extra outputs; Main is extW)
var OUTK = { window: 'Fenêtre', ip: 'Adresse IP (à venir)', tablet: 'Tablette (à venir)' };
function outById(id) { return OUTS.find(o => o.id === id); }
function outsOf(a, plane) {
  const ok = l => Array.isArray(l) && l.length && l.some(id => outById(id));
  if (a && ok(a.outs)) return a.outs.filter(id => outById(id));
  if (plane && ok(plane.outs)) return plane.outs.filter(id => outById(id));
  return ['main'];
}
function outRouted(a, plane, outId) {
  return !outId || outsOf(a, plane).includes(outId);
}
function outShort(id) {
  if (id === 'main') return 'M';
  const o = outById(id);
  return o ? (o.name.match(/\d+/) || [o.name.slice(0, 2)])[0] : '?';
}
/** Opens / closes the window of an extra output. */
function outToggleWin(id) {
  const o = outById(id);
  if (!o) return;
  if (id === 'main') { togEW(); outUI(); return; }
  const w = OUTW[id];
  if (w && !w.closed) { w.close(); delete OUTW[id]; outUI(); return; }
  if (o.kind !== 'window') { kbToast(OUTK[o.kind] + ' : la transmission n\'est pas encore disponible'); return; }
  const asp = outW / outH, ww = Math.min(960, screen.width * .6), wh = Math.round(ww / asp);
  const nw = window.open('', 'ust_out_' + id, 'width=' + ww + ',height=' + wh + ',resizable=yes');
  if (!nw) { kbToast('Fenêtre bloquée par le navigateur'); return; }
  nw.document.write('<!DOCTYPE html><html><head><title>UST Player — ' + o.name.replace(/[<&]/g, '') + '</title><style>*{margin:0;padding:0}body{overflow:hidden;background:#000}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="ec"></canvas>' +
    '<scr' + 'ipt>(function f(){try{if(window.opener&&window.opener.__ustPump)window.opener.__ustPump();}catch(e){}requestAnimationFrame(f);})();' +
    'document.addEventListener("dblclick",function(){try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();}catch(e){}});<\/script></body></html>');
  nw.document.close();
  OUTW[id] = nw;
  OUTW[id]._st = {};
  outUI();
}
/** Paints every open extra output window (called by the main loop). */
function outsPaint() {
  if (!OUTW) return;
  for (const id in OUTW) {
    const w = OUTW[id];
    if (!w || w.closed) { delete OUTW[id]; outUI(); continue; }
    ewPaint(w, w._st || (w._st = {}), id);
  }
}
function outAdd() {
  let n = 2;
  while (OUTS.some(o => o.name === 'OUT ' + n)) n++;
  OUTS.push({ id: 'o' + Date.now().toString(36), name: 'OUT ' + n, kind: 'window', addr: '' });
  outUI();
}
/** Removes an output and every routing to it (live board, planes, tableaux). */
function outDel(id) {
  if (id === 'main') return;
  const o = outById(id);
  uiConfirm('Supprimer la sortie « ' + o.name + ' » ? Les signes qui n\'allaient que là repasseront sur leur plan / Main.', () => {
    if (OUTW[id] && !OUTW[id].closed) OUTW[id].close();
    delete OUTW[id];
    OUTS = OUTS.filter(x => x.id !== id);
    const scrub = obj => {
      if (!obj || typeof obj !== 'object') return;
      if (Array.isArray(obj.outs)) { obj.outs = obj.outs.filter(x => x !== id); if (!obj.outs.length) delete obj.outs; }
      for (const k in obj) if (k !== 'cvs' && obj[k] && typeof obj[k] === 'object') scrub(obj[k]);
    };
    scrub(asgn); scrub(PL.list); TBX.list.forEach(t => scrub(t.st));
    outUI(); bPTs(); rH();
  }, null, 'Supprimer');
}
/* ---- routing edits ---- */
function outToggleRoute(T, id) {
  const P = PL.list[PL.cur];
  T = T.filter(i => asgn[i]);
  if (!T.length) { kbToast('Sélectionnez un point occupé'); return; }
  const on = !outsOf(asgn[T[0]], P).includes(id);
  T.forEach(i => {
    const a = asgn[i], cur = outsOf(a, P).slice();
    let nx = on ? [...new Set(cur.concat(id))] : cur.filter(x => x !== id);
    if (!nx.length) { kbToast('Un signe va au moins vers une sortie'); return; }
    const pd = outsOf(null, P);
    if (nx.length === pd.length && nx.every(x => pd.includes(x))) delete a.outs;   // same as the plane: inherits
    else a.outs = OUTS.map(o => o.id).filter(x => nx.includes(x));
  });
  bPTs(); rH(); outUI();
}
function outInherit(T) {
  T.forEach(i => { if (asgn[i]) delete asgn[i].outs; });
  bPTs(); rH(); outUI();
}
function outTogglePlane(id) {
  const P = PL.list[PL.cur], cur = outsOf(null, P).slice(), on = !cur.includes(id);
  let nx = on ? [...new Set(cur.concat(id))] : cur.filter(x => x !== id);
  if (!nx.length) { kbToast('Un plan va au moins vers une sortie'); return; }
  if (nx.length === 1 && nx[0] === 'main') delete P.outs;
  else P.outs = OUTS.map(o => o.id).filter(x => nx.includes(x));
  bPTs(); plUI(); outUI();
}
/** Chips (one per output) for a set of outputs; on = in the set. */
function outChips(cur, attr) {
  return OUTS.map(o => '<span class="oc' + (cur.includes(o.id) ? ' on' : '') + '" ' + attr + '="' + o.id + '" title="' + o.name.replace(/"/g, '') + (o.kind !== 'window' ? ' — ' + OUTK[o.kind] : '') + '">' + o.name.replace(/[<&]/g, '') + '</span>').join('');
}
/* ---- UI: Out panel, Point sélectionné, Plans ---- */
function outUI() {
  const L = document.getElementById('outs-list');
  if (L) {
    L.innerHTML = OUTS.map(o => {
      const open = o.id === 'main' ? !!(extW && !extW.closed) : !!(OUTW[o.id] && !OUTW[o.id].closed);
      return '<div class="out-row" data-o="' + o.id + '"><span class="out-nm" title="Double-clic : renommer">' + o.name.replace(/[<&]/g, '') + '</span>' +
        (o.id === 'main' ? '<span class="out-kind">Fenêtre</span>' : '<select class="out-kind-sel">' + Object.keys(OUTK).map(k => '<option value="' + k + '"' + (k === o.kind ? ' selected' : '') + '>' + OUTK[k] + '</option>').join('') + '</select>') +
        (o.kind === 'window' ? '<span class="out-btn' + (open ? '' : ' primary') + ' out-open">' + (open ? 'Fermer' : 'Ouvrir') + '</span>' : '<input class="send-input out-addr" placeholder="' + (o.kind === 'ip' ? 'IP:port' : 'nom de la tablette') + '" value="' + (o.addr || '').replace(/"/g, '') + '">') +
        (o.id === 'main' ? '' : '<span class="out-del" title="Supprimer cette sortie">×</span>') + '</div>';
    }).join('');
  }
  const P = PL && PL.list[PL.cur];
  const ps = document.getElementById('pl-outs');
  if (ps && P) ps.innerHTML = outChips(outsOf(null, P), 'data-po');
  const a = sPT !== null ? asgn[sPT] : null, ss = document.getElementById('sel-outs');
  if (ss) ss.innerHTML = a ? outChips(outsOf(a, P), 'data-so') + (a.outs ? '<span class="oc inh" data-so="__inh" title="Revenir aux sorties du plan">↺ plan</span>' : '<span class="oc-inh">(comme le plan)</span>') : '<span class="oc-inh">—</span>';
}
document.getElementById('outs-list').addEventListener('click', e => {
  const r = e.target.closest('.out-row');
  if (!r) return;
  const id = r.dataset.o;
  if (e.target.closest('.out-open')) outToggleWin(id);
  else if (e.target.closest('.out-del')) outDel(id);
});
document.getElementById('outs-list').addEventListener('dblclick', e => {
  const n = e.target.closest('.out-nm');
  if (!n) return;
  const o = outById(n.closest('.out-row').dataset.o);
  uiPrompt('Nom de la sortie', o.name, v => { if (v && v.trim()) { o.name = v.trim().slice(0, 24); outUI(); plUI(); } });
});
document.getElementById('outs-list').addEventListener('change', e => {
  const r = e.target.closest('.out-row');
  if (!r) return;
  const o = outById(r.dataset.o);
  if (e.target.classList.contains('out-kind-sel')) { o.kind = e.target.value; if (o.kind !== 'window' && OUTW[o.id]) { OUTW[o.id].close(); delete OUTW[o.id]; } outUI(); }
  else if (e.target.classList.contains('out-addr')) o.addr = e.target.value.trim();
});
document.getElementById('outs-add').addEventListener('click', outAdd);
document.getElementById('pl-outs').addEventListener('click', e => {
  const c = e.target.closest('[data-po]');
  if (c) outTogglePlane(c.dataset.po);
});
document.getElementById('pl-outs-all').addEventListener('click', () => {
  const T = Object.keys(asgn).map(Number).filter(i => asgn[i] && asgn[i].outs);
  if (!T.length) { kbToast('Tous les points suivent déjà le plan'); return; }
  outInherit(T);
  kbToast(T.length + ' point' + (T.length > 1 ? 's suivent' : ' suit') + ' maintenant le plan');
});
document.getElementById('sel-outs').addEventListener('click', e => {
  const c = e.target.closest('[data-so]');
  if (!c) return;
  const T = mSel.size ? [...mSel] : (sPT !== null ? [sPT] : []);
  if (c.dataset.so === '__inh') outInherit(T);
  else outToggleRoute(T, c.dataset.so);
});
const _rH2 = rH;
rH = function() { _rH2(); outUI(); };
const _plUI = plUI;
plUI = function() { _plUI(); outUI(); };
/* tags on the frames: outputs of the point when it is not just Main */
const _rpTags = rpTags;
rpTags = function() {
  _rpTags();
  if (!PL) return;
  const P = PL.list[PL.cur];
  mEl.querySelectorAll('.pt-frame').forEach(fr => {
    fr.querySelector('.out-tag')?.remove();
    const a = asgn[fr.dataset.i];
    if (!a) return;
    const l = outsOf(a, P);
    if (l.length === 1 && l[0] === 'main') return;
    const s = document.createElement('span');
    s.className = 'out-tag' + (a.outs ? ' own' : '');
    s.textContent = '⇥ ' + l.map(outShort).join('+');
    s.style.fontSize = (10 / Math.max(.05, zoom)) + 'px';
    s.title = 'Sorties : ' + l.map(id => outById(id).name).join(' + ') + (a.outs ? '' : ' (comme le plan)');
    fr.appendChild(s);
  });
};
/* point menu: outputs row */
function pmOutRow(T) {
  const P = PL.list[PL.cur], occ = T.filter(i => asgn[i]), cur = occ.length ? outsOf(asgn[occ[0]], P) : [];
  return { html: '<div class="pm-row">' + OUTS.map(o => '<span data-o="' + o.id + '"' + (cur.includes(o.id) ? ' class="on"' : '') + '>' + o.name.replace(/[<&]/g, '') + '</span>').join('') +
    (occ.some(i => asgn[i].outs) ? '<span data-o="__inh">↺ comme le plan</span>' : '') + '<span data-o="__new">+ sortie</span></div>', bind: el => el.addEventListener('click', e => {
    const id = e.target.dataset.o;
    if (!id) return;
    if (id === '__new') { outAdd(); pmReopen(); return; }
    if (id === '__inh') outInherit(occ);
    else outToggleRoute(occ, id);
    pmReopen();
  }) };
}
outUI();

/* v106 — RESOURCES of the ecosystem (what the individuals eat / reject) in the outputs and in the plane's FX: drawn in canvas
   with the USTc plane (output windows, snapshot, the plane's board layer when inactive), so the plane's opacity, blend, FX and
   outputs apply to them too; on the live board their SVG layer gets the plane's FX. */
function ucResDraw(ctx, scl, ox, oy) {
  if (typeof ucW === 'undefined' || !ucW || !ucW.dechets || !ucW.dechets.length) return;
  for (const p of ucW.dechets) {
    let P;
    try { P = USTC.primsDechet(ucW, p); } catch (e) { continue; }
    ctx.save();
    ctx.translate(ox + p.x * scl, oy + p.y * scl);
    ctx.rotate(P.rot || 0);
    try { USTC.dessine(ctx, P, 0, 0, Math.max(3, p.r) * scl, '#fff'); } catch (e) {}
    ctx.restore();
  }
}
/** Should plane k (meta p) carry the resources? The USTc plane; without one, the live plane while the ecosystem is active. */
function ucResOn(p, k) {
  const u = typeof ucPlaneIdx === 'function' ? ucPlaneIdx() : -1;
  if (u >= 0) return k === u;
  return k === PL.cur && typeof ucActif !== 'undefined' && ucActif;
}

