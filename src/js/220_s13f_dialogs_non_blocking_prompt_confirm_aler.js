/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13f — DIALOGS: non-blocking prompt / confirm / alert   (new in v43)
 *
 * The browser's prompt(), confirm() and alert() STOP the JavaScript thread, so the animation loop and the external output
 * window freeze while they are open — unacceptable in a live performance. uiDialog() shows the same questions in the page
 * (a dimmed overlay): the loop keeps running, Enter = OK, Escape = cancel, one dialog at a time (a new one cancels the old).
 *   uiConfirm(message, onOk, onCancel?, okLabel?)    uiPrompt(message, value, onOk(text))    uiAlert(message)
 *   uiDialog({message, fields:[{label?, value}], ok, cancel (null = no cancel button), onOk(values[]), onCancel()})
 * Callbacks replace the return values of the native boxes: code that used `if (!confirm(..)) return;` now moves its
 * continuation into onOk.
 * ════════════════════════════════════════════════════════════════════════════ */

let uiDlg = null;  // the dialog on screen: {ov, onOk, onCancel, inputs, keyh} or null

/** Closes the dialog. ok = true runs onOk with the field values, false runs onCancel. */
function uiDlgClose(ok) {
  const d = uiDlg;
  if (!d) return;
  uiDlg = null;
  document.removeEventListener('keydown', d.keyh, true);
  d.ov.remove();
  if (ok) {
    if (d.onOk) d.onOk(d.inputs.map(i => i.value));
  } else if (d.onCancel) d.onCancel();
}

function uiDialog(o) {
  if (uiDlg) uiDlgClose(false);
  const ov = document.createElement('div');
  ov.className = 'ui-dlg-ov';
  const box = document.createElement('div');
  box.className = 'ui-dlg';
  const msg = document.createElement('div');
  msg.className = 'ui-dlg-msg';
  msg.textContent = o.message || '';
  box.appendChild(msg);
  const inputs = [];
  (o.fields || []).forEach(f => {
    const row = document.createElement('div');
    row.className = 'ui-dlg-row';
    if (f.label) {
      const lb = document.createElement('label');
      lb.textContent = f.label;
      row.appendChild(lb);
    }
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = f.value != null ? String(f.value) : '';
    row.appendChild(inp);
    box.appendChild(row);
    inputs.push(inp);
  });
  const btns = document.createElement('div');
  btns.className = 'ui-dlg-btns';
  if (o.cancel !== null) {
    const c = document.createElement('button');
    c.className = 'ui-dlg-btn';
    c.textContent = o.cancel || 'Annuler';
    c.addEventListener('click', () => uiDlgClose(false));
    btns.appendChild(c);
  }
  const k = document.createElement('button');
  k.className = 'ui-dlg-btn ok';
  k.textContent = o.ok || 'OK';
  k.addEventListener('click', () => uiDlgClose(true));
  btns.appendChild(k);
  box.appendChild(btns);
  ov.appendChild(box);
  // A press on the dimmed background cancels (like a native box would on Escape).
  ov.addEventListener('pointerdown', e => {
    if (e.target === ov && o.cancel !== null) uiDlgClose(false);
  });
  const keyh = function(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      uiDlgClose(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      uiDlgClose(o.cancel !== null ? false : true);
    }
  };
  document.addEventListener('keydown', keyh, true);  // capture: the shortcuts underneath must not react
  uiDlg = {
    ov,
    onOk: o.onOk,
    onCancel: o.onCancel,
    inputs,
    keyh
  };
  document.body.appendChild(ov);
  const first = inputs[0] || k;
  if (first.focus) first.focus();
  if (inputs[0] && inputs[0].select) inputs[0].select();
}

function uiConfirm(message, onOk, onCancel, okLabel) {
  uiDialog({
    message,
    ok: okLabel || 'Continuer',
    onOk,
    onCancel
  });
}

function uiPrompt(message, value, onOk) {
  uiDialog({
    message,
    fields: [{
      value
    }],
    onOk: v => onOk(v[0])
  });
}

function uiAlert(message) {
  uiDialog({
    message,
    ok: 'OK',
    cancel: null
  });
}

