# Architecture

> Version v120. This file replaces the long comment that used to open the single HTML file (kept, unchanged, in
> `docs/HISTORY_HEADER.txt`). Keep it true when you add or move a module.

## What the app does

```
 WHAT THE APP DOES
   You place animated items on a BOARD. The board has a number of anchor POINTS ("PT"); drag an item from the
   left catalogue onto a point to assign it. Three kinds of item:
     USTp  procedural: one to three SHAPES (circle / line / square / polygon), each with its own MOTION,
           styling, entrance and an optional hierarchy between shapes. Edited in the USTp editor window.
     USTa  hand-drawn frame-by-frame animation (drawn in the USTa editor).
     USTi  imported video / image sequence (kept as bitmap frames).
   The board can be snapshotted to PNG or mirrored in an external window. Long-term goal: a visual animated score
   driven by a MIDI/DSP clock for a DAW / Max / TouchDesigner pipeline — only the Clock facade exists so far.
```
Since then: USTc (behavioural signs, v49), planes and blend modes (v98), FX chains (v101), separate outputs (v99),
the USTp.1 sign generator as the USTp editor (v45→), USTp.2 matter / physics editor (v117→), the graph and its interfaces (v120).

## How the page is put together

```
src/index.template.html
  <style>   ← src/css/*.css            (manifest order)
  <body>    ← src/body.html
  <script type="text/plain" id="ustp2-src">  ← src/ustp2/ustp2.html (base64; <!--@SHARED:…--> resolved first)
  <script type="text/plain" id="gen-src">    ← src/ustp1/generateur.html (base64, 120-char rows)
  <script>  ← src/shared/*.js + src/js/*.js  (manifest order, ONE classic script, one global scope)
```

The two editors are complete pages decoded at start-up into iframes (`genWin()`, `u2Win()`); they talk to the player
through `window.GEN` and `window.USTP2`. Their operator bank IS the project's (`projOps`).

### Layers (top → bottom = load order)

| Layer | Files | Depends on |
|---|---|---|
| shared | `shared/operators.js` (USTOps) | nothing |
| core | `005_core_graph.js` (UST.graph, UST.P) | nothing |
| data & rendering | 010 – 080 | — |
| state | 090 (global state & constants) | data |
| editors' hosts | 100 – 120 | state |
| board, loop, UI | 130 – 660 | everything above |
| graph adapters & interfaces | 900 – 930 | the player's globals, core |

Rules: the core and shared layers never touch the DOM or the player's globals; adapters (900) are the only place that
binds the graph to the player. Interfaces (MIDI, OSC, tablet, JSON, a future 3D view) only speak to `UST.graph`.

## Module map

