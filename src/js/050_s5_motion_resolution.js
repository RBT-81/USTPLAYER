/* ════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 5 — MOTION RESOLUTION (where is each shape right now?)
 *
 * Pure functions: (instance, time) -> position/scale/rotation of every shape.
 * The renderer (dU), the workspace hit-test (wkHitTest) and 'follow direction' all call these,
 * so what you SEE and what you CLICK can never disagree.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * The motion object + fully-resolved params for a shape: motionParams merged over the motion's
 * slider defaults. Falls back to MOTIONS[2] ('ondulation') when the shape has no motionId.
 * @returns {m: motion, mp: params}
 */
function motionForShape(sh) {
  const m = MOTIONS.find(mm => mm.id === sh.motionId) || MOTIONS[2];
  const mp = {
    ...Object.fromEntries(m.params.map(pp => [pp.key, pp.def])),
    ...(sh.motionParams || {})
  };
  return {
    m,
    mp
  };
}

/**
 * Base placement of EVERY shape of an instance at cycle time effT (before static anchor/scale/rotation).
 * Each shape runs its OWN motion; the hierarchy mode decides how they are combined:
 *   1 shape  -> just its motion, centred on the canvas
 *   parent   -> chained end-to-end, rotations accumulate (hp.reactivity weights each link's rotation)
 *   link     -> laid along an axis (direction taken from shape 1's dir/driftDir), breathing perpendicular
 *   chain    -> same motion time-shifted by hp.delay per shape (default branch)
 * @param inst  instance {shapes, hierarchy}     @param effT  seconds inside the cycle
 * @param cw,ch canvas size in px                @param s    reference side in px (offsets are fractions of it)
 * @returns {cx,cy,rot,scale,opacity}[]  one entry per shape, px / radians
 */
function resolveShapePositions(inst, effT, cycDur, cw, ch, s) {
  const shapes = (inst.shapes && inst.shapes.length) ? inst.shapes : [shDefault()];
  const N = shapes.length;
  let positions;
  if (N === 1) {
    const {
      m,
      mp
    } = motionForShape(shapes[0]);
    const tr = m.apply(effT, mp, cycDur);
    positions = [{
      cx: cw * .5 + tr.x * s,
      cy: ch * .5 + tr.y * s,
      rot: tr.rot || 0,
      scale: tr.scale || 1,
      opacity: tr.opacity !== undefined ? tr.opacity : 1
    }];
  } else {
    const hp = {
      ...hierDefault(),
      ...(inst.hierarchy || {})
    };
    // PARENT: shape 0 follows its own motion; every next shape is placed `spacing` further along a heading
    // that accumulates the rotations of the shapes before it.
    if (hp.mode === 'parent') {
      positions = [];
      let cx = cw * .5,
        cy = ch * .5,
        cumRot = 0;
      for (let i = 0; i < N; i++) {
        const {
          m,
          mp
        } = motionForShape(shapes[i]);
        const tr = m.apply(effT, mp, cycDur);
        if (i === 0) {
          cx = cw * .5 + tr.x * s;
          cy = ch * .5 + tr.y * s;
          cumRot = tr.rot || 0;
        } else {
          // CHAIN (default): every shape runs its own motion, delayed by hp.delay seconds per index.
          cumRot += (tr.rot || 0) * hp.reactivity;
          const segLen = hp.spacing * s;
          cx += Math.cos(cumRot) * segLen;
          cy += Math.sin(cumRot) * segLen;
        }
        positions.push({
          cx,
          cy,
          rot: cumRot,
          scale: tr.scale || 1,
          opacity: tr.opacity !== undefined ? tr.opacity : 1
        });
      }
    } else if (hp.mode === 'link') {
      // LINK: shapes are spread along an axis; each one's motion (phase-shifted) pushes it sideways ('breathing').
      positions = [];
      const {
        mp: mp0
      } = motionForShape(shapes[0]);
      const dirAng = ((mp0.dir !== undefined ? mp0.dir : mp0.driftDir) || 0) * Math.PI / 180,
        axisX = Math.cos(dirAng),
        axisY = Math.sin(dirAng),
        perpX = -axisY,
        perpY = axisX;
      for (let i = 0; i < N; i++) {
        const along = (i - (N - 1) / 2) * hp.spacing * s;
        const {
          m,
          mp
        } = motionForShape(shapes[i]);
        const tr = m.apply(effT + i * hp.phase, mp, cycDur);
        const breathe = (tr.y !== undefined ? tr.y : tr.x) * s * hp.reactivity;
        positions.push({
          cx: cw * .5 + axisX * along + perpX * breathe,
          cy: ch * .5 + axisY * along + perpY * breathe,
          rot: tr.rot || 0,
          scale: tr.scale || 1,
          opacity: tr.opacity !== undefined ? tr.opacity : 1
        });
      }
    } else {
      positions = shapes.map((sh, i) => {
        const {
          m,
          mp
        } = motionForShape(sh);
        const tr = m.apply(effT - i * hp.delay, mp, cycDur);
        return {
          cx: cw * .5 + tr.x * s,
          cy: ch * .5 + tr.y * s,
          rot: tr.rot || 0,
          scale: tr.scale || 1,
          opacity: tr.opacity !== undefined ? tr.opacity : 1
        };
      });
    }
  }
  return positions;
}

/**
 * Final transform of one shape = its motion position `p` + the shape's static fields:
 * scale is multiplied by shape.scale, rotation is added (degrees -> radians), anchor shifts cx/cy.
 * (effT / cycDur are unused now that motion is resolved earlier; kept so call sites stay unchanged.)
 */
function resolveShapeTransform(sh, p, effT, cycDur, s) {
  const scale = p.scale * (sh.scale != null ? sh.scale : 1);
  const rot = p.rot + (sh.rotation || 0) * Math.PI / 180;
  const ax = (sh.anchor?.x || 0) * s,
    ay = (sh.anchor?.y || 0) * s;
  return {
    cx: p.cx + ax,
    cy: p.cy + ay,
    rot,
    scale,
    opacity: p.opacity
  };
}


