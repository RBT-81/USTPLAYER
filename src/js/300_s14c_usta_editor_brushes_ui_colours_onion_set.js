/* ════════════════════════════════════════════════════════════════════════════
 * 🟫 SECTION 14c — USTa EDITOR: brushes UI, colours, onion settings, frame selection & clipboard   (new in v43)
 *
 * BRUSHES    : the gallery (Stylo, Crayon, Pinceau, Fusain: BRUSHES, SECTION 7b); each brush has a default dynamics and remembers its size.
 *              The width of the line follows the PRESSURE of a stylus, the SPEED of the hand, or the TIME spent in place (the line swells
 *              where you pause), by the chosen 'Variation'; 'Fixe' = constant. A mouse reports no pressure, so 'Pression' needs a stylus.
 * COLOURS    : the picker, a hex field, an eyedropper (browsers that have EyeDropper), a palette of 16 + YOUR colours (+, kept on this
 *              screen; Alt-click removes one) and the colours of the last strokes.
 * ONION SKIN : mode Couleur / Transparence, the three tints, the opacity, and the PINNED reference frames.
 * FRAMES     : click selects, Shift-click a range, Cmd/Ctrl-click toggles; then Cmd+C copies, Cmd+X cuts, Cmd+V pastes after the selection,
 *              Cmd+D duplicates, Delete deletes, Cmd+A selects all (the same buttons are in the timeline). The clipboard survives closing the
 *              editor, so frames can be carried from one USTa to another. The shortcuts act when the USTa editor was clicked last.
 * ════════════════════════════════════════════════════════════════════════════ */

