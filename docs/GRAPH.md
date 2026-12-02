# The graph — one model for every interface (v120)

Everything that can be set in a project is a **param** of a **node** of `UST.graph`
(`src/js/005_core_graph.js`). The player's own panels, the ⬡ Graphe panel, MIDI, OSC, a tablet page, another program
and, later, a node canvas or a 3D view all read and write the same params, by the same **paths**.

## Paths

```
<node id>/<param key>
transport/bpm            fx:fxmx5xe5z0/hue         op:opmx5xdnp/per        plane:0/opa        point:4/size
```

| kind | node id | params |
|---|---|---|
| transport | `transport` | `bpm` |
| op | `op:<operator id>` | `horloge` (signe / tempo / sec), `rep`, `per`, `ph`; LFO `forme`, `largeur`; ADSR `A D S R courbe`; ramp `courbe`; noise `grain`; steps `glisse` |
| fx | `fx:<fx id>` | `on` + every param of its type (`FXT[type].p` in 540: hue, sat, r, dist…) |
| plane | `plane:<index>` | `vis`, `opa`, `blend` |
| point | `point:<index>` | `size`, `rot`, `opa` (points of the active plane that hold a sign) |
| u2live | `u2live:<item id>` | live USTp.2 signs (v121): `temps`, `champ` (gravity), `champDir`, `vent`, `ventDir`, `rafale`, `trainee`, `agit` (internal energy ×), `pousse` (trigger), `reset` (trigger: back to the neutral form); playable signs add `jx`, `jy` (−1 … 1) and `saut` (bool) |
| tmn | `tmn:<item id>` | blocks of score (v122): `bpm` (own tempo), `tempo` (global / propre), `vel`, `prog` (GM 0 … 127), `play` (boucle / once), `cursor` (line cursor), `defile` (scrolling), `restart` (trigger) |

Ids of operators and FX are stable (saved in the project); plane and point indexes follow the current tableau.

## A param

```js
{ label, type: 'number' | 'enum' | 'bool' | 'trigger' | 'text' | 'color',
  min, max, step, unit, options: [{ value, label }], group,
  get(), set(value, source) }
```
`get` / `set` talk to the real data — the graph keeps no copy. Writes are clamped to `min … max` and rounded to `step`.

## JS API

```js
UST.graph.list(kind?)                  // nodes
UST.graph.get('plane:0/opa')
UST.graph.set('plane:0/opa', 50, 'osc')     // source: 'ui' | 'midi' | 'osc' | 'remote' | 'op' | 'import' | …
UST.graph.setNorm('transport/bpm', .5)      // 0 … 1 → min … max (faders, CC)
const off = UST.graph.on(e => …)            // { type: 'set', path, value, source } | { type: 'nodes' }
UST.graph.link('plane:0/opa', { op: '<operator id>', m: 'bip', d: 20 })   // operator modulation, null = remove
UST.graph.toJSON()                          // the document below
UST.graph.apply(doc)                        // sets the values of a document (existing params only)
```
**Add a family of nodes** (in `src/js/900_graph_adapters.js`):
```js
UST.graph.adapter('myKind', () => items.map(it => ({
  id: 'myKind:' + it.id, label: it.name,
  params: { size: UST.P.fn('Taille', () => it.size, v => { it.size = v; refresh(); }, 0, 100, 1, { unit: '%' }) },
})));
```

## Operator links

A link makes an operator of the project bank (`projOps`, the same bank as USTp.1 / USTp.2 / FX) drive a number param,
around the value set by hand (the **base**). Same format as everywhere (`src/shared/operators.js`):

| `m` | effect | fields |
|---|---|---|
| `plage` | a → b following the operator (0 … 1) | `a`, `b` |
| `bip` | base ± d | `d` |
| `add` | base + d × op | `d` |
| `mul` | base × (1 − d + d × op) | `d` (0 … 1) |

Links and bases are saved in the project (`graph: { links, bases }`), with the MIDI map (`midi`).

## JSON document (`ust-graph` v1)

```json
{ "format": "ust-graph", "version": 1, "app": "UST Player", "date": "2026-12-02T…",
  "nodes": [ { "id": "transport", "kind": "transport", "label": "Transport",
               "params": { "bpm": { "label": "Tempo (BPM)", "type": "number", "value": 120, "min": 20, "max": 300, "step": 0.1, "unit": "bpm" } } } ],
  "links": { "plane:0/opa": { "op": "op…", "m": "bip", "d": 20 } } }
```
Use it to: document a project's controls, generate a control surface (TouchOSC, Open Stage Control, a Max patch…),
drive the player from another program, or feed a 3D scene with the same names.

## Bridge protocol (WebSocket and BroadcastChannel)

Same JSON messages on both transports.

| direction | message |
|---|---|
| → player | `{ "type": "set", "path": "transport/bpm", "value": 128 }` |
| → player | `{ "type": "setNorm", "path": "plane:0/opa", "value": 0.5 }` |
| → player | `{ "type": "get", "path"?: "…" }` — answers with `value` messages (all params without path) |
| → player | `{ "type": "describe" }` — answers `{ "type": "graph", "doc": {…} }` |
| ← player | `{ "type": "value", "path", "value", "source" }` on every change (operator moves at most 20/s per param) |
| ← player | `{ "type": "hello", "app", "graph" }` on connection (WebSocket) |

* **WebSocket**: ⬡ Graphe › OSC › Connecter (default `ws://localhost:8765`). Any program that speaks WebSocket can use it directly.
* **BroadcastChannel** `ust-graph`: pages of the same origin (⬡ Graphe › Télécommande opens one). Note: browsers give `file://`
  pages an opaque origin; for a tablet on the network, serve the folder (`python3 -m http.server`) and open the page from it.

## OSC (tools/osc-bridge.js)

```sh
npm install ws
node tools/osc-bridge.js [--ws 8765] [--osc-in 9000] [--osc-out 9001] [--osc-host 127.0.0.1]
```
| OSC address (UDP in, 9000) | effect |
|---|---|
| `/ust/<node id>/<param> <value>` | set — e.g. `/ust/transport/bpm 128`, `/ust/fx:fx1a2/hue -40` |
| `/ust/norm/<node id>/<param> <0..1>` | set normalised |
| `/ust/describe` | the graph is sent back as a JSON string on `/ust/graph` |

Out (UDP 9001): `/ust/<node id>/<param> <value>` for every change made in the player.

## MIDI

⬡ Graphe › **M** on a row, then move a control: CC → continuous (`setNorm`), note → toggle (bool), fire (trigger) or
min / max (number, momentary). Alt + click on M unbinds. The map (`cc:<ch>:<n>` / `note:<ch>:<n>` → path) is saved with
the project. Web MIDI needs Chrome or Edge.

## What is not (yet) in the graph

The signs' own parameters (USTp shapes and motions, USTa, USTc species, USTp.2 bodies) live in their editors; the next
adapters to write are listed in AUDIT.md (roadmap, phase 2).
