/* ════════════════════════════════════════════════════════════════════════════
 * 🟫 SECTION 14b — USTa EDITOR PARTS   (new in v43; the same model as the USTp editor, SECTION 13k)
 *
 * The USTa editor window = a title bar + TWO PARTS:
 *   VIEW     (#ae-view-part) : the drawing canvas (with its onion-skin layer) and the timeline (transport, onion counters, frame strip)
 *   SETTINGS (#ae-ctrl-part) : Outils, Brosses, Trait (size / opacity / dynamics), Couleurs, Onion skin, Export
 * Docked (the editor's own tab, or its compact floating window) the two sit side by side with a SPLITTER (drag to set the settings
 * column's width, double-click = 270 px). Each part has a dotted grip and the dock icon at its top right: it becomes a FLOATING
 * WINDOW of its own (SECTION 13e: free over the whole screen, resized by every edge, a '–' to hide it), and a detached part dropped
 * back on the editor window docks again. The 'Vue' / 'Réglages' buttons of the title bar show / hide each part. The parts are
 * persistent elements: bAEDOM() only refills them, so detached windows survive every rebuild.
 * ════════════════════════════════════════════════════════════════════════════ */

let aeViewEl = null,
  aeCtrlEl = null,
  aeSplitEl = null;
const aePref = {
  aeview: false,
  aectrl: false
};