const AE_PALETTE = ['#ffffff', '#cfcfcf', '#8a8a8a', '#000000', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#32ade6', '#007aff', '#5856d6', '#af52de', '#ff2d92', '#a2845e', '#7ee787'];
const AE_PAL_KEY = 'ustplayer.palette.v1';
const aeIsHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
let kbEditorKind = null;  // which editor was clicked last: 'ae' | 'syn' | null (decides where Cmd+C / X / V / D act)

function aeNImg(n) {
  return n + ' image' + (n > 1 ? 's' : '');
}

// ----- colours -----
function aePalUser() {
  try {
    const a = JSON.parse(localStorage.getItem(AE_PAL_KEY));
    return Array.isArray(a) ? a.filter(aeIsHex).slice(0, 16) : [];
  } catch (e) {
    return [];
  }
}

function aePalStore(a) {
  try {
    localStorage.setItem(AE_PAL_KEY, JSON.stringify(a.slice(0, 16)));
    return true;
  } catch (e) {
    return false;
  }
}

function aeSwatches(el, list, user) {
  if (!el) return;
  el.innerHTML = '';
  list.forEach(c => {
    const d = document.createElement('div');
    d.className = 'ae-swatch' + (c === aeColor ? ' on' : '');
    d.style.background = c;
    d.dataset.c = c;
    if (user) d.dataset.user = '1';
    d.title = c + (user ? '  (Alt + clic : retirer)' : '');
    el.appendChild(d);
  });
}

function aeRenderPalette() {
  aeSwatches(document.getElementById('ae-palette'), AE_PALETTE.concat(aePalUser().filter(c => !AE_PALETTE.includes(c))), false);
  // the user's own colours are flagged so that Alt-click can remove them
  const el = document.getElementById('ae-palette');
  if (el) {
    const mine = aePalUser();
    [...el.children].forEach(d => {
      if (!AE_PALETTE.includes(d.dataset.c) && mine.includes(d.dataset.c)) {
        d.dataset.user = '1';
        d.title = d.dataset.c + '  (Alt + clic : retirer)';
      }
    });
  }
}

function aeRenderRecent() {
  aeSwatches(document.getElementById('ae-recent'), aeRecent, false);
}

function aeSetColor(c) {
  if (!aeIsHex(c)) return;
  c = c.toLowerCase();
  aeColor = c;
  const inp = document.getElementById('ae-color-inp'),
    hex = document.getElementById('ae-hex');
  if (inp) inp.value = c;
  if (hex) hex.value = c;
  aeRenderPalette();
  aeRenderRecent();
  aeDrawBrushPreviews();
}

/** Remembers the colour of a finished stroke (most recent first, 8 kept). */
function aeRecentColor(c) {
  if (!aeIsHex(c)) return;
  c = c.toLowerCase();
  aeRecent = [c].concat(aeRecent.filter(x => x !== c)).slice(0, 8);
  aeRenderRecent();
}

function aePalAdd() {
  const c = aeColor;
  if (AE_PALETTE.includes(c)) {
    kbToast('Cette couleur est déjà dans la palette');
    return;
  }
  const a = aePalUser();
  if (!a.includes(c)) a.push(c);
  if (aePalStore(a)) kbToast('Couleur ajoutée à votre palette');
  else kbToast('Palette non enregistrée (stockage du navigateur plein)');
  aeRenderPalette();
}

// ----- brushes -----
const AE_DYN_HINT = {
  none: 'Épaisseur constante.',
  pressure: 'La pression du stylet épaissit le trait. À la souris la pression n\'est pas mesurée : l\'épaisseur reste fixe.',
  speed: 'Plus la main va vite, plus le trait est fin ; en ralentissant il s\'épaissit.',
  dwell: 'Le trait grossit là où la main s\'arrête (l\'encre s\'accumule) : tenez la pointe en place.'
};

function aeDynHint() {
  const h = document.getElementById('ae-dyn-hint');
  if (h) h.textContent = AE_DYN_HINT[aeDyn] || '';
}

function aeSetDyn(d) {
  if (!(d in AE_DYN_HINT)) return;
  aeDyn = d;
  document.querySelectorAll('#ae-dyns [data-dyn]').forEach(b => b.classList.toggle('on', b.dataset.dyn === d));
  aeDynHint();
}

function aeSetBrush(k) {
  if (!BRUSHES[k]) return;
  aeBrush = k;
  aePressure = aeBrushSize[k];  // each brush remembers its size
  sAeTool('pen');
  document.querySelectorAll('#ae-brushes [data-brush]').forEach(b => b.classList.toggle('on', b.dataset.brush === k));
  const sl = document.getElementById('ae-size-sl'),
    v = document.getElementById('ae-sz-v');
  if (sl) sl.value = aePressure;
  if (v) v.textContent = aePressure;
  aeSetDyn(BRUSHES[k].dyn);  // and starts from its natural dynamics
}

/** Draws a sample stroke of each brush in its gallery button, in the current colour. */
function aeDrawBrushPreviews() {
  document.querySelectorAll('#ae-brushes .ae-brush').forEach(b => {
    const cv = b.querySelector('canvas');
    if (!cv) return;
    const c = cv.getContext('2d'),
      W = cv.width,
      k = b.dataset.brush,
      pts = [];
    c.clearRect(0, 0, W, cv.height);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push({
        x: .08 + .84 * t,
        y: .17 + .07 * Math.sin(t * Math.PI * 2.2),
        w: .6 + .8 * Math.sin(Math.PI * t)
      });
    }
    dP(c, W, {
      points: pts,
      color: aeColor,
      size: Math.min(14, BRUSHES[k].size * 1.4),
      opacity: 1,
      brush: k,
      seed: 7
    });
  });
}

// ----- onion skin: pins -----
function aeTogglePin(i) {
  const fr = aeFrames[i];
  if (!fr) return;
  if (aeOnionPins.has(fr)) aeOnionPins.delete(fr);
  else aeOnionPins.add(fr);
  aeRenderPins();
  dOnion();
  bAeStrip();
}

