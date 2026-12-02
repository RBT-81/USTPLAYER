/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 91 — MIDI (v120): any param of the graph on a knob, a fader or a pad (Web MIDI, Chrome / Edge)
 *
 *   UST.midi.enable()        asks the browser for MIDI access (once; nothing happens before)
 *   UST.midi.learn(path)     the next control moved is bound to that param (CC = continuous, note = toggle / trigger)
 *   UST.midi.unbind(path)    removes the bindings of that param
 *   UST.midi.map             { 'cc:<channel>:<number>' | 'note:<channel>:<number>' : path }   — saved with the project
 * A CC writes setNorm(path, value / 127, 'midi'); a note-on toggles a 'bool', fires a 'trigger', or jumps a number to max
 * (note-off back to min) — pads used as momentary switches.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
UST.midi = (function () {
  const map = {};
  let access = null, learning = null, onLearn = null, last = '';
  const listeners = new Set();
  function message(e) {
    const [st, d1, d2] = e.data, type = st & 0xf0, ch = (st & 0x0f) + 1;
    let key = null, u = null;
    if (type === 0xb0) { key = 'cc:' + ch + ':' + d1; u = d2 / 127; }
    else if (type === 0x90 || type === 0x80) { key = 'note:' + ch + ':' + d1; u = type === 0x90 && d2 > 0 ? 1 : 0; }
    if (!key) return;
    last = key; listeners.forEach(f => { try { f(key, u); } catch (err) {} });
    if (learning) { for (const k in map) if (map[k] === learning) delete map[k]; map[key] = learning; const p = learning; learning = null; if (onLearn) onLearn(p, key); return; }
    const path = map[key]; if (!path) return;
    const P = UST.graph.param(path); if (!P) return;
    if (key[0] === 'n') {   // note: momentary or toggle
      if (P.type === 'bool') { if (u) UST.graph.set(path, !P.get(), 'midi'); }
      else if (P.type === 'trigger') { if (u) UST.graph.set(path, 1, 'midi'); }
      else UST.graph.setNorm(path, u, 'midi');
    } else UST.graph.setNorm(path, u, 'midi');
  }
  function wire() { if (!access) return; access.inputs.forEach(i => { i.onmidimessage = message; }); }
  return {
    map,
    get enabled() { return !!access; },
    get last() { return last; },
    inputs() { return access ? [...access.inputs.values()].map(i => i.name) : []; },
    async enable() {
      if (access) return true;
      if (!navigator.requestMIDIAccess) throw new Error('Web MIDI indisponible dans ce navigateur (Chrome ou Edge)');
      access = await navigator.requestMIDIAccess();
      access.onstatechange = wire; wire(); return true;
    },
    learn(path, done) { learning = path; onLearn = done || null; },
    cancelLearn() { learning = null; },
    get learning() { return learning; },
    unbind(path) { for (const k in map) if (map[k] === path) delete map[k]; },
    bindingOf(path) { return Object.keys(map).find(k => map[k] === path) || null; },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    save() { return Object.assign({}, map); },
    load(o) { for (const k in map) delete map[k]; Object.assign(map, o || {}); },
  };
})();
