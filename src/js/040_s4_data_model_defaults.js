/* ════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 4 — DATA MODEL & DEFAULTS
 *
 * Factory functions that define the shape of the saved data, plus the keyframe-curve helpers.
 *
 * A USTp 'instance' (an entry of uL, or the editing draft sSt) looks like:
 *   { id, name, color, t,                       t = this instance's own running clock (seconds)
 *     shapes:    [ shDefault(), ... ],          one entry per shape (see shDefault below)
 *     hierarchy: hierDefault(),                 how several shapes relate (chain / parent / link)
 *     cycle:     cycleDefault() }               loop length + fade/reset behaviour
 * Motion now lives on each SHAPE (shape.motionId / shape.motionParams), not on the instance.
 * (Old saved instances that still carry instance-level motion are migrated in oSyn().)
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * A brand-new shape. Every field here is saved with the instance. Sizes are FRACTIONS of the canvas side.
 *   shapeType  'cercle'|'trait'|'carre'|'polygone'      w,h   size (linkWH = keep them equal)
 *   anchor     static offset {x,y} from the centre — dragged in the workspace preview
 *   scale,rotation   static transform on top of the motion (rotation in degrees)
 *   motionId / motionParams   this shape's own motion (null id => 'ondulation' fallback)
 *   followDir  true => rotation follows the direction of travel (like After Effects 'orient to path')
 *   parentIdx, followDelay, followReactivity   PARENTING SCAFFOLDING — stored but NOT used by the renderer yet
 *   mute / solo   DAW-style visibility toggles (if any shape is soloed, only soloed shapes draw)
 *   strokeFx / fillFx   outline + fill styling      entrance   how it appears (delay, type, duration)
 */
function shDefault() {
  return {
    shapeType: 'cercle',
    w: .15,
    h: .15,
    linkWH: true,
    anchor: {
      x: 0,
      y: 0
    },
    scale: 1,
    rotation: 0,
    motionId: null,
    motionParams: {},
    followDir: false,
    parentIdx: null,
    followDelay: .15,
    followReactivity: .6,
    mute: false,
    solo: false,
    strokeFx: {
      turb: 0,
      turbSpeed: 1,
      width: .02,
      dashType: 'solid'
    },
    fillFx: {
      texture: 'plein',
      particleSize: 1,
      particleCount: 10,
      particleAgitation: 1,
      particleLifetime: 2,
      crayonType: 'simple',
      crayonSize: .15,
      crayonCount: 15,
      crayonAgitation: 1,
      crayonLifetime: 2,
      crayonTurb: 0
    },
    entrance: {
      delay: 1,
      type: 'opacity',
      duration: .5
    }
  };
}

/**
 * Loop settings. mode: 'none' | 'reset' (shapes 2+ re-enter each cycle) | 'fade' (whole thing fades in/out).
 * unit: 'sec' or 'beats' (beats follow the BPM via Clock). Always read the length through cycDurSec().
 */
function cycleDefault() {
  return {
    mode: 'none',
    duration: 4,
    unit: 'sec'
  };
}

/**
 * Cycle length in REAL SECONDS, whatever the unit (beats are converted with the current BPM). Min 0.5 s.
 */
function cycDurSec(cyc) {
  return cyc.unit === 'beats' ? Clock.beatsToSec(cyc.duration != null ? cyc.duration : 4) : Math.max(.5, cyc.duration != null ? cyc.duration : 4);
}

/**
 * A new curve point. t = seconds in the cycle, value = curve height.
 * easeIn / easeOut = bezier handles {x: 0..1 horizontal reach, y: 1 = flat tangent}.
 * linked = moving one handle keeps the other aligned (smooth point).
 */
function defaultKeyframe(t, value) {
  return {
    t,
    value,
    easeIn: {
      x: .45,
      y: 1
    },
    easeOut: {
      x: .45,
      y: 1
    },
    linked: true
  };
}

/**
 * Default height of the 2nd keyframe: 0.35 for battements (a gentle scale pulse), 1 for the other motions (full envelope).
 */
function defaultKfPeak(motionId) {
  return motionId === 'battements' ? .35 : 1;
}

/**
 * Evaluates the keyframe curve at time `tw` (seconds, already inside 0..dur).
 * Finds the two keyframes around tw, eases between their values with the bezier handles.
 * The list is CIRCULAR: after the last keyframe the curve returns to the first one (loop closes).
 * Shared by battements (-> scale) and by the envelope of the other motions (-> amplitude).
 */
