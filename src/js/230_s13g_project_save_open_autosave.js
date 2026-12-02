/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13g — PROJECT: save / open / autosave   (new in v43)
 *
 * Until v42 nothing survived a reload. A PROJECT is one JSON document (format 1) holding:
 *   items   : the three catalogues (USTp as data, USTa / USTi with their frames), without live canvases
 *   board   : point count and layout, positions, the 10 layout presets, what is assigned to each point, glide speed
 *   masterFx, output (resolution, fps, background colour), tempo, and the catalogue view + panel / window layout.
 * projectSnapshot() builds it, projectRestore() applies it (through the app's own controls, so every readout stays in
 * sync). Three ways in: the Projet menu / Cmd+S (download a .ustproj.json file), Cmd+O (open one), and an AUTOSAVE to
 * localStorage every 15 s (and when the tab is hidden). At start-up a non-blocking bar offers to restore the autosave;
 * the autosave stays off until you answer, so it can never overwrite the session you are being offered.
 * Limit: imported videos (USTi) embed their frames as images; above PROJ_AUTOSAVE_MAX characters the autosave is
 * skipped (localStorage is small) and closing the page warns until the project has been saved to a file.
 * ════════════════════════════════════════════════════════════════════════════ */

const PROJ_KEY = 'ustplayer.autosave.v1';
const PROJ_AUTOSAVE_MAX = 3000000;  // characters of embedded frame images above which the autosave is skipped
let projAutoArmed = false,  // autosave runs only after the start-up offer has been answered
  projAutoWarned = false,
  projFileSaved = false,  // saved to a file during this session?
  projAutoStamp = 0;  // time of the last autosave (ms)

/** Number of characters of embedded frame images (the part that makes a project heavy). */
function projImgChars() {
  let n = 0;
  uaL.concat(uiL).forEach(u => (u.frames || []).forEach(f => {
    if (f.img) n += f.img.length;
  }));
  return n;
}

/** Plain-data copy of a catalogue item: no canvases (cvs), no image caches (_im). */
function projItem(u, kind) {
  const c = {};
  Object.keys(u).forEach(k => {
    if (k !== 'cvs') c[k] = u[k];
  });
  if (kind !== 'proc') c.frames = (u.frames || []).map(f => {
    const o = {
      paths: f.paths ? JSON.parse(JSON.stringify(f.paths)) : []
    };
    if (f.img) o.img = f.img;
    return o;
  });
  return JSON.parse(JSON.stringify(c));
}

const projPts = a => (a || []).map(p => p ? {
  x: p.x,
  y: p.y
} : null);

function projectSnapshot() {
  const win = {};
  if (typeof winState !== 'undefined') Object.keys(winState).forEach(id => {
    const st = winState[id];
    win[id] = {
      floating: !!st.floating,
      side: st.side,
      x: st.x,
      y: st.y,
      w: st.w,
      h: st.h
    };
  });
  return {
    app: 'UST Player',
    format: 1,
    version: 43,
    savedAt: new Date().toISOString(),
    items: {
      proc: uL.map(u => projItem(u, 'proc')),
      anim: uaL.map(u => projItem(u, 'anim')),
      usti: uiL.map(u => projItem(u, 'usti'))
    },
    board: {
      nPT,
      gC,
      disp,
      pPos: projPts(pPos),
      pTgt: projPts(pTgt),
      lRnd: projPts(lRnd),
      pPre: pPre.map(p => p ? projPts(p) : null),
      asgn: JSON.parse(JSON.stringify(asgn)),
      vS,
      brd: brdSave()  // v89: figure, replacement rules, tableaux
    },
    ustc: ucSave(),  // v49: species + settings of the USTc ecosystem
    ops: JSON.parse(JSON.stringify(projOps || [])),  // v55: operator bank
    graph: UST.graph.saveLinks(),  // v120: operator links made at the graph level (docs/GRAPH.md)
    midi: UST.midi ? UST.midi.save() : null,  // v120: MIDI learn map
    masterFx: Object.assign({}, mFx),
    output: {
      w: outW,
      h: outH,
      fps: outFPS,
      bg: boardBgColor
    },
    tempo: {
      bpm,
      unit: tU
    },
    ui: {
      sizes: Object.assign({}, panelSize, {
        synctrl: synCtrlW,
        aectrl: aeCtrlW
      }),  // docked panel sizes (null = original); synctrl = the USTp editor column
      catList,
      catTile: Object.assign({}, catTile),
      open: {
        cat: cO,
        out: oO,
        bot: bO
      },
      windows: win
    }
  };
}