/** The HTML of the SETTINGS part. Its controls are wired by aeUiInit (SECTION 14c); size / opacity / colour by bAEDOM. */
function aeCtrlHtml() {
  const brushes = Object.keys(BRUSHES).map(k => `<div class="ae-brush${k === aeBrush ? ' on' : ''}" data-brush="${k}" title="${BRUSHES[k].name}"><canvas width="120" height="40"></canvas><span>${BRUSHES[k].name}</span></div>`).join('');
  const dyns = [
    ['none', 'Fixe'],
    ['pressure', 'Pression'],
    ['speed', 'Vitesse'],
    ['dwell', 'Temps']
  ].map(([k, n]) => `<div class="ae-seg-b${k === aeDyn ? ' on' : ''}" data-dyn="${k}">${n}</div>`).join('');
  const modes = [
    ['color', 'Couleur'],
    ['trans', 'Transparence']
  ].map(([k, n]) => `<div class="ae-seg-b${k === aeOnionMode ? ' on' : ''}" data-onmode="${k}">${n}</div>`).join('');
  return `<div class="syn-part-bar"><span>Réglages</span><span class="win-grip in-panel" data-grip="aectrl" title="Glisser pour détacher et placer la fenêtre">&#10303;</span><span class="win-ico in-panel" data-win="aectrl" title="Fenêtre flottante (déplaçable, redimensionnable)">&#x29C9;</span></div>
<div class="ae-ctrl-scroll">
  <div class="ae-sec"><div class="ae-sec-t">Outils</div>
    <div class="ae-tool-row">
      <div class="tool-btn${aeTool === 'pen' ? ' on' : ''}" id="tool-pen" title="Dessiner">&#x270F;</div>
      <div class="tool-btn${aeTool === 'eraser' ? ' on' : ''}" id="tool-eraser" title="Gomme (efface les traits touchés)">&#x232B;</div>
      <div class="tool-btn" id="ae-undo" title="Annuler le dernier trait" style="font-size:calc(12px * var(--ts, 1))">&#x21A9;</div>
      <div class="tool-btn" id="ae-clear" title="Effacer l'image" style="font-size:calc(11px * var(--ts, 1))">&#x1F5D1;</div>
    </div>
  </div>
  <div class="ae-sec"><div class="ae-sec-t">Brosses</div><div class="ae-brushes" id="ae-brushes">${brushes}</div></div>
  <div class="ae-sec"><div class="ae-sec-t">Trait</div>
    <div class="ae-row"><span class="ae-lbl">Épaisseur</span><input type="range" min=".5" max="40" step=".5" value="${aePressure}" id="ae-size-sl"><span class="ae-val" id="ae-sz-v">${aePressure}</span></div>
    <div class="ae-row"><span class="ae-lbl">Opacité</span><input type="range" min=".05" max="1" step=".05" value="${aeOpacity}" id="ae-opa-sl"><span class="ae-val" id="ae-opa-v">${Math.round(aeOpacity * 100)}%</span></div>
    <div class="ae-sub">L'épaisseur varie selon</div>
    <div class="ae-seg" id="ae-dyns">${dyns}</div>
    <div class="ae-row"><span class="ae-lbl">Variation</span><input type="range" min="0" max="1" step=".05" value="${aeDynAmt}" id="ae-dyn-amt"><span class="ae-val" id="ae-dyn-v">${Math.round(aeDynAmt * 100)}%</span></div>
    <div class="ae-hint" id="ae-dyn-hint"></div>
  </div>
  <div class="ae-sec"><div class="ae-sec-t">Couleurs</div>
    <div class="ae-row"><div class="color-sw-sm" title="Couleur du trait"><input type="color" id="ae-color-inp" value="${aeColor}"></div><input type="text" class="ae-hex" id="ae-hex" value="${aeColor}" maxlength="7" spellcheck="false"><div class="ae-mini" id="ae-eyedrop" title="Pipette : prélever une couleur à l'écran" style="display:none">&#9673;</div><div class="ae-mini" id="ae-pal-add" title="Ajouter cette couleur à ma palette">+</div></div>
    <div class="ae-swatches" id="ae-palette"></div>
    <div class="ae-sub">Récentes</div>
    <div class="ae-swatches" id="ae-recent"></div>
  </div>
  <div class="ae-sec"><div class="ae-sec-t">Onion skin</div>
    <div class="ae-seg" id="ae-onmodes">${modes}</div>
    <div class="ae-row"><span class="ae-lbl">Opacité</span><input type="range" min="0" max="1" step=".05" value="${aeOnionOpa}" id="ae-onion-opa"><span class="ae-val" id="ae-opa-val-disp">${(aeOnionOpa * 100).toFixed(0)}%</span></div>
    <div class="ae-colors3" id="ae-oncolors"><label>Avant <input type="color" id="ae-onc-b" value="${aeOnionColB}"></label><label>Après <input type="color" id="ae-onc-a" value="${aeOnionColA}"></label><label>Réf. <input type="color" id="ae-onc-p" value="${aeOnionColP}"></label></div>
    <div class="ae-sub">Images de référence (épinglées)</div>
    <div class="ae-pins" id="ae-pins"></div>
    <div class="ae-row"><input type="number" class="ae-num" id="ae-pin-n" min="1" placeholder="n°"><div class="ae-mini" id="ae-pin-add" title="Épingler l'image portant ce numéro (ou cliquer ◎ sur une vignette)">Épingler</div></div>
  </div>
  <div class="ae-sec"><div class="ae-sec-t">Export</div>
    <div class="ae-sub">Format</div>
    <div class="ae-seg" id="ae-exp-fmt"><div class="ae-seg-b" data-xf="png">PNG</div><div class="ae-seg-b" data-xf="mp4">MP4</div><div class="ae-seg-b" data-xf="mov">MOV</div><div class="ae-seg-b" data-xf="avi">AVI</div><div class="ae-seg-b" data-xf="webm">WebM</div></div>
    <div class="ae-row"><span class="ae-lbl">Taille</span><select class="ae-sel" id="ae-exp-size"></select></div>
    <div class="ae-row"><span class="ae-lbl">Fond</span><select class="ae-sel" id="ae-exp-bg"><option value="transparent">Transparent</option><option value="board">Fond du board</option><option value="black">Noir</option><option value="white">Blanc</option></select></div>
    <div class="ae-row"><span class="ae-lbl">Images</span><input type="number" class="ae-num" id="ae-exp-from" min="1" value="1"><span>&#8211;</span><input type="number" class="ae-num" id="ae-exp-to" min="1" value="1"></div>
    <div class="ae-row"><span class="ae-lbl">Images/s</span><input type="number" class="ae-num" id="ae-exp-fps" min="1" max="120" value="12"></div>
    <div class="ae-hint" id="ae-exp-hint"></div>
    <div class="ae-exp-go" id="ae-exp-go">&#x2B07; Exporter</div>
    <div class="ae-exp-prog" id="ae-exp-prog" style="display:none"><div class="ae-exp-barbox"><i id="ae-exp-bar"></i></div><span id="ae-exp-txt"></span><span class="ae-mini" id="ae-exp-cancel" title="Annuler l'export">Annuler</span></div>
    <div class="ae-sub">Données</div>
    <div class="convert-btn" style="color:rgba(255,200,60,.6);border-color:rgba(255,200,60,.18);background:rgba(255,200,60,.04)" id="ae-export">&#x2B07; Export JSON</div>
  </div>
</div>`;
}

