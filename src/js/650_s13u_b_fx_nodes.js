// ===== 13u-b FX NODES — links (v116): Shift + drag a node (chain or bank) onto a link inserts it there;
// right-click a link = menu (erase the link, cut the chain there, insert an effect there). =====
function FX_ORDER_IDS() { const T = fxTarget(); return T.none ? [] : T.ids.slice(); }
function fxWireAt(x, y) {
  let best = null, bd = 1e9;
  fxBox.querySelectorAll('.fx-wire[data-w]').forEach(w => {
    const r = w.getBoundingClientRect();
    const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0, dy = Math.abs(y - (r.top + r.height / 2));
    if (dx <= 10 && dy <= 14) { const d = dx + dy; if (d < bd) { bd = d; best = w; } }
  });
  return best;
}
let FX_INS = null;   // insertion index for the next « + FX » (set by the link menu)
function fxInsAt(ids, id) {
  if (FX_INS != null && FX_INS >= 0 && FX_INS <= ids.length) ids.splice(FX_INS, 0, id); else ids.push(id);
  FX_INS = null;
}
fxBox.addEventListener('contextmenu', e => {
  const w = e.target.closest('.fx-wire[data-w]');
  if (!w) return;
  e.preventDefault(); e.stopPropagation();
  const k = +w.dataset.w, ids = FX_ORDER_IDS(), nm = id => '« ' + ((fxById(id) || {}).name || 'FX') + ' »';
  const items = [];
  if (ids.length) {
    const victim = k < ids.length ? k : k - 1;
    items.push({ label: 'Effacer le lien — retirer ' + nm(ids[victim]) + ' de la chaîne (reste dans la banque)', action: () => fxSetChain(a => { a.splice(victim, 1); }) });
    if (k < ids.length && k > 0) items.push({ label: 'Couper la chaîne ici — retirer l\'aval (' + (ids.length - k) + ' FX)', action: () => fxSetChain(a => { a.splice(k); }) });
  }
  items.push({ label: 'Insérer un nouvel effet ici…', action: () => {
    FX_INS = k;
    const a = document.getElementById('fx-add');
    a.focus();
    try { a.showPicker(); } catch (_) { kbToast('Choisissez l\'effet dans « + FX » : il sera inséré sur ce lien'); }
  } });
  FXB.filter(f => !ids.includes(f.id)).slice(0, 8).forEach(f => items.push({ label: 'Insérer de la banque : ' + String(f.name), action: () => fxSetChain(a => { a.splice(Math.min(k, a.length), 0, f.id); FX_SEL = f.id; }) }));
  sCtxMenu(e.clientX, e.clientY, items);
}, true);
document.getElementById('fx-add').addEventListener('blur', () => setTimeout(() => { if (!document.getElementById('fx-add').value) FX_INS = null; }, 300));

