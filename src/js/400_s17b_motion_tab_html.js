/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17b — MOTION TAB HTML
 *
 * Builds the HTML pieces of the Motion tab for one shape: motion picker, parameter sliders, curve section.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * HTML pieces for the Motion tab of `target` (a shape).
 * @param ceShapeIdx  shape index, written into data-ceshape so wireSyn knows which shape a control edits
 * @param isCurTarget true when this is the shape currently shown (only then the curve graph is embedded)
 * @returns {motion, motionBtns, motionSlds, bezierHtml}
 */
function motionEditorHtml(target, ceShapeIdx, isCurTarget) {
  const motion = MOTIONS.find(m => m.id === target.motionId) || MOTIONS[2];
  const mp = {
    ...Object.fromEntries(motion.params.map(p => [p.key, p.def])),
    ...(target.motionParams || {})
  };
  // data-ceshape tells wireSyn's handlers which shape a control edits (see motionTargetFor).
  const dAttr = ceShapeIdx == null ? '' : ` data-ceshape="${ceShapeIdx}"`;
  const motionBtns = MOTIONS.map(m => `<div class="shape-btn ${m.id===target.motionId?'on':''}" data-motion="${m.id}"${dAttr}><span class="shape-lbl">${m.label}</span></div>`).join('');
  const motionSlds = motion.params.map(p => {
    const v = mp[p.key];
    return `<div class="ep"><span class="epl">${p.label}</span><input type="range" data-mk="${p.key}"${dAttr} ${rngAttr(v,p.min,p.max)} step="${p.step}" value="${v}"><span class="epv" data-mv="${p.key}">${(+v).toFixed(2)}</span></div>`;
  }).join('');
  let bezierHtml = '';
  // The curve section is offered for all four motions: it edits target.motionParams.keyframes
  // (= the envelope for the three procedural motions, = the scale pulse for battements).
  if (['battements', 'tremblement', 'ondulation', 'flottement'].includes(motion.id)) {
    if (!target.motionParams) target.motionParams = {};
    const bpCyc = {
        ...cycleDefault(),
        ...(sSt.cycle || {})
      },
      bpCd = cycDurSec(bpCyc);
    const bpDefPeak = defaultKfPeak(motion.id);
    if (!target.motionParams.keyframes || !target.motionParams.keyframes.length) target.motionParams.keyframes = ensureKeyframes(target.motionParams, bpCd, bpDefPeak);
    const bpKfs = target.motionParams.keyframes;
    const beatsN = bpKfs.length;
    const bpSelK = Math.max(0, Math.min(sSelBeatIdx, beatsN - 1));
    if (isCurTarget) sSelBeatIdx = bpSelK;
    const bpSelPt = bpKfs[bpSelK];
    const bpVal = bpSelPt.value || 0;
    const bpHIn = bpSelPt.easeIn,
      bpHOut = bpSelPt.easeOut;
    const bpValLbl = motion.id === 'battements' ? 'Valeur' : 'Enveloppe';
    // The graph itself is drawn by bCurveEdDOM() into #ce-docked-host, and only when the accordion header is expanded.
    const showGraph = isCurTarget && !sCollapsed.courbe;
    bezierHtml = `<div class="fx-title" id="ce-toggle-header" style="margin-top:4px">&#9782; Courbe (${beatsN} point${beatsN>1?'s':''})<span class="fx-arrow">${showGraph?'&#9662;':'&#9656;'}</span></div>
    ${showGraph?'<div id="ce-docked-host"></div>':''}
    <div class="shape-row" style="flex-wrap:wrap;margin-top:4px">${bpKfs.map((p,i)=>`<div class="shape-btn ${i===bpSelK?'on':''}" data-bptsel="${i}" style="min-width:24px;padding:2px 6px"><span class="shape-lbl">${i+1}</span></div>`).join('')}</div>
    <div class="ep"><span class="epl">${bpValLbl} Pt ${bpSelK+1}</span><input type="range" data-bpk="value" ${rngAttr(bpVal,-2,2)} step=".01" value="${bpVal}"><span class="epv" data-bpv="value">${bpVal.toFixed(2)}</span></div>
    <div class="ep"><span class="epl">Ease In</span><input type="range" data-bpk="easeInX" min="0" max="1" step=".01" value="${bpHIn.x}"><span class="epv" data-bpv="easeInX">${bpHIn.x.toFixed(2)}</span></div>
    <div class="flex-row" style="justify-content:center;margin:-2px 0"><div class="link-btn ${bpSelPt.linked?'on':''}" id="bp-link" title="${bpSelPt.linked?'Lier In/Out (actif)':'Lier In/Out'}">&#128279;</div></div>
    <div class="ep"><span class="epl">Ease Out</span><input type="range" data-bpk="easeOutX" min="0" max="1" step=".01" value="${bpHOut.x}"><span class="epv" data-bpv="easeOutX">${bpHOut.x.toFixed(2)}</span></div>`;
  }
  return {
    motion,
    motionBtns,
    motionSlds,
    bezierHtml
  };
}


