# Contributing

## The loop

1. Edit a file in `src/` (find it with the section number: `SECTION 13n` → `src/js/540_s13n_fx_chains.js`).
2. `python3 tools/build.py`
3. Reload `dist/index.html` in Chrome, **watch the console** (a syntax error = blank page or a stack trace).
4. Commit `src/`, `tools/`, `docs/` — and the built `index.html` / `versions/` only for a release (`--release vNNN`).

## Rules of the code base

- **One global scope.** The JS files are concatenated, in the order of `src/build.json`, into ONE classic `<script>`.
  A file may use any function declared anywhere (declarations are hoisted) but only the `const` / `let` of files **before** it
  at load time. New code that must run after everything goes at the end of the manifest (900+).
- **Numbering.** `NNN_sXX_name.js`: NNN = load order, sXX = the historical SECTION number of the banner (search `SECTION 13n`).
  Leave gaps of 10 so a file can be inserted without renaming the others. 9xx = graph and interfaces (v120).
- **Banners.** Every file starts with a banner: what it does, its data, its entry points. Keep it true when you change the file.
- **Names.** The historical code uses short names (`uL`, `asgn`, `bPTs`…): the glossary is in docs/ARCHITECTURE.md. New code uses
  readable names and a prefix per module (`gr…` for the graph panel, `fx…` for FX, `pl…` for planes).
- **UI text in French**, code and comments in English. A new visible text should also be added to the EN table (SECTION 13q, `660_…`).
- **Controls.** A number is an `<input type=range>` (or number): SECTION 17a turns it into a Max-style value box automatically
  (drag, click to type, right-click = range). Buttons: `.toggle-btn` (top bars / tool bars), `.sbtn` (dialog actions). Don't add a
  new button class — see docs/AUDIT.md for the ones being merged.
- **One setting = one place.** Before adding a slider, check that the value does not already have one (zero duplicates). If the value
  should be reachable from outside, expose it in the graph (`src/js/900_graph_adapters.js`) — it then gets MIDI, OSC, JSON and operator
  links for free.
- **Undo** is automatic for inputs (SECTION 13j polls them). For structural changes call the undo helpers of that section.
- **Project file.** Anything the user sets that must survive a reload goes in `projectSnapshot()` / `projectRestore()`
  (`230_s13g_…`), with a default for older projects.

## Embedded editors

`src/ustp1/generateur.html` and `src/ustp2/ustp2.html` are complete pages, embedded as base64 in the player and also built
standalone (`dist/`). They talk to the player through `window.GEN` / `window.USTP2` (see their banners).
A line `<!--@SHARED:operators-->` in a page is replaced by `src/shared/operators.js`: the same operator engine everywhere.

## Testing

No test suite yet. Smoke test before a commit: open the page, add a USTp to the board, open the USTp editor, the USTp.2 tab
(◈ USTp.2 › + Nouveau › Appliquer), an FX, a project save / open, ⬡ Graphe. Headless checks with Playwright are welcome
(`tests/` — to come, see docs/AUDIT.md).

## Commits

Small commits, message in English or French, first line ≤ 72 characters: `fx: …`, `graph: …`, `ustp2: …`, `docs: …`.
