/* ════════════════════════════════════════════════════════════════════════════
 * 🟨 SECTION 13c — STAGE TABS: Board / editors   (new in v43)
 *
 * The tab bar (#stage-tabs) sits above the board. 'Board' is always there; an open editor adds its tab.
 * Each editor is either DOCKED (the default: it fills the board area and is shown only in its own tab) or FLOATING
 * (a window over the board, visible whatever tab is active; its tab then only brings it to the front). The button in
 * the editor's title bar, and the small square-pair button on its tab, switch between the two.
 *   stageTab  holds a DOCKED view only: 'board' | 'syn' | 'ae'.
 * Limit: one USTp editor and one USTa editor at a time (their drafts are global: sSt / aeFrames); opening another
 * item of the same kind asks before replacing the open one (see oSyn / oAE).
 * ════════════════════════════════════════════════════════════════════════════ */

/** Is this editor on screen right now? Floating = always; docked = only in its own tab. */
function stageVisible(kind) {
  if (kind === 'tmn') return !!window.TMN_READY && !!TMNE.item && (TMNE.docked ? stageTab === 'tmn' : !edHidden.tmn);   // v123: the TMN editor (SECTION 21)
  if (kind === 'u2') return typeof u2O !== 'undefined' && u2O && (u2Max ? stageTab === 'u2' : !edHidden.u2);
  if (kind === 'syn') return sO && (sPanelMax ? stageTab === 'syn' : !edHidden.syn);
  return animEdOpen && (aeMax ? stageTab === 'ae' : !edHidden.ae);
}

/** Shows / hides the two editor hosts according to stageVisible(). */
function stageApplyVis() {
  sHost.style.display = stageVisible('syn') ? '' : 'none';
  const ov = document.getElementById('anim-ed-ov');
  if (ov) ov.style.display = stageVisible('ae') ? 'flex' : 'none';
  { const h = document.getElementById('u2-host'); if (h) h.style.display = stageVisible('u2') ? '' : 'none'; }
  { const h = document.getElementById('tmn-host'); if (h) h.style.display = stageVisible('tmn') ? '' : 'none'; }
  if (typeof winSync === 'function') winSync();  // the floating parts of the USTp editor follow its visibility
}

/** Brings a FLOATING editor in front of the other one. */
function stageRaise(kind) {
  stageFront = kind;
  const ov = document.getElementById('anim-ed-ov');
  sHost.style.zIndex = kind === 'syn' ? '65' : '';
  if (ov) ov.style.zIndex = kind === 'ae' ? '70' : '';
  { const h = document.getElementById('u2-host'); if (h) h.style.zIndex = kind === 'u2' ? '72' : ''; }
  { const h = document.getElementById('tmn-host'); if (h) h.style.zIndex = kind === 'tmn' ? '74' : ''; }
}

/** Rebuilds the tab bar from the editors' open flags. */
function stageTabsRender() {
  const bar = document.getElementById('stage-tabs');
  if (!bar) return;
  const tabs = [{
    id: 'board',
    label: 'Board',
    docked: true
  }];
  if (sO) tabs.push({
    id: 'syn',
    label: 'USTp - ' + ((sSt && sSt.name) || ''),
    docked: sPanelMax,
    off: !sPanelMax && edHidden.syn
  });
  if (typeof u2O !== 'undefined' && u2O) tabs.push({ id: 'u2', label: 'USTp.2 - ' + u2Name(), docked: u2Max, off: !u2Max && edHidden.u2 });
  if (window.TMN_READY && TMNE.item) tabs.push({ id: 'tmn', label: 'TMN - ' + TMNE.item.name, docked: TMNE.docked, off: !TMNE.docked && edHidden.tmn });   // v123
  if (animEdOpen) {
    const u = uaL.find(x => x.id === animEdId);
    tabs.push({
      id: 'ae',
      label: 'USTa - ' + (u ? u.name : ''),
      docked: aeMax,
      off: !aeMax && edHidden.ae
    });
  }
  bar.textContent = '';
  tabs.forEach(t => {
    const el = document.createElement('div');
    el.className = 'stab' + (t.id === stageTab ? ' on' : '') + (t.docked ? '' : ' float') + (t.off ? ' off' : '');
    el.dataset.tab = t.id;
    const lb = document.createElement('span');
    lb.textContent = t.label;
    el.appendChild(lb);
    if (t.id !== 'board') {
      const md = document.createElement('span');
      md.className = 'stab-btn';
      md.dataset.mode = t.id;
      md.textContent = '\u29C9';
      md.title = t.docked ? 'Rendre flottante' : 'Intégrer dans le board (onglet)';
      const x = document.createElement('span');
      x.className = 'stab-btn';
      x.dataset.close = t.id;
      x.textContent = '\u00D7';
      x.title = "Fermer l'éditeur (sans appliquer)";
      el.appendChild(md);
      el.appendChild(x);
    }
    bar.appendChild(el);
  });
  tbxRender(bar);  // v89
}

