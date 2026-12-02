/* ════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 1 — MOTION LIBRARY
 *
 * The four procedural motions a shape can use (picked in the Motion tab).
 *
 * Contract — every entry is:  { id, label, desc, params[], apply(t, p, cycDur) }
 *   - params[] : slider definitions {key,label,min,max,step,def}. The UI (motionEditorHtml)
 *                builds the sliders from this list, so adding a param here adds a slider.
 *   - apply()  : returns a transform {x, y, scale, rot, opacity}.
 *                x / y are offsets as a FRACTION of the canvas side (multiply by `s` to get px),
 *                scale is a multiplier (1 = unchanged), rot is in radians.
 *   - t        : seconds inside the current cycle (0 .. cycDur). It can fall outside that range
 *                when the hierarchy delays a shape, so every motion clamps/wraps it itself.
 *   - p        : the shape's motionParams merged over the defaults (see motionForShape).
 *
 * Three of the motions (tremblement / ondulation / flottement) multiply their oscillation by an
 * ENVELOPE curve edited in the CURVE EDITOR section. Envelope 0 = shape sits exactly on its
 * anchor, 1 = full amplitude. 'battements' uses the same curve to drive scale instead.
 * ════════════════════════════════════════════════════════════════════════════ */

const MOTIONS = [{
  id: 'battements',
  label: 'Battement',
  desc: 'Chaque point (haut ou bas) est editable : valeur, position, tangentes in/out.',
  params: [],
  apply(t, p, cycDur) {
    const dur = Math.max(.1, cycDur || 4);
    const kfs = ensureKeyframes(p, dur, defaultKfPeak('battements'));
    // tw = time wrapped into 0..dur (also fixes negative t); the curve value becomes a SCALE: 1 + value
    const tw = ((t % dur) + dur) % dur;
    const val = sampleKeyframeCurve(kfs, tw, dur);
    return {
      x: 0,
      y: 0,
      scale: 1 + val,
      rot: 0,
      opacity: 1
    };
  }
}, {
  id: 'tremblement',
  label: 'Tremblement',
  desc: 'Jitter haute frequence en place, ancre sur le point fixe (0,0). Enveloppe reglable par courbe (meme modele que Battement).',
  params: [{
    key: 'speed',
    label: 'Fréquence',
    min: 4,
    max: 80,
    step: 2,
    def: 32
  }, {
    key: 'amp',
    label: 'Amplitude',
    min: .01,
    max: .15,
    step: .005,
    def: .04
  }, {
    key: 'smooth',
    label: 'Lissage',
    min: 0,
    max: 1,
    step: .05,
    def: 0
  }],
  apply(t, p, cycDur) {
    const fa = 1 - (p.smooth || 0) * .7;
    const dur = Math.max(.1, cycDur || 4);
    // prog = progress through the cycle (0..1), CLAMPED not wrapped: a shape delayed by the hierarchy
    // simply waits at rest (envelope 0) instead of looping from the previous cycle.
    const prog = Math.max(0, Math.min(1, cycDur ? t / cycDur : 0));
    // env = user-editable envelope (curve editor). 0 = on the anchor, 1 = full amplitude.
    const env = sampleKeyframeCurve(ensureKeyframes(p, dur, defaultKfPeak('tremblement')), prog * dur, dur);
    // Phase advances with cycle PROGRESS (not seconds): the same number of wobbles always fits one cycle,
    // so the loop closes whatever the cycle length.
    const ph = prog * p.speed;
    // Two detuned sines per axis -> organic jitter that never looks like a single clean wave.
    const x = (Math.sin(ph * 7.3) * p.amp * .5 + Math.sin(ph * 13.1 + 2) * p.amp * .3 * fa) * env,
      y = (Math.cos(ph * 9.7 + 1) * p.amp * .5 + Math.cos(ph * 17.3 + 3) * p.amp * .3 * fa) * env;
    return {
      x,
      y,
      scale: 1,
      rot: Math.sin(ph * 5) * p.amp * .3 * fa * env,
      opacity: 1
    };
  }
}, {
  id: 'ondulation',
  label: 'Ondulation',
  desc: 'Orbite douce type Lissajous, ancree sur le point fixe (0,0). Enveloppe reglable par courbe (meme modele que Battement).',
  params: [{
    key: 'speed',
    label: 'Vitesse',
    min: .4,
    max: 12,
    step: .2,
    def: 2.4
  }, {
    key: 'ampX',
    label: 'Amplitude X',
    min: .05,
    max: .4,
    step: .01,
    def: .2
  }, {
    key: 'ampY',
    label: 'Amplitude Y',
    min: .05,
    max: .4,
    step: .01,
    def: .15
  }, {
    key: 'phase',
    label: 'Phase',
    min: 0,
    max: 6.28,
    step: .1,
    def: 0
  }],
  apply(t, p, cycDur) {
    const phase = p.phase || 0;
    const dur = Math.max(.1, cycDur || 4);
    const prog = Math.max(0, Math.min(1, cycDur ? t / cycDur : 0));
    const env = sampleKeyframeCurve(ensureKeyframes(p, dur, defaultKfPeak('ondulation')), prog * dur, dur);
    const a = prog * p.speed;
    return {
      // Lissajous orbit: y runs at 1.3x the x frequency so the path doesn't retrace itself.
      x: Math.sin(a + phase) * p.ampX * env,
      y: Math.sin(a * 1.3 + 1 + phase) * p.ampY * env,
      scale: 1,
      rot: 0,
      opacity: 1
    };
  }
}, {
  id: 'flottement',
  label: 'Flottement',
  desc: 'Mouvement aleatoire autour du point fixe (0,0). Enveloppe reglable par courbe (meme modele que Battement).',
  params: [{
    key: 'speed',
    label: 'Vitesse',
    min: .2,
    max: 4,
    step: .1,
    def: 1
  }, {
    key: 'amp',
    label: 'Amplitude',
    min: .1,
    max: .5,
    step: .01,
    def: .3
  }, {
    key: 'driftDir',
    label: 'Direction',
    min: 0,
    max: 360,
    step: 5,
    def: 0
  }],
  apply(t, p, cycDur) {
    const d = (p.driftDir || 0) * Math.PI / 180;
    const dur = Math.max(.1, cycDur || 4);
    const prog = Math.max(0, Math.min(1, cycDur ? t / cycDur : 0));
    const env = sampleKeyframeCurve(ensureKeyframes(p, dur, defaultKfPeak('flottement')), prog * dur, dur);
    const a = prog * p.speed;
    // Slow wander from detuned sines (bx, by), then rotated by driftDir (d) to aim the drift.
    const bx = Math.sin(a * .7) * p.amp * .6 + Math.sin(a * .31 + 1.3) * p.amp * .4,
      by = Math.cos(a * .53 + .7) * p.amp * .6 + Math.cos(a * .19 + 2.1) * p.amp * .4,
      x = (bx * Math.cos(d) - by * Math.sin(d)) * env,
      y = (bx * Math.sin(d) + by * Math.cos(d)) * env;
    return {
      x,
      y,
      scale: 1,
      rot: Math.sin(a * .4) * .15 * env,
      opacity: 1
    };
  }
}, ];


