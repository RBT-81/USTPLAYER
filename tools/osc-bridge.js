#!/usr/bin/env node
/*
 * UST Player — OSC ⇄ WebSocket bridge (v120).  No dependency other than the 'ws' package:
 *     npm install ws        then        node tools/osc-bridge.js  [--ws 8765] [--osc-in 9000] [--osc-out 9001] [--osc-host 127.0.0.1]
 * In the player: ⬡ Graphe › Bridge › Connect (ws://localhost:8765).
 *
 * OSC in (UDP 9000):   /ust/<node id>/<param>  <float|int|string>     sets the value          e.g. /ust/transport/bpm 128
 *                      /ust/norm/<node id>/<param>  <float 0..1>         sets it normalised (faders)
 *                      /ust/describe                                     the player answers with the graph (JSON string on /ust/graph)
 * OSC out (UDP 9001):  /ust/<node id>/<param>  <value>                  every change made in the player
 * Node ids contain ':' (fx:fx1a2, op:op9k…) — allowed in OSC addresses. See docs/GRAPH.md.
 */
'use strict';
const dgram = require('dgram');
let WebSocketServer;
try { ({ WebSocketServer } = require('ws')); } catch (e) { console.error('Il manque le paquet « ws » : npm install ws'); process.exit(1); }
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const WS_PORT = +arg('ws', 8765), IN = +arg('osc-in', 9000), OUT = +arg('osc-out', 9001), HOST = arg('osc-host', '127.0.0.1');

// ---- minimal OSC 1.0 (strings, int32, float32; bundles are unpacked)
const pad = n => (n + 3) & ~3;
function rdStr(b, o) { let e = o; while (e < b.length && b[e] !== 0) e++; return [b.toString('utf8', o, e), pad(e + 1)]; }
function parse(b, out) {
  let [addr, o] = rdStr(b, 0);
  if (addr === '#bundle') { o = 16; while (o < b.length) { const n = b.readInt32BE(o); parse(b.subarray(o + 4, o + 4 + n), out); o += 4 + n; } return out; }
  let tags; [tags, o] = rdStr(b, o); const args = [];
  for (const t of tags.slice(1)) {
    if (t === 'f') { args.push(b.readFloatBE(o)); o += 4; } else if (t === 'i') { args.push(b.readInt32BE(o)); o += 4; }
    else if (t === 'd') { args.push(b.readDoubleBE(o)); o += 8; } else if (t === 's') { let s; [s, o] = rdStr(b, o); args.push(s); }
    else if (t === 'T') args.push(true); else if (t === 'F') args.push(false);
  }
  out.push({ addr, args }); return out;
}
function str(s) { const n = Buffer.byteLength(s) + 1, b = Buffer.alloc(pad(n)); b.write(s); return b; }
function build(addr, v) {
  if (typeof v === 'boolean') v = v ? 1 : 0;
  if (typeof v === 'number') { const b = Buffer.alloc(4); b.writeFloatBE(v); return Buffer.concat([str(addr), str(',f'), b]); }
  return Buffer.concat([str(addr), str(',s'), str(String(v))]);
}

const udp = dgram.createSocket('udp4'), clients = new Set();
const toPlayer = m => clients.forEach(c => c.readyState === 1 && c.send(JSON.stringify(m)));
udp.on('message', buf => {
  let msgs; try { msgs = parse(buf, []); } catch (e) { return; }
  for (const { addr, args } of msgs) {
    if (!addr.startsWith('/ust/')) continue;
    const p = addr.slice(5);
    if (p === 'describe') toPlayer({ type: 'describe' });
    else if (p.startsWith('norm/')) toPlayer({ type: 'setNorm', path: p.slice(5), value: +args[0] });
    else toPlayer({ type: 'set', path: p, value: args[0] });
  }
});
udp.bind(IN, () => console.log('OSC in  : udp ' + IN + '   (/ust/<node>/<param> <valeur>)'));
const wss = new WebSocketServer({ port: WS_PORT });
wss.on('connection', ws => {
  clients.add(ws); console.log('player connecté');
  ws.on('close', () => { clients.delete(ws); console.log('player déconnecté'); });
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch (e) { return; }
    if (m.type === 'value') udp.send(build('/ust/' + m.path, m.value), OUT, HOST);
    else if (m.type === 'graph' || m.type === 'hello') udp.send(build('/ust/graph', JSON.stringify(m.doc || m.graph)), OUT, HOST);
  });
});
console.log('WebSocket : ws://localhost:' + WS_PORT + '   OSC out : ' + HOST + ':' + OUT);
