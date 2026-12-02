/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17 — USTp EDITOR (synth panel)
 *
 * The floating window opened by 'e' / double-click on a USTp tile. Everything is edited on a DRAFT (sSt);
 * the real instance is only updated by 'Appliquer' (cSyn(true)) and untouched by 'Annuler'.
 *
 * Layout (top to bottom):  title bar | workspace preview (canvas + selection overlay) | name/colour |
 *   shape selector row (S/M/solo-mute per shape) | tab bar [Forme | Motion | Interaction | Cycle] | tab content
 *
 * Code map of this section:
 *   oSyn / cSyn            open & close (clone draft in, write back out, migrate old data)
 *   scrubify*              the compact drag-to-edit number widgets that replace every <input type=range>
 *   motionEditorHtml       HTML of the Motion tab (picker + sliders + the curve section)
 *   wk*                    workspace preview: zoom/pan, hit-test, selection overlay
 *   bSyn                   builds the whole panel as one HTML template, then calls wireSyn
 *   wireSyn                attaches every event handler of the panel (the biggest function of the file)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Opens the editor on USTp `id`. Builds the DRAFT sSt as a deep copy of the instance (so Annuler can't leak).
 * MIGRATION: old instances stored the motion at instance level; here it is copied onto every shape that has none.
 */
function oSyn(id, force) {
  const u = uL.find(x => x.id === id);
  if (!u) return;
  // v43: already open on this item = just bring it forward; another item = ask before replacing the open draft.
  if (sO && sId === id) {
    stageSync('syn');
    return;
  }
  if (sO && sId !== id && !force) {
    uiConfirm("Un éditeur USTp est déjà ouvert : ses modifications non appliquées seront perdues. Continuer ?", () => oSyn(id, true));
    return;
  }
  if (genWin()) return oGen(u);  // v45: the sign generator is the USTp editor (the code below = v44 fallback)
  sId = id;
  const shapes = u.shapes.map(s => ({
    ...s,
    strokeFx: {
      ...s.strokeFx
    },
    fillFx: {
      ...s.fillFx
    },
    anchor: {
      ...(s.anchor || {
        x: 0,
        y: 0
      })
    },
    entrance: {
      ...(s.entrance || {
        delay: 1,
        type: 'opacity',
        duration: .5
      })
    },
    motionParams: cloneMotionParams(s.motionParams)
  }));
  // MIGRATION: copy legacy instance-level motion onto shapes that have none, so old data animates as before.
  shapes.forEach(s => {
    if (!s.motionId && u.motionId) {
      s.motionId = u.motionId;
      s.motionParams = cloneMotionParams(u.motionParams);
    }
  });
  // The draft. It deliberately has NO instance-level motionId/motionParams any more (motion lives on the shapes).
  sSt = {
    name: u.name,
    color: u.color,
    shapes,
    hierarchy: {
      ...hierDefault(),
      ...u.hierarchy
    },
    cycle: {
      ...cycleDefault(),
      ...u.cycle
    },
    precomp: precompOf(u)
  };
  sSelShapeIdx = 0;
  sPreviewPaused = false;
  // v43: a docked editor opens in its own tab (the host must be displayed BEFORE bSyn() so the panel can measure itself).
  if (sPanelMax) stageTab = 'syn';
  sHost.style.display = '';
  bSyn();
  sO = true;
  stageSync('syn');
  synApplyPrefs();  // parts that were floating last time float again
}

/**
 * Closes the editor. apply=true ('Appliquer') writes the draft back into the instance (deep copies again);
 * apply=false ('Annuler' / close) discards it. Then tears down the panel and refreshes catalogue + board.
 */
function cSyn(apply) {
  if (genOpen) return cGen(apply);  // v45
  // Only 'Appliquer' writes back. Legacy instance-level motion fields are left untouched (no longer saved).
  if (apply && sId) {
    const u = uL.find(x => x.id === sId);
    if (u) {
      u.name = sSt.name;
      u.color = sSt.color;
      u.shapes = sSt.shapes.map(s => ({
        ...s,
        strokeFx: {
          ...s.strokeFx
        },
        fillFx: {
          ...s.fillFx
        },
        anchor: {
          ...(s.anchor || {
            x: 0,
            y: 0
          })
        },
        entrance: {
          ...(s.entrance || {
            delay: 1,
            type: 'opacity',
            duration: .5
          })
        },
        motionParams: cloneMotionParams(s.motionParams)
      }));
      u.hierarchy = {
        ...sSt.hierarchy
      };
      u.cycle = {
        ...sSt.cycle
      };
      u.precomp = {
        ...precompOf(sSt)
      };
    }
  }
  // Tear the panel down and reset the editor flags.
  synPartsRelease();  // floating parts go back to the panel (their choice is remembered for the next opening)
  sHost.innerHTML = '';
  sO = false;
  sPCV = null;
  sPreviewPaused = false;
  sCurveEdOpen = false;
  sCollapsed.courbe = true;
  bProc();
  bPTs();
  stageSync();
}

/**
 * Drags the editor window by its title bar, keeping it inside the board.
 */
function synMouseMove(e) {
  if (!sPDrg) return;
  const sp = document.getElementById('syn-panel');
  if (!sp) return;
  const br = bEl.getBoundingClientRect(),
    pW = sp.offsetWidth;
  sp.style.left = Math.max(0, Math.min(br.width - pW - 4, e.clientX - br.left - sDOff.x)) + 'px';
  sp.style.top = Math.max(0, Math.min(br.height - 80, e.clientY - br.top - sDOff.y)) + 'px';
}

/**
 * Ends a window drag and remembers the window position (sPanelX/Y) for the next open.
 */
function synMouseUp() {
  if (!sPDrg) return;
  sPDrg = false;
  const sp = document.getElementById('syn-panel');
  if (sp) {
    sPanelX = parseFloat(sp.style.left) || 0;
    sPanelY = parseFloat(sp.style.top) || 0;
  }
}
// Global listeners for dragging the editor window (they do nothing unless sPDrg is set).
document.addEventListener('pointermove', synMouseMove);
document.addEventListener('pointerup', synMouseUp);


