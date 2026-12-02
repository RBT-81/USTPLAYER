# Audit & roadmap (v120)

Where the code base and the interface are inconsistent or duplicated, what v120 fixed, and the order of the next steps.
Phase 1 = this version. Tick items here when they are done.

## 1. Code

| # | Issue | State |
|---|---|---|
| C1 | One 29 000-line HTML file, impossible to review or share on GitHub | **fixed** — `src/` + `tools/build.py` |
| C2 | Three copies of the operator engine (USTp.1 generator, USTp.2, player FX through the generator) | **2 of 3 merged** — `src/shared/operators.js` used by USTp.2 and FX; the USTp.1 generator still has its own (phase 2: add `<!--@SHARED:operators-->` to `src/ustp1/generateur.html` and alias its functions, as done in USTp.2) |
| C3 | Historical section numbers used twice (13f, 13g, 13h, 13i, 13j, 13k, 13l, 13t) | open — the file number is the reference; renumber the banners in phase 2 |
| C4 | Everything in one global scope; `const` order matters | documented (CONTRIBUTING); phase 3: ES modules once the globals used across files are listed (a tool can extract them from the build) |
| C5 | Late "suite" modules patch earlier ones (500 – 660 re-open sections 13f – 13u) | open — merge each "suite" into its section when the section is next touched |
| C6 | Dead code listed in the legacy guide (strokeArcLenRange, vectorizeFrame, placeholders Syphon / Spout / Sends) | open |
| C7 | No tests | open — phase 2: `tests/` with the Playwright smoke tests used during development (board, USTp.2 tab, FX order, operators, graph) |
| C8 | Empty module, missing banners | **fixed** |

## 2. Interface

| # | Inconsistency | Proposal |
|---|---|---|
| U1 | **Four ways to modulate a value** with an operator: USTp.1 motion params (generator), USTp.2 links (◇ + popover), FX (◇ menu + depth slider), graph links (⬡ Graphe) | one link model (USTOps link) is now shared by USTp.2, FX evaluation and the graph; phase 2: the FX ◇ writes a graph link (`fx:<id>/<k>`) instead of `fx.mod`, and the USTp.2 popover becomes the editor of every link (range a/b, mode, links on links) |
| U2 | Two « Op. » panels: the player's top-bar Op. opens the generator's bank, USTp.2 has its own Op. tab — same bank, two UIs | keep one bank editor (USTp.2's, the more precise) and open it from the top bar |
| U3 | 20+ button classes (`toggle-btn`, `bbtn`, `em-btn`, `out-btn`, `tl-btn`, `z-btn`, `add-btn`, `sbtn`, `shape-btn`, `tool-btn`…) with slightly different sizes and colours | two roles only: `.toggle-btn` (tool / toggle) and `.sbtn` (dialog action, `.a` = primary); alias the others in CSS first, then replace in the markup |
| U4 | Value boxes: SECTION 17a scrubifies the player; USTp.2 has its own scrub boxes; the USTp.1 generator has sliders | one scrub widget in `src/shared/` used by the three pages |
| U5 | Panels: docked panels (13e), stage tabs (13c), the USTp.2 host, the new graph panel — four window behaviours | the graph panel should become a WIN_DEFS window (13e) — dockable like Catalogue / Outputs |
| U6 | Tablet mode (13t) enlarges controls page-wide, but some panels are not touch-ready (FX nodes, curve editor) | phase 2: a tablet view generated from the graph (big faders per node, favourites) — the Télécommande page is its first draft |
| U7 | Colour pickers, menus and number fields styled differently in USTp.1 / USTp.2 / player | one CSS base in `src/shared/` injected into the three pages |

## 3. Graph coverage

| Covered (v120) | Next adapters (phase 2) |
|---|---|
| transport, operators, FX, planes, board points, live USTp.2 signs (v121) | master FX (`mFx`), outputs (13l), USTc species settings, the active USTp's shapes / motions (through `GEN`), USTp.2 bodies and matter (through `USTP2`), tableaux and sequences (cues as `trigger`) |

## Roadmap

**Phase 1 — v120 (done)**: sources + build, shared operators, graph core + adapters, MIDI, OSC bridge, remote page, JSON,
graph panel, docs.

**v121**: USTp.2 time modes (neutre › signe › neutre, cycle libre, vivant, jouable), automatic generation, live signs on the board.

**Phase 2 — uniform UI**
- FX ◇ and USTp.2 links → graph links (U1); one bank editor (U2); button and widget classes merged (U3, U4, U7).
- Graph panel docked in the window manager (U5); favourites (★) → tablet view (U6).
- Adapters for the signs (USTp via GEN, USTp.2 via USTP2), cues / tableaux as triggers.
- USTp.1 generator on the shared operators (C2); tests (C7).

**Phase 3 — nodes everywhere**
- Node canvas view of the graph (operators → params as wires; the FX nodes view of 13u-b is the model).
- The graph as the project format's backbone (every node saved through `toJSON`).
- ES modules (C4).

**Phase 4 — other interfaces**
- 3D / VR renderer reading the same graph (WebGL / WebXR view, or Unity / TouchDesigner via OSC) — the graph has no
  dependency on the 2D renderer on purpose.
- Two-way sync with another instance (a performer and a tablet, a theatre setup with Ableton / EWI: tempo and cues over OSC).
