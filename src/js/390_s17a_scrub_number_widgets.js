/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17a — SCRUB NUMBER WIDGETS (Max/MSP-style value boxes)
 *
 * Every <input type=range> and <input type=number> in the page is automatically turned into a compact
 * value box (scrubifyOne) — by a MutationObserver, so panels rendered later are converted too.
 * The original <input> stays in the DOM (hidden) as the single source of truth, and receives normal
 * 'input' / 'change' events, so the rest of the code just listens to it as usual.
 *   drag up/down on the number : changes the digit you pressed on (4 px = 1 step)
 *   click without moving       : type a value (typed values may exceed the range, which then grows)
 *   right-click                : prompt for a new min / max
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Best-effort human label of a slider (used in the 'new min/max' prompts): looks at sibling label elements, falls back to ids.
 */
function sliderLabel(el) {
  const ep = el.closest('.ep');
  if (ep) {
    const l = ep.querySelector('.epl');
    if (l) return l.textContent.trim();
  }
  const sr = el.closest('.sr');
  if (sr) {
    const l = sr.querySelector('.sl');
    if (l) return l.textContent.trim();
  }
  const prev = el.previousElementSibling;
  if (prev && prev.children.length === 0 && prev.textContent.trim() && prev.textContent.trim().length < 30) return prev.textContent.trim();
  return el.id || el.dataset.mk || el.dataset.hk || 'Valeur';
}

/**
 * Writes value v into a hidden input and fires 'input'. allowExpand=false clamps to min/max;
 * allowExpand=true (typed values) widens the range instead.
 */
function commitSliderValue(el, v, allowExpand) {
  const min = parseFloat(el.min),
    max = parseFloat(el.max);
  if (allowExpand) {
    if (!isNaN(max) && v > max) el.max = v;
    if (!isNaN(min) && v < min) el.min = v;
  } else {
    if (!isNaN(min)) v = Math.max(min, v);
    if (!isNaN(max)) v = Math.min(max, v);
  }
  el.value = v;
  el.dispatchEvent(new Event('input', {
    bubbles: true
  }));
}

/**
 * Formats the displayed number using as many decimals as the slider's step has (max 3).
 */
function fmtScrubVal(el) {
  const step = parseFloat(el.step) || 1,
    dec = (step.toString().split('.')[1] || '').length;
  return (+el.value).toFixed(Math.min(3, dec));
}

/**
 * Returns 'min=".." max=".."' attributes: the default range, widened if the current value lies outside it,
 * so a saved value is never clipped when the panel is rebuilt.
 */
function rngAttr(val, defMin, defMax) {
  return 'min="' + Math.min(defMin, val) + '" max="' + Math.max(defMax, val) + '"';
}

/**
 * Right-click handler: asks for a new min and max (prompts), then re-applies the current value.
 */
function scrubEditRange(el) {
  const lbl = sliderLabel(el);
  uiDialog({
    message: 'Plage de « ' + lbl + ' »',
    fields: [{
      label: 'Minimum',
      value: el.min
    }, {
      label: 'Maximum',
      value: el.max
    }],
    ok: 'Appliquer',
    onOk: v => {
      const mn = parseFloat(String(v[0]).replace(',', '.')),
        mx = parseFloat(String(v[1]).replace(',', '.'));
      if (isNaN(mn) || isNaN(mx) || mn >= mx) return;
      el.min = mn;
      el.max = mx;
      commitSliderValue(el, parseFloat(el.value));
    }
  });
}

/**
 * Re-syncs the visible readout after the hidden input's value was changed from code.
 */
function scrubRefresh(el) {
  const r = el.nextElementSibling;
  if (r && r.classList && r.classList.contains('scrub-val') && !r.classList.contains('editing')) r.textContent = fmtScrubVal(el);
}

/**
 * Decides the drag step from WHERE inside the number you pressed: pressing the tens digit of '12.5' gives
 * a step of 10, the units digit 1, the first decimal 0.1... (`fraction` = 0..1 horizontal position).
 */
function placeValueFromClick(raw, fraction) {
  const idx = Math.max(0, Math.min(raw.length - 1, Math.round(fraction * (raw.length - 1))));
  const dot = raw.indexOf('.');
  const signLen = raw[0] === '-' ? 1 : 0;
  if (dot === -1) {
    const clamped = Math.max(signLen, idx);
    return Math.pow(10, raw.length - 1 - clamped);
  }
  if (idx <= dot) {
    const clamped = Math.max(signLen, Math.min(dot - 1, idx));
    return Math.pow(10, dot - 1 - clamped);
  }
  return Math.pow(10, -(idx - dot));
}

