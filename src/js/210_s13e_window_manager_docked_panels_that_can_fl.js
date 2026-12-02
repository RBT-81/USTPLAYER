/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13e — WINDOW MANAGER: docked panels that can float   (new in v43)
 *
 * WINDOW MODEL of the app
 *   Docked zones : LEFT = Catalogue (#cat) | RIGHT = Outputs (#out-panel) | BOTTOM = Edit / Controls (#bot) |
 *                  STAGE = the Board and, in tabs, the two editors (SECTION 13c).
 *   Every one of them has an icon at its TOP RIGHT. On Catalogue / Outputs / Edit it turns the panel into a FLOATING window
 *   (movable by its title bar, resizable from its bottom-right corner, brought to the front when pressed); the icon on the
 *   window's title bar docks it back where it was. The two editors use the same icon in their own title bars; they float
 *   inside the board area (13c).
 * How: the panel ELEMENT itself is moved into a .fwin box (so its ids and listeners are untouched) and a comment node marks
 *   its dock position. The top-bar buttons and edge tabs still open / close it (winSync shows or hides the window).
 *   Geometry is remembered per panel for the session (winState); a window is kept inside the screen.
 *   RECALL ARROWS (v44): a hidden window leaves a small arrow tab at the right edge of the screen (winTrayRender); click = show it again.
 * ADOBE-STYLE (v43): each docked panel has a dotted GRIP in its header - drag it (more than 6 px) and the panel tears off and follows
 *   the pointer; near the left / right edge (Catalogue, Outputs) or the bottom edge (Edit) a BLUE ZONE appears and releasing there docks
 *   the panel in that column (Catalogue and Outputs can swap sides, even share one). Floating windows are resized by all four edges and
 *   corners. Docked panels are resized by their SPLITTER (the inner edge, blue on hover); double-click = original size. Sides and sizes
 *   are saved with the project.
 * ════════════════════════════════════════════════════════════════════════════ */

const WIN_DEFS = {
  cat: {
    el: 'cat',
    title: 'Catalogue',
    w: 270,
    h: 520,
    x: 24,
    y: 96,
    isOpen: () => cO,
    show: () => tCat(),
    recall: () => winState.cat.floating && !cO,  // hidden while floating (its '–' icon): a recall arrow stays on screen (winTrayRender)
    hide: () => tCat(),  // the open / close toggle of the panel: the window follows (winSync)
    zones: ['left', 'right']  // screen edges where a dropped window docks
  },
  bot: {
    el: 'bot',
    title: 'Edit / Contrôles',
    w: 660,
    h: 280,
    x: 130,
    y: 170,
    isOpen: () => bO,
    show: () => tBot(),
    recall: () => winState.bot.floating && !bO,
    hide: () => tBot(),
    zones: ['bottom']
  },
  out: {
    el: 'out-panel',
    title: 'Outputs',
    w: 240,
    h: 540,
    x: -1,  // -1 = aligned to the right edge
    y: 96,
    isOpen: () => oO,
    show: () => tOut(),
    recall: () => winState.out.floating && !oO,
    hide: () => tOut(),
    zones: ['left', 'right']
  },
  // The two detachable parts of the USTp editor (SECTION 13k). They are persistent elements that live in the editor panel
  // when docked; they show while the editor is open and not tucked away, whatever stage tab is on screen.
  synview: {
    el: 'syn-view-part',
    title: 'USTp — Vue',
    w: 620,
    h: 520,
    x: 150,
    y: 110,
    editor: true,
    zones: ['panel'],  // dropped on the editor panel, the part docks back into it
    isOpen: () => sO && !edHidden.syn && synShow.view,
    show: () => synSet('view', true),
    recall: () => sO && !edHidden.syn && !synShow.view,  // docked or floating, hidden with the 'Vue' button or the '–' icon
    hide: () => synSet('view', false),
    onResize: () => synViewResized()
  },
  synctrl: {
    el: 'syn-ctrl-part',
    title: 'USTp — Éditeur',
    w: 380,
    h: 640,
    x: -1,
    y: 90,
    editor: true,
    zones: ['panel'],
    isOpen: () => sO && !edHidden.syn && synShow.ctrl,
    show: () => synSet('ctrl', true),
    recall: () => sO && !edHidden.syn && !synShow.ctrl,
    hide: () => synSet('ctrl', false)
  },
  // v61 : the key / curve editor of the generator (#ke-part, under the timeline of the « Vue » part when docked). It shows while
  // the editor is open and the generator is in « Images clés » or « Courbe » mode; hiding it goes back to « Curseurs ».
  synkeys: {
    el: 'ke-part',
    title: 'USTp — Clés / courbes',
    w: 920,
    h: 400,
    x: 170,
    y: 400,
    editor: true,
    bodyClass: 'genui',  // the generator's CSS is scoped under .genui
    zones: ['panel'],
    isOpen: () => sO && genOpen && !edHidden.syn && genKeOn(),
    show: () => genKe(true),
    recall: () => sO && genOpen && !edHidden.syn && winState.synkeys.floating && !genKeOn(),
    hide: () => genKe(false)
  },
  // The two detachable parts of the USTa editor (SECTION 14b).
  aeview: {
    el: 'ae-view-part',
    title: 'USTa — Vue',
    w: 700,
    h: 560,
    x: 130,
    y: 90,
    editor: true,
    panel: 'ae-panel',
    zones: ['panel'],
    isOpen: () => animEdOpen && !edHidden.ae && aeShow.view,
    show: () => aeSet('view', true),
    recall: () => animEdOpen && !edHidden.ae && !aeShow.view,
    hide: () => aeSet('view', false),
    onResize: () => aeFitCanvas()
  },
  aectrl: {
    el: 'ae-ctrl-part',
    title: 'USTa — Réglages',
    w: 300,
    h: 640,
    x: -1,
    y: 80,
    editor: true,
    panel: 'ae-panel',
    zones: ['panel'],
    isOpen: () => animEdOpen && !edHidden.ae && aeShow.ctrl,
    show: () => aeSet('ctrl', true),
    recall: () => animEdOpen && !edHidden.ae && !aeShow.ctrl,
    hide: () => aeSet('ctrl', false)
  }
};
const winState = {
  cat: {
    floating: false,
    side: 'left'  // which column it is docked in
  },
  bot: {
    floating: false
  },
  out: {
    floating: false,
    side: 'right'
  },
  synview: {
    floating: false
  },
  synctrl: {
    floating: false
  },
  synkeys: {
    floating: false
  },
  aeview: {
    floating: false
  },
  aectrl: {
    floating: false
  }
};
let winZ = 80;  // stacking counter of the floating windows

/** Puts a window at (x, y), optionally sizes it (w, h), and keeps at least a part of its title bar on screen. */
function winPlace(box, x, y, w, h) {
  const W = window.innerWidth,
    H = window.innerHeight;
  if (w != null) box.style.width = Math.max(190, Math.min(w, W - 8)) + 'px';
  if (h != null) box.style.height = Math.max(90, Math.min(h, H - 8)) + 'px';
  const bw = parseFloat(box.style.width) || 260;
  box.style.left = Math.max(80 - bw, Math.min(x, W - 80)) + 'px';
  box.style.top = Math.max(0, Math.min(y, H - 30)) + 'px';
}

/** Remembers a window's geometry (read back from its style: the native resize handle writes width / height there). */
function winSave(id) {
  const st = winState[id],
    b = st.box;
  if (!b) return;
  st.x = parseFloat(b.style.left);
  st.y = parseFloat(b.style.top);
  st.w = parseFloat(b.style.width);
  st.h = parseFloat(b.style.height);
}

function winFront(box) {
  box.style.zIndex = ++winZ;
}

/** The board changed size (a panel left or came back to its zone): refit the zoom and rebuild what depends on it. */
function winAfterLayout() {
  setTimeout(() => {
    if (zMode === 'fit') computeFitZoom();
    applyZoom();
    bPTs();
    if (sO) bSyn();
    if (animEdOpen) aeFitCanvas();
  }, 30);
}

// ----- Adobe-style docking: grip = tear off, blue drop zones at the screen edges, splitters on the docked panels -----
const WIN_EDGE = 36;  // px from a screen edge where a dragged window is offered a dock zone

/** The rectangle of the docked USTp editor panel when it is on screen (the drop target of its detached parts), else null. */
function winPanelRect(id) {
  const p = document.getElementById((WIN_DEFS[id] && WIN_DEFS[id].panel) || 'syn-panel');
  if (!p) return null;
  const r = p.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? r : null;
}

/** The dock zone ('left' | 'right' | 'bottom' | 'panel') offered to window id when released at (x, y), or null. */
function winZone(id, x, y) {
  const z = WIN_DEFS[id] && WIN_DEFS[id].zones;
  if (!z) return null;
  if (z.includes('panel')) {
    const r = winPanelRect(id);
    if (r && x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height) return 'panel';
  }
  if (z.includes('left') && x < WIN_EDGE) return 'left';
  if (z.includes('right') && x > window.innerWidth - WIN_EDGE) return 'right';
  if (z.includes('bottom') && y > window.innerHeight - WIN_EDGE) return 'bottom';
  return null;
}

/** The blue drop-zone indicator (null hides it). */
function winHint(zone, id) {
  let h = document.getElementById('dock-hint');
  if (!h) {
    if (!zone) return;
    h = document.createElement('div');
    h.id = 'dock-hint';
    h.className = 'dock-hint';
    document.body.appendChild(h);
  }
  if (!zone) {
    h.style.display = 'none';
    return;
  }
  const W = window.innerWidth,
    H = window.innerHeight;
  const pr = zone === 'panel' ? winPanelRect(id) : null;
  const g = pr ? {
    left: pr.left,
    top: pr.top,
    width: pr.width,
    height: pr.height
  } : zone === 'left' ? {
    left: 0,
    top: 0,
    width: 250,
    height: H
  } : zone === 'right' ? {
    left: W - 250,
    top: 0,
    width: 250,
    height: H
  } : {
    left: 0,
    top: H - 190,
    width: W,
    height: 190
  };
  h.style.left = g.left + 'px';
  h.style.top = g.top + 'px';
  h.style.width = g.width + 'px';
  h.style.height = g.height + 'px';
  h.style.display = 'flex';
  h.textContent = zone === 'panel' ? 'Ancrer dans l\'éditeur' : zone === 'bottom' ? 'Ancrer en bas' : zone === 'left' ? 'Ancrer à gauche' : 'Ancrer à droite';
}

/** A window follows the pointer; released near an edge it docks there (blue zone shown meanwhile). ox, oy = grab point in the window. */
function winDragStart(id, box, ox, oy) {
  box.classList.add('dragging');

  function mv(ev) {
    winPlace(box, ev.clientX - ox, ev.clientY - oy);
    winHint(winZone(id, ev.clientX, ev.clientY), id);
  }

  function up(ev) {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    box.classList.remove('dragging');
    const z = ev ? winZone(id, ev.clientX, ev.clientY) : null;
    winHint(null);
    if (z) winDockTo(id, z);
    else winSave(id);
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}

/** Docks a floating window in a zone: it returns to its panel place, then moves to the requested column. */
function winDockTo(id, zone) {
  winFloatOff(id);
  if (zone === 'left' || zone === 'right') winSetSide(id, zone);
}

/** Puts the Catalogue / Outputs panel in the left or right column (outermost). A floating panel only remembers it. */
function winSetSide(id, side) {
  const d = WIN_DEFS[id],
    st = winState[id];
  if (!d || !st || !d.zones || !d.zones.includes(side) || side === 'bottom') return;
  st.side = side;
  const el = document.getElementById(d.el),
    row = document.getElementById('body-row');
  if (el && row && !st.floating) {
    if (side === 'left') {
      if (row.children[0] !== el) row.insertBefore(el, row.children[0] || null);
    } else row.appendChild(el);
    el.classList.toggle('side-left', side === 'left');
    el.classList.toggle('side-right', side === 'right');
    winAfterLayout();
  }
  winSyncTabs();
}

/** The little edge tabs of the board follow the side their panel is docked on (and do not overlap when both share a side). */
function winSyncTabs() {
  const sc = winState.cat.side || 'left',
    so = winState.out.side || 'right';
  const tc = document.getElementById('tab-cat'),
    to = document.getElementById('tab-out');
  if (tc) {
    tc.classList.toggle('right', sc === 'right');
    tc.classList.toggle('left', sc === 'left');
  }
  if (to) {
    to.classList.toggle('left', so === 'left');
    to.classList.toggle('right', so === 'right');
    to.classList.toggle('stack2', so === sc);
  }
}

/** Resizes a floating window from one of its edges / corners (k = n s e w ne nw se sw). */
function winEdgeResize(id, box, k, e) {
  e.preventDefault();
  e.stopPropagation();
  const r = {
    x: parseFloat(box.style.left) || 0,
    y: parseFloat(box.style.top) || 0,
    w: parseFloat(box.style.width) || 260,
    h: parseFloat(box.style.height) || 200
  };
  const sx = e.clientX,
    sy = e.clientY,
    MINW = 190,
    MINH = 90;

  function mv(ev) {
    const dx = ev.clientX - sx,
      dy = ev.clientY - sy;
    let x = r.x,
      y = r.y,
      w = r.w,
      h = r.h;
    if (k.includes('e')) w = r.w + dx;
    if (k.includes('s')) h = r.h + dy;
    if (k.includes('w')) {
      w = r.w - dx;
      x = r.x + dx;
    }
    if (k.includes('n')) {
      h = r.h - dy;
      y = r.y + dy;
    }
    if (w < MINW) {
      if (k.includes('w')) x -= MINW - w;  // the opposite edge stays where it was
      w = MINW;
    }
    if (h < MINH) {
      if (k.includes('n')) y -= MINH - h;
      h = MINH;
    }
    box.style.left = x + 'px';
    box.style.top = Math.max(0, y) + 'px';
    box.style.width = w + 'px';
    box.style.height = h + 'px';
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    winSave(id);
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}

/** Tears a docked panel off at the pointer and keeps dragging it. */
function winTearOff(id, x, y) {
  winFloatOn(id);
  const box = winState[id].box;
  if (!box) return;
  winPlace(box, x - 70, y - 12);
  winDragStart(id, box, 70, 12);
}

// The grip (the dotted handle of a docked panel's header): dragging it more than 6 px tears the panel off.
document.addEventListener('pointerdown', function(e) {
  const g = e.target.closest && e.target.closest('.win-grip[data-grip]');
  if (!g || e.button !== 0) return;
  const id = g.dataset.grip;
  if (!WIN_DEFS[id] || !winState[id] || winState[id].floating) return;
  e.preventDefault();
  const sx = e.clientX,
    sy = e.clientY;

  function end() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', end);
  }

  function mv(ev) {
    if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
    end();
    winTearOff(id, ev.clientX, ev.clientY);
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', end);
}, true);

// ----- splitters: the docked panels are resized by dragging their inner edge (double-click = original size) -----
const PANEL_SIZE = {  // min / max in px (bot: max as a fraction of the window height), the CSS variable that carries the size
  cat: {
    min: 160,
    max: 520,
    v: '--cat-w',
    axis: 'x'
  },
  out: {
    min: 160,
    max: 520,
    v: '--out-w',
    axis: 'x'
  },
  bot: {
    min: 100,
    maxFrac: .7,
    v: '--bot-h',
    axis: 'y'
  }
};
const panelSize = {  // null = the original size
  cat: null,
  out: null,
  bot: null
};

function winApplySize(id) {
  const c = PANEL_SIZE[id],
    st = document.documentElement.style;
  if (panelSize[id] == null) st.removeProperty(c.v);
  else st.setProperty(c.v, panelSize[id] + 'px');
}

function winLiveRefit() {
  if (zMode === 'fit') computeFitZoom();
  applyZoom();
}
document.addEventListener('pointerdown', function(e) {
  const sp = e.target.closest && e.target.closest('.splitter[data-split]');
  if (!sp || e.button !== 0) return;
  const id = sp.dataset.split,
    c = PANEL_SIZE[id],
    el = c && document.getElementById(WIN_DEFS[id].el);
  if (!c || !el || winState[id].floating) return;
  e.preventDefault();
  e.stopPropagation();
  const side = winState[id].side || 'left',
    r0 = el.getBoundingClientRect(),
    startV = c.axis === 'x' ? r0.width : r0.height,
    sx = e.clientX,
    sy = e.clientY;
  let raf = 0;
  sp.classList.add('drag');
  document.body.classList.add('resizing-' + c.axis);

  function mv(ev) {
    const delta = c.axis === 'x' ? (ev.clientX - sx) * (side === 'left' ? 1 : -1) : sy - ev.clientY;
    const max = c.max || Math.round(window.innerHeight * c.maxFrac);
    panelSize[id] = Math.max(c.min, Math.min(max, Math.round(startV + delta)));
    winApplySize(id);
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      winLiveRefit();
    });
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    sp.classList.remove('drag');
    document.body.classList.remove('resizing-' + c.axis);
    winAfterLayout();
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}, true);
document.addEventListener('dblclick', function(e) {
  const sp = e.target.closest && e.target.closest('.splitter[data-split]');
  if (!sp || !PANEL_SIZE[sp.dataset.split]) return;
  panelSize[sp.dataset.split] = null;
  winApplySize(sp.dataset.split);
  winAfterLayout();
});
winSyncTabs();

/** Docked -> floating window. */
function winFloatOn(id) {
  const d = WIN_DEFS[id],
    st = winState[id],
    el = document.getElementById(d.el);
  if (!el || st.floating) return;
  const W = window.innerWidth,
    w = st.w || d.w,
    h = st.h || d.h,
    x = st.x != null ? st.x : (d.x < 0 ? W - w - 24 : d.x),
    y = st.y != null ? st.y : d.y;
  // A comment node keeps the dock position, so the panel returns to exactly where it was.
  st.ph = document.createComment('dock:' + id);
  el.parentNode.insertBefore(st.ph, el);
  const box = document.createElement('div');
  box.className = 'fwin';
  box.id = 'fwin-' + id;
  box.dataset.win = id;
  const bar = document.createElement('div');
  bar.className = 'fwin-bar';
  const tt = document.createElement('span');
  tt.className = 'fwin-title';
  tt.textContent = d.title;
  const ic = document.createElement('span');
  ic.className = 'win-ico in-bar';
  ic.dataset.win = id;
  ic.title = "Ancrer dans l'interface";
  ic.textContent = '\u29C9';
  bar.appendChild(tt);
  if (d.hide) {  // 'Masquer': the same as closing the panel from its top-bar button; it comes back from the same button
    const hd = document.createElement('span');
    hd.className = 'win-ico in-bar';
    hd.dataset.hide = id;
    hd.title = 'Masquer';
    hd.textContent = '\u2013';
    bar.appendChild(hd);
  }
  bar.appendChild(ic);
  const body = document.createElement('div');
  body.className = 'fwin-body' + (d.bodyClass ? ' ' + d.bodyClass : '');
  body.appendChild(el);  // moves the real panel element
  box.appendChild(bar);
  box.appendChild(body);
  ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(k => {  // edge / corner handles (resize by mouse)
    const h = document.createElement('div');
    h.className = 'fwin-rs rs-' + k;
    h.dataset.rs = k;
    box.appendChild(h);
  });
  document.body.appendChild(box);
  st.floating = true;
  st.box = box;
  winPlace(box, x, y, w, h);
  winFront(box);
  box.style.display = d.isOpen() ? '' : 'none';
  box.addEventListener('pointerdown', e => {
    winFront(box);
    if (d.editor) kbFocus = 'editor';  // a click in an editor window is not a click on the board
    const h = e && e.target && e.target.closest ? e.target.closest('.fwin-rs') : null;
    if (h) winEdgeResize(id, box, h.dataset.rs, e);
  }, true);
  // Drag by the title bar (near a screen edge the window docks when released: see winDragStart).
  bar.addEventListener('pointerdown', function(e) {
    if (e.target.closest && e.target.closest('.win-ico')) return;
    e.preventDefault();
    const r = box.getBoundingClientRect();
    winDragStart(id, box, e.clientX - r.left, e.clientY - r.top);
  });
  // The box changes size (edge handles): remember it, refit what depends on it, re-fit the catalogue tiles.
  if (typeof ResizeObserver !== 'undefined') {
    st.ro = new ResizeObserver(() => {
      winSave(id);
      if (d.onResize) d.onResize();
      if (id === 'cat') {
        clearTimeout(st.rebuildT);
        st.rebuildT = setTimeout(() => {
          bProc();
          bAnim();
          bUSTi();
        }, 180);
      }
    });
    st.ro.observe(box);
  }
  winAfterLayout();
}

/** Floating window -> back in its dock position. */
function winFloatOff(id) {
  const d = WIN_DEFS[id],
    st = winState[id],
    el = document.getElementById(d.el);
  if (!el || !st.floating) return;
  winSave(id);
  if (st.ro) st.ro.disconnect();
  st.ph.parentNode.insertBefore(el, st.ph);
  st.ph.remove();
  st.box.remove();
  st.floating = false;
  st.box = null;
  st.ph = null;
  st.ro = null;
  winAfterLayout();
}

/** Called by the open / close buttons: a floating window is shown or hidden like the panel it holds. */
function winSync() {
  Object.keys(WIN_DEFS).forEach(id => {
    const st = winState[id];
    if (st.floating && st.box) st.box.style.display = WIN_DEFS[id].isOpen() ? '' : 'none';
  });
  winTrayRender();
}

/**
 * RECALL ARROWS: a window that is hidden must never be lost. For every window whose def says recall() is true (hidden while
 * floating, or a part of an open editor hidden by its 'Vue' / 'Éditeur' / 'Réglages' button or its '–' icon) a small arrow
 * tab stays at the right edge of the screen; hovering it shows the window's name, clicking it shows the window again.
 */
function winTrayRender() {
  const tray = document.getElementById('win-tray');
  if (!tray) return;
  const ids = Object.keys(WIN_DEFS).filter(id => WIN_DEFS[id].recall && WIN_DEFS[id].recall());
  const key = ids.join('|');
  if (tray.dataset.key === key) return;  // nothing changed: do not rebuild
  tray.dataset.key = key;
  tray.innerHTML = '';
  ids.forEach(id => {
    const d = WIN_DEFS[id],
      t = document.createElement('div'),
      ar = document.createElement('span'),
      lb = document.createElement('span');
    t.className = 'tray-tab';
    t.dataset.tray = id;
    t.title = 'Afficher : ' + d.title;
    ar.className = 'tt-arrow';
    ar.textContent = '\u2039';
    lb.className = 'tt-label';
    lb.textContent = d.title;
    t.appendChild(ar);
    t.appendChild(lb);
    tray.appendChild(t);
  });
}
document.addEventListener('click', function(e) {
  const t = e.target.closest && e.target.closest('.tray-tab[data-tray]');
  if (!t) return;
  const d = WIN_DEFS[t.dataset.tray];
  if (d && d.show) d.show();
});

// The icons (on the docked panels and on the floating title bars) toggle the mode.
document.addEventListener('click', function(e) {
  const hd = e.target.closest && e.target.closest('.win-ico[data-hide]');
  if (hd) {
    const d = WIN_DEFS[hd.dataset.hide];
    if (d && d.hide) d.hide();
    return;
  }
  const ic = e.target.closest && e.target.closest('.win-ico[data-win]');
  if (!ic || !winState[ic.dataset.win]) return;
  const id = ic.dataset.win;
  if (winState[id].floating) winFloatOff(id);
  else winFloatOn(id);
});
// Keep the floating windows on screen when the browser window shrinks.
window.addEventListener('resize', function() {
  Object.keys(winState).forEach(id => {
    const st = winState[id];
    if (st.floating && st.box) winPlace(st.box, parseFloat(st.box.style.left) || 0, parseFloat(st.box.style.top) || 0, parseFloat(st.box.style.width) || null, parseFloat(st.box.style.height) || null);
  });
});

