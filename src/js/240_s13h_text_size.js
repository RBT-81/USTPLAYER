/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 13h — TEXT SIZE   (new in v43)
 *
 * Every font-size of the UI is written as calc(Npx * var(--ts, 1)); the A- / A+ buttons of the top bar change --ts on the
 * page root (100 / 115 / 130 / 150 %). Texts smaller than 8 px are never drawn below 8 px, even at 100 %. The choice is
 * remembered in localStorage (it is a preference of the screen, not part of a project).
 * ════════════════════════════════════════════════════════════════════════════ */

const TS_STEPS = [1, 1.15, 1.3, 1.5];
let tsIdx = 0;

function tsApply(i, save) {
  tsIdx = Math.max(0, Math.min(TS_STEPS.length - 1, i));
  document.documentElement.style.setProperty('--ts', TS_STEPS[tsIdx]);
  const v = document.getElementById('ts-val');
  if (v) v.textContent = Math.round(TS_STEPS[tsIdx] * 100) + ' %';
  if (save !== false) {
    try {
      localStorage.setItem('ustplayer.textscale', String(tsIdx));
    } catch (e) {}
  }
}
document.getElementById('ts-minus').addEventListener('click', () => tsApply(tsIdx - 1));
document.getElementById('ts-plus').addEventListener('click', () => tsApply(tsIdx + 1));
try {
  const sv = parseInt(localStorage.getItem('ustplayer.textscale'), 10);
  if (sv >= 0) tsApply(sv, false);
} catch (e) {}