/**
 * Brings tab `tab` ('board' | 'syn' | 'ae') forward, or just refreshes everything when called with no argument
 * (after an editor closed or changed mode). A docked editor becomes the current tab; a floating one is raised.
 */
function stageSync(tab) {
  if (tab === 'board') stageTab = 'board';
  else if (tab === 'syn' || tab === 'ae' || tab === 'u2' || tab === 'tmn') {
    if (tab === 'syn' ? sPanelMax : tab === 'u2' ? u2Max : tab === 'tmn' ? TMNE.docked : aeMax) {
      stageTab = tab;
      stageFront = tab;
    } else {
      edHidden[tab] = false;  // bringing a floating editor forward also brings it back if it was tucked away
      stageRaise(tab);
    }
  }
  // The current docked tab disappears when its editor closes or turns floating.
  if (stageTab === 'syn' && !(sO && sPanelMax)) stageTab = 'board';
  if (stageTab === 'ae' && !(animEdOpen && aeMax)) stageTab = 'board';
  if (stageTab === 'u2' && !(typeof u2O !== 'undefined' && u2O && u2Max)) stageTab = 'board';
  if (stageTab === 'tmn' && !(window.TMN_READY && TMNE.item && TMNE.docked)) stageTab = 'board';
  stageApplyVis();
  stageTabsRender();
  if (stageVisible('ae')) aeFitCanvas();
  if (stageVisible('tmn')) setTimeout(tmnEdRender, 0);
  // A docked USTp editor shown again after being hidden has a viewport size to recompute.
  if (stageVisible('syn') && sWkAuto && typeof pcRefresh === 'function') pcRefresh();
}

/** Closes an editor from its tab (discards the draft, like 'Annuler'), after a confirmation. */
function stageCloseTab(kind) {
  if (kind === 'tmn') { tmnEdClose(); return; }   // v123: a TMN is applied live, nothing to discard
  uiConfirm("Fermer l'éditeur sans appliquer les modifications ?", () => {
    if (kind === 'syn') cSyn(false);
    else if (kind === 'u2') u2Close(false);
    else cAE(false);
  }, null, 'Fermer');
}

document.getElementById('stage-tabs').addEventListener('click', function(e) {
  const cl = e.target.closest('[data-close]');
  if (cl) {
    stageCloseTab(cl.dataset.close);
    return;
  }
  const md = e.target.closest('[data-mode]');
  if (md) {
    if (md.dataset.mode === 'tmn') { TMNE.el.querySelector('[data-a="dock"]').click(); return; }
    const b = document.getElementById(md.dataset.mode === 'syn' ? 'syn-max' : md.dataset.mode === 'u2' ? 'u2-max' : 'ae-max');
    if (b) b.click();
    return;
  }
  const tb = e.target.closest('.stab');
  if (tb) {
    const k = tb.dataset.tab;
    // A click on the tab of a FLOATING editor that is on screen tucks it away; on a tucked one it brings it back.
    if (((k === 'syn' && !sPanelMax) || (k === 'ae' && !aeMax) || (k === 'u2' && !u2Max) || (k === 'tmn' && !TMNE.docked)) && stageVisible(k)) stageRetract(k);
    else stageSync(k);
  }
});

/**
 * Tucks an editor away WITHOUT closing it (draft, tool state and window position are kept; its tab stays).
 * Docked = back to the Board tab; floating = the window is hidden until its tab is clicked again.
 * Triggered by the title-bar button, a click on the tab of a floating editor, or Escape.
 */
function stageRetract(kind) {
  if (kind === 'syn' ? sPanelMax : kind === 'u2' ? u2Max : kind === 'tmn' ? TMNE.docked : aeMax) {
    stageSync('board');
    return;
  }
  edHidden[kind] = true;
  stageApplyVis();
  stageTabsRender();
}
// Title-bar buttons of the two editors (their markup is rebuilt often, so the click is caught here, on the board).
document.getElementById('board').addEventListener('click', function(e) {
  const b = e.target.closest && e.target.closest('#syn-retract, #ae-retract');
  if (b) stageRetract(b.id === 'syn-retract' ? 'syn' : 'ae');
});
// Pressing inside a floating editor brings it in front of the other one.
document.getElementById('board').addEventListener('pointerdown', function(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('.syn-panel') && !sPanelMax) stageRaise('syn');
  else if (t.closest('.anim-editor') && !aeMax) stageRaise('ae');
}, true);
// Escape tucks away the editor that is on screen (the one brought forward last when both are).
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Escape' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  const t = e.target;
  if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return;
  const a = stageVisible('ae'),
    p = stageVisible('syn');
  if (!a && !p) return;
  e.preventDefault();
  stageRetract(a && (!p || stageFront === 'ae') ? 'ae' : 'syn');
});


