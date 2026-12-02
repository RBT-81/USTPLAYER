/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 92 — BRIDGES (v120): the graph opened to other programs and other screens
 *
 * One small JSON protocol (docs/GRAPH.md), over two transports:
 *   • WebSocket  UST.bridge.connect('ws://localhost:8765')  → tools/osc-bridge.js turns it into OSC (Max, Pd, TouchDesigner,
 *                Ableton via Max for Live, Resolume, a 3D engine…), or any program that speaks WebSocket talks to it directly.
 *   • BroadcastChannel 'ust-graph' → another window / tab of the same origin (a remote, a second screen, a tablet page served
 *                by the same host). Always on.
 * Messages IN:   { type: 'set', path, value } | { type: 'setNorm', path, value } | { type: 'get', path? } | { type: 'describe' }
 * Messages OUT:  { type: 'value', path, value, source } (every change not coming from that same transport)
 *                { type: 'graph', doc }   (answer to 'describe': UST.graph.toJSON())
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
UST.bridge = (function () {
  let ws = null, url = '', status = 'off';
  const statusFns = new Set();
  const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel('ust-graph') : null;
  function setStatus(s) { status = s; statusFns.forEach(f => { try { f(s, url); } catch (e) {} }); }
  function handle(m, src, reply) {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'set') UST.graph.set(m.path, m.value, src);
    else if (m.type === 'setNorm') UST.graph.setNorm(m.path, +m.value, src);
    else if (m.type === 'get') { const paths = m.path ? [m.path] : UST.graph.list().flatMap(n => Object.keys(n.params).map(k => n.id + '/' + k)); paths.forEach(p => reply({ type: 'value', path: p, value: UST.graph.get(p), source: 'get' })); }
    else if (m.type === 'describe') reply({ type: 'graph', doc: UST.graph.toJSON() });
  }
  if (bc) bc.onmessage = e => handle(e.data, 'remote', m => bc.postMessage(m));
  // Out: every value change (not the per-frame operator moves, too many: 'op' is sent at most 20 times/s per param)
  const lastOp = {};
  UST.graph.on(e => {
    if (e.type !== 'set') return;
    if (e.source === 'op') { const t = performance.now(); if (t - (lastOp[e.path] || 0) < 50) return; lastOp[e.path] = t; }
    const m = { type: 'value', path: e.path, value: e.value, source: e.source };
    if (bc && e.source !== 'remote') try { bc.postMessage(m); } catch (err) {}
    if (ws && ws.readyState === 1 && e.source !== 'osc') try { ws.send(JSON.stringify(m)); } catch (err) {}
  });
  return {
    get status() { return status; },
    get url() { return url; },
    onStatus(f) { statusFns.add(f); return () => statusFns.delete(f); },
    connect(u) {
      this.disconnect(); url = u || url || 'ws://localhost:8765';
      try { ws = new WebSocket(url); } catch (e) { setStatus('erreur'); return; }
      setStatus('connexion…');
      ws.onopen = () => { setStatus('connecté'); ws.send(JSON.stringify({ type: 'hello', app: 'UST Player', graph: UST.graph.toJSON() })); };
      ws.onclose = () => { ws = null; setStatus('off'); };
      ws.onerror = () => setStatus('erreur');
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } handle(m, 'osc', r => ws && ws.send(JSON.stringify(r))); };
    },
    disconnect() { if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; } setStatus('off'); },
    /** Lets a page of the same origin (remote, tablet) drive the graph without a server: see docs/GRAPH.md. */
    channel: bc,
  };
})();