### CSS
| File | Contents |
|---|---|
| `src/css/00_base.css` |  |
| `src/css/01_css1_base_page_frame.css` | CSS 1 — BASE & PAGE FRAME |
| `src/css/02_css2_top_bar.css` | CSS 2 — TOP BAR |
| `src/css/03_css3_left_catalogue_panel.css` | CSS 3 — LEFT CATALOGUE PANEL |
| `src/css/04_css3b_small_ustp_editor_widgets.css` | CSS 3b — SMALL USTp-EDITOR WIDGETS (declared here historically) |
| `src/css/05_css4_board.css` | CSS 4 — BOARD (stage) |
| `src/css/06_css4b_catalogue_view.css` | CSS 4b — CATALOGUE VIEW (v43): grid/list switch, tile-size slider, single preview, selection, toast |
| `src/css/07_css4c_stage_tabs.css` | CSS 4c — STAGE TABS (v43): Board / editors. Docked editors fill the board area, floating ones sit over it. |
| `src/css/08_css4d_floating_windows.css` | CSS 4d — FLOATING WINDOWS (v43): a docked panel turned into a movable, resizable window (SECTION 13e) |
| `src/css/09_css4e_dialogs.css` | CSS 4e — DIALOGS (v43): in-page replacement of prompt() / confirm() / alert(). They never block the animation loop. |
| `src/css/10_css4f_project.css` | CSS 4f — PROJECT (v43): the 'previous session found' bar |
| `src/css/11_css4h_ustp_editor_parts.css` | CSS 4h — USTp EDITOR PARTS (v43): the panel = a slim bar + two persistent parts (VIEW, EDITOR) in a container. |
| `src/css/12_css4i_adobe_style_docking.css` | CSS 4i — ADOBE-STYLE DOCKING (v43): grips, drop zones, splitters, edge handles |
| `src/css/13_css4j_usta_editor.css` | CSS 4j — USTa EDITOR (v43): title bar + two persistent parts (VIEW, SETTINGS), settings sections, strip selection / pins |
| `src/css/14_css4k_recall_arrows.css` | CSS 4k — RECALL ARROWS (v44): a small arrow at the right edge of the screen for every hidden window |
| `src/css/15_css4l_usta_export.css` | CSS 4l — USTa EXPORT (v44): format, size, background, range, progress |
| `src/css/16_css4l_board_transform_box.css` | CSS 4l — BOARD TRANSFORM BOX (v44): corner handles = scale, round handle = rotate, body = move. Sizes are divided by the |
| `src/css/17_css5_output_panel.css` | CSS 5 — OUTPUT PANEL (right) |
| `src/css/18_css6_bottom_edit_bar.css` | CSS 6 — BOTTOM EDIT BAR |
| `src/css/19_css7_ustp_editor_panel.css` | CSS 7 — USTp EDITOR PANEL |
| `src/css/20_css8_drag_ghost.css` | CSS 8 — DRAG GHOST |
| `src/css/21_css9_usta_editor.css` | CSS 9 — USTa EDITOR (window) |
| `src/css/22_css10_curve_editor.css` | CSS 10 — CURVE EDITOR |
| `src/css/23_css9b_usta_editor.css` | CSS 9b — USTa EDITOR (tools, canvas, timeline, onion skin) |
| `src/css/24_css11_tablet_display.css` | CSS 11 — TABLET DISPLAY (v88) html.tab = touch layout, html.tab.portrait = drawers |
| `src/css/25_css12_board_figures_replacement_tableaux.css` | CSS 12 — BOARD FIGURES / REPLACEMENT / TABLEAUX (v89) |
| `src/css/26_css13_board_point_menu.css` | CSS 13 — BOARD POINT MENU (right-click / long press on a point or on the board) (v90) |
| `src/css/27_graph_panel.css` | CSS 27 — GRAPH PANEL (v120, SECTION 93): same look as the floating windows (.fwin) and the toggle buttons |
| `src/css/28_tmn.css` | CSS 28 — TMN EDITOR (v122, SECTION 21): same family as the graph panel (CSS 27) |