/**
 * Converts one range/number input into a scrub value box (idempotent: marks itself with data-scrubbed).
 */
function scrubifyOne(el) {
  if (el.dataset.scrubbed) return;
  el.dataset.scrubbed = '1';
  if (el.type === 'range' && el.closest && el.closest('.genui .row, .sr.ucr')) el.classList.add('scrub-sl');  // v49c: slider kept (sober) beside its value box
  else {
    el.classList.add('scrub-src');
    el.style.position = 'absolute';
    el.style.width = '0';
    el.style.height = '0';
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    el.style.overflow = 'hidden';
    el.style.padding = '0';
    el.style.border = '0';
    el.style.margin = '0';
  }
  const next = el.nextElementSibling;
  // If the markup already has its own value label (.epv, .ev ...) reuse it as the readout instead of adding a second one.
  const reusable = next && (next.tagName === 'OUTPUT' || next.classList.contains('epv') || next.classList.contains('ev') || next.classList.contains('ae-rv') || next.hasAttribute('data-scrubv') || next.hasAttribute('data-preview-sizev'));
  let readout;
  if (reusable) {
    readout = next;
  } else {
    readout = document.createElement('span');
    el.insertAdjacentElement('afterend', readout);
    readout.textContent = fmtScrubVal(el);
    el.addEventListener('input', () => {
      if (!readout.classList.contains('editing')) readout.textContent = fmtScrubVal(el);
    });
  }
  readout.classList.add('scrub-val');
  let dragging = false,
    moved = false,
    startPos = 0,
    startVal = 0,
    placeValue = 1;
  // Press: remember the start value and which digit was pressed (sets the step via placeValueFromClick).
  readout.addEventListener('pointerdown', function(e) {
    dragging = true;
    moved = false;
    startPos = e.clientY;
    startVal = parseFloat(el.value) || 0;
    const rect = readout.getBoundingClientRect();
    const fraction = rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0;
    placeValue = placeValueFromClick(fmtScrubVal(el), fraction);
    try {
      readout.setPointerCapture(e.pointerId);
    } catch (err) {}
    e.preventDefault();
  });
  readout.addEventListener('pointermove', function(e) {
    if (!dragging) return;
    const delta = startPos - e.clientY;
    if (Math.abs(delta) > 3) moved = true;
    // 4 px of vertical drag = one step of the chosen digit.
    const steps = Math.round(delta / 4);
    let v = startVal + steps * placeValue;
    const step = parseFloat(el.step);
    if (step) v = Math.round(v / step) * step;
    commitSliderValue(el, v);
  });
  readout.addEventListener('pointerup', function(e) {
    dragging = false;
    if (!moved) scrubEnterEdit(el, readout);
    else el.dispatchEvent(new Event('change', {
      bubbles: true
    }));
  });
  // Right-click: change this slider's min / max.
  readout.addEventListener('contextmenu', function(e) {
    e.preventDefault();
    scrubEditRange(el);
  });
}

/**
 * Swaps the readout for a text field to type an exact value. Enter / blur commits, Escape cancels.
 */
function scrubEnterEdit(el, readout) {
  readout.classList.add('editing');
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'scrub-edit-inp';
  inp.value = el.value;
  readout.replaceWith(inp);
  inp.focus();
  inp.select();

  function commit() {
    if (!inp.isConnected) return;
    const v = parseFloat(inp.value.replace(',', '.'));
    const changed = !isNaN(v);
    if (changed) commitSliderValue(el, v, true);
    readout.classList.remove('editing');
    readout.textContent = fmtScrubVal(el);
    inp.replaceWith(readout);
    if (changed) setTimeout(() => el.dispatchEvent(new Event('change', {
      bubbles: true
    })), 0);
  }
  inp.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') inp.blur();
    else if (e.key === 'Escape') {
      inp.value = el.value;
      inp.blur();
    }
  });
  inp.addEventListener('blur', commit);
}
// Auto-convert every range/number input that gets added to the page, now or later (see scrubifyOne).
new MutationObserver(function(muts) {
  muts.forEach(function(m) {
    m.addedNodes.forEach(function(n) {
      if (n.nodeType !== 1) return;
      if (n.matches && n.matches('input[type=range],input[type=number]')) scrubifyOne(n);
      if (n.querySelectorAll) n.querySelectorAll('input[type=range],input[type=number]').forEach(scrubifyOne);
    });
  });
}).observe(document.body, {
  childList: true,
  subtree: true
});
// ...and convert the ones that already exist in the static HTML.
document.querySelectorAll('input[type=range],input[type=number]').forEach(scrubifyOne);


