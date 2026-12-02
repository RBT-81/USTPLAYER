/* ════════════════════════════════════════════════════════════════════════════
 * 🟧 SECTION 17g — NEW USTp EDITOR: the embedded sign generator   (new in v45)
 *
 * The generator is a complete HTML page stored as base64 in <script id="gen-src"> and loaded once into the persistent
 * iframe #gen-frame (srcdoc, same origin). Its window exposes window.GEN:
 *   GEN.dessine(ctx, S, sign, t01)  draw a sign without background into an S x S square (used by dUgen for the board)
 *   GEN.charge(json, name)          load a sign in the editor (null = a new simple sign)
 *   GEN.lit()                       the edited sign as JSON text        GEN.neuf()  a new simple sign as JSON text
 *   GEN.veille(bool)                pause the editor's own animation loop while it is hidden
 * The iframe's 'Appliquer' / 'Annuler' buttons call cSyn(true / false) of this window.
 * A USTp item keeps its sign in u.gen (plain data: saved in projects, covered by undo like the rest of the item).
 * ════════════════════════════════════════════════════════════════════════════ */
const genFrame = document.getElementById('gen-frame');
let projOps = [];  // v55: operator bank (LFO, ADSR...) shared by the USTp of the project; kept in sync by the generator
let genOpen = false;  // the new editor is open (sO is true as well, so the stage tabs treat it as the USTp editor)

/** The generator window, or null while it is not loaded (or if loading failed: the v44 editor is then used). */
/** v61 : is the generator's key / curve editor on (« Images clés » / « Courbe » mode)? genKe(on) switches it. */
function genKeOn() {
  const w = genWin();
  try {
    return !!(w && w.GEN.keVisible && w.GEN.keVisible());
  } catch (e) {
    return false;
  }
}

function genKe(on) {
  const w = genWin();
  if (!w || !w.GEN.keMontre) return;
  if (on) w.GEN.keMontre();
  else w.GEN.keCache();
  winSync();
}

function genWin() {
  try {
    const w = genFrame && genFrame.contentWindow;
    return w && w.GEN ? w : null;
  } catch (e) {
    return null;
  }
}


