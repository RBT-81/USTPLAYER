/* ════════════════════════════════════════════════════════════════════════════
 * 📱 SECTION 13t — TABLET / TOUCH DISPLAY   (new in v88)
 *
 * Detection: iPad (also when iPadOS says "Macintosh"), or any touch-first screen (coarse pointer, no hover) at least 600 px
 * on its short side. On such a screen, the first launch PROPOSES the tablet display; the choice is remembered (localStorage
 * 'ustplayer.uimode' = 'tab' | 'desk'), and the « Tablette » button of the top bar switches at any time.
 * Tablet display (html.tab, CSS 11): text >= 130 %, bigger buttons, tile actions always visible, top bar scrolls sideways,
 * touch toolbar on the board (duplicate / copy / cut / paste / remove / undo / redo — what needs a keyboard otherwise);
 * in PORTRAIT the catalogue and the output panel become drawers over the board (one at a time), the output panel starts closed.
 * Touch gestures (active for any finger, in both displays): double-tap = double-click, long press = right-click,
 * two-finger pinch on the board = zoom, a browser-cancelled touch (scroll) ends the drag in progress cleanly.
 * ════════════════════════════════════════════════════════════════════════════ */
const TB = {
  ua: navigator.userAgent || '',
  on: false,
  tsBefore: null
};
TB.ipad = /iPad/.test(TB.ua) || (/Macintosh/.test(TB.ua) && navigator.maxTouchPoints > 1);
TB.coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches);
TB.detected = TB.ipad || (TB.coarse && Math.min(screen.width, screen.height) >= 600);
TB.phone = !TB.ipad && TB.coarse && Math.min(screen.width, screen.height) < 600;

function tbPortrait() {
  return window.innerHeight > window.innerWidth * 1.05;
}

/** Re-lays the board after a change of display / orientation (same follow-up as the panel toggles). */
function tbRelayout() {
  setTimeout(() => {
    if (zMode === 'fit') computeFitZoom();
    applyZoom();
    bPTs();
    if (sO) bSyn();
    if (animEdOpen) aeFitCanvas();
  }, 230);
}

function tbOrient() {
  const p = TB.on && tbPortrait(), was = document.documentElement.classList.contains('portrait');
  document.documentElement.classList.toggle('portrait', p);
  if (p && !was && cO && oO) tOut();  // portrait: one drawer at a time
  if (p !== was) tbRelayout();
}

/** Switches the tablet display on / off. save: remember the choice. */
function tbSet(on, save) {
  TB.on = !!on;
  document.documentElement.classList.toggle('tab', TB.on);
  const b = document.getElementById('btn-tab');
  if (b) b.classList.toggle('on', TB.on);
  if (TB.on) {
    if (TB.tsBefore === null) TB.tsBefore = tsIdx;
    if (tsIdx < 2) tsApply(2, false);
    if (catTile.grid < 84) {  // bigger tiles: room for the finger beside the tile buttons
      TB.tileBefore = catTile.grid;
      catTile.grid = 84;
      catApplyView(true);
    }
    if (tbPortrait() && oO) tOut();
  } else if (TB.tsBefore !== null) {
    tsApply(TB.tsBefore, false);
    TB.tsBefore = null;
  }
  if (!TB.on && TB.tileBefore) {
    catTile.grid = TB.tileBefore;
    TB.tileBefore = 0;
    catApplyView(true);
  }
  tbOrient();
  tbBarSync();
  tbRelayout();
  if (save) {
    try {
      localStorage.setItem('ustplayer.uimode', TB.on ? 'tab' : 'desk');
    } catch (e) {}
  }
}

/** First launch on a touch screen: propose the tablet display. */
function tbAsk() {
  const ov = document.createElement('div');
  ov.className = 'tb-ask';
  ov.innerHTML = '<div class="tb-ask-box"><h3>' + (TB.ipad ? 'iPad détecté' : 'Écran tactile détecté') + '</h3>' +
    '<p>Passer à l\'affichage tablette ?</p><ul>' +
    '<li>boutons et textes agrandis, actions des vignettes toujours visibles</li>' +
    '<li>barre d\'outils tactile sur le board (dupliquer, copier, coller, retirer, annuler)</li>' +
    '<li>double-tap = double-clic, appui long = clic droit, pincer le board = zoom</li>' +
    '<li>en portrait : catalogue et sortie en tiroirs par-dessus le board</li></ul>' +
    '<p style="font-size:12px;color:rgba(255,255,255,.45)">Le bouton « Tablette » de la barre du haut permet de changer à tout moment.</p>' +
    '<div class="tb-ask-btns"><button data-v="desk">Garder l\'affichage bureau</button><button class="ok" data-v="tab">Affichage tablette</button></div></div>';
  ov.addEventListener('click', e => {
    const v = e.target.closest('button')?.dataset.v;
    if (!v) return;
    ov.remove();
    tbSet(v === 'tab', true);
  });
  document.body.appendChild(ov);
}

