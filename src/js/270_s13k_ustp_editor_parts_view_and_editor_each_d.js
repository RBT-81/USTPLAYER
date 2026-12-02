/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13k — USTp EDITOR PARTS: view and editor, each detachable   (new in v43)
 *
 * The USTp editor panel is made of a slim title bar and TWO PARTS:
 *   VIEW   (#syn-view-part) : the workspace = the precomposition frame, its zoom, the play button, the time scrubber, the precomp row
 *   EDITOR (#syn-ctrl-part) : name and colour, the shape selector, the tabs (Forme / Motion / Interaction / Cycle), Annuler / Appliquer
 * Docked in the stage the two sit side by side (the view takes the room, the editor has a fixed column); in the compact
 * floating panel they are stacked. Each part has the icon at its top right: it turns the part into a FLOATING WINDOW of its own
 * (the window manager, SECTION 13e: movable, resizable, dockable back), so the view can sit over the board while the editor
 * floats elsewhere. The parts are persistent elements (created once per editor session): bSyn() only refills their content,
 * so a detached window survives every rebuild of the panel. synAll / synOne find controls in the panel AND in detached parts.
 * Docked side by side, the two parts are separated by a SPLITTER (blue on hover): drag it to set the editor column's width, double-click for the
 * automatic width. A detached part can be dragged back: released over the editor panel (blue zone 'Ancrer dans l'éditeur') it docks again.
 * Which parts float is remembered from one editor session to the next (synPref). Each part can also be SHOWN / HIDDEN (synShow):
 * the 'Vue' and 'Éditeur' buttons of the title bar, like the Cat. / Edit / Out buttons of the top bar; a floating window has a '–' (hide) icon
 * next to its dock icon, and so do the floating Catalogue, Edit and Outputs windows. A checkmark in the title bar applies and closes (the Appliquer
 * button lives in the editor part, which may be hidden).
 * ════════════════════════════════════════════════════════════════════════════ */

let synViewEl = null,
  synCtrlEl = null,
  synSplitEl = null,  // the splitter between the two docked parts
  synCtrlW = null;  // width (px) of the editor column when docked beside the view; null = automatic (30 %)
const synPref = {
  synview: false,
  synctrl: false,
  synkeys: false
};
/** Which parts are SHOWN (the 'Vue' / 'Éditeur' buttons of the editor's title bar). Kept from one editor session to the next. */
const synShow = {
  view: true,
  ctrl: true
};

/** Every element matching sel in the editor: the panel, plus the parts when they float elsewhere (no duplicates). */
function synAll(sel) {
  const seen = new Set(),
    out = [];
  [sHost, synViewEl, synCtrlEl].forEach(r => {
    if (!r || !r.querySelectorAll) return;
    r.querySelectorAll(sel).forEach(el => {
      if (!seen.has(el)) {
        seen.add(el);
        out.push(el);
      }
    });
  });
  return out;
}

function synOne(sel) {
  const a = synAll(sel);
  return a.length ? a[0] : null;
}

/** Is the workspace on screen (docked in the visible stage tab, or detached and showing)? */
function synViewShown() {
  return sO && synShow.view && (stageVisible('syn') || (winState.synview.floating && !edHidden.syn));
}

/**
 * Applies synShow: a DOCKED part is hidden with display:none (the other one takes the whole width); a FLOATING part's window
 * shows or hides through the window manager (its isOpen reads synShow). Also syncs the two title-bar buttons.
 */
function synApplyShow(noFit) {
  const holder = document.getElementById('syn-parts');
  const docked = (id, on) => !winState[id].floating && on;
  if (synViewEl && !winState.synview.floating) synViewEl.style.display = synShow.view ? '' : 'none';
  if (synCtrlEl && !winState.synctrl.floating) synCtrlEl.style.display = synShow.ctrl ? '' : 'none';
  if (holder) {
    holder.classList.toggle('no-view', !docked('synview', synShow.view));
    holder.classList.toggle('no-ctrl', !docked('synctrl', synShow.ctrl));
  }
  const bv = document.getElementById('syn-tog-view'),
    bc = document.getElementById('syn-tog-ctrl');
  if (bv) bv.classList.toggle('on', synShow.view);
  if (bc) bc.classList.toggle('on', synShow.ctrl);
  if (typeof winSync === 'function') winSync();
  if (synShow.view && !noFit) synViewResized();  // the view may have gained room: refit the frame (not while the panel is being rebuilt)
}

function synSet(which, on) {
  synShow[which] = !!on;
  synApplyShow();
}

function synToggle(which) {
  synSet(which, !synShow[which]);
}

/** Creates the persistent parts if needed, fills them with the freshly built HTML, and puts them in the panel (or leaves a detached one in its window). */
function synMountParts(viewHtml, ctrlHtml) {
  if (!synViewEl) {
    synViewEl = document.createElement('div');
    synViewEl.id = 'syn-view-part';
    synViewEl.className = 'syn-part syn-view-part';
  }
  if (!synCtrlEl) {
    synCtrlEl = document.createElement('div');
    synCtrlEl.id = 'syn-ctrl-part';
    synCtrlEl.className = 'syn-part syn-ctrl-part';
  }
  if (!synSplitEl) {
    synSplitEl = document.createElement('div');
    synSplitEl.className = 'syn-split';
    synSplitEl.title = 'Glisser pour régler la largeur de l\'éditeur (double-clic : taille d\'origine)';
  }
  synViewEl.innerHTML = viewHtml;
  synCtrlEl.innerHTML = ctrlHtml;
  const holder = document.getElementById('syn-parts');
  if (!holder) return;
  // Slots in order: view | splitter | editor. A detached part leaves a dock marker (its old one was destroyed with the old panel).
  const slots = [
    ['synview', synViewEl],
    ['synctrl', synCtrlEl]
  ].map(([id, el]) => {
    const st = winState[id];
    if (st.floating) {
      st.ph = document.createComment('dock:' + id);
      return st.ph;
    }
    return el;
  });
  holder.appendChild(slots[0]);
  holder.appendChild(synSplitEl);
  holder.appendChild(slots[1]);
  synApplyCtrlW(holder);
  synApplyShow(true);  // a rebuild keeps what was hidden (bSyn refits the view itself, right after)
}

/** Applies the dragged width of the editor column (CSS variable on the parts container). */
function synApplyCtrlW(holder) {
  if (!holder) return;
  if (synCtrlW == null) holder.style.removeProperty('--syn-ctrl-w');
  else holder.style.setProperty('--syn-ctrl-w', synCtrlW + 'px');
}

// The splitter between the docked view and editor: drag to set the editor column's width (double-click = automatic).
document.addEventListener('pointerdown', function(e) {
  const sp = e.target.closest && e.target.closest('.syn-split');
  if (!sp || e.button !== 0 || !synCtrlEl) return;
  e.preventDefault();
  e.stopPropagation();
  const holder = document.getElementById('syn-parts'),
    total = holder ? holder.getBoundingClientRect().width : 0,
    startW = synCtrlEl.getBoundingClientRect().width,
    sx = e.clientX;
  let raf = 0;
  sp.classList.add('drag');
  document.body.classList.add('resizing-x');

  function mv(ev) {
    const max = Math.max(260, total - 240);  // the view keeps at least 240 px
    synCtrlW = Math.max(260, Math.min(max, Math.round(startW + (sx - ev.clientX))));
    synApplyCtrlW(holder);
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      synViewResized();
    });
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    sp.classList.remove('drag');
    document.body.classList.remove('resizing-x');
    synViewResized();
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}, true);
document.addEventListener('dblclick', function(e) {
  const sp = e.target.closest && e.target.closest('.syn-split');
  if (!sp) return;
  synCtrlW = null;
  synApplyCtrlW(document.getElementById('syn-parts'));
  synViewResized();
});

/** After the editor opened: parts that floated last time float again. */
function synApplyPrefs() {
  ['synview', 'synctrl', 'synkeys'].forEach(id => {
    if (synPref[id] && !winState[id].floating) winFloatOn(id);
  });
}

/** When the editor closes: remember what floated, bring the parts back into the panel, forget them. */
function synPartsRelease() {
  ['synview', 'synctrl', 'synkeys'].forEach(id => {
    const st = winState[id];
    synPref[id] = !!st.floating;
    if (st.floating) winFloatOff(id);
  });
  synViewEl = null;
  synCtrlEl = null;
  synSplitEl = null;
}

// The title-bar buttons of the editor panel (its markup is rebuilt often, so the clicks are caught here).
document.addEventListener('click', function(e) {
  const t = e.target.closest ? e.target.closest('#syn-tog-view, #syn-tog-ctrl, #syn-apply-bar') : null;
  if (!t) return;
  if (t.id === 'syn-apply-bar') cSyn(true);  // 'Appliquer' stays reachable when the editor part is hidden or detached
  else synToggle(t.id === 'syn-tog-view' ? 'view' : 'ctrl');
});

/** The view window was resized: refit the frame and redraw. */
function synViewResized() {
  if (!sO || genOpen) return;  // v47: the generator lays its view out by itself
  if (sWkAuto) wkFitView();
  const cv = document.getElementById('syn-cv');
  if (cv) {
    wkRedrawCanvas(cv.width);
    wkUpdateOverlay(cv.width, parseFloat(cv.style.width) || cv.width);
  }
}