/** Puts a number into one of the app's sliders / fields the way the user would (so handlers and readouts follow). */
function projCommit(id, v) {
  const el = document.getElementById(id);
  if (el && v != null && !isNaN(+v)) commitSliderValue(el, +v, true);
}

function projSetField(id, v) {
  const el = document.getElementById(id);
  if (!el || v == null) return;
  el.value = v;
  if (typeof scrubRefresh === 'function') scrubRefresh(el);
}

function projSetColor(id, v) {
  const el = document.getElementById(id);
  if (!el || !v) return;
  el.value = v;
  el.dispatchEvent(new Event('input', {
    bubbles: true
  }));
}

/** Replaces the whole current project by `p` (a projectSnapshot() document). Throws if it is not one. */
function projectRestore(p) {
  if (!p || p.app !== 'UST Player' || !p.items || !p.board) throw new Error('fichier de projet non reconnu');
  if (sO) cSyn(false);
  if (animEdOpen) cAE(false);
  const inflate = (u, kind) => {
    const c = JSON.parse(JSON.stringify(u));
    c.cvs = [];
    if (kind === 'proc') c.t = typeof c.t === 'number' ? c.t : 0;
    else c.playT = 0;
    return c;
  };
  uL = (p.items.proc || []).map(u => inflate(u, 'proc'));
  projOps = Array.isArray(p.ops) ? JSON.parse(JSON.stringify(p.ops)) : [];  // v55
  UST.graph.loadLinks(p.graph || null);  // v120
  if (UST.midi && p.midi) UST.midi.load(p.midi);
  UST.graph.changed();
  { const w = genWin(); if (w && w.GEN.banque) w.GEN.banque(projOps); }
  { const w2 = u2Win(); if (w2) try { w2.USTP2.banque(projOps); } catch (e) {} }
  uaL = (p.items.anim || []).map(u => inflate(u, 'anim'));
  uiL = (p.items.usti || []).map(u => inflate(u, 'usti'));
  // Output first: applying a resolution resets the points, which are restored right after.
  const o = p.output || {};
  projSetField('inp-ow', o.w);
  projSetField('inp-oh', o.h);
  projSetField('inp-fps', o.fps);
  applyResolution();
  projSetColor('bg-color', o.bg);
  const m = p.masterFx || {};
  projCommit('sl-mvib', m.vib);
  projCommit('sl-mpart', m.particles);
  projCommit('sl-mdef', m.deform);
  projCommit('sl-psize', m.pSize);
  projCommit('sl-pspread', m.pSpread);
  projSetColor('pcolor', m.pColor);
  const t = p.tempo || {};
  if (t.bpm) sBPM(+t.bpm);
  const unitBtn = document.getElementById('tu-' + t.unit);
  if (unitBtn && unitBtn.click) unitBtn.click();
  // Board.
  const b = p.board;
  nPT = Math.max(1, Math.min(NPT_MAX, (b.nPT | 0) || 9));
  const nv = document.getElementById('nv');
  if (nv) nv.textContent = nPT;
  disp = b.disp === 'rand' || b.disp === 'fig' || b.disp === 'custom' ? b.disp : 'grid';
  projCommit('sl-cols', b.gC || 3);
  gC = b.gC || 3;
  projCommit('sl-v', b.vS || 0);
  vS = b.vS || 0;
  pPos = projPts(b.pPos).map(q => q || {
    x: 0,
    y: 0
  });
  pTgt = projPts(b.pTgt).map(q => q || {
    x: 0,
    y: 0
  });
  lRnd = projPts(b.lRnd).filter(Boolean);
  pPre = Array(10).fill(null).map((_, i) => b.pPre && b.pPre[i] ? projPts(b.pPre[i]).filter(Boolean) : null);
  asgn = {};
  Object.keys(b.asgn || {}).forEach(k => {
    const a = b.asgn[k];
    if (+k < nPT && a && catFind(a.type, a.id)) asgn[k] = a;  // points that lost their item are left empty
  });
  brdLoad(b.brd);  // v89
  sPT = null;
  mSel = new Set();
  catSel = null;
  ucLoad(p.ustc);  // v49
  // UI.
  const ui = p.ui || {};
  if (ui.catTile) catTile = Object.assign({}, catTile, ui.catTile);
  catList = !!ui.catList;
  try {
    if (ui.sizes) Object.keys(panelSize).forEach(k => {
      if (k in ui.sizes) {
        panelSize[k] = ui.sizes[k];
        winApplySize(k);
      }
    });
    if (ui.sizes && 'synctrl' in ui.sizes) synCtrlW = ui.sizes.synctrl;  // applied when the USTp editor next opens
    if (ui.sizes && 'aectrl' in ui.sizes) aeCtrlW = ui.sizes.aectrl;  // same for the USTa editor
    if (typeof winState !== 'undefined' && ui.windows) {
      Object.keys(ui.windows).forEach(id => {
        const st = winState[id],
          w = ui.windows[id];
        if (!st || !w) return;
        if (st.floating) winFloatOff(id);
        if (w.side) winSetSide(id, w.side);
        st.x = w.x;
        st.y = w.y;
        st.w = w.w;
        st.h = w.h;
        if (w.floating) winFloatOn(id);
      });
    }
    if (ui.open) {
      if (!!ui.open.cat !== cO) tCat();
      if (!!ui.open.out !== oO) tOut();
      if (!!ui.open.bot !== bO) tBot();
    }
  } catch (e) {
    console.warn('layout not restored', e);
  }
  updD();
  bPUI();
  catApplyView(true);
  bPTs();
  rH();
  uC();
  if (typeof undoReset === 'function') undoReset();  // a loaded project starts with an empty history
  { const gw = typeof genWin === 'function' ? genWin() : null; if (gw) genPresets(gw); }   // v83: the built-in signs the saved project lacks
  return {
    proc: uL.length,
    anim: uaL.length,
    usti: uiL.length
  };
}

