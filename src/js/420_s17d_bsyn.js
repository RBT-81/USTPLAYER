/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17d — bSyn() — BUILD THE EDITOR PANEL
 *
 * bSyn() renders the WHOLE panel from the draft sSt as one big HTML template, then calls wireSyn().
 * It is a full rebuild: call it after anything that changes the STRUCTURE (tab switch, shape added/removed,
 * motion type or texture changed, ...). Plain slider drags do NOT call it — see wireSyn.
 *
 * Naming convention inside the templates (used by the handlers in wireSyn):
 *   data-xxx   marks the <input> / button          data-xxxv   marks the label showing its value
 *   e.g. data-sw / data-swv = shape width slider / its number;  data-mk / data-mv = motion param.
 * The tab list is plain data (synTabs): add an entry + a branch in tabContent to add a tab.
 * The UI text is French on purpose; identifiers are not.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Builds (or rebuilds) the USTp editor window for the draft sSt and wires it.
 * Computes the panel geometry, the preview canvas size, then the HTML of the four tabs
 * (Forme / Motion / Interaction / Cycle) and the shape selector, and finally the full panel template.
 */
function bSyn() {
  if (genOpen) return bGen();  // v47: the new editor has its own panel builder
  const bw = bEl.clientWidth,
    bh = bEl.clientHeight;
  // Panel geometry: maximised = fills the board; otherwise the remembered size/position (sPanelW/H/X/Y),
  // clamped so the window can't leave the board. pW/pH = size, px/py = position.
  let pW, pH, px, py;
  if (sPanelMax) {
    pW = Math.max(280, bw);  // v43: docked = the whole board area (no margin)
    pH = Math.max(220, bh);
    px = 0;
    py = 0;
  } else {
    pW = Math.min(sPanelW || Math.min(340, bw * .94), Math.max(200, bw - 8));
    pH = sPanelH ? Math.min(sPanelH, Math.max(160, bh - 8)) : null;
    px = sPanelX != null ? Math.max(0, Math.min(bw - pW - 4, sPanelX)) : Math.max(4, bw / 2 - pW / 2);
    py = sPanelY != null ? Math.max(0, Math.min(bh - 60, sPanelY)) : Math.min(14, bh * .02);
  }
  // Preview canvas size: cssSize = on-screen px (user slider sPreviewSize, capped by the panel width);
  // physSize = bitmap px = cssSize x devicePixelRatio (max 2) so it stays sharp on retina screens.
  const dpr = Math.min(2, window.devicePixelRatio || 1),
    bigView = sPanelMax || winState.synview.floating,  // v43: a big viewport (docked next to the editor / its own window) gets a big, sharp world canvas
    cssSizeDef = bigView ? 720 : Math.min(220, pW - 40),
    cssSize = bigView ? 720 : Math.max(80, Math.min(sPreviewSize || cssSizeDef, pW - 40)),
    physSize = Math.round(cssSize * dpr);
  const N = sSt.shapes.length;
  const cyc = sSt.cycle || cycleDefault();
  const si = Math.max(0, Math.min(sSelShapeIdx, N - 1));
  sSelShapeIdx = si;
  // Shape selector row: one button per shape (number + type) with its Solo / Mute toggles.
  // At most 3 shapes: the '+' button disappears at 3 (addTab).
  const shapeTabs = sSt.shapes.map((sh, i) => {
    const stLbl = (SHAPE_TYPES.find(st => st.id === sh.shapeType) || SHAPE_TYPES[0]).label;
    return `<div class="shape-btn ${i===si?'on':''}" data-stab="${i}"><span class="shape-lbl">${i+1} ${stLbl}</span><div class="sm-row"><div class="sm-btn solo ${sh.solo?'on':''}" data-smtoggle="solo" data-smidx="${i}" title="Solo">S</div><div class="sm-btn mute ${sh.mute?'on':''}" data-smtoggle="mute" data-smidx="${i}" title="Mute">M</div></div></div>`;
  }).join('');
  const addTab = N < 3 ? '<div class="shape-btn" id="shape-add" title="Ajouter"><span class="shape-lbl">+</span></div>' : '';
  const sh = sSt.shapes[si];
  const typeSel = `<select class="ust-select" id="shape-type-sel" style="flex:1">${SHAPE_TYPES.map(st=>`<option value="${st.id}" ${sh.shapeType===st.id?'selected':''}>${st.label}</option>`).join('')}</select>`;
  // Only polygons get a 'number of sides' slider.
  const sidesRow = sh.shapeType === 'polygone' ? `<div class="ep"><span class="epl">Sommets</span><input type="range" data-ssides ${rngAttr(sh.sides||5,3,12)} step="1" value="${sh.sides||5}"><span class="epv" data-ssidesv>${sh.sides||5}</span></div>` : '';
  // From here to shapesHtml: the FORME tab for the selected shape `sh` —
  // sfx = stroke FX, ffx = fill FX, then size, anchor pad and the entrance (appearance) settings.
  const sfx = sh.strokeFx || {
      turb: 0,
      turbSpeed: 1,
      width: .02
    },
    ffx = sh.fillFx || {
      texture: 'plein',
      particleSize: 1,
      particleCount: 10,
      crayonType: 'simple',
      crayonSize: .15,
      crayonCount: 15
    };
  const dashType0 = sfx.dashType || 'solid';
  // Extra sliders that depend on the stroke type (dotted / random dashes).
  let dashParamsHtml = '';
  if (dashType0 === 'pointille') dashParamsHtml = `
    <div class="ep"><span class="epl">Nombre pointilles</span><input type="range" data-sdashk="dashCount" ${rngAttr(sfx.dashCount!=null?sfx.dashCount:24,4,100)} step="1" value="${sfx.dashCount!=null?sfx.dashCount:24}"><span class="epv" data-sdashv="dashCount">${sfx.dashCount!=null?sfx.dashCount:24}</span></div>
    <div class="ep"><span class="epl">Longueur</span><input type="range" data-sdashk="dashLength" ${rngAttr(sfx.dashLength!=null?sfx.dashLength:.3,.05,.9)} step=".01" value="${sfx.dashLength!=null?sfx.dashLength:.3}"><span class="epv" data-sdashv="dashLength">${(+(sfx.dashLength!=null?sfx.dashLength:.3)).toFixed(2)}</span></div>
    <div class="ep"><span class="epl">Inclinaison</span><input type="range" data-sdashk="dashTilt" ${rngAttr(sfx.dashTilt||0,-90,90)} step="1" value="${sfx.dashTilt||0}"><span class="epv" data-sdashv="dashTilt">${sfx.dashTilt||0}</span></div>`;
  else if (dashType0 === 'random') dashParamsHtml = `
    <div class="ep"><span class="epl">Ratio plein-vide</span><input type="range" data-sdashk="randomRatio" ${rngAttr(sfx.randomRatio!=null?sfx.randomRatio:.5,.1,.9)} step=".05" value="${sfx.randomRatio!=null?sfx.randomRatio:.5}"><span class="epv" data-sdashv="randomRatio">${(+(sfx.randomRatio!=null?sfx.randomRatio:.5)).toFixed(2)}</span></div>
    <div class="ep"><span class="epl">Ratio court-long</span><input type="range" data-sdashk="randomLenBias" ${rngAttr(sfx.randomLenBias!=null?sfx.randomLenBias:.5,0,1)} step=".05" value="${sfx.randomLenBias!=null?sfx.randomLenBias:.5}"><span class="epv" data-sdashv="randomLenBias">${(+(sfx.randomLenBias!=null?sfx.randomLenBias:.5)).toFixed(2)}</span></div>
    <div class="ep"><span class="epl">Inclinaison aleatoire</span><input type="range" data-sdashk="randomTilt" ${rngAttr(sfx.randomTilt||0,0,90)} step="1" value="${sfx.randomTilt||0}"><span class="epv" data-sdashv="randomTilt">${sfx.randomTilt||0}</span></div>`;
  const anc = sh.anchor || {
    x: 0,
    y: 0
  };
  const ent = sh.entrance || {
    delay: 1,
    type: 'opacity',
    duration: .5
  };
  const texture = ffx.texture || 'plein';
  // Extra sliders that depend on the fill texture (particles / crayon).
  let textureParamsHtml = '';
  if (texture === 'particles') textureParamsHtml = `
    <div class="ep"><span class="epl">Taille part.</span><input type="range" data-sfillk="particleSize" ${rngAttr(ffx.particleSize!=null?ffx.particleSize:1,.3,3)} step=".1" value="${ffx.particleSize!=null?ffx.particleSize:1}"><span class="epv" data-sfillv="particleSize">${(+(ffx.particleSize!=null?ffx.particleSize:1)).toFixed(1)}</span></div>
    <div class="ep"><span class="epl">Nombre</span><input type="range" data-sfillk="particleCount" ${rngAttr(ffx.particleCount!=null?ffx.particleCount:10,1,500)} step="1" value="${ffx.particleCount!=null?ffx.particleCount:10}"><span class="epv" data-sfillv="particleCount">${ffx.particleCount!=null?ffx.particleCount:10}</span></div>
    <div class="ep"><span class="epl">Agitation</span><input type="range" data-sfillk="particleAgitation" ${rngAttr(ffx.particleAgitation!=null?ffx.particleAgitation:1,0,5)} step=".1" value="${ffx.particleAgitation!=null?ffx.particleAgitation:1}"><span class="epv" data-sfillv="particleAgitation">${(+(ffx.particleAgitation!=null?ffx.particleAgitation:1)).toFixed(1)}</span></div>
    <div class="ep"><span class="epl">Durée de vie</span><input type="range" data-sfillk="particleLifetime" ${rngAttr(ffx.particleLifetime!=null?ffx.particleLifetime:2,.5,8)} step=".1" value="${ffx.particleLifetime!=null?ffx.particleLifetime:2}"><span class="epv" data-sfillv="particleLifetime">${(+(ffx.particleLifetime!=null?ffx.particleLifetime:2)).toFixed(1)}</span></div>`;
  else if (texture === 'crayon') textureParamsHtml = `
    <div class="ep"><span class="epl">Type crayon</span><select class="ust-select" id="crayon-type-sel" style="flex:1"><option value="simple" ${ffx.crayonType==='simple'||!ffx.crayonType?'selected':''}>Simple</option><option value="croise" ${ffx.crayonType==='croise'?'selected':''}>Croise</option><option value="parallele" ${ffx.crayonType==='parallele'?'selected':''}>Parallele</option></select></div>
    <div class="ep"><span class="epl">Longueur</span><input type="range" data-sfillk="crayonSize" ${rngAttr(ffx.crayonSize!=null?ffx.crayonSize:.15,.05,.4)} step=".01" value="${ffx.crayonSize!=null?ffx.crayonSize:.15}"><span class="epv" data-sfillv="crayonSize">${(+(ffx.crayonSize!=null?ffx.crayonSize:.15)).toFixed(2)}</span></div>
    <div class="ep"><span class="epl">Nombre</span><input type="range" data-sfillk="crayonCount" ${rngAttr(ffx.crayonCount!=null?ffx.crayonCount:15,1,500)} step="1" value="${ffx.crayonCount!=null?ffx.crayonCount:15}"><span class="epv" data-sfillv="crayonCount">${ffx.crayonCount!=null?ffx.crayonCount:15}</span></div>
    <div class="ep"><span class="epl">Agitation</span><input type="range" data-sfillk="crayonAgitation" ${rngAttr(ffx.crayonAgitation!=null?ffx.crayonAgitation:1,0,5)} step=".1" value="${ffx.crayonAgitation!=null?ffx.crayonAgitation:1}"><span class="epv" data-sfillv="crayonAgitation">${(+(ffx.crayonAgitation!=null?ffx.crayonAgitation:1)).toFixed(1)}</span></div>
    <div class="ep"><span class="epl">Durée de vie</span><input type="range" data-sfillk="crayonLifetime" ${rngAttr(ffx.crayonLifetime!=null?ffx.crayonLifetime:2,.5,8)} step=".1" value="${ffx.crayonLifetime!=null?ffx.crayonLifetime:2}"><span class="epv" data-sfillv="crayonLifetime">${(+(ffx.crayonLifetime!=null?ffx.crayonLifetime:2)).toFixed(1)}</span></div>
    <div class="ep"><span class="epl">Turbulence</span><input type="range" data-sfillk="crayonTurb" ${rngAttr(ffx.crayonTurb!=null?ffx.crayonTurb:0,0,10)} step=".1" value="${ffx.crayonTurb!=null?ffx.crayonTurb:0}"><span class="epv" data-sfillv="crayonTurb">${(+(ffx.crayonTurb!=null?ffx.crayonTurb:0)).toFixed(1)}</span></div>`;
  // FORME tab content.
  const shapesHtml = `<div class="fx-sec" style="margin-bottom:6px">
    <div class="flex-row" style="gap:5px;align-items:center">${typeSel}${N>1?`<div class="pi-btn del" id="shape-del" title="Retirer">x</div>`:''}</div>
    ${sidesRow}
    <div class="ep"><span class="epl">Largeur</span><input type="range" data-sw ${rngAttr(sh.w!=null?sh.w:.15,.02,.5)} step=".01" value="${sh.w!=null?sh.w:.15}"><span class="epv" data-swv>${(+(sh.w!=null?sh.w:.15)).toFixed(2)}</span></div>
    <div class="flex-row" style="justify-content:center;margin:-2px 0"><div class="link-btn ${sh.linkWH?'on':''}" id="wh-link" title="${sh.linkWH?'Lier L/H (actif)':'Lier L/H'}">&#128279;</div></div>
    <div class="ep"><span class="epl">Hauteur</span><input type="range" data-shh ${rngAttr(sh.h!=null?sh.h:.15,.02,.5)} step=".01" value="${sh.h!=null?sh.h:.15}"><span class="epv" data-shhv>${(+(sh.h!=null?sh.h:.15)).toFixed(2)}</span></div>
    <div class="step-label" style="margin-top:3px;font-size:max(8px, calc(6px * var(--ts, 1)))">FX forme ${si+1}</div>
    <div class="ep"><span class="epl">Type de trait</span><select class="ust-select" id="stroke-dash-sel" style="flex:1"><option value="solid" ${(!sfx.dashType||sfx.dashType==='solid')?'selected':''}>Plein</option><option value="none" ${sfx.dashType==='none'?'selected':''}>Aucun</option><option value="pointille" ${sfx.dashType==='pointille'?'selected':''}>Pointille</option><option value="random" ${sfx.dashType==='random'?'selected':''}>Aleatoire (trous)</option></select></div>
    ${dashParamsHtml}
    <div class="ep"><span class="epl">Turbulence trait</span><input type="range" data-sstrk ${rngAttr(sfx.turb||0,0,10)} step=".5" value="${sfx.turb||0}"><span class="epv" data-sstrkv>${sfx.turb||0}</span></div>
    <div class="ep"><span class="epl">Vitesse turb.</span><input type="range" data-sturbspeed ${rngAttr(sfx.turbSpeed!=null?sfx.turbSpeed:1,0,5)} step=".1" value="${sfx.turbSpeed!=null?sfx.turbSpeed:1}"><span class="epv" data-sturbspeedv>${(+(sfx.turbSpeed!=null?sfx.turbSpeed:1)).toFixed(1)}</span></div>
    <div class="ep"><span class="epl">Épaisseur trait</span><input type="range" data-swidth ${rngAttr(sfx.width!=null?sfx.width:.02,.005,.1)} step=".005" value="${sfx.width!=null?sfx.width:.02}"><span class="epv" data-swidthv>${(+(sfx.width!=null?sfx.width:.02)).toFixed(3)}</span></div>
    <div class="ep"><span class="epl">Texture</span><select class="ust-select" id="fill-texture-sel" style="flex:1"><option value="plein" ${texture==='plein'?'selected':''}>Plein</option><option value="transparent" ${texture==='transparent'?'selected':''}>Transparent</option><option value="particles" ${texture==='particles'?'selected':''}>Particules</option><option value="crayon" ${texture==='crayon'?'selected':''}>Crayon</option></select></div>
    ${textureParamsHtml}
    <div class="step-label" style="margin-top:3px;font-size:max(8px, calc(6px * var(--ts, 1)))">Position (glisser le point, ou directement sur l'apercu)</div>
    <div class="anchor-row">
      <div class="anchor-pad" id="anchor-pad"><div class="anchor-dot" id="anchor-dot" style="left:${50+(anc.x/.4)*50}%;top:${50+(anc.y/.4)*50}%"></div></div>
      <div class="anchor-vals"><span class="epl">X <span class="epv" id="anchor-xv">${anc.x.toFixed(2)}</span></span><span class="epl">Y <span class="epv" id="anchor-yv">${anc.y.toFixed(2)}</span></span><div class="add-btn" id="anchor-reset" style="margin-top:4px;font-size:max(8px, calc(6px * var(--ts, 1)))">Reset</div></div>
    </div>
    ${(si>0&&cyc.mode!=='none')?`<div class="step-label" style="margin-top:3px;font-size:max(8px, calc(6px * var(--ts, 1)))">Apparition (forme ${si+1})</div>
    <div class="ep"><span class="epl">Delai</span><input type="range" data-entk="delay" ${rngAttr(ent.delay!=null?ent.delay:1,0,cycDurSec(cyc))} step=".1" value="${ent.delay!=null?ent.delay:1}"><span class="epv" data-entv="delay">${(+(ent.delay!=null?ent.delay:1)).toFixed(1)}</span></div>
    <div class="ep"><span class="epl">Type</span><select class="ust-select" id="entrance-type-sel" style="flex:1"><option value="opacity" ${(!ent.type||ent.type==='opacity')?'selected':''}>Opacite</option><option value="size" ${ent.type==='size'?'selected':''}>Taille</option><option value="morph" ${ent.type==='morph'?'selected':''}>Morphing depuis Forme 1</option></select></div>
    <div class="ep"><span class="epl">Durée app.</span><input type="range" data-entk="duration" ${rngAttr(ent.duration!=null?ent.duration:.5,.1,5)} step=".1" value="${ent.duration!=null?ent.duration:.5}"><span class="epv" data-entv="duration">${(+(ent.duration!=null?ent.duration:.5)).toFixed(1)}</span></div>`:''}
  </div>`;
  // INTERACTION tab, part 1 — hierarchy: mode buttons (chain / parent / link) + only the sliders that mode uses.
  // Only built when there are 2+ shapes.
  let hierHtml = '';
  if (N > 1) {
    const hp = {
      ...hierDefault(),
      ...sSt.hierarchy
    };
    const hierBtns = HIER_MODES.map(hm => `<div class="shape-btn ${hp.mode===hm.id?'on':''}" data-hmode="${hm.id}"><span class="shape-lbl">${hm.label}</span></div>`).join('');
    let hierSlds = '';
    if (hp.mode === 'chain') hierSlds = `<div class="ep"><span class="epl">Delai</span><input type="range" data-hk="delay" ${rngAttr(hp.delay,0,1)} step=".02" value="${hp.delay}"><span class="epv" data-hv="delay">${(+hp.delay).toFixed(2)}</span></div>`;
    else if (hp.mode === 'parent') hierSlds = `<div class="ep"><span class="epl">Espacement</span><input type="range" data-hk="spacing" ${rngAttr(hp.spacing,.02,.4)} step=".01" value="${hp.spacing}"><span class="epv" data-hv="spacing">${(+hp.spacing).toFixed(2)}</span></div><div class="ep"><span class="epl">Réactivité</span><input type="range" data-hk="reactivity" ${rngAttr(hp.reactivity,0,2)} step=".05" value="${hp.reactivity}"><span class="epv" data-hv="reactivity">${(+hp.reactivity).toFixed(2)}</span></div>`;
    else hierSlds = `<div class="ep"><span class="epl">Espacement</span><input type="range" data-hk="spacing" ${rngAttr(hp.spacing,.02,.4)} step=".01" value="${hp.spacing}"><span class="epv" data-hv="spacing">${(+hp.spacing).toFixed(2)}</span></div><div class="ep"><span class="epl">Phase</span><input type="range" data-hk="phase" ${rngAttr(hp.phase,0,3)} step=".05" value="${hp.phase}"><span class="epv" data-hv="phase">${(+hp.phase).toFixed(2)}</span></div><div class="ep"><span class="epl">Réactivité</span><input type="range" data-hk="reactivity" ${rngAttr(hp.reactivity,0,2)} step=".05" value="${hp.reactivity}"><span class="epv" data-hv="reactivity">${(+hp.reactivity).toFixed(2)}</span></div>`;
    hierHtml = `<div class="shape-row">${hierBtns}</div><div class="param-sec">${hierSlds}</div>`;
  }
  // CYCLE tab: mode (none / reset / fade), unit (seconds / beats) and duration.
  const cycUnit = cyc.unit === 'beats' ? 'beats' : 'sec';
  const cycDurVal = cyc.duration != null ? cyc.duration : 4;
  const cycDurRange = cycUnit === 'beats' ? {
    min: 1,
    max: 64,
    step: 1
  } : {
    min: .5,
    max: 20,
    step: .1
  };
  const cycDurSecReadout = cycDurSec(cyc).toFixed(2);
  const cycleHtml = `
    <div class="ep"><span class="epl">Mode</span><select class="ust-select" id="cycle-mode-sel" style="flex:1"><option value="none" ${cyc.mode==='none'?'selected':''}>Pas de cycle</option><option value="reset" ${cyc.mode==='reset'?'selected':''}>Cycle sur Forme 1</option><option value="fade" ${cyc.mode==='fade'?'selected':''}>Fade in/out</option></select></div>
    <div class="ep"><span class="epl">Unite</span><select class="ust-select" id="cycle-unit-sel" style="flex:1"><option value="sec" ${cycUnit==='sec'?'selected':''}>Secondes</option><option value="beats" ${cycUnit==='beats'?'selected':''}>Battements (BPM ${bpm})</option></select></div>
    <div class="ep"><span class="epl">Durée cycle</span><input type="range" data-ck="duration" ${rngAttr(cycDurVal,cycDurRange.min,cycDurRange.max)} step="${cycDurRange.step}" value="${cycDurVal}"><span class="epv" data-cv="duration">${cycUnit==='beats'?Math.round(cycDurVal):(+cycDurVal).toFixed(1)}</span></div>
    ${cycUnit==='beats'?`<div class="ep" style="font-size:max(8px, calc(6px * var(--ts, 1)));color:rgba(255,255,255,.45)"><span class="epl">= secondes</span><span>${cycDurSecReadout}s</span></div>`:''}`;
  // INTERACTION tab, part 2 — PARENTING SCAFFOLDING: per shape (2+) a parent dropdown + delay + reactivity.
  // Values are stored on the shape but the renderer ignores them for now, hence the dimmed (opacity .55) block.
  const parentingRows = N > 1 ? sSt.shapes.map((psh, pidx) => pidx === 0 ? '' : `<div class="shape-row" style="align-items:center;gap:4px">
    <span class="epl" style="min-width:44px">Forme ${pidx+1}</span>
    <select class="ust-select" data-parentsel="${pidx}" style="flex:1"><option value="" ${psh.parentIdx==null?'selected':''}>Aucun</option>${sSt.shapes.map((_,pi)=>pi===pidx?'':`<option value="${pi}" ${psh.parentIdx===pi?'selected':''}>Forme ${pi+1}</option>`).join('')}</select>
    <input type="number" class="ce-num" data-followk="followDelay" data-followidx="${pidx}" step=".01" value="${(psh.followDelay!=null?psh.followDelay:.15).toFixed(2)}" style="width:38px" title="Delai (à venir)">
    <input type="number" class="ce-num" data-followk="followReactivity" data-followidx="${pidx}" step=".05" value="${(psh.followReactivity!=null?psh.followReactivity:.6).toFixed(2)}" style="width:38px" title="Réactivité (à venir)">
  </div>`).join('') : '';
  // INTERACTION tab content (or a hint when there is only one shape).
  const interactionTabContent = N > 1 ? `<div class="step-label" style="font-size:max(8px, calc(6px * var(--ts, 1)))">Hiérarchie (Chaine / Parenting / Liaison)</div>${hierHtml}
    <div class="step-label" style="margin-top:6px;font-size:max(8px, calc(6px * var(--ts, 1)))">Parenting entre formes (preparation — sans effet sur le rendu pour l'instant)</div>
    <div class="param-sec" style="opacity:.55">${parentingRows}</div>` : `<div class="ust-desc" style="font-size:max(8px, calc(7px * var(--ts, 1)));text-align:center;padding:10px">Ajoutez une autre forme pour configurer les interactions (hierarchie, parenting).</div>`;
  // MOTION tab: motion picker + params + curve section (motionEditorHtml), then the static Scale / Rotation
  // and the 'Suivre direction' (follow direction) toggle.
  const shMotionEd = motionEditorHtml(sh, si, true);
  const motionTabContent = `<div class="shape-row">${shMotionEd.motionBtns}</div><div class="ust-desc" style="font-size:max(8px, calc(6px * var(--ts, 1)))">${shMotionEd.motion.desc}</div><div class="param-sec">${shMotionEd.motionSlds}</div>${shMotionEd.bezierHtml}
    <div class="step-label" style="margin-top:6px;font-size:max(8px, calc(6px * var(--ts, 1)))">Transform statique</div>
    <div class="ep"><span class="epl">Échelle</span><input type="range" data-sscale ${rngAttr(sh.scale!=null?sh.scale:1,.1,3)} step=".05" value="${sh.scale!=null?sh.scale:1}"><span class="epv" data-sscalev>${(+(sh.scale!=null?sh.scale:1)).toFixed(2)}</span></div>
    <div class="ep"><span class="epl">Rotation</span><input type="range" data-srot ${rngAttr(sh.rotation||0,-180,180)} step="1" value="${sh.rotation||0}"><span class="epv" data-srotv>${sh.rotation||0}</span></div>
    <div class="flex-row" style="justify-content:center;margin-top:4px"><div class="link-btn ${sh.followDir?'on':''}" id="follow-dir-btn" title="${sh.followDir?'Orientation suit la direction (actif)':'Orientation suit la direction'}">Suivre direction</div></div>`;
  // Tabs as data. To add a tab: add an entry here AND a branch in tabContent below.
  const synTabs = [{
    id: 'forme',
    label: 'Forme'
  }, {
    id: 'motion',
    label: 'Motion'
  }, {
    id: 'interaction',
    label: 'Interaction'
  }, {
    id: 'cycle',
    label: 'Cycle'
  }];
  if (!synTabs.some(t => t.id === sSynTab)) sSynTab = 'forme';
  const tabBar = `<div class="syn-tabs">${synTabs.map(t=>`<div class="syn-tab ${sSynTab===t.id?'on':''}" data-syntab="${t.id}">${t.label}</div>`).join('')}</div>`;
  const shapeSelectorRow = `<div class="shape-row" style="flex-wrap:wrap">${shapeTabs}${addTab}</div>`;
  const tabContent = sSynTab === 'forme' ? shapesHtml :
    sSynTab === 'motion' ? motionTabContent :
    sSynTab === 'interaction' ? interactionTabContent :
    sSynTab === 'cycle' ? cycleHtml : '';
  // The host layer ignores clicks (so the board below stays usable); only the panel sets pointer-events:all.
  sHost.style.pointerEvents = 'none';
  const heightStyle = pH ? `height:${pH}px;max-height:${pH}px;` : '';
  const cycDurUi = cycDurSec(cyc);
  const scrubVal = (sPreviewPaused ? sPreviewFrozenT : gT) % cycDurUi;
  // THE WHOLE PANEL as one template:
  //   title bar | workspace preview (canvas + overlay + play + zoom buttons) | size & time sliders |
  //   name + colour | shape selector | tab bar | tab content | Annuler / Appliquer footer | resize corner
  // v43: the panel is cut in two PERSISTENT parts - the VIEW (workspace) and the EDITOR (parameters) - each of which can
  // float as its own window (SECTION 13k). Their HTML is built here; synMountParts puts it into the persistent elements.
  const viewHtml = `<div class="syn-part-bar"><span>Vue &#8212; plan de travail</span><span class="win-grip in-panel" data-grip="synview" title="Glisser pour détacher et placer la fenêtre">&#10303;</span><span class="win-ico in-panel" data-win="synview" title="Fenêtre flottante (déplaçable, redimensionnable)">&#x29C9;</span></div>
  <div class="syn-preview-fixed">
    <div class="syn-wk-holder" style="margin:0 -11px 3px">
      <div id="wk-wrap" style="position:relative;width:100%;height:${cssSize}px;overflow:hidden;background:var(--unused-bg,#161616);cursor:${N?'crosshair':'default'}">
        <canvas id="syn-cv" width="${physSize}" height="${physSize}" style="position:absolute;left:${sWkPanX}px;top:${sWkPanY}px;width:${cssSize}px;height:${cssSize}px;transform:scale(${sWkZoom});transform-origin:0 0;image-rendering:auto"></canvas>
        <div id="wk-overlay" style="position:absolute;inset:0;pointer-events:none"></div>
        <div class="syn-play-btn" id="syn-play" title="${sPreviewPaused?'Lecture':'Pause'}">${sPreviewPaused?'&#9654;':'&#10074;&#10074;'}</div>
        <div style="position:absolute;left:4px;bottom:4px;display:flex;gap:3px">
          <div class="ce-zoom-btn" id="wk-zoom-out" title="Zoom arrière">&#8722;</div>
          <div class="ce-zoom-btn" id="wk-zoom-fit" style="width:auto;padding:0 6px" title="Réinitialiser la vue">Fit</div>
          <div class="ce-zoom-btn" id="wk-zoom-in" title="Zoom avant">&#43;</div>
        </div>
      </div>
    </div>
    <div class="syn-preview-sizer syn-size-row"><span>Taille aperçu</span><input type="range" id="syn-preview-size-sl" min="80" max="${Math.max(80,pW-40)}" step="5" value="${cssSize}" style="flex:1"><span data-preview-sizev>${cssSize}</span></div>
    <div class="syn-preview-sizer" id="pc-row"><span title="Précomposition : le cadre dans lequel l'USTp est composé, en px de sortie à 100 %">Précomp</span><input type="number" id="pc-w" min="16" max="7680" step="1" value="${precompOf(sSt).w}"><span>x</span><input type="number" id="pc-h" min="16" max="7680" step="1" value="${precompOf(sSt).h}"><span>px</span><div class="pc-btn" id="pc-board" title="Cale le cadre sur la résolution du board">= Board</div><div class="pc-btn" id="pc-sq" title="Cadre carre par défaut (180 x 180)">Carré</div></div>
    <div class="syn-preview-sizer"><span>Lecture</span><input type="range" id="syn-scrub-sl" min="0" max="${cycDurUi}" step="${(cycDurUi/500).toFixed(4)}" value="${scrubVal}" style="flex:1"><span data-scrubv>${scrubVal.toFixed(2)}s/${cycDurUi.toFixed(1)}s</span></div>
  </div>`;
  const ctrlHtml = `<div class="syn-part-bar"><span>Éditeur</span><span class="win-grip in-panel" data-grip="synctrl" title="Glisser pour détacher et placer la fenêtre">&#10303;</span><span class="win-ico in-panel" data-win="synctrl" title="Fenêtre flottante (déplaçable, redimensionnable)">&#x29C9;</span></div>
  <div class="syn-body">
    <div class="syn-top-row" style="margin-top:0"><input class="syn-name" id="syn-name-inp" value="${sSt.name}" placeholder="Nom" style="flex:1"><div class="color-row"><span>Couleur</span><div class="color-sw" id="syn-color-sw" style="background:${sSt.color||'#fff'}"><input type="color" id="syn-color-inp" value="${sSt.color||'#ffffff'}"></div><span style="margin-left:auto;cursor:pointer;font-size:max(8px, calc(7px * var(--ts, 1)));color:rgba(255,255,255,.45)" id="syn-color-reset">reset</span></div></div>
    ${shapeSelectorRow}
    ${tabBar}
    <div class="syn-tab-content">${tabContent}</div>
  </div>
  <div class="syn-footer"><button class="sbtn c" id="syn-cancel">Annuler</button><button class="sbtn a" id="syn-apply">Appliquer</button></div>`;
  sHost.innerHTML = `<div class="syn-panel${sPanelMax?' max split':''}" id="syn-panel" style="left:${px}px;top:${py}px;pointer-events:all;width:${pW}px;${heightStyle}">
  <div class="syn-bar" id="syn-bar"><div class="syn-bar-dot" style="background:${sSt.color||'#fff'}"></div><span class="syn-title" id="syn-ttl">${sSt.name}</span><span class="syn-tog${synShow.view?' on':''}" id="syn-tog-view" title="Afficher / masquer la vue (plan de travail)">Vue</span><span class="syn-tog${synShow.ctrl?' on':''}" id="syn-tog-ctrl" title="Afficher / masquer l'éditeur (réglages)">Éditeur</span><span class="syn-x" id="syn-apply-bar" title="Appliquer et fermer" style="color:rgba(80,220,120,.85)">&#10003;</span><span class="syn-x" id="syn-retract" title="Escamoter (Échap)">&#9601;</span><span class="syn-x" id="syn-max" title="${sPanelMax?'Rendre flottante':'Intégrer dans le board (onglet)'}">&#x29C9;</span><span class="syn-x" id="syn-close" title="Fermer">&#10005;</span></div>
  <div class="syn-parts" id="syn-parts"></div>
  ${sPanelMax?'':'<div class="syn-resize" id="syn-resize"></div>'}
</div>`;
  synMountParts(viewHtml, ctrlHtml);
  // After the HTML is in the page: paint the preview once, draw the selection overlay, attach all handlers.
  sPCV = document.getElementById('syn-cv');
  if (sWkAuto) wkFitView();
  wkRedrawCanvas(physSize);
  wkUpdateOverlay(physSize, cssSize);
  wireSyn(pW, physSize, cssSize);
  // If the curve section is expanded, render the curve graph into its host (#ce-docked-host).
  if (!sCollapsed.courbe && sCurveEdOpen) bCurveEdDOM();
}


