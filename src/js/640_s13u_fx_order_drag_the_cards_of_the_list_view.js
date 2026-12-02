// ===== 13u FX ORDER — drag the cards of the list view to reorder the chain (v116) =====
/* In the « Liste » view, a card dragged by its header (grip ⠿, type, empty space — not the name field or the buttons)
   shows an insertion line between the cards; dropping inside the FX column moves the effect there in the chain.
   Dropping on a level tab still sends it to that level (v104 handler); dropping elsewhere changes nothing. */
fxBox.addEventListener('pointerdown', e => {
  if (e.button !== 0 || FX_VIEW !== 'liste') return;
  const h = e.target.closest('.fx-h');
  if (!h || e.target.closest('input,select,.fx-b,.fx-on')) return;
  const card = h.closest('.fx-card');
  if (!card) return;
  const id = card.dataset.fx, i0 = +card.dataset.i, x0 = e.clientX, y0 = e.clientY;
  let on = false, ins = null, j = null;
  const place = ev => {
    const cards = [...fxBox.querySelectorAll('.fx-card')];
    const br = fxBox.getBoundingClientRect();
    if (ev.clientX < br.left - 20 || ev.clientX > br.right + 20 || ev.clientY < br.top - 30 || ev.clientY > br.bottom + 30 || fxTabAt(ev.clientX, ev.clientY)) {
      j = null; if (ins) ins.remove(); return;
    }
    let k = cards.length;
    for (let q = 0; q < cards.length; q++) { const r = cards[q].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { k = q; break; } }
    j = k;
    if (!ins) { ins = document.createElement('div'); ins.className = 'fx-ins'; }
    if (k < cards.length) fxBox.insertBefore(ins, cards[k]); else if (cards.length) cards[cards.length - 1].after(ins);
  };
  const mv = ev => {
    if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; card.classList.add('fx-dragging'); document.body.classList.add('fx-reordering'); }
    place(ev);
  };
  const up = ev => {
    document.removeEventListener('pointermove', mv, true);
    document.removeEventListener('pointerup', up, true);
    if (ins) ins.remove();
    card.classList.remove('fx-dragging');
    document.body.classList.remove('fx-reordering');
    if (!on) return;
    fxBox._drag = true; setTimeout(() => { fxBox._drag = false; }, 0);
    if (j == null) return;   // outside the column or on a level tab (handled by the v104 handler)
    let t = j > i0 ? j - 1 : j;
    if (t === i0) return;
    fxSetChain(ids => {
      const k = ids[i0] === id ? i0 : ids.indexOf(id);
      if (k < 0) return;
      ids.splice(k, 1);
      ids.splice(Math.max(0, Math.min(t, ids.length)), 0, id);
    });
    FX_SEL = id;
    fxUI();
  };
  document.addEventListener('pointermove', mv, true);
  document.addEventListener('pointerup', up, true);
});