function sampleKeyframeCurve(kfs, tw, dur) {
  const n = kfs.length;
  if (n === 0) return 0;
  if (n === 1) return kfs[0].value || 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (kfs[i].t <= tw + 1e-9) k = i;
    else break;
  }
  const kfA = kfs[k],
    kfB = kfs[(k + 1) % n];
  const segDur = (((kfB.t - kfA.t) % dur) + dur) % dur || dur;
  const u = (((tw - kfA.t) % dur) + dur) % dur / segDur;
  const h1 = kfA.easeOut,
    hx1 = Math.min(1, h1.x),
    // Handle height is clamped to [-0.2, 1.2]: beyond that the bezier visibly wobbles (measured, see project notes).
    hy1 = Math.max(-.2, Math.min(1.2, h1.y));
  const h2 = kfB.easeIn,
    hx2 = Math.min(1, h2.x),
    hy2 = Math.max(-.2, Math.min(1.2, h2.y));
  // u = 0..1 position inside this segment; bez = eased 0..1 blend between the two keyframe values.
  const bez = bezierEaseFn(u, hx1, 1 - hy1, 1 - hx2, hy2);
  return kfA.value + bez * (kfB.value - kfA.value);
}

/**
 * Returns a clean, sorted keyframe list for `mpz` (a motionParams object), creating a default
 * 2-point curve [rest, peak] when none exist. Also MIGRATES the old peak/trough format
 * (mpz.points / mpz.troughs) into keyframes the first time it meets it.
 * @param defaultPeak  height of the default peak (see defaultKfPeak)
 */
function ensureKeyframes(mpz, cycDur, defaultPeak) {
  const dur = Math.max(.1, cycDur || 4);
  const dp = defaultPeak != null ? defaultPeak : .35;
  let kfs = (mpz.keyframes || []).map(k => ({
    t: Math.max(0, Math.min(dur - .0001, k.t || 0)),
    value: k.value || 0,
    easeIn: {
      ...(k.easeIn || {
        x: .45,
        y: 1
      })
    },
    easeOut: {
      ...(k.easeOut || {
        x: .45,
        y: 1
      })
    },
    linked: k.linked !== false
  }));
  if (kfs.length === 0) {
    if (mpz.points && mpz.points.length) {
      const beats = mpz.points.length,
        beatPeriod = dur / beats;
      mpz.points.forEach((p, i) => {
        const posX = Math.max(.05, Math.min(.95, p.posX != null ? p.posX : .5));
        const tr = (mpz.troughs && mpz.troughs[i]) || {
          out: {
            x: .45,
            y: 1
          },
          in: {
            x: .45,
            y: 1
          },
          linked: false
        };
        kfs.push({
          t: i * beatPeriod,
          value: 0,
          easeIn: {
            ...tr.out
          },
          easeOut: {
            ...(tr.in)
          },
          linked: false
        });
        kfs.push({
          t: i * beatPeriod + beatPeriod * posX,
          value: p.amp != null ? p.amp : .35,
          easeIn: {
            ...p.easeIn
          },
          easeOut: {
            ...p.easeOut
          },
          linked: p.linked !== false
        });
      });
    } else {
      kfs = [defaultKeyframe(0, 0), defaultKeyframe(dur / 2, dp)];
    }
  }
  kfs.sort((a, b) => a.t - b.t);
  return kfs;
}

/**
 * Deep copy of motionParams (keyframes and their handles included) so editing a draft never mutates the saved data.
 */
function cloneMotionParams(mpz) {
  return {
    ...(mpz || {}),
    ...((mpz && mpz.bezierEase) ? {
      bezierEase: {
        ...mpz.bezierEase
      }
    } : {}),
    ...((mpz && mpz.keyframes) ? {
      keyframes: mpz.keyframes.map(k => ({
        t: k.t,
        value: k.value,
        easeIn: {
          ...k.easeIn
        },
        easeOut: {
          ...k.easeOut
        },
        linked: k.linked
      }))
    } : {})
  };
}

/**
 * How several shapes of one instance relate (UI: Interaction tab).
 *   chain  : each shape plays the same cycle delayed by `delay` seconds per index
 *   parent : shapes hang end-to-end; each one's rotation accumulates (snake / arm)
 *   link   : shapes sit on a line (spacing) and breathe sideways with a phase offset
 */
function hierDefault() {
  return {
    mode: 'chain',
    delay: .15,
    spacing: .14,
    reactivity: .6,
    phase: .6
  };
}
/**
 * Hierarchy modes offered in the UI (id stored in instance.hierarchy.mode).
 */
const HIER_MODES = [{
  id: 'chain',
  label: 'Chaine'
}, {
  id: 'parent',
  label: 'Parenting'
}, {
  id: 'link',
  label: 'Liaison'
}];