function projFileName() {
  const d = new Date(),
    p2 = n => String(n).padStart(2, '0');
  return 'projet-ust-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.ustproj.json';
}

/** Downloads the project as a .ustproj.json file. */
function projectSave() {
  const blob = new Blob([JSON.stringify(projectSnapshot())], {
    type: 'application/json'
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = projFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  projFileSaved = true;
  kbToast('Projet enregistré');
}

function projectOpenPicker() {
  const inp = document.getElementById('proj-file-inp');
  if (inp) {
    inp.value = '';
    inp.click();
  }
}

/** Reads a chosen file and, after confirmation, replaces the current project by it. */
function projectOpenFile(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    let p;
    try {
      p = JSON.parse(rd.result);
      if (!p || p.app !== 'UST Player' || !p.items) throw new Error('ce fichier n\'est pas un projet UST Player');
    } catch (e) {
      uiAlert('Impossible d\'ouvrir « ' + file.name + ' » : ' + e.message);
      return;
    }
    uiConfirm('Remplacer le projet actuel par « ' + file.name + ' » ? Les changements non enregistrés seront perdus.', () => {
      try {
        const n = projectRestore(p);
        kbToast('Projet ouvert (' + n.proc + ' USTp, ' + n.anim + ' USTa, ' + n.usti + ' USTi)');
      } catch (e) {
        uiAlert('Échec de l\'ouverture : ' + e.message);
      }
    }, null, 'Ouvrir');
  };
  rd.onerror = () => uiAlert('Lecture du fichier impossible.');
  rd.readAsText(file);
}

/** Stores the autosave (skipped while the start-up offer is pending, or when the project is too heavy). */
function projAutosaveNow() {
  if (!projAutoArmed) return;
  if (projImgChars() > PROJ_AUTOSAVE_MAX) {
    if (!projAutoWarned) {
      projAutoWarned = true;
      kbToast('Projet trop lourd pour la sauvegarde automatique : pensez à l\'enregistrer (Cmd+S)');
    }
    return;
  }
  try {
    localStorage.setItem(PROJ_KEY, JSON.stringify(projectSnapshot()));
    projAutoStamp = Date.now();
  } catch (e) {
    if (!projAutoWarned) {
      projAutoWarned = true;
      kbToast('Sauvegarde automatique impossible : pensez à enregistrer le projet (Cmd+S)');
    }
  }
}

/** At start-up: if an autosave exists, show a (non-modal) bar offering to restore it; the autosave stays off until answered. */
function projOfferRestore() {
  let meta = null;
  try {
    const raw = localStorage.getItem(PROJ_KEY);
    if (raw) meta = JSON.parse(raw);
  } catch (e) {
    meta = null;
  }
  if (!meta || meta.app !== 'UST Player') {
    projAutoArmed = true;
    return;
  }
  const bar = document.createElement('div');
  bar.className = 'proj-offer';
  const tx = document.createElement('span');
  const when = meta.savedAt ? new Date(meta.savedAt).toLocaleString('fr-FR') : '';
  tx.textContent = 'Session précédente retrouvée' + (when ? ' (' + when + ')' : '') + '.';
  const ok = document.createElement('button');
  ok.className = 'ui-dlg-btn ok';
  ok.textContent = 'Restaurer';
  const no = document.createElement('button');
  no.className = 'ui-dlg-btn';
  no.textContent = 'Ignorer';
  ok.addEventListener('click', () => {
    try {
      projectRestore(meta);
    } catch (e) {
      uiAlert('Restauration impossible : ' + e.message);
    }
    projAutoArmed = true;
    bar.remove();
  });
  no.addEventListener('click', () => {
    projAutoArmed = true;
    bar.remove();
  });
  bar.appendChild(tx);
  bar.appendChild(ok);
  bar.appendChild(no);
  document.body.appendChild(bar);
}

// ----- wiring -----
document.getElementById('btn-proj').addEventListener('click', function() {
  const r = this.getBoundingClientRect();
  sCtxMenu(r.left, r.bottom + 2, [{
    label: 'Enregistrer le projet   (Cmd+S)',
    action: projectSave
  }, {
    label: 'Ouvrir un projet…   (Cmd+O)',
    action: projectOpenPicker
  }, {
    label: projAutoStamp ? 'Sauvegarde auto : ' + new Date(projAutoStamp).toLocaleTimeString('fr-FR') : 'Sauvegarde auto : toutes les 15 s',
    action: () => {}
  }]);
});
document.getElementById('proj-file-inp').addEventListener('change', function() {
  projectOpenFile(this.files && this.files[0]);
});
document.addEventListener('keydown', function(e) {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
  const k = e.key.toLowerCase();
  if (k === 's') {
    e.preventDefault();
    projectSave();
  } else if (k === 'o') {
    e.preventDefault();
    projectOpenPicker();
  }
});
setInterval(projAutosaveNow, 15000);
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'hidden') projAutosaveNow();
});
window.addEventListener('beforeunload', function(e) {
  if (projImgChars() > PROJ_AUTOSAVE_MAX && !projFileSaved) {
    e.preventDefault();
    e.returnValue = '';
  }
});
setTimeout(projOfferRestore, 600);