/* ---- touch toolbar on the board ---- */
const tbBar = document.createElement('div');
tbBar.className = 'tb-bar';
tbBar.innerHTML = [
  ['dup', '&#x29C9;', 'Dupliquer'], ['copy', '&#x2398;', 'Copier'], ['cut', '&#x2702;', 'Couper'], ['paste', '&#x2399;', 'Coller'],
  ['del', '&#x2715;', 'Retirer'], '|', ['undo', '&#8630;', 'Annuler'], ['redo', '&#8631;', 'Rétablir'], '|', ['mini', '&#x2039;', '']
].map(b => b === '|' ? '<span class="tb-sep"></span>' :
  '<div class="tb-b' + (b[0] === 'mini' ? ' tb-min' : '') + '" data-a="' + b[0] + '" title="' + b[2] + '"><i>' + b[1] + '</i>' + (b[2] ? '<span>' + b[2] + '</span>' : '') + '</div>').join('');
document.getElementById('board').appendChild(tbBar);
tbBar.addEventListener('pointerdown', e => {
  e.stopPropagation();  // not a press on the board (no deselection, no rubber band)
}, false);
tbBar.addEventListener('click', e => {
  const a = e.target.closest('.tb-b')?.dataset.a;
  if (!a) return;
  e.stopPropagation();
  if (a === 'dup') boardDuplicate();
  else if (a === 'copy') boardCopy();
  else if (a === 'cut') boardCut();
  else if (a === 'paste') boardPaste();
  else if (a === 'del') {
    const t = ptTargets().filter(i => asgn[i]);
    if (!t.length) kbToast('Sélectionnez un point occupé');
    else {
      t.forEach(i => {
        delete asgn[i];
      });
      boardRefresh();
      kbToast(t.length > 1 ? t.length + ' points vidés' : 'Retiré du board');
    }
  } else if (a === 'undo') undoDo();
  else if (a === 'redo') document.getElementById('redo-btn').click();
  else if (a === 'mini') {
    tbBar.classList.toggle('mini');
    e.target.closest('.tb-b').querySelector('i').innerHTML = tbBar.classList.contains('mini') ? '&#x203A;' : '&#x2039;';
  }
});

/** The toolbar is shown on the board tab only (a docked editor fills the board area). */
function tbBarSync() {
  tbBar.classList.toggle('on', TB.on && stageTab === 'board');
}
setInterval(tbBarSync, 400);