function aeRenderPins() {
  const el = document.getElementById('ae-pins');
  if (!el) return;
  el.innerHTML = '';
  const idx = [...aeOnionPins].map(fr => aeFrames.indexOf(fr)).filter(i => i >= 0).sort((a, b) => a - b);
  if (!idx.length) {
    const h = document.createElement('span');
    h.className = 'ae-hint';
    h.textContent = 'Aucune : cliquez ◎ sur une vignette.';
    el.appendChild(h);
    return;
  }
  idx.forEach(i => {
    const d = document.createElement('div');
    d.className = 'ae-pin-chip';
    d.dataset.pin = i;
    d.textContent = '#' + (i + 1) + ' \u2715';
    d.title = 'Retirer la référence';
    el.appendChild(d);
  });
}

// ----- frames: selection and clipboard -----
function aeCloneFrame(f) {
  return {
    paths: ((f && f.paths) || []).map(p => ({
      ...p,
      points: [...p.points]
    })),
    img: f ? f.img : undefined
  };
}

/** The selected frame indices in order (the current frame when nothing is selected). */
function aeSelIdx() {
  const a = [...aeSel].filter(i => i >= 0 && i < aeFrames.length).sort((x, y) => x - y);
  return a.length ? a : [Math.max(0, Math.min(aeCurFrame, aeFrames.length - 1))];
}

function aeSelectRange(from, n) {
  aeSel = new Set();
  for (let k = 0; k < n; k++) aeSel.add(from + k);
  aeSelAnchor = from;
}

function aeSelectAll() {
  aeSelectRange(0, aeFrames.length);
  bAeStrip();
}

function aeStripClick(i, e) {
  if (e && e.shiftKey) {
    const a = Math.min(aeSelAnchor, i),
      b = Math.max(aeSelAnchor, i);
    aeSel = new Set();
    for (let k = a; k <= b; k++) aeSel.add(k);
    aeGoFrame(i, true);
  } else if (e && (e.metaKey || e.ctrlKey)) {
    if (aeSel.has(i) && aeSel.size > 1) aeSel.delete(i);
    else aeSel.add(i);
    aeSelAnchor = i;
    aeGoFrame(i, true);
  } else aeGoFrame(i);
}

/** Removes frames by index; at least one frame always remains (an empty one if everything was removed). */
function aeRemoveFrames(idx) {
  const gone = new Set(idx),
    keep = aeFrames.filter((f, i) => !gone.has(i));
  aeFrames = keep.length ? keep : [{
    paths: []
  }];
}

function aeCopy(quiet) {
  const idx = aeSelIdx();
  aeClip = idx.map(i => aeCloneFrame(aeFrames[i]));
  if (!quiet) kbToast('Copié : ' + aeNImg(idx.length));
  return idx;
}

function aeCut() {
  const idx = aeCopy(true);
  aeRemoveFrames(idx);
  const at = Math.min(idx[0], aeFrames.length - 1);
  aeSelectRange(at, 1);
  aeGoFrame(at, true);
  kbToast('Coupé : ' + aeNImg(idx.length));
}

function aePaste() {
  if (!aeClip.length) {
    kbToast('Presse-papiers vide');
    return;
  }
  const idx = aeSelIdx(),
    at = idx[idx.length - 1] + 1,
    copies = aeClip.map(aeCloneFrame);  // pasted copies are independent, and the clipboard can be pasted again
  aeFrames.splice(at, 0, ...copies);
  aeSelectRange(at, copies.length);
  aeGoFrame(at, true);
  kbToast('Collé : ' + aeNImg(copies.length));
}