### JS
| File | Contents |
|---|---|
| `src/js/000_prelude.js` |  |
| `src/shared/operators.js` | SHARED — OPERATORS (LFO, ADSR, ramp, noise, steps) |
| `src/js/005_core_graph.js` | CORE — THE GRAPH (v120): one model of everything that can be set, for every interface |
| `src/js/010_s1_motion_library.js` | SECTION 1 — MOTION LIBRARY |
| `src/js/020_s2_drawing_helpers.js` | SECTION 2 — DRAWING HELPERS (FX + MATH) |
| `src/js/030_s3_shape_geometry_drawing.js` | SECTION 3 — SHAPE GEOMETRY & DRAWING |
| `src/js/040_s4_data_model_defaults.js` | SECTION 4 — DATA MODEL & DEFAULTS |
| `src/js/050_s5_motion_resolution.js` | SECTION 5 — MOTION RESOLUTION (where is each shape right now?) |
| `src/js/060_s6_ustp_renderer.js` | SECTION 6 — USTp RENDERER |
| `src/js/070_s7_usta_usti_frame_renderers.js` | SECTION 7 — USTa / USTi FRAME RENDERERS |
| `src/js/080_s7b_brushes.js` | SECTION 7b — BRUSHES (v43): the gallery of the USTa editor (Stylo, Crayon, Pinceau, Fusain) and how a stroke is drawn |
| `src/js/090_s8_global_state_constants.js` | SECTION 8 — GLOBAL STATE & CONSTANTS |
| `src/js/100_s17g_new_ustp_editor_the_embedded_sign_genera.js` | SECTION 17g — NEW USTp EDITOR: the embedded sign generator (new in v45) |
| `src/js/110_s17g_ustp2_host.js` | v117 — USTp.2 IN THE PLAYER: the matter / physics editor, in its window (button « USTp.2 » of the top bar). |
| `src/js/120_s17g_sign_generator_bridge.js` | SECTION 17g (suite) — SIGN GENERATOR BRIDGE: boots the embedded USTp.1 generator (page in <script id="gen-src">, |
| `src/js/130_s9_board_view.js` | SECTION 9 — BOARD VIEW (zoom, output resolution) |
| `src/js/140_s10_built_in_presets.js` | SECTION 10 — BUILT-IN PRESETS (seed data) |
| `src/js/150_s11_board_overlay_tempo_clock_ui.js` | SECTION 11 — BOARD OVERLAY + TEMPO / CLOCK UI |
| `src/js/160_s12_main_animation_loop.js` | SECTION 12 — MAIN ANIMATION LOOP |
| `src/js/170_s13_catalogue.js` | SECTION 13 — CATALOGUE (left panel tiles) + CONTEXT MENU |
| `src/js/180_s13b_catalogue_view_selection_clipboard_short.js` | SECTION 13b — CATALOGUE VIEW, SELECTION, CLIPBOARD & SHORTCUTS (new in v43) |
| `src/js/190_s13c_stage_tabs_board_editors.js` | SECTION 13c — STAGE TABS: Board / editors (new in v43) |
| `src/js/200_s13d_precomp_controls.js` | SECTION 13d — PRECOMP CONTROLS (USTp editor) (new in v43) |
| `src/js/210_s13e_window_manager_docked_panels_that_can_fl.js` | SECTION 13e — WINDOW MANAGER: docked panels that can float (new in v43) |
| `src/js/220_s13f_dialogs_non_blocking_prompt_confirm_aler.js` | SECTION 13f — DIALOGS: non-blocking prompt / confirm / alert (new in v43) |
| `src/js/230_s13g_project_save_open_autosave.js` | SECTION 13g — PROJECT: save / open / autosave (new in v43) |
| `src/js/240_s13h_text_size.js` | SECTION 13h — TEXT SIZE (new in v43) |
| `src/js/250_s13i_board_tools_align_distribute_move.js` | SECTION 13i — BOARD TOOLS: align / distribute / move (new in v43) |
| `src/js/260_s13j_undo_redo.js` | SECTION 13j — UNDO / REDO (new in v43) |
| `src/js/270_s13k_ustp_editor_parts_view_and_editor_each_d.js` | SECTION 13k — USTp EDITOR PARTS: view and editor, each detachable (new in v43) |
| `src/js/280_s13l_board_transform_move_scale_and_rotate_wi.js` | SECTION 13l — BOARD TRANSFORM: move, scale and rotate with the mouse (new in v44) |
| `src/js/290_s14b_usta_editor_parts.js` | SECTION 14b — USTa EDITOR PARTS (new in v43; the same model as the USTp editor, SECTION 13k) |
| `src/js/300_s14c_usta_editor_brushes_ui_colours_onion_set.js` | SECTION 14c — USTa EDITOR: brushes UI, colours, onion settings, frame selection & clipboard (new in v43) |
| `src/js/310_s14d_usta_export_png_sequence_and_video.js` | SECTION 14d — USTa EXPORT: PNG sequence and video (new in v44) |
| `src/js/320_s14_usta_editor.js` | SECTION 14 — USTa EDITOR (frame-by-frame drawing) |
| `src/js/330_s15_media_import.js` | SECTION 15 — MEDIA IMPORT (video / image sequence -> USTi) |
| `src/js/340_s16_board_points_drag_drop_layout_selection.js` | SECTION 16 — BOARD POINTS: drag & drop, layout, selection |
| `src/js/350_ustc_engine.js` | USTC:BEGIN — engine module (see USTc_module/ustc.js) |
| `src/js/370_s17h_ustc_signes_comportementaux_en_temps_ree.js` | SECTION 17h — USTc: SIGNES COMPORTEMENTAUX EN TEMPS RÉEL (new in v49) |
| `src/js/380_s17_ustp_editor.js` | SECTION 17 — USTp EDITOR (synth panel) |
| `src/js/390_s17a_scrub_number_widgets.js` | SECTION 17a — SCRUB NUMBER WIDGETS (Max/MSP-style value boxes) |
| `src/js/400_s17b_motion_tab_html.js` | SECTION 17b — MOTION TAB HTML |
| `src/js/410_s17c_workspace_preview.js` | SECTION 17c — WORKSPACE PREVIEW (zoom / pan / select / overlay) |
| `src/js/420_s17d_bsyn.js` | SECTION 17d — bSyn() — BUILD THE EDITOR PANEL |
| `src/js/430_s17e_wiresyn.js` | SECTION 17e — wireSyn() — PANEL EVENT HANDLERS |
| `src/js/440_s18_curve_editor.js` | SECTION 18 — CURVE EDITOR (keyframe graph, docked in the Motion tab) |
| `src/js/450_s18b_curve_editor_rendering.js` | SECTION 18b — CURVE EDITOR — RENDERING |
| `src/js/460_s18c_curve_editor_interactions.js` | SECTION 18c — CURVE EDITOR — INTERACTIONS |
| `src/js/470_s19_output.js` | SECTION 19 — OUTPUT (snapshot, external window, sends) |
| `src/js/480_s20_app_wiring_start_up.js` | SECTION 20 — APP WIRING & START-UP |
| `src/js/490_s13t_tablet_touch_display.js` | SECTION 13t — TABLET / TOUCH DISPLAY (new in v88) |
| `src/js/500_s13f_board_figures_replacement_rules_tableaux.js` | SECTION 13f — BOARD : FIGURES, REPLACEMENT RULES, TABLEAUX (new in v89) |
| `src/js/510_s13g_board_point_menu.js` | SECTION 13g — BOARD POINT MENU (new in v90) |
| `src/js/520_s13j_clear_reset_the_board.js` | SECTION 13j — CLEAR / RESET THE BOARD (new in v96) |
| `src/js/530_s13m_moving_points_target_coordinates_timed_g.js` | SECTION 13m — MOVING POINTS: target coordinates, timed glide (new in v100) |
| `src/js/540_s13n_fx_chains.js` | SECTION 13n — FX CHAINS (bank + chains at 4 levels, list / nodes) (new in v101) |
| `src/js/550_s13o_pipette_on_every_colour_selector.js` | SECTION 13o — PIPETTE on every colour selector (new in v102) |
| `src/js/560_s13k_blend_modes_planes.js` | SECTION 13k — BLEND MODES, PLANES (multiplane), TIMELINE (new in v98) |
| `src/js/570_s13l_separate_outputs.js` | SECTION 13l — SEPARATE OUTPUTS (routing) (new in v99) |
| `src/js/580_s13p_the_ustc_ecosystem_as_a_plane.js` | SECTION 13p — THE USTc ECOSYSTEM AS A PLANE (new in v105) |
| `src/js/590_s13i_auto_point_mode.js` | SECTION 13i — AUTO POINT MODE (new in v94) |
| `src/js/600_s13h_remove_anchor_points.js` | SECTION 13h — REMOVE ANCHOR POINTS (new in v91) |
| `src/js/610_s13r_preview_programme_fx_on_the_board_v111.js` | 13r PREVIEW / PROGRAMME + FX ON THE BOARD (v111) |
| `src/js/620_s13s_enregistrement_des_sorties_bounce_v112.js` | 13s ENREGISTREMENT DES SORTIES (bounce) (v112) |
| `src/js/630_s13t_motifs_plan_fond_texture_v113.js` | 13t MOTIFS · PLAN FOND · TEXTURE (v113) |
| `src/js/640_s13u_fx_order_drag_the_cards_of_the_list_view.js` | 13u FX ORDER — drag the cards of the list view to reorder the chain (v116) |
| `src/js/650_s13u_b_fx_nodes.js` |  |
| `src/js/660_s13q_i18n_interface_fr_en_v109.js` | 13q I18N : interface FR / EN (v109) |
| `src/js/670_s21_tmn_notation.js` | SECTION 21 — TMN: blocks of musical notation (v122 → v123): editor tab, systems, movements, textures, cursors, sound |
| `src/js/900_graph_adapters.js` | SECTION 90 — GRAPH ADAPTERS (v120): the player plugged into UST.graph (src/js/005_core_graph.js) |
| `src/js/910_interface_midi.js` | SECTION 91 — MIDI (v120): any param of the graph on a knob, a fader or a pad (Web MIDI, Chrome / Edge) |
| `src/js/920_interface_bridge.js` | SECTION 92 — BRIDGES (v120): the graph opened to other programs and other screens |
| `src/js/930_graph_panel.js` | SECTION 93 — GRAPH PANEL (v120): every node and param of UST.graph in ONE uniform list |

Note: some historical section numbers are used twice (13f, 13g, 13h, 13i, 13j, 13k, 13l, 13t): the file number (NNN)
is the unambiguous reference. See docs/AUDIT.md.

## The graph (v120)

```
             ┌──────────── UST.graph ─────────────┐
 player UI ──┤ nodes  { id, kind, label, params } ├── ⬡ Graphe panel (930)
 adapters ───┤ param  { type, min, max, step,     ├── MIDI learn (910)
   (900)     │          get(), set() }            ├── WebSocket → OSC bridge (920 + tools/osc-bridge.js)
             │ links  path → operator (USTOps)    ├── BroadcastChannel → remote / tablet page (920)
             │ on(), set(path, v, source)         ├── JSON export / import
             └────────────────────────────────────┘── (to come) node canvas, 3D renderer, other software
```
Details, paths and protocol: [GRAPH.md](GRAPH.md).

## Operators (one engine)

`src/shared/operators.js` (USTOps) is the single implementation of the operators (LFO, ADSR, ramp, noise, steps), of the
link modes (range a → b, bipolar, add, multiply) and of operators driving operators. It is used by USTp.2, by the FX chains
(`PROJ_OPS` in 540) and by the graph links (900). The USTp.1 generator still carries its own copy (same data format v0.56):
see AUDIT.md.

## Legacy guide (original header, still valid for the historical sections)

```
 COLOUR LEGEND (the same square marks a subsystem in CSS, HTML and JS banners)
   🟦 data model & state    🟩 rendering (canvas drawing)    🟨 board, workspace & tempo    🟧 USTp editor panel
   🟪 curve editor          🟫 catalogue & USTa editor      🟥 import / output             ⬜ wiring & start-up

 SECTION INDEX (JavaScript)
   🟦 SECTION 1    MOTION LIBRARY
   🟩 SECTION 2    DRAWING HELPERS (FX + MATH)
   🟩 SECTION 3    SHAPE GEOMETRY & DRAWING
   🟦 SECTION 4    DATA MODEL & DEFAULTS
   🟦 SECTION 5    MOTION RESOLUTION (where is each shape right now?)
   🟩 SECTION 6    USTp RENDERER
   🟩 SECTION 7    USTa / USTi FRAME RENDERERS
   🟦 SECTION 8    GLOBAL STATE & CONSTANTS
   🟨 SECTION 9    BOARD VIEW (zoom, output resolution)
   🟦 SECTION 10   BUILT-IN PRESETS (seed data)
   🟨 SECTION 11   BOARD OVERLAY + TEMPO / CLOCK UI
   🟩 SECTION 12   MAIN ANIMATION LOOP
   🟫 SECTION 13   CATALOGUE (left panel tiles) + CONTEXT MENU
   🟫 SECTION 13b  CATALOGUE VIEW (size slider, list mode), SELECTION, CLIPBOARD, KEYBOARD SHORTCUTS  (new in v43)
   🟨 SECTION 13c  STAGE TABS: Board / USTp editor / USTa editor, docked or floating  (new in v43)
   🟨 SECTION 13d  PRECOMP CONTROLS: the USTp editor workspace = an adjustable frame, "= Board" snap  (new in v43)
   🟧 SECTION 13e  WINDOW MANAGER: Catalogue / Edit / Outputs can float (window model of the app)  (new in v43)
   🟧 SECTION 13f  DIALOGS: non-blocking prompt / confirm / alert (nothing freezes the animation)  (new in v43)
   🟧 SECTION 13g  PROJECT: save / open (.ustproj.json), autosave, restore offer at start-up  (new in v43)
   🟧 SECTION 13h  TEXT SIZE: A- / A+ (100-150 %), 8 px minimum, higher text contrast  (new in v43)
   🟧 SECTION 13i  BOARD TOOLS: align H / V, distribute, "Déplacer" tool that really moves points  (new in v43)
   🟧 SECTION 13j  UNDO / REDO of the document (items, assignments, points, presets, output), by gesture  (new in v43)
   🟧 SECTION 13l  BOARD TRANSFORM: move / scale / rotate the selected item with the mouse  (new in v44)
   🟧 SECTION 13k  USTp EDITOR PARTS: the view (workspace) and the editor (parameters) are separate; each can float and be shown / hidden  (new in v43)
   🟫 SECTION 14b  USTa EDITOR PARTS: the same model for the USTa editor (view: drawing + timeline / settings)  (new in v43)
   🟫 SECTION 14c  USTa EDITOR: brushes (Stylo / Crayon / Pinceau / Fusain), colours, onion skin (colour / transparency / pinned frames), frame clipboard  (new in v43)
   🟫 SECTION 14d  USTa EXPORT: PNG sequence (.zip), MP4 / MOV / AVI (ffmpeg.wasm), WebM (browser recording)  (new in v44)
   🟫 SECTION 14   USTa EDITOR (frame-by-frame drawing)
   🟥 SECTION 15   MEDIA IMPORT (video / image sequence -> USTi)
   🟨 SECTION 16   BOARD POINTS: drag & drop, layout, selection
   🟧 SECTION 17   USTp EDITOR (synth panel)
      🟧 SECTION 17a  SCRUB NUMBER WIDGETS (Max/MSP-style value boxes)
      🟧 SECTION 17b  MOTION TAB HTML
      🟨 SECTION 17c  WORKSPACE PREVIEW (zoom / pan / select / overlay)
      🟧 SECTION 17d  bSyn() — BUILD THE EDITOR PANEL
      🟧 SECTION 17e  wireSyn() — PANEL EVENT HANDLERS
      🟧 SECTION 17g  NEW USTp EDITOR: the embedded sign generator (iframe = editor + render engine)  (new in v45)
   🟪 SECTION 18   CURVE EDITOR (keyframe graph, docked in the Motion tab)
      🟪 SECTION 18b  CURVE EDITOR — RENDERING
      🟪 SECTION 18c  CURVE EDITOR — INTERACTIONS
   🟥 SECTION 19   OUTPUT (snapshot, external window, sends)
   ⬜ SECTION 20   APP WIRING & START-UP

 GLOSSARY  (names in the code are short — this is the decoder)
   uL / uaL / uiL     lists of USTp / USTa / USTi items
   sSt                the DRAFT being edited in the USTp editor (saved only by 'Appliquer')
   PT, nPT, pPos      anchor points of the board, their count, their positions
   asgn               point index -> the item assigned to that point
   shape              one drawn element of a USTp (max 3)
   motion             a procedural movement of a shape (the MOTIONS library)
   cycle              loop length + mode (none / reset / fade) of a USTp
   keyframe           one point of an envelope curve (t, value, easeIn, easeOut, linked)
   envelope           the curve that scales a motion's amplitude over the cycle (0 = on the anchor)
   anchor             a shape's static offset from the centre, as a fraction of the canvas
   hierarchy          how several shapes of one USTp relate: chain / parent / link
   cvs                the canvases currently displaying an item (the main loop redraws them)
   dU / dA / dP       draw a USTp / draw a USTa-USTi frame / draw one stroke
   oXxx / cXxx        open / close an editor (oSyn, cSyn, oAE, cAE, oCurveEd, cCurveEd)
   bXxx               (re)build some DOM from state (bProc, bPTs, bSyn, bCurveEdDOM ...)
   wireXxx            attach event handlers to freshly built DOM
   gT / gBeat / bpm   global clock in seconds / beats elapsed / tempo (read them through the Clock object)
   effT               'effective time': seconds inside the current cycle (t modulo the cycle length)
   s                  reference size in px of the canvas being drawn; sizes and offsets are fractions of it

 CONVENTIONS
   - Sizes, offsets and anchors are FRACTIONS of the canvas side `s` (multiply by s to get pixels).
   - Time is in seconds. Angles are radians inside the renderer; shape.rotation (UI field) is in degrees.
   - Colours are CSS strings. IDs are strings like 'u1700000000000.123' (u = USTp, a = USTa, i = USTi).
   - Sliders: data-xxx marks the input, data-xxxv its value label; every <input type=range|number> is
     auto-converted to a scrub value box (SECTION 17a). Handlers listen to 'input' / 'change' as usual.
   - Editing pattern of the USTp editor: value-only change -> write to sSt, no rebuild;
     structural change -> write to sSt, then call bSyn() (SECTION 17d/17e).
   - Nothing in the renderer mutates saved data; the editor works on a deep-copied draft.

 FRAME PIPELINE (what happens ~60 times per second, SECTION 12)
   advance clocks -> for every canvas in uL/uaL/uiL: dU() or dA() redraws it -> editor preview redraws the DRAFT ->
   external window mirrors the board -> points glide toward their targets.
   dU: resolveShapePositions (each shape's own motion + hierarchy) -> resolveShapeTransform (anchor, scale, rotation)
       -> solo/mute -> follow direction -> entrance/exit -> drawShapeEl (fill + stroke).

 RECIPES
   Add a motion      : add an object to MOTIONS (SECTION 1). Its params[] become sliders automatically. To get the curve
                       editor for it, add its id to the list in motionEditorHtml() and to defaultKfPeak().
   Add a shape type  : SHAPE_TYPES + a branch in shapeBoundary() (SECTION 3).
   Add a shape field : default in shDefault(), control in bSyn() (template), handler in wireSyn(); the deep copies in
                       oSyn()/cSyn() already spread unknown fields (copy nested objects explicitly if you add any).
   Add an editor tab : an entry in synTabs + a branch in tabContent (bSyn).

 KNOWN GAPS / DEAD CODE  (documented in place, not fixed)
   - Parenting between shapes (parentIdx, followDelay, followReactivity) is stored and editable but NOT rendered yet.
   - Syphon, Spout, Sends, master-sync and the edit-bar tool buttons are UI placeholders (no behaviour).
   - Unused functions: strokeArcLenRange, vectorizeFrame, and setZoom/setZoomV local to wireCurveEd.
   - wireSyn: the [data-collapse] handler has no element using it any more.
   - Suspected bugs: the external window draws USTp canvases uncropped (items look smaller than on the board),
     and snapshot / external window ignore the board background colour (see SECTION 19).

 CHECKING YOUR EDITS
   There is no build or test suite. After editing: reload in the browser and watch the console for errors; a
   syntax error shows up as a completely blank page. A quick syntax check without running the app: fetch this
   file, take the text of its script block and run  new Function(text)  inside try/catch.
════════════════════════════════════════════════════════════════════════════
```
