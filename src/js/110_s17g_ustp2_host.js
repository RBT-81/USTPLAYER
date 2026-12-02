/* ════════════════════════════════════════════════════════════════════════════
 * v117 — USTp.2 IN THE PLAYER: the matter / physics editor, in its window (button « USTp.2 » of the top bar).
 *   - its operators ARE the project's bank (projOps): an LFO made in USTp.2 is in the generator's « Op. », and back;
 *   - tempo operators follow the BPM of the top bar;
 *   - « → Board » sends one cycle (PNG frames, transparent) to the USTi catalogue; the USTi keeps its scene (u.ustp2):
 *     right-click it → « Éditer dans USTp.2 », and « → Board » then replaces its frames.
 * ════════════════════════════════════════════════════════════════════════════ */
const u2Frame = document.getElementById('u2frame'), u2HostEl = document.getElementById('u2-host'), u2Panel = document.getElementById('u2-panel');
let u2Loaded = false, u2Pending = null, u2O = false, u2Max = true, u2Item = null, u2Pos = null;
function u2Win() { try { const w = u2Frame && u2Frame.contentWindow; return w && w.USTP2 ? w : null; } catch (e) { return null; } }
function u2Name() { return u2Item && u2Item !== 'new' ? u2Item.name : 'nouveau signe'; }
function u2Host() {
  return {
    bank: projOps || [], bpm,
    onBank: b => { projOps = b; const g = genWin(); try { if (g && g.GEN.banque) g.GEN.banque(projOps); } catch (e) {} uL.forEach(u => { try { if (u.gen && g && g.GEN.rafraichit(u.gen)) genSvgCache.delete(u.gen); } catch (e) {} }); },
    appliquer: () => u2Apply(),
    toBoard: ({ name, frames, fps, scene, replaceId, live }) => {
      if (!frames || !frames.length) return;
      const fr = frames.map(img => ({ paths: [], img }));
      const ex = replaceId && uiL.find(x => x.id === replaceId);
      try { undoInputAt = Date.now(); } catch (e) {}   // an edit of the user (the undo history takes it)
      let it = ex;
      if (ex) { ex.frames = fr; ex.fps = fps; ex.ustp2 = scene; ex.cvs = []; ex.playT = 0; ex.live = !!live; u2LiveStop(ex.id); }
      else { it = { id: 'i' + Date.now() + Math.random().toString(36).slice(2, 6), name: (name || 'USTp.2') + (live ? ' · vivant' : ''), frames: fr, fps, playT: 0, cvs: [], ustp2: scene, live: !!live }; uiL.push(it); }
      try { UST.graph.changed(); } catch (e) {}
      u2Item = it; const w = u2Win(); if (w) try { w.USTP2.edite(it.id); } catch (e) {}
      bUSTi(); try { document.getElementById('ctb-u2').click(); } catch (e) {}
      stageTabsRender();
    },
  };
}
/** The USTp.2 page (decoded once from <script id="ustp2-src">): the editor and every live sign load it. */
let u2SrcCache = null;
function u2SrcText() {
  if (u2SrcCache) return u2SrcCache;
  const src = document.getElementById('ustp2-src'), bin = atob(src.textContent.replace(/\s+/g, '')), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return (u2SrcCache = new TextDecoder('utf-8').decode(bytes));
}
function u2Load() {
  if (u2Loaded) return; u2Loaded = true;
  try {
    u2Frame.addEventListener('load', () => { const w = u2Win(); if (!w) return; w.USTP2.hote(u2Host()); u2Begin(); });
    u2Frame.srcdoc = u2SrcText();
  } catch (e) { uiAlert('USTp.2 n\'a pas pu se charger : ' + (e.message || e)); }
}
/** Opens the editor on a sign of the catalogue (item), or on a new one ('new'): as USTp.1, in a tab of the board. */
function u2Open(item) {
  const go = () => { u2Item = item || 'new'; u2Pending = u2Item; u2O = true; edHidden.u2 = false; u2Layout(); if (!u2Loaded) u2Load(); else u2Begin(); stageSync('u2'); };
  if (u2O && u2Item && item && u2Item !== item && !(u2Item === 'new' && item === 'new')) { uiConfirm('Un signe USTp.2 est déjà en cours d\'édition. Le fermer sans appliquer et ouvrir celui-ci ?', go, null, 'Ouvrir'); return; }
  if (u2O && u2Item === item) { stageSync('u2'); return; }
  go();
}
function u2Begin() {
  const w = u2Win(); if (!w) return;
  w.USTP2.hote(u2Host());
  const it = u2Pending; u2Pending = null; if (!it) return;
  if (it === 'new') { w.USTP2.edite(null); w.USTP2.neuf(); }
  else { w.USTP2.edite(it.id); if (it.ustp2) w.USTP2.charge(JSON.parse(JSON.stringify(it.ustp2))); }
  document.getElementById('u2-msg').textContent = '';
}
/** Appliquer: renders one cycle of the sign and writes it in the catalogue (new item, or the edited one), then closes. */
async function u2Apply() {
  const w = u2Win(), b = document.getElementById('u2-apply'); if (!w || b.disabled) return;
  b.disabled = true; const m = document.getElementById('u2-msg'); m.textContent = 'Rendu du cycle…';
  try { await w.USTP2.appliquer(); u2Close(true); }
  catch (e) { m.textContent = 'Échec : ' + (e.message || e); }
  finally { b.disabled = false; }
}
function u2Close(applied) {
  u2O = false; const w = u2Win(); if (w) try { w.USTP2.edite(null); } catch (e) {}
  u2Item = null; stageSync(); if (applied) try { sImpStatus(''); } catch (e) {}
}
function u2Layout() {   // docked: fills the board (its tab); floating: a window over the board
  u2Panel.classList.toggle('max', u2Max);
  if (!u2Max) { const bw = document.getElementById('board').clientWidth, bh = document.getElementById('board').clientHeight; const P = u2Pos || { x: Math.round(bw * .06), y: 14, w: Math.round(bw * .88), h: Math.round(bh * .9) }; u2Pos = P; Object.assign(u2Panel.style, { left: P.x + 'px', top: P.y + 'px', width: P.w + 'px', height: P.h + 'px' }); }
  document.getElementById('u2-ttl').textContent = 'USTp.2 — ' + u2Name();
}
document.getElementById('u2-apply').addEventListener('click', u2Apply);
document.getElementById('u2-cancel').addEventListener('click', () => u2Close(false));
document.getElementById('u2-x').addEventListener('click', () => stageCloseTab('u2'));
document.getElementById('u2-retract').addEventListener('click', () => stageRetract('u2'));
document.getElementById('u2-max').addEventListener('click', () => { u2Max = !u2Max; u2Layout(); stageSync(u2Max ? 'u2' : undefined); if (!u2Max) stageSync('u2'); });
// floating: drag by the title bar, resize by the corner (the iframe would swallow the pointer: it is disabled while dragging)
document.getElementById('u2-bar').addEventListener('pointerdown', e => {
  if (u2Max || e.target.closest('button')) return; const r0 = { x: u2Panel.offsetLeft, y: u2Panel.offsetTop }, x0 = e.clientX, y0 = e.clientY;
  u2Panel.classList.add('drag'); stageRaise('u2');
  const mv = ev => { u2Pos.x = Math.max(0, r0.x + ev.clientX - x0); u2Pos.y = Math.max(0, r0.y + ev.clientY - y0); u2Panel.style.left = u2Pos.x + 'px'; u2Panel.style.top = u2Pos.y + 'px'; };
  const up = () => { u2Panel.classList.remove('drag'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
});
document.getElementById('u2-resize').addEventListener('pointerdown', e => {
  if (u2Max) return; e.stopPropagation(); const w0 = u2Panel.offsetWidth, h0 = u2Panel.offsetHeight, x0 = e.clientX, y0 = e.clientY;
  u2Panel.classList.add('drag');
  const mv = ev => { u2Pos.w = Math.max(480, w0 + ev.clientX - x0); u2Pos.h = Math.max(320, h0 + ev.clientY - y0); u2Panel.style.width = u2Pos.w + 'px'; u2Panel.style.height = u2Pos.h + 'px'; };
  const up = () => { u2Panel.classList.remove('drag'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
});
document.getElementById('u2-new').addEventListener('click', () => u2Open('new'));
document.getElementById('u2-grid').addEventListener('dblclick', e => { const t = e.target.closest('.pi'); if (!t) return; const it = uiL.find(x => x.id === t.dataset.id); if (it) u2Open(it); });

/* ════════════════════════════════════════════════════════════════════════════
 * v121 — LIVE USTp.2 SIGNS (mode « sans durée » of USTp.2): the sign is not a sequence of images but a simulation running on
 * the board. Each live item (u.live, its scene in u.ustp2) gets its own hidden instance of the USTp.2 page, stepped by the main
 * loop (u2LiveTick) and drawn by dA() from its canvas; its frames stay as a poster / fallback. Its parameters (gravity, wind,
 * time, internal energy, impulse, back to neutral, and the game inputs when it is playable) are nodes of the graph
 * (kind 'u2live', SECTION 90): MIDI, OSC, the tablet remote and the operators drive them.
 * ════════════════════════════════════════════════════════════════════════════ */
const U2LIVE = new Map();   // item id → { frame, win, cv, scene }
function u2LiveGet(it) {
  let L = U2LIVE.get(it.id);
  if (L && L.scene !== it.ustp2) { u2LiveStop(it.id); L = null; }   // re-applied from the editor: a new instance
  if (L) return L;
  const f = document.createElement('iframe');
  f.className = 'u2-live'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:640px;height:520px;border:0;visibility:hidden;pointer-events:none';
  L = { frame: f, win: null, cv: null, scene: it.ustp2 };
  f.addEventListener('load', () => {
    try { const w = f.contentWindow; if (!w || !w.USTP2 || !w.USTP2.liveStart) return; w.USTP2.liveStart(JSON.parse(JSON.stringify(it.ustp2))); L.win = w; UST.graph.changed(); }
    catch (e) { console.warn('USTp.2 vivant', e); }
  });
  f.srcdoc = u2SrcText(); document.body.appendChild(f); U2LIVE.set(it.id, L);
  return L;
}
function u2LiveStop(id) { const L = U2LIVE.get(id); if (!L) return; try { L.frame.remove(); } catch (e) {} U2LIVE.delete(id); try { UST.graph.changed(); } catch (e) {} }
/** Main loop (SECTION 12): every live sign shown somewhere advances by dt; signs no longer in the catalogue are stopped. */
function u2LiveTick(dt) {
  for (const id of [...U2LIVE.keys()]) if (!uiL.some(u => u.id === id && u.live)) u2LiveStop(id);
  for (const u of uiL) {
    if (!u.live || !u.ustp2 || !u.cvs.some(c => c.isConnected)) continue;
    const L = u2LiveGet(u); if (!L.win) continue;
    try { L.cv = L.win.USTP2.liveTick(dt, 256); } catch (e) { console.warn('USTp.2 vivant', e); u.live = false; }
  }
}