// ----- wiring of the settings and the timeline buttons (called by bAEDOM each time the window is rebuilt) -----
function aeUiInit() {
  const $ = id => document.getElementById(id);
  const on = (id, ev, fn) => {
    const el = $(id);
    if (el) el.addEventListener(ev, fn);
  };
  on('ae-brushes', 'click', e => {
    const b = e.target.closest('.ae-brush');
    if (b) aeSetBrush(b.dataset.brush);
  });
  on('ae-dyns', 'click', e => {
    const b = e.target.closest('[data-dyn]');
    if (b) aeSetDyn(b.dataset.dyn);
  });
  on('ae-dyn-amt', 'input', function() {
    aeDynAmt = +this.value;
    $('ae-dyn-v').textContent = Math.round(aeDynAmt * 100) + '%';
  });
  on('ae-hex', 'change', function() {
    const v = this.value.trim(),
      c = v[0] === '#' ? v : '#' + v;
    if (aeIsHex(c)) aeSetColor(c);
    else this.value = aeColor;
  });
  const ed = $('ae-eyedrop');
  if (ed && window.EyeDropper) {
    ed.style.display = '';
    ed.addEventListener('click', () => new EyeDropper().open().then(r => aeSetColor(r.sRGBHex)).catch(() => {}));
  }
  on('ae-pal-add', 'click', aePalAdd);
  on('ae-palette', 'click', e => {
    const d = e.target.closest('.ae-swatch');
    if (!d) return;
    if (e.altKey && d.dataset.user) {
      aePalStore(aePalUser().filter(c => c !== d.dataset.c));
      aeRenderPalette();
    } else aeSetColor(d.dataset.c);
  });
  on('ae-recent', 'click', e => {
    const d = e.target.closest('.ae-swatch');
    if (d) aeSetColor(d.dataset.c);
  });
  on('ae-onmodes', 'click', e => {
    const b = e.target.closest('[data-onmode]');
    if (!b) return;
    aeOnionMode = b.dataset.onmode;
    document.querySelectorAll('#ae-onmodes [data-onmode]').forEach(x => x.classList.toggle('on', x === b));
    dOnion();
  });
  [
    ['ae-onc-b', c => aeOnionColB = c],
    ['ae-onc-a', c => aeOnionColA = c],
    ['ae-onc-p', c => aeOnionColP = c]
  ].forEach(([id, set]) => on(id, 'input', function() {
    set(this.value);
    dOnion();
  }));
  on('ae-pins', 'click', e => {
    const c = e.target.closest('[data-pin]');
    if (c) aeTogglePin(+c.dataset.pin);
  });
  on('ae-pin-add', 'click', () => {
    const n = parseInt($('ae-pin-n').value, 10) - 1;
    if (n >= 0 && n < aeFrames.length) {
      if (!aeOnionPins.has(aeFrames[n])) aeTogglePin(n);
    } else kbToast('Numéro d\'image invalide (1 à ' + aeFrames.length + ')');
  });
  on('ae-copy', 'click', () => aeCopy());
  on('ae-cut', 'click', aeCut);
  on('ae-paste', 'click', aePaste);
  aeRenderPalette();
  aeRenderRecent();
  aeRenderPins();
  aeDynHint();
  aeDrawBrushPreviews();
}

// Which editor was clicked last (the shortcuts below act only for the USTa editor).
document.addEventListener('pointerdown', function(e) {
  const t = e.target;
  kbEditorKind = t && t.closest ? (t.closest('#anim-ed-ov, #fwin-aeview, #fwin-aectrl') ? 'ae' : t.closest('#synth-host, #fwin-synview, #fwin-synctrl, #fwin-synkeys') ? 'syn' : null) : null;
}, true);
document.addEventListener('keydown', function(e) {
  if (!animEdOpen || kbEditorKind !== 'ae' || uiDlg) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;  // a field keeps its own copy / paste
  const mod = e.metaKey || e.ctrlKey,
    k = (e.key || '').toLowerCase();
  if (mod && !e.altKey && !e.shiftKey && k.length === 1 && 'cxvda'.includes(k)) {
    e.preventDefault();
    e.stopPropagation();
    if (k === 'c') aeCopy();
    else if (k === 'x') aeCut();
    else if (k === 'v') aePaste();
    else if (k === 'd') aeDupFrame();
    else aeSelectAll();
  } else if (!mod && !e.altKey && !e.shiftKey && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    aeDelFrame();
  }
}, true);