/* ---- touch gestures (any finger, whatever the display) ---- */
const TG = {
  down: null,
  lp: 0,
  last: null,
  upT: -1e9,
  eatClick: false,
  pts: new Map(),
  pinch: null,
  synth: false
};
function tgFire(type, t, x, y) {
  const ev = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: x,
    clientY: y,
    button: type === 'contextmenu' ? 2 : 0,
    detail: type === 'dblclick' ? 2 : 1
  });
  t.dispatchEvent(ev);
  return ev;
}
function tgSynthUp(id, p) {
  TG.synth = true;
  try {
    (p.t && p.t.isConnected ? p.t : document).dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      pointerType: 'touch',
      isPrimary: true,
      clientX: p.x,
      clientY: p.y
    }));
  } finally {
    TG.synth = false;
  }
}
const tgField = t => t && t.closest && t.closest('input,textarea,select,[contenteditable]');
window.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  const onBoard = e.target.closest && e.target.closest('#board') && !e.target.closest('.syn-panel, .anim-editor, #synth-host, .tb-bar, .fwin') && stageTab === 'board';
  TG.pts.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    t: e.target,
    board: onBoard
  });
  // second finger on the board: pinch-zoom. The first finger's gesture is ended where it is.
  if (TG.pts.size === 2 && !TG.pinch) {
    const [a, b] = [...TG.pts.entries()];
    if (a[1].board && b[1].board) {
      clearTimeout(TG.lp);
      TG.down = null;
      TG.last = null;
      tgSynthUp(a[0], a[1]);
      TG.pinch = {
        d0: Math.hypot(a[1].x - b[1].x, a[1].y - b[1].y) || 1,
        z0: zoom
      };
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
  }
  if (TG.pinch) {
    e.stopImmediatePropagation();
    return;
  }
  clearTimeout(TG.lp);
  TG.eatClick = false;
  if (tgField(e.target)) {
    TG.down = null;
    return;
  }
  const x = e.clientX, y = e.clientY, t = e.target;
  TG.down = { x, y, t };
  TG.lp = setTimeout(() => {   // long press = right-click
    if (!TG.down || TG.pinch) return;
    const ev = tgFire('contextmenu', t.isConnected ? t : (document.elementFromPoint(x, y) || document.body), x, y);  // v90: the pressed element may have been rebuilt (selection)
    if (ev.defaultPrevented) {
      TG.eatClick = true;
      TG.last = null;
      if (navigator.vibrate) navigator.vibrate(12);
    }
  }, 560);
}, true);
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') return;
  const p = TG.pts.get(e.pointerId);
  if (p) {
    p.x = e.clientX;
    p.y = e.clientY;
  }
  if (TG.pinch) {
    if (TG.pts.size >= 2) {
      const [a, b] = [...TG.pts.values()];
      setZoom(TG.pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / TG.pinch.d0);
    }
    e.stopImmediatePropagation();
    return;
  }
  if (TG.down && Math.hypot(e.clientX - TG.down.x, e.clientY - TG.down.y) > 10) {
    clearTimeout(TG.lp);
    TG.down = null;
    TG.last = null;
  }
  if (TB.on && tbPortrait()) {  // dragging a tile out of a drawer: the drawer fades so that the board shows
    const dragging = gh.style.display === 'block';
    catEl.classList.toggle('tb-drag', dragging);
    outEl.classList.toggle('tb-drag', dragging);
  }
}, true);
function tgUp(e) {
  if (e.pointerType !== 'touch' || TG.synth) return;
  TG.pts.delete(e.pointerId);
  catEl.classList.remove('tb-drag');
  outEl.classList.remove('tb-drag');
  if (TG.pinch) {
    if (!TG.pts.size) TG.pinch = null;
    e.stopImmediatePropagation();
    return;
  }
  clearTimeout(TG.lp);
  TG.upT = performance.now();
  if (e.type === 'pointercancel') {
    // the browser took the touch (scroll): end the gesture in progress as a release where the finger was
    TG.down = null;
    TG.last = null;
    if (gh.style.display === 'block') dI = null;  // a tile drag cancelled by a scroll drops nothing
    tgSynthUp(e.pointerId, { x: e.clientX, y: e.clientY, t: e.target });
    return;
  }
  if (!TG.down || TG.eatClick) {
    TG.down = null;
    return;
  }
  const now = performance.now(), d = TG.down;
  TG.down = null;
  if (d.t.closest && d.t.closest('#cat .pi')) {  // tiles open their editor on the second press themselves
    TG.last = null;
    return;
  }
  if (TG.last && now - TG.last.t < 330 && Math.hypot(d.x - TG.last.x, d.y - TG.last.y) < 26) {
    TG.last = null;
    const t = d.t.isConnected ? d.t : document.elementFromPoint(d.x, d.y);
    if (t) setTimeout(() => tgFire('dblclick', t, d.x, d.y), 0);  // after the click of this second tap
  } else TG.last = { t: now, x: d.x, y: d.y };
}
window.addEventListener('pointerup', tgUp, true);
window.addEventListener('pointercancel', tgUp, true);
// a native double-click that follows a touch is replaced by ours (no double opening)
window.addEventListener('dblclick', e => {
  if (e.isTrusted && performance.now() - TG.upT < 900) {
    e.stopImmediatePropagation();
    e.preventDefault();
  }
}, true);
window.addEventListener('click', e => {
  if (TG.eatClick) {
    TG.eatClick = false;
    e.stopImmediatePropagation();
    e.preventDefault();
  }
}, true);
// the native long-press menu / text selection of the browser stay out of the way
window.addEventListener('contextmenu', e => {
  if (!e.isTrusted || tgField(e.target)) return;
  if (TG.down) {  // Android: the native long-press menu would double ours (fired by the timer above)
    e.stopImmediatePropagation();
    e.preventDefault();
  } else if (performance.now() - TG.upT < 900) e.preventDefault();
}, true);
document.addEventListener('gesturestart', e => e.preventDefault());  // Safari: no page zoom by pinching

/* ---- wiring ---- */
document.getElementById('btn-tab').addEventListener('click', () => tbSet(!TB.on, true));
window.addEventListener('resize', () => {
  if (TB.on) tbOrient();
});
(function tbInit() {
  let pref = null;
  try {
    pref = localStorage.getItem('ustplayer.uimode');
  } catch (e) {}
  if (pref === 'tab') tbSet(true, false);
  else if (!pref && (TB.detected || TB.phone)) setTimeout(tbAsk, 900);
})();