/** Creates the persistent parts if needed, fills them with the freshly built HTML, and puts them in the window (a detached one stays in its window). */
function aeMountParts(viewHtml, ctrlHtml) {
  if (!aeViewEl) {
    aeViewEl = document.createElement('div');
    aeViewEl.id = 'ae-view-part';
    aeViewEl.className = 'syn-part ae-view-part';
  }
  if (!aeCtrlEl) {
    aeCtrlEl = document.createElement('div');
    aeCtrlEl.id = 'ae-ctrl-part';
    aeCtrlEl.className = 'syn-part ae-ctrl-part';
  }
  if (!aeSplitEl) {
    aeSplitEl = document.createElement('div');
    aeSplitEl.className = 'ae-split';
    aeSplitEl.title = 'Glisser pour régler la largeur des réglages (double-clic : taille d\'origine)';
  }
  aeViewEl.innerHTML = viewHtml;
  aeCtrlEl.innerHTML = ctrlHtml;
  const holder = document.getElementById('ae-parts');
  if (!holder) return;
  const slots = [
    ['aeview', aeViewEl],
    ['aectrl', aeCtrlEl]
  ].map(([id, el]) => {
    const st = winState[id];
    if (st.floating) {
      st.ph = document.createComment('dock:' + id);
      return st.ph;
    }
    return el;
  });
  holder.appendChild(slots[0]);
  holder.appendChild(aeSplitEl);
  holder.appendChild(slots[1]);
  aeApplyCtrlW(holder);
  aeApplyShow(true);
}

function aeApplyCtrlW(holder) {
  if (!holder) return;
  if (aeCtrlW == null) holder.style.removeProperty('--ae-ctrl-w');
  else holder.style.setProperty('--ae-ctrl-w', aeCtrlW + 'px');
}

/** Applies aeShow: a docked part is hidden with display:none; a floating one shows / hides through the window manager. */
function aeApplyShow(noFit) {
  const holder = document.getElementById('ae-parts');
  const docked = (id, on) => !winState[id].floating && on;
  if (aeViewEl && !winState.aeview.floating) aeViewEl.style.display = aeShow.view ? '' : 'none';
  if (aeCtrlEl && !winState.aectrl.floating) aeCtrlEl.style.display = aeShow.ctrl ? '' : 'none';
  if (holder) {
    holder.classList.toggle('no-view', !docked('aeview', aeShow.view));
    holder.classList.toggle('no-ctrl', !docked('aectrl', aeShow.ctrl));
  }
  const bv = document.getElementById('ae-tog-view'),
    bc = document.getElementById('ae-tog-ctrl');
  if (bv) bv.classList.toggle('on', aeShow.view);
  if (bc) bc.classList.toggle('on', aeShow.ctrl);
  if (typeof winSync === 'function') winSync();
  if (aeShow.view && !noFit) aeFitCanvas();
}

function aeSet(which, on) {
  aeShow[which] = !!on;
  aeApplyShow();
}

function aeToggle(which) {
  aeSet(which, !aeShow[which]);
}

/** After the editor opened: parts that floated last time float again. */
function aeApplyPrefs() {
  ['aeview', 'aectrl'].forEach(id => {
    if (aePref[id] && !winState[id].floating) winFloatOn(id);
  });
}

/** When the editor closes: remember what floated, bring the parts back, forget them. */
function aePartsRelease() {
  ['aeview', 'aectrl'].forEach(id => {
    const st = winState[id];
    aePref[id] = !!st.floating;
    if (st.floating) winFloatOff(id);
  });
  aeViewEl = null;
  aeCtrlEl = null;
  aeSplitEl = null;
}

// The title-bar buttons Vue / Réglages (the bar is rebuilt with the window, so the clicks are caught here).
document.addEventListener('click', function(e) {
  const t = e.target.closest ? e.target.closest('#ae-tog-view, #ae-tog-ctrl') : null;
  if (t) aeToggle(t.id === 'ae-tog-view' ? 'view' : 'ctrl');
});

// The splitter between the docked view and settings: drag to set the settings column's width (double-click = 270 px).
document.addEventListener('pointerdown', function(e) {
  const sp = e.target.closest && e.target.closest('.ae-split');
  if (!sp || e.button !== 0 || !aeCtrlEl) return;
  e.preventDefault();
  e.stopPropagation();
  const holder = document.getElementById('ae-parts'),
    total = holder ? holder.getBoundingClientRect().width : 0,
    startW = aeCtrlEl.getBoundingClientRect().width,
    sx = e.clientX;
  let raf = 0;
  sp.classList.add('drag');
  document.body.classList.add('resizing-x');

  function mv(ev) {
    const max = Math.max(220, total - 240);  // the view keeps at least 240 px
    aeCtrlW = Math.max(220, Math.min(max, Math.round(startW + (sx - ev.clientX))));
    aeApplyCtrlW(holder);
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      aeFitCanvas();
    });
  }

  function up() {
    document.removeEventListener('pointermove', mv);
    document.removeEventListener('pointerup', up);
    sp.classList.remove('drag');
    document.body.classList.remove('resizing-x');
    aeFitCanvas();
  }
  document.addEventListener('pointermove', mv);
  document.addEventListener('pointerup', up);
}, true);
document.addEventListener('dblclick', function(e) {
  const sp = e.target.closest && e.target.closest('.ae-split');
  if (!sp) return;
  aeCtrlW = null;
  aeApplyCtrlW(document.getElementById('ae-parts'));
  aeFitCanvas();
});

