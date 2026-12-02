# Changelog

## v126 — performance of the outputs, monitor
- **Render scale of the outputs** (main output, separate outputs, « FX board » view): 100 / 75 / 50 / 35 % or **Auto** (lowered when
  the frames are late and the scene costs, raised again when there is room); the windows stretch the image to their size. The FX
  cost in proportion to the pixels: at 50 % the scene + FX cost about 2.5× less (measured: 10 → 4 ms per frame, main loop 16 → 7 ms).
- Software pixel FX (Safari / Firefox) can be computed at ½ resolution.
- A hidden / minimised output window is no longer painted.
- **⚡ Perf** monitor (top bar): images/s, main-loop time per frame (CPU, share of the 16.7 ms budget, worst), time of the scene + FX
  and of each output, late frames (GPU / compositor pressure), long tasks, JS memory (Chrome), memory of the canvases, GPU name,
  graph of the last 3 seconds; the settings (render scale, software FX, light board while projecting) are kept.

## v125 — TMN: generation « Slonimsky »
- The generator of the residency « Le rêve de l'automate » (LAN, _SLONIMSKY TEST): **slon_gen.js** (35 pattern types after the
  contents of Slonimsky's Thesaurus — equal-division progressions, heptatonic / pentatonic scales, arpeggios, bitonal, twelve-tone,
  partitions, mirrors, permutations, canons, harmonizations… + maqam / makam / raga) and the composition layer of **slon_gen_V2a.js**
  (cells over bars, pauses, regularity, density, variation, seed) — included unchanged in `src/js/675_s21b_tmn_slonimsky.js`.
- « Générer » band of the TMN editor: type, fundamental, scale (scales, set classes, Arabic maqam ¼ tone, Turkish makam, ragas
  equal / just, 72 melakarta), degree, direction, cell, octaves, stride; bars, note value, regularity, density, rests, line / cells,
  variation, seed 🎲; « Tout au hasard » (with the type or not); auto-regeneration.
- The result is written as notation: spelling in the key, chords, rests, quarter tones (mi ¼♭…), on the active staff (replace / add)
  or on **every staff by register** (piano, choir, quartet). Settings kept per TMN.
- Editor: short values get more room.

## v124 — TMN: animated notes
- **Notes animées** (editor › « Notes animées »): the whole note moves as an object — head, stem, flags, accidentals, dots, rests —
  « pendant la lecture » (while it sounds) or « en continu » (all the time, each note on a cycle of its own duration).
- Movement: the note's own (menu Mouvement) or one given to **all the notes** (« Souffle » = light breathing, or any movement of the
  taxonomies: UST, gestures, Laban, living); **intensity** 0…3; **reaction to the attack** (jump, pulse, glow when the note sounds).
- Same on the board and in the catalogue thumbnails; graph params `amode`, `aamp` (MIDI / OSC).
- **Signs as heads resizable**: « Signe › taille » (0.2 … 6), keys [ ], Alt + wheel on the note; « retirer ». The sign is cropped to
  what it draws (its box, grown over its first seconds to keep its own motion) and fitted to the head.

## v123 — TMN: a tab of the board, systems, movements, textures, contemporary notation, reading cursors
- The TMN editor is a **tab of the board** (docked) or a floating window, like the USTp / USTp.2 editors (⧉ – ×, Escape tucks it away).
- **Systems**: solo, duo, piano (brace, m.d. / m.g.), chœur S A T B, quatuor à cordes (bracket); each staff has its clef and its
  GM instrument and its own MIDI channel. **Length in bars** (0 = from the notes; the loop lasts this length).
- **Movements of the notes** (menu « Mouvement »): the 19 UST (Delalande, MIM), instrumental gestures (glissandi, trill, mordent,
  vibrato, tremolo, rebound, bisbigliando), Laban efforts, movements of the living, an LFO or a project operator ◇. The trajectory
  is drawn through the note (graphic notation), the head travels along it while it sounds, and the built-in synth follows the pitch.
- **Textures** (diffusion, particles, hatchings, cloud, weft, sparkle), animated around the note and heard (grains, tremolo, cloud…).
- **Contemporary notation**: heads × ◇ △ □ / (noise, harmonic…), quarter tones ¼♭ ¾♭ ¼♯ ¾♯ (heard: cents / pitch bend), cluster,
  glissando to the next note, dynamics ppp … fff (velocity), fermata.
- **Reading cursors**, combinable or all off: line, light, bouncing ball, sounding notes, current bar; **scrolling** score under a fixed
  reading point (board).
- Signs of the catalogue (USTp, USTa, USTi, USTp.2) dragged onto a note become its head (and float by default).
- v122 TMN are converted automatically (one staff).

## v122 — TMN: small blocks of musical notation (first version, for a demo)
- New catalogue tab **♫ TMN** (+ Nouveau TMN): a short score — clef (sol, sol 8vb, fa, ut 1re / 3e / 4e, percussion),
  key signature (7♭ … 7♯), metre, notes / chords / rests, durations (ronde … triple croche, dotted), accidentals (♭♭ ♭ ♮ ♯ ×).
  Editor in a floating window: click on the staff (Shift = chord), drag a note up / down, letters A–G, digits for the durations,
  + − = for the accidentals, R for a rest, arrows, ⌫, Space = listen, its own undo (Cmd+Z).
- On the board (drag the tile like a sign): the score is drawn with an **animated cursor** (can be switched off) and it sounds —
  **in a loop** (aligned on the global bars) or **once** (from the moment it appears), on the **global tempo** or its **own**.
- Sound: built-in Web Audio synth (one colour per GM family — an aperçu) or any **Web MIDI output** with the 128 GM programs:
  Windows « Microsoft GS Wavetable Synth »; Mac: SimpleSynth (Apple DLS GM sounds) or GarageBand / Logic through the IAC bus.
- Experimental: a **dynamic note** oscillates on the staff (its own LFO or an operator ◇ of the project); a **sign of the catalogue**
  (USTp, USTa, USTi, USTp.2) dropped on a note becomes its head.
- Graph: every TMN is a node `tmn:<id>` (tempo, velocity, instrument, play mode, cursor, restart) — MIDI / OSC / operators.

## v121 — USTp.2 v0.12: the time of the sign, automatic generation, live signs
- **Neutre › signe › neutre** (USTp.2, default for the generator): the cycle opens on the neutral form, releases the physics,
  draws the forms back to it and holds it — seamless loop. Entrance / exit adjustable, « Forme neutre = maintenant ».
- **Time modes**: neutre › signe › neutre · cycle libre · sans durée (vivant) · jouable.
- **Automatic generation**: eight animated proposals by type (au hasard, par UST, matière, lieu, mouvement, rapport, variations).
- **Live USTp.2 signs in the player**, driven through the graph (`u2live:<id>`).

## v120 — general revision, phase 1
- **Sources split + build**: the single HTML file is now built from `src/` (27 + 1 CSS files, 69 JS modules, the two embedded
  editors as plain pages) by `tools/build.py`. Output identical to v119 apart from the new modules. Standalone builds of USTp.2
  and of the USTp.1 generator in `dist/`.
- **One operator engine** (`src/shared/operators.js`): USTp.2 and the FX chains use it (the FX no longer need the generator to
  compute their modulation).
- **The graph** (`UST.graph`): transport, operators, FX, planes and board points as nodes with typed params and paths; operator
  links at the graph level, saved in the project with the MIDI map.
- **⬡ Graphe** panel: every param in one uniform list (value box, ◇ operator, M = MIDI learn), filters, search, copy of the path.
- **Interfaces**: Web MIDI learn (CC / notes), WebSocket bridge + `tools/osc-bridge.js` (OSC in / out), BroadcastChannel remote
  page (tablet / second screen), JSON export / import of the graph.
- **Docs**: README, CONTRIBUTING, ARCHITECTURE, GRAPH, AUDIT (inconsistencies, duplicates, roadmap), this changelog.
- Removed an empty module; banners added where missing.

## Earlier versions
(from the header of the single file, newest first)

```
 CHANGES IN v116 (vs v115) — FX order by drag and drop in the « Liste » view: drag a card by its header (grip ⠿)
   between the others (an insertion line shows where it lands). Dropping on a level tab still sends it to that level.
   FX « Nœuds » view: Shift + drag a node (chain or bank) onto a link inserts it there; right-click a link = menu (erase the
   link = remove the next effect, cut the chain there, insert a new effect / one from the bank there).
   Operators (embedded generator v0.56): grip ⠿ to reorder the bank in « Liste »; in « Nœuds », Shift + drag an operator onto
   a wire inserts it (source → operator → destination), right-click a wire = menu (erase, insert a new operator / a bank one).
   USTp editor: the right column has tabs « Éditeur / Générateur » at its head — the generator bar (Nouveau, Récit, Générer,
   Varier, graine, Relevés, json) and the eight proposals are in « Générateur » (Générer / G / V switch to it); Pause, Op. and
   Curseurs / Images clés / Courbe stay above the view.

 CHANGES IN v119 (vs v118) — USTp.2 v0.11: precise operators
   - Every value of an operator and of a link (de / à / écart / profondeur) is a number box (drag, type, right-click: range)
     and can itself be driven by another operator (◇), without loops.

 CHANGES IN v118 (vs v117) — USTp.2 like USTp.1
   - The USTp.2 editor opens from its sign in the catalogue (tab « USTp.2 » : double-click, right-click › Éditer, + Nouveau)
     in a TAB of the board, docked or floating (⧉), like the USTp editor; « Appliquer » renders the cycle into the sign,
     « Annuler » / × close without applying. No more button in the top bar.
   - USTp.2 v0.10 : Générateur « Nouveau… » with one or several forms from the start; gesture REC and sound in Éditer › Animé;
     keys of the properties (Position, Rotation, Échelle, Opacité) as in After Effects / Blender.

 CHANGES IN v117 (vs v116) — USTp.2 in the player
   - Catalogue tab « USTp.2 » : its signs (+ Nouveau USTp.2, ⧉ Éditeur ; double-click a sign to edit it).
   - Button « USTp.2 » (top bar, next to « Op. ») opens the matter / physics editor USTp.2 v0.9 in its window.
   - Operators on every slider of USTp.2 (◇ in front of a value): LFO, ADSR, ramp, noise, steps — the SAME bank as the
     sign generator (projOps, saved in the project): made in one, available in the other. Tempo operators follow the BPM.
   - « → Board » in USTp.2 sends one cycle to the USTi catalogue; the USTi keeps its scene: right-click → « Éditer dans
     USTp.2 », and « → Board » replaces its frames.

 CHANGES IN v115 (vs v114) — USTi video import fixed for a page opened as a local file and for Safari / Firefox:
   ffmpeg.wasm loads its core straight from the CDN (classic worker, importScripts — no blob module import, refused under
   file://); if ffmpeg still fails (offline, browser quirk) the browser's own <video> decoder takes over (fps measured with
   requestVideoFrameCallback, frame-by-frame seeking). Error messages now give the real cause of both failures.

 CHANGES IN v114 (vs v113) — More patterns in the kit (background plane and Texture FX): RGB streaks (glitch), flow lines
   (warped contour bands, second-colour zone), fractal noise (mono / RGB), RGB noise, engraving (cuts following a tone —
   noise, radial, linear —, cross-hatching in the darks, guilloche wave); presets.

 CHANGES IN v113 (vs v112) — Background plane (« + fond » in Plans): plain colour, gradient, « Trame à points » and « Décor »
   (dotted hills) — ports of Romain's two generators —, stripes, checker, dot grid, noise / paper, or an animation (USTi);
   presets, scrolling, new seed every N bars; the plane keeps opacity / blend / outputs / FX and may hold signs. New FX
   « Texture »: fills a sign (or a plane / the master) with these patterns (fill or multiply, scale, colours) (section 13t).

 CHANGES IN v112 (vs v111) — Recording of the outputs (« bounce », output panel): one output recorded as it plays, in H.264
   (MP4) or VP9 (WebM) in real time written to disk as it comes, as a JPEG / PNG sequence written image by image, or as
   ProRes 422 HQ / 4444 (from an image sequence: ffmpeg in the browser for short takes, or the faire_video.command script).
   Export folder asked first (remembered), optional cache folder for the ProRes images; download fallback without folder
   access. Lean: one paint per frame at the recording size, which the recorded output's window reuses (section 13s).

 CHANGES IN v111 (vs v110) — Board: « FX board » shows the composed image on the board (composition FX of the planes /
   master) to check them; « PREVIEW » keeps the programme on the outputs (the scene at the moment PREVIEW is switched on,
   still animated, with its FX settings) while the board is free to prepare a tableau or a sequence; « Envoyer ▶ » sends
   the board to the outputs with a cross-fade (in beats) and leaves PREVIEW (section 13r).

 CHANGES IN v110 (vs v109) — FX « pro » : new general FX Duplication chromatique (RGB split, angle, jitter) and Grain (amount,
   size, mono / colour, still / animated); « Mix % » (dry / wet) on the general FX; per-channel gamma (Niveaux), direction
   (Flou), softness (Seuil). New composition FX for a plane / the master (outputs): Écho / delay (copies spaced in beats,
   opacity, offset, scale, hue per copy, addition), Mosaïque, Miroir / kaléido, Stroboscope (synced to the beat);
   Rémanence gains video feedback (zoom, rotation, offset, hue per frame, addition). Menus for parameters with choices.

 CHANGES IN v109 (vs v108) — Interface in French or English: FR | EN selector in the top bar (remembered). A DOM translator
 (section 13q) rewrites text nodes and title / placeholder attributes through a FR→EN dictionary plus patterns for dynamic
 strings, in the player and in the USTp editor frame; originals are kept on the nodes so FR is restored exactly.

 CHANGES IN v108 (vs v107) — FX in the outputs and on the inactive planes: one drawing path for every item (fxItemDraw); the
   inactive planes' board layers get their plane's developed FX (particles, tremble…); a start-up test detects a browser that does
   not apply SVG filters to canvases (Firefox in some setups) and then computes Niveaux, Colorisation, Seuil, Luma key and Chroma
   key in software (around each sign, or on the plane / master layer).
 CHANGES IN v107 (vs v106) — FX « Luma key » (threshold, softness, invert) and « Chroma key » (key colour with pipette,
   tolerance, softness): transparency from the luminance / from the closeness to the key colour (SVG filter).
 CHANGES IN v106 (vs v105) — USTc plane and FX fixes: newborn individuals get the FX at once; the ecosystem's resources are drawn
   in the outputs / snapshot / inactive board layer with the USTc plane (its opacity, blend, FX, outputs) and their live SVG layer
   gets the plane's FX; general FX use standard filter functions (blur, hue-rotate, saturate, brightness, contrast, invert,
   drop-shadow) so that they show in the outputs of every browser that filters canvases — an SVG filter only for Niveaux,
   Colorisation and Seuil.
 CHANGES IN v105 (vs v104) — the USTc ecosystem as a plane (SECTION 13p): plane kind 'ustc' (« + USTc » in Plans, created by itself
   when a USTc is dropped or the population seeded); visibility / opacity / blend / outputs / FX like any plane; inactive it keeps
   living (tick on its stored points, drawn like the other planes) and still avoids the signs of the other planes.
 CHANGES IN v104 (vs v103) — move an FX from one level to another (master → point, point → plane…): ⇄ on the card / right-click
   on a node (« Déplacer vers… », « Ajouter aussi à… » = same shared instance), or drag a card / node onto a level tab (Alt = add).
 CHANGES IN v103 (vs v102) — fix: the FX left the board when a sign was placed (every rebuild of the board made new canvases
   that got their filter only at the next FX change); they are now re-applied at every rebuild and for every new plane layer.
 CHANGES IN v102 (vs v101) — pipette on every colour selector (SECTION 13o): EyeDropper anywhere on screen (Chrome / Edge),
   otherwise a click on the board picks the scene's colour; selectors created later get it too.
 CHANGES IN v101 (vs v100) — FX chains (SECTION 13n)
   - One FX bank (an FX exists once, chains point to it, ⧉ = independent copy) and chains at 4 levels: USTp (follows the sign),
     point, plane, master. General FX as SVG filters (Niveaux, Teinte / Sat. / Lum., Lum. / Contraste, Flou, Inversion,
     Colorisation, Seuil, Halo) on the board and in the outputs; developed FX drawn with the signs (Particules, Tremblé,
     Déformation); Rémanence on planes / master. Any setting can be driven by an operator of the project (◇).
   - Column « FX » (replaces « Master FX », whose settings become the master chain): level Master / Plan / Point / USTp,
     view Liste or Nœuds (drag to reorder, drag from the bank into the chain). Point menu: FX of the point / of the sign.
 CHANGES IN v100 (vs v99) — moving points (SECTION 13m)
   - The « Outil » group (Sélection / Déplacer) is replaced by « Point »: « Aller à… » (target X, Y in px or %, several points move
     as a group) and « Vers un clic… » (next click = target), gliding in « Durée » beats (Mouvement section, BPM sync; 0 = at once),
     also in the point menu. Dragging an empty point moves it; Alt + drag moves an occupied point. The double-click « move » glides too.
 CHANGES IN v99 (vs v98) — separate outputs (SECTION 13l)
   - Outputs: « Main » (the output window) + outputs created in the Out panel (OUT 2, OUT 3…), kind window (works) or IP / tablet
     (recorded, transmission to come). Each output window draws only what is routed to it; the board shows everything.
   - Routing per point (point menu « Sorties », column « Point sélectionné ») or per plane (column « Plans », all its points),
     e.g. point 3 of plane 2 = Main + OUT 2; frames show « ⇥ M+2 » when a point is not just on Main. Saved with the project.
 CHANGES IN v98 (vs v97) — blend modes, planes, timeline (SECTION 13k, CSS at the end)
   - Blend mode per sign (Point sélectionné, point menu) and per plane: Normal, Addition, Écran, Multiplier, Différence, Exclusion,
     Incrustation, Éclaircir, Obscurcir, Densité couleur − / +, Lumière tamisée / crue, Teinte, Saturation, Couleur, Luminosité;
     board (CSS mix-blend-mode) and output / snapshot (canvas compositing).
   - Planes: each tableau holds a stack of planes, each a whole board (points, layout, figure, signs, rules) with visibility,
     opacity, blend mode, order; the active plane is edited, the others are drawn above / below it. Column « Plans » of the Edit
     panel. Saved with the project and each tableau; undoable.
   - Edit panel: « Points » (Plans | Points d'ancrage | Point sélectionné | Master FX) or « Timeline » (the tableaux as blocks in
     bars, play head, one row per plane; click / drag / resize / rename / right-click).
 CHANGES IN v97 (vs v96) — USTi: multiple import. Several videos / GIF / image sequences in one pick (each video and each
   sequence — images grouped by name without their trailing number — becomes its own USTi), imported one after the other with
   progress; failures listed at the end. Files can also be dropped from the computer onto the catalogue.
 CHANGES IN v96 (vs v95) — « Vider » / « Réinitialiser » the board (SECTION 13j): Edit bar group Board and the board's
   right-click menu; clears every sign and the USTc population (reset: back to 9 points in a grid); confirmation, undoable.
 CHANGES IN v95 (vs v94) — output window in full screen (Firefox)
   - The output window paces the main loop from its own animation loop (a script inside it): Firefox stops / throttles the main
     window when the full-screen output covers it. Double-click in the output window = full screen on / off.
   - Steady cadence: outFPS paints per second on average (the minimum interval gave 20 images/s for 25 on a 60 Hz screen).
   - The output bitmap never has more pixels than the output resolution (the browser stretches it), opaque context, and the
     signs' cached images live in the output window's own document (no copy between documents).
   - « board allégé pendant le plein écran » (Out panel, on by default): the board's sign previews refresh at 12 images/s
     while the output is full screen.
 CHANGES IN v94 (vs v93) — « Auto » point mode (SECTION 13i): a sign dropped on the board outside every point creates a new
   point there (layout becomes free); switch in the Edit panel (Disposition) and in the board's right-click menu.
   « Grille » toggle in the Vue group: the grid layout's lattice drawn on the board (metadata), also in the board menu.
 CHANGES IN v93 (vs v92) — order along the shape, layout menu, Edit panel hierarchy
   - Order of the points on a figure: ⇄ reverse, ◀ ▶ shift by one place; with « glisser le long de la forme » (on by default) the
     points travel ALONG the shape to their new places, in « Durée » beats (BPM sync); otherwise straight, at the « Vit. » speed.
   - Layout row: − n + | Grille | Rnd | Figure ▾ (all figures + Main levée + Bézier in the drop-down).
   - Metadata toggles in the Vue group of the Edit bar: « Forme » (figure's shape) and « Règles » (replacement tags on frames).
   - Edit panel: columns Points d'ancrage | Point sélectionné (size, rotation, opacity, colour, replacement) | Master FX;
     the points column in sections Disposition (count, layout, figure settings) / Mouvement (Vit., Tourne, Ordre, glide) / Presets.
 CHANGES IN v92 (vs v91) — layouts and drawn figures (SECTION 13f, CSS 12)
   - The figures are buttons in the same row as Grille / Rnd (no more drop-down); « Cols » only shows for the grid.
   - Two drawn figures: ✎ Main levée (stroke drawn on the board, adjustable smoothing, closed when its ends meet) and ⌇ Bézier
     (click = node, click-drag = curve, nodes and handles editable, click on the first node closes). Points spread along them;
     size / rotation / centre / « Tourne » apply around the drawing. Saved with the project and each tableau.
   - The figure's shape shows on the board as metadata (dashed line, never in the output), switchable (« forme visible »,
     also in the board's right-click menu).
 CHANGES IN v91 (vs v90) — « Retirer le point » in the point menu (SECTION 13h): removes the anchor point(s) themselves; the
   following points are renumbered with their signs, rules, waiting swaps and trajet anchors; a figure spreads the rest again.
 CHANGES IN v90 (vs v89) — point menu (SECTION 13g, CSS 13)
   - Right-click / long press on a board point (or on a multiple selection): edit the sign, transform handles, restart the cycle,
     hide / show, reset settings; replacement rule (5 modes + x stepper), replace now / cancel a waiting swap, same rule everywhere;
     copy / cut / paste here / duplicate, place the catalogue's selected sign, select the points showing this sign; move, empty.
   - Right-click on the empty board: paste, layout (grid, random, figures), points + / −, selection, rule of all points,
     new tableau, empty every point. A right press never starts a drag or a rubber band.
 CHANGES IN v89 (vs v88) — board : figures, replacement rules, tableaux (SECTION 13f, CSS 12)
   - Figures: the anchor points can be spread along a line, circle, square, polygon, star, spiral, arc, wave, infinity, cross or
     concentric circles (equal distances along the figure), with size, rotation, centre, a figure parameter, « étirer », order
     reversal, and « Tourne » (continuous rotation in turns per bar, BPM sync). Up to 32 points.
   - Replacement rule per point, for a new item dropped on an occupied point: immediately, at the end of the cycle, in x cycles,
     in x beats, in x bars. Waiting swaps show a filling ring and the incoming name; frames show the rule.
   - A point keeps its settings (size, rotation, opacity, colour, trajet) when its sign is replaced; a moved item keeps its own.
   - Tableaux: several boards in one project (strip right of the stage tabs), switch immediately / on the beat / on the bar,
     duplicate, rename, durations, sequence (▶ Séq., ↻ loop). Saved with the project, undoable.
 CHANGES IN v88 (vs v87) — tablet / iPad display
   - Detection of an iPad (also when iPadOS presents itself as a Mac) or of a touch-first screen: the first launch proposes the
     tablet display; the choice is remembered, and the « Tablette » button of the top bar switches at any time (SECTION 13t, CSS 11).
   - Tablet display: text >= 130 %, bigger buttons / sliders / value boxes, tile actions always visible, top bar scrolls sideways,
     touch toolbar on the board (duplicate, copy, cut, paste, remove, undo, redo); in portrait the catalogue and the output panel
     become drawers over the board (the drawer fades while a tile is dragged out of it).
   - Touch gestures, in both displays: double-tap = double-click, long press = right-click, pinch on the board = zoom, a touch the
     browser takes back (scroll) ends the drag in progress cleanly. Viewport locked (no page zoom), safe areas respected.
 CHANGES IN v87 (vs v86) — lighter output window ; ProRes export
   - Output window: each sign is rendered ONCE PER IMAGE of its cycle into its own bitmap, then only composited; that bitmap
     covers only the part of the sign's frame inside the window (a trajet's frame could make a 4000 px canvas per sign and per paint).
     The window is painted at most at the output frame rate. Measured: 17 -> 32 frames/s with 6 signs (software rendering).
   - USTp editor: « Exporter… » (title bar) renders the sign as it is being edited, at its frame size (L x H), and encodes it in the
     browser to Apple ProRes 422 HQ (black background) or ProRes 4444 with alpha (ffmpeg.wasm, loaded on first use from
     ./ffmpeg/ next to the player, else from a CDN, then kept in memory). Without network: a ZIP of PNG images + a script that
     makes the ProRes with ffmpeg on the Mac.
 CHANGES IN v86 (vs v85) — signs adjusted on their clips (USTp editor v0.55)
   - The 30 SETPA signs were re-adjusted by measurement against their clips (outils/ajuste.py): mean gap 0.42 -> 0.30, keys 744 -> 572.
   - The editor's « Relevés… » menu gains a group « Corpus SETPA — relevés automatiques » (27 signs read straight from clips).
   - « Générer » draws the duration of new signs from the corpus model (105 signs of SETPA/422).
 CHANGES IN v85 (vs v84) — the sign size moves into the USTp editor
   - The "Signe L × H px · Plateau · Anim." group leaves the top bar and sits in the title bar of the USTp editor. It sets the frame
     of the USTp being edited (its precomp, at 100 %), live: every board instance follows, keeping its own size %.
     Plateau = the board's resolution ; Anim. = the frame is scaled so that the whole cycle of the sign (as edited) just fits the board.
 CHANGES IN v84 (vs v83) — when the signs do not load, say why
   - The built-in signs come from the embedded USTp editor. If it fails to start (browser, extension...), the catalogue was silently
     empty. Now: the editor's errors are recorded, the loading is retried, and after 5 s an orange notice in the catalogue gives
     the reason and the browser.
 CHANGES IN v83 (vs v82) — the catalogue keeps its signs
   - Restoring a previous session or opening an older project replaced the catalogue by the saved one: the SETPA signs added since
     were missing (an old session on the web site showed none of them). The missing ones are now added back after every restore.
 CHANGES IN v82 (vs v81) — USTc starting forms
   - The USTc tab only shows the starting species (the SETPA relevés gallery is hidden for now; its code stays).
   - Each starting species gets a form of its own, non figurative, made of point / line / polygon / stroke vibrancy only, fitted to
     its role in the ecosystem and its way of moving (UC_FORMES). Forms with a front (Fauve, Chaîne) turn toward their heading.
 CHANGES IN v81 (vs v80) — still catalogue thumbnails
   - USTp thumbnails are STILL, on an iconic image of the sign (the fullest of 12 sampled images of its cycle).
   - The hovered thumbnail plays, from the start of its cycle.
   - "Tout lire" (view bar of the catalogue) plays every thumbnail, at an adjustable frame rate (2 to 25 images / s). Remembered.
 CHANGES IN v80 (vs v79) — the output window no longer freezes in full screen
   - The main loop was paced by the main window's requestAnimationFrame only. When the output window goes full screen (projection),
     the browser sees the main window as covered / on another Space and stops its animation frames: clocks stopped, the output froze.
     The loop is now paced by whichever window is showing (main window OR output window), with a timer as a last resort.
   - While the main window is hidden, its board is not redrawn (only the clocks advance and the output window paints).
 CHANGES IN v79 (vs v78) — PERFORMANCE (it must run on small machines)
   - No more layout thrash: the SVG of each sign copied its canvas geometry with offsetLeft/offsetParent EVERY frame, forcing the
     browser to re-lay out the page once per canvas per frame. Board canvases now copy their inline style; tiles re-read their
     geometry twice a second; hidden canvases are skipped entirely.
   - Board items are no longer drawn twice (SVG + a hidden bitmap copy every frame). The output window and the snapshot draw the
     signs themselves, in vector, at full output resolution (sharper too), and the output window only repaints when an image changes.
   - Catalogue thumbnails: the hovered tile animates, the others refresh every 0.6 s.
   - The trajet overlay does nothing when there is no trajet, and reads the board's position only when the pointer moves.
   - USTp editor v0.54: its stage SVG is rebuilt once per IMAGE (12.5 / s), not at every screen refresh with a full copy of the sign.
 CHANGES IN v78 (vs v77) — trajet metadata on demand
   - The axis, handles and labels of a trajet show when it is placed or handled and while the pointer hovers its axis ; otherwise
     they fade out (0.7 s), after 2.5 s of rest.
 CHANGES IN v77 (vs v76) — trajets go from one BOARD POINT to another
   - A trajet item has no centre point any more : its departure A is the point it sits on, its arrival B is another board point
     (asgn[i].trjB). The sign is placed inside its canvas so that its axis runs exactly from A to B, and follows when the points move.
   - Drag B onto another point to re-attach it ; drag A onto an empty point to move the item. A faint axis shows every trajet.
 CHANGES IN v76 (vs v75) — TRAJET USTp (signs that go from one point to another ; USTp editor v0.53)
   - A sign can carry an axis : departure A -> arrival B (sign.trajet, set in the editor's Placement tab, drawn there in orange).
   - On the board such an item is laid on an AXIS BETWEEN TWO BOARD POINTS : select it, drag its orange handles A and B ; a handle
     dropped near another point snaps onto it. Two modes (switch at the middle of the axis) : "taille fixe" — the shapes keep their
     size, only the path stretches (the generator scales positions, sign.trjK) ; "à l'échelle" — the whole sign turns and scales.
   - New presets (SETPA/422) : Contracté étendu A/B/C, Dilatation A/B/C ; trajet axes added to Qui avance 1/2/alt., Qui tourne 03,
     Point d'interrogation A·B·C.
 CHANGES IN v75 (vs v74) — trails, comet tails, soft matter (USTp editor v0.52)
   - Trail type "Queue de comète" : tapered gradient tail with a soft halo, plus "Filé" (streaks). Trail width/streaks in the Energy tab.
   - Trails follow the wrapped edge (tore) and break where it wraps.
   - Matter : "Mollesse" — a soft body slow to recover its shape (keeps its squash after an impact).
   - New SETPA/422 presets : Qui avance 1 (comet tail, 4 keys), Qui avance 2 (path thread, no keys, 2 operators),
     Qui avance alt. (fine tail, bascule jumps, soft matter), Qui tourne 03 (opening crown).
 CHANGES IN v74 (vs v73) — sign size
   - Top bar : SIGN W x H in output px for the selected board item (its frame : precomp x size %) ; editing sets the frame
     (the drawing follows the longer side). "Plateau" : the frame becomes the board (same size, centred). "Anim." : the sign
     grows until its animation, over the whole cycle, touches the board's edges (max = board size), centred.

 CHANGES IN v73 (vs v72) — simplify
   - USTp editor (generator v0.51). SIMPLIFY a curve (right-click), three levels : extremes are kept (turns, start and end of
     every hold, extreme/contact markers) ; keys too close together are merged (the most marked one stays) unless they make a
     fast move ; strong level removes small oscillations ; then passing keys go while the curve stays within tolerance
     (1.5 % / 4.5 % / 9 % of its range). Step curves only lose keys that repeat. "Simplify all its curves" for a whole form.

 CHANGES IN v72 (vs v71) — by hand
   - USTp editor (generator v0.50). HUMANISE (sign setting, share per form) : contours are no longer exact figures (ovals, bumps,
     rings that don't quite close), the stroke trembles a little more and its weight varies ; REDRAW : 0 = one drawing held,
     1 = the hand redraws every frame. TEETH : regularity (heights and widths vary) and roundness (points -> bumps).
   - ANCHOR ALONG A STROKE (-1 end A, 0 centre, 1 end B) : the form's position is that point and rotations turn around it.
   - BÉZIER CURVES WITH HANDLES (as in the former USTp) : right-click a curve -> "Bézier à poignées" (handles start on the current
     curve : nothing moves) or back to "Bézier auto". Handles of the selected keys (or all) in the Curves view ; linked, Alt breaks.
   - Presets : Élan drawn by hand (humanise .8, slightly irregular teeth) ; Point d'interrogation keeps a precise ANCHOR at every
     rotation (the position is the pivot ; when the anchor jumps to the other end, position and angle jump together) and shows the
     anchor dot where the stroke hooks onto B.

 CHANGES IN v71 (vs v70) — extremes
   - USTp editor (generator v0.49). KEY QUALITY : an EXTREME is where the curve comes to rest (flat tangent), a CONTACT is where it
     arrives and leaves sharp (bounce) ; a key is ATTACHED to its extreme (moves with it) or INDEPENDENT. Automatic extremes, on
     demand or at every edit (can be switched off). Right-click in the key editor : quality of the key(s), Smooth / Simplify
     (light, strong) the curve, automatic extremes.
   - ACCENTS (new group) : near an extreme (or a contact) the form beats (size), its halo lights up (halo only at the extremes),
     its teeth grow ; bell length in frames, amplitude per extreme. Teeth are now regular (8 points per tooth).
   - New interpolation BASCULE : the form holds its pose, then moves fast to the next one in the last frames (duration settable).
   - Presets : Qui veut freiner = 3 extreme keys (the stops) + the return to centre, in bascule ; it beats and its halo lights
     only at the stops (42 -> 8 keys). Élan : the spikes are teeth-at-the-extreme, regular (23 -> 9 keys). 535 -> 494 keys.

 CHANGES IN v70 (vs v69) — loops
   - Presets cut before their loop point : two mechanical relevés (Divergence, Obsessionnel) carried an LFO in SECONDS whose
     period did not divide the sign's cycle (11.9 and 8.26 turns) ; in the player the keys restarted while the oscillation did
     not. Their LFOs now run on the sign's own clock with a whole number of turns (12 and 8), phase re-centred.
     Checked for every preset : with a seconds clock, the second cycle is identical to the first and the last -> first frame
     step matches the clip's (relevés tool boucle.py).
   - SETPA presets of a restored project kept the sign they had when first created (older relevés, older cuts) : they now
     follow the generator's current relevé, unless you edited them in the USTp editor.
   - USTp editor : generator v0.48 (same engine as v0.47, new relevés).

 CHANGES IN v69 (vs v68) — ranges
   - USTp editor (generator v0.47). An operator is set by its RANGE : new mode "↔ from … to" (the operator's 0..1 output runs
     from "from" to "to", in the setting's own units), two sliders under the setting, in the key editor and in an operator
     modulated by another. New patches start in this mode around the current value. The other modes (± around, + adds,
     × envelope) get a depth slider ; switching mode keeps the range being swept.
   - Animation jumps fixed at the source : a frame time k/n could fall on frame k-1 (rounding), and a key (time rounded to
     1e-5) could miss its own frame — steps (fill, teeth, opacity) flipped one frame late. Both are exact now.
   - Signs : Élan rewritten by hand (16 keys instead of 23, no more size jitter from tracking) ; En flottement (the point's
     size and the spiral's flicker were tracking noise) and Obsessionnel (vertical wobble : the bounce does it) cleaned ;
     Point d'interrogation 168 keys (no half-turn of the stroke : orientation taken modulo 180°) ; Freinage line fades in.
     604 -> 535 keys in total.

 CHANGES IN v68 (vs v67) — operators
   - USTp editor (generator v0.46). The operator bank is its own window : moved by its title, resizable ; cards fold and
     unfold (one by one, or all). DOUBLE-CLICK an operator chip (bank, form settings, key editor, nodes) : it opens ALONE
     in a small floating window (several can be open, live curve).
   - NODES view (tab in the bank) : each operator is a module with an OUTLET and INLETS (its own settings) ; each form is a
     module with inlets (its modulable settings). Pull a wire from an outlet to an inlet to patch, click a wire to unpatch,
     drag the modules. An operator can modulate ANOTHER operator (e.g. a ramp speeds up an LFO) : ± around / + adds /
     × envelope, depth set in its card ; loops are refused ; sources travel with the sign.
   - Presets : Contracté / étendu is now a swarm of short strokes (it swells, swarms, bursts) and a great stroke that stretches ;
     Point d'interrogation A·B·C is ONE form, a stroke whose length goes through zero : a point that becomes a line
     (thinning) and back, by transformation.

 CHANGES IN v67 (vs v66) — simplify
   - USTp editor (generator v0.45). ONE POSITION CHAIN instead of competing systems : keys -> inertia (computed on the keys
     only) -> live contact (on the drawn positions, every frame) -> linked points -> drawing. The old per-cycle simulation
     and per-cycle matter no longer touch v2 signs (relevés, stories, "solid forms"). Fixes the Obsessionnel drift : slowing
     the LFO no longer shifts the frame's dent away from the point ; a rope linked to a dynamic point now holds the drawn point.
   - Contact : a porous form dents less (it lets through). Matter decides the outcome with the SAME keys (see presets below).
   - New form type : FREE DRAWING ("Tracé libre") — draw a curve in one gesture on the stage ; it is smoothed, simplified,
     scaled by Dimension, and reacts like the other forms (rotation, flattening, tremor, teeth, matter ; closed = container).
   - New per-form setting "Bord enroulé" (gravitational wrap : leaves at the bottom, comes back at the top) ; inertia and
     stretch are computed on the unwrapped path. New "trail thickness" setting.
   - SETPA relevés : keys reduced (352 -> 315 on the old set) ; the old Freinage (22 keys) replaced. New TRAINING PRESETS :
     Chute 01 (elastic / dense / soft : same 15 keys, three matters), Freinage (soft / rigid / heavy / porous line : same
     10 keys), Contracté / étendu (evolving matter : growth, burst into a line, rebirth ; one form), Point d'interrogation
     A·B·C (complex scenario : a writing point and a pivoting baton, four phrases, one preset).
   - Fix : relevés keep their clip name again (v66 lost it).

 CHANGES IN v66 (vs v65)
   - USTp editor (generator v0.43) : MATTER FOR ALL. Two forms that are not permeable never pass through each other : if their
     planned paths interpenetrate, they are folded back at the wall — they BOUNCE, mirrored according to elasticity (pong).
     A form inside an empty outline stays inside, a form outside stays outside (the side is where it starts). Mass (grown by
     size) says who moves ; a soft part stays as a dent in the outline (density, elasticity) ; very soft matter absorbs
     rather than bounces. Applies to every story sign and every SETPA relevé (Obsessionnel : the point now bounces inside the
     square) ; a link (linked points) never hits what it joins ; permeable forms let others through.

 CHANGES IN v65 (vs v64)
   - USTp editor (generator v0.42) : « Afficher » (Trait tab) : outline and fill, outline only, fill only.
   - HALO on the point (centre) or on the whole shape (it follows the outline), with intensity, size and grain (smooth
     glow → dust). Old signs unchanged.
   - LINKED POINTS (Relation tab) : a line can be a LINK — its ends A and B hook to the centre of the sign, to the centre of
     another form or to the end of another line ; it stretches and turns with them (only B linked : A stays at the line's
     position, its anchor ; only A linked : the line pivots around A). Any other form can hook its centre to one of these
     points (pendulum). « Qui veut freiner » : the line joins the centre of the sign to the centre of the beating circle —
     no more line keys (relevés : 454 → 352 keys).
   - Story (« Nouveau… ») : a STRUCTURE step (free, on a leash, pendulum, linked, star), solid discs, halos in the timbre
     (resonant, brilliant, breathy).

 CHANGES IN v64 (vs v63)
   - USTp editor (generator v0.41) : « Nouveau… » speaks of SOUND — a sign is a sound metaphor through movement. Steps :
     number of forms, figures, the IDEA of the sign (impact, beat, variation, crossing, held note, glissando, bounces,
     grain, suspension, fall), the RELATION between forms — ethology (pursuit, absorption, breaking, mutual bounce,
     procession, parade, avoidance) and dance (pas de deux, round, unison, canon, lift, counterpoint) —, the PLAYING
     (legato, staccato, marcato, spiccato, ostinato), the TIMBRE (matter), the RESOLUTION (da capo, morendo, fermata,
     relaunch, mirrored) ; « a development » chains a second idea. Each choice adds a line to a programme note.

 CHANGES IN v63 (vs v62)
   - USTp editor (generator v0.40) : « Nouveau… » is now a STORY WITH CHOICES (a gamebook) : at each step 2 to 6 choices
     (what is there, its matter, how it enters, how it moves, « suddenly… », the contact, what next, how it ends ; « another
     twist ! » loops back). Each choice writes one sentence of the story and, behind the scenes, the story of the sign ; the
     preview shows it at once. Back, random, restart ; « Récit détaillé… » opens the expert editor of every moment.
   - Axis sliders beside the story : duration, amplitude, energy (calm : soft and damped ; lively : sharp and elastic).
   - BALANCE of the sign, 7 axes from −1 to +1 (0 = free) : centred / off-centre, symmetric / asymmetric (a mirror double,
     in canon halfway ; or forms shifted in place, size and time), orbital / gravitational (the composition turns around the
     centre ; or falls, leaves at the bottom and comes back from the top), stable / unstable (calmed motion ; or wobbling on
     its base), grouped / scattered, light / heavy, regular / irregular (in sync ; or rubato). Applied when drawing, no keys :
     sign tab « Équilibre », in the story, in « Générer » and « Varier ».

 CHANGES IN v62 (vs v61)
   - USTp editor (generator v0.39) : a sign is told as a STORY of strong moments, form by form (« the circle falls, heavy ;
     then bounces on the line ; at the same time the line strains and vibrates »).
     « Nouveau… » is now a 3-step questionnaire : the sign (loop / cut, duration), the forms and their MATTER (rigid, elastic,
     soft, porous, fragile, heavy), the story (32 verbs in 5 families — appear, move, in place, meet, transform — each with a
     target, a quality, an amplitude, a length, « at the same time »), with an animated preview, the story as a sentence,
     and a lane per form.
   - The story is compiled with the current engine : the bounds of each moment are EXTREMES (master keys), the quality adds
     at most one attached key, a meeting sets a CONTACT extreme, mechanical moments are OPERATORS active only during the
     moment (new : operator window, faded at its edges), meetings use matter and solids, « becomes » is a transformation,
     swarms for « swarm / burst / sow ». The story stays in the sign : « Récit… » reopens it ; « Varier » varies the story.
   - « Générer » draws random stories (a grammar that keeps forms coherent) mixed with variations of the SETPA relevés
     (amplitude, time warp that keeps the loop, form, matter, operators).

 CHANGES IN v61 (vs v60)
   - USTp key / curve editor (generator v0.38) is a WINDOW of the player, like « Vue » and « Éditeur » : ⧉ or the grip
     detaches it (floating, resizable, docks back on the editor panel, remembered from one session to the next), « – »
     hides it (back to the « Curseurs » mode). WIN_DEFS.synkeys ; its window body carries the generator's .genui scope.
   - The editor is drawn like the former USTp curve editor : night-blue graph, active curve blue, the cycle's repeats
     faded before / after, frame or BPM grid (bars / beats / subdivisions), snap, wheel zoom + Fit, value axis.
     One header row per form carries its extremes (drag : the attached keys follow).
   - OPERATORS in the editor : chip on the setting's row (click : set / unlink ; drop an operator on a row to link it),
     waveform under the keys, the modulated value drawn in the operator's colour in « Courbes » mode, and the mode
     (× + ±) and depth of the active curve's operator in the bottom bar.
   - SETPA relevés : mechanical motions (regular swings, ramps, envelopes) are operators rather than keys ; the remaining
     keys are hierarchised : extremes on every form, keys attached to them.

 CHANGES IN v60 (vs v59)
   - USTp, sign generator v0.37 : KEY EDITOR. In « Images clés » / « Courbe » mode an editor sits under the timeline and can
     be detached (⧉, floating window, movable, resizable). It shows ALL the animated settings of all forms (or of the
     current form), filterable by name ; « Clés » mode = one row per setting (dope sheet), « Courbes » mode = every curve
     with its own scale. Select (click, Shift, rectangle), move (time ; value in Courbes mode), delete (Suppr / button),
     add (double-click), nudge (← →), edit the selected key's frame and value. Each curve picks its interpolation :
     smooth, poses (no overshoot), linear, steps.
   - SETPA relevés : minimum keys (968 -> 600). Settings with clear-cut values (opacity, fill, teeth, dotted line) are
     STEP curves with one key per change ; the others are « poses » curves reduced by measuring the real error of the
     generator's interpolation (no forced key every 5 frames any more).

 CHANGES IN v59 (vs v58)
   - USTp, sign generator v0.36 : PHYSICS SIMPLIFIED. One model : the forms are solid bodies. Four settings per form (or
     common to the sign) : mass (who pushes whom), elasticity (bounce), density (hardness : a soft form deforms, and yields
     when the impact is too strong), permeability (lets the other through). One checkbox for the sign : « formes solides ».
     Removed from the interface : matter presets, adhesion, fragments, « the weight tips the other over » (removed from the
     engine too), collision settings, the « se heurte librement » relation (two solid forms collide by themselves ; old
     « heurt » forms become independent solid forms when opened). Yielding is decided once, by the impact, and drawn by the
     matter. Softer return to the path after an impact (no slamming back).
   - SETPA Freinage : solid (the line drapes over the point and carries it a little).
   - CATALOGUE : the seven built-in demo presets (Point Battement … Trio Liaison) are gone : the USTp catalogue starts with
     the SETPA signs only. Projects that contain them keep them.

 CHANGES IN v58 (vs v57)
   - USTp, sign generator v0.35 : SOLID FORMS. The forms of a sign are bodies : none goes through another, unless it is
     permeable (porous) or it yields under the impact. The impact follows kinetic energy : mass says who pushes whom,
     elasticity the bounce, density the hardness (a soft form absorbs the impact by deforming, and yields when the
     impact energy beats its resistance). Each form keeps its own path (keys, generator) : the impact pushes it off,
     it comes back according to its mass. Hollow outlines are rings (a small body bounces on the wall, cannot slip in),
     strokes are chains of points. Sign > Matière : « les formes sont solides » (on for new and generated signs ; off for
     the signs of older projects and the built-in examples, which are drawn as before).

 CHANGES IN v57 (vs v56)
   - USTp, sign generator v0.34 : TRANSFORMATION simplified. One checkbox « Transformation » (Forme tab), then « Forme 1 /
     Forme 2 » : form 2 is set with the same controls as form 1 (type, diameter, sides, flattening, rotation…). Only the
     settings marked ● in form 2 change ; the others keep form 1's values and keys. « Moment » and « Durée » set the
     timing (violet mark on the timeline). Polygons : « Passage des côtés » — new vertices are born in the middle of the
     sides and move out (triangle → hexagon with no jump, the spokes stay in place), or the contours blend.
   - SETPA Étirement : the triangle unfolds into the hexagon (form 2 = 6 sides, over 6 images).

 CHANGES IN v56 (vs v55)   — fewer keys : the main EVENTS (extreme poses, contacts) drive the animation
   - USTp, sign generator v0.33 :
     · SHAPE TRANSFORMATION : a form becomes another one (circle, triangle, square… line, spiral, point, jagged,
       outline / filled) between two instants (Forme tab, « Transformation »), without keys nor a second form ; the
       number of sides goes through in-between values (a triangle turns into a square).
     · EXTREME KEYS : on the timeline, master keys (blue : extreme poses ▼, contacts ●). Each ordinary key is attached
       to the nearest extreme (orange) ; dragging an extreme re-times the keys up to the neighbouring extremes (nothing
       crosses), and in the curve its value carries theirs, fading towards the neighbours. Alt-click a key : independent
       (yellow). Double-click the timeline : add / remove an extreme (Shift : contact). « Extrêmes auto » places them on
       the turning points and contacts.
   - SETPA : Étirement = one polygon that BECOMES the hexagon (no step keys) ; Freinage = the line's curvature now comes
     from the contact with the point (density / elasticity of the matter), no curvature keys ; Élan = ONE form (the disk
     becomes a jagged ring, smooths, closes back) with 5 blue extremes.

 CHANGES IN v55 (vs v54)
   - OPERATORS (sign generator v0.32), like on a synth : LFO (sine, triangle, square, saws, sample & hold), ADSR, ramp,
     noise, step sequence. They live in a project bank, opened from the new « Op. » button of the top bar (next to the
     tempo) or from the editor's own « Op. » button. Plug one on ANY setting of a USTp form : small ◇ icon in front of the
     setting, or drag the operator's pill onto the line (drag the pill of a plugged setting onto another one to reuse it).
     It acts ON the setting's value (slider, keys or curve), like a synth modulation : × multiplies (envelope),
     + adds, ± swings around the value, with a depth ; the slider and its keys stay the base. Each operator picks its
     clock : the sign's cycle (n times per cycle), the tempo (beats, follows the BPM of the top bar) or seconds.
   - A sign keeps a copy of the operators it uses (gen.ops) : it draws on its own everywhere (board, catalogue, USTc).
     Editing an operator of the bank updates every USTp of the project that uses it. The bank is saved in the project (ops).
   - Board : the generator receives the item's time and the BPM (GEN.dessine / svg / image take a clock), so tempo and
     seconds operators run in time with the player.
   - SETPA relevés : long series of keys replaced by an operator acting on the setting where one fits (Étirement : the
     diameter is now a setting × an ADSR, the rotation a setting + an ADSR ; 968 keys instead of 1348 in all).

 CHANGES IN v54 (vs v53)
   - USTp : INNER STRUCTURE OF POLYGONS (sign generator v0.31). A polygon draws its own spokes (centre → vertices), its
     alternate spokes (one vertex in two : the cube), all its diagonals or its star ; « Tracé intérieur » grows them from
     their origin (can be keyed). They follow the size, rotation, flattening, number of sides and tremble of the form :
     no more separate strokes to keep aligned.
   - SETPA « Étirement » rebuilt : one hexagon with alternate spokes instead of a polygon + 3 strokes (66 keys instead
     of 246) ; it now draws the cube of the clip (3 spokes) where v53 drew 3 full diameters.

 CHANGES IN v53 (vs v52)
   - USTp : SWARMS IN MOTION (sign generator v0.30). New distribution « Nuée en mouvement (particules) » : the form becomes
     a population of particles emitted along the real path of its emitter (its own keys, its generator, or the form that
     carries it). Each particle is born, lives and fades : count, life (unequal), link to motion (0 = steady emission,
     1 = only while the emitter moves), spread, size (unequal), orientation (along its own motion, ± an angle, + disorder),
     fade, drift (falls / rises). Six swarm movements, after the collective movements of USTc : gerbe (shed by the motion,
     inherits its momentum), chaîne (laid along the path), vol groupé (follows in formation), essaimage (buzzes around),
     ronde synchronisée (turns around together), éclat (bursts out on stops). All settings can be keyed.
   - SETPA « En flottement » rebuilt with four swarms instead of one layer per stroke (streaks shed by the point, hatching,
     dashes laid on the floor, broken ring) : 43 keys instead of 474 for those motifs.
   - Relevés : a fixed position (single key) is now kept as an offset (it was ignored in v52).

 CHANGES IN v52 (vs v51)
   - USTp : NATURAL DYNAMICS FROM THE MATTER (sign generator v0.29). New setting « Dynamique » (per form, or common to the
     sign ; new forms start dynamic). With it, keys are POSES (no overshoot between keys) and the matter makes the
     in-betweens : the mass gives inertia (soft starts and stops, the form lags then catches up), the elasticity stretches it
     along its path, squashes it on stops and makes it overshoot, the density sets the speed of the rebound. Volume is kept.
     At 0 the form follows its keys exactly : every existing sign renders as before.
   - SETPA presets rebuilt : the points keep only their poses (e.g. 3 élans : 8 keys instead of 140, no stretch keys).

 CHANGES IN v51 (vs v50)
   - USTp EDITOR SIMPLIFIED (sign generator v0.28). Two scales : the SIGN (general control : time, placement of the whole
     sign — position, rotation, scale, opacity —, movement amplitude, common stroke, common character, common matter) and
     the FORM (each sub-object). A common setting is used by every form until a form makes it its own (○ common / ● own,
     click to switch). Form tabs : Forme · Trait · Placement · Mouvement · Relation · Matière ; one name per setting.
     One matter (the old collision menu became presets). « Intensité » split into Échelle and Ampleur. Existing signs are
     converted on opening without changing their rendering (except the matter of forms in collision).
   - USTc : USTC.matVersGen also writes the sign's common matter (a species' matter survives editing in the new editor).

 CHANGES IN v50 (vs v49)
   - PRESETS « RELEVÉS SETPA » : 12 signs of SETPA/422 (3 élans, Chute, Élan, En flottement, Étirement, Freinage, Obsessionnel,
     Divergence, In, Flotte puis tombe, Lourdeur, Qui veut freiner) reproduced frame by frame by the sign generator v0.27
     (blobs and strokes tracked in each clip, baked as key channels). They appear in the USTp catalogue ('SETPA · …', added at
     start-up by genPresets) and as a second grid of the USTc tab (drag = add the species with a behaviour profile and place an
     individual; double-click = add and edit). The editor's header has a 'Relevés…' menu that loads one into the edited sign.
   - Generator v0.27 : bounded opacity (an interpolated key below 0 no longer shows a hidden shape), invisible shapes no longer
     touch the others, sign option sansMatiere.

 CHANGES IN v49 (vs v48)
   - NEW MODEL USTc (tab '🧬 USTc' of the left catalogue): real-time BEHAVIOURAL signs. A population of abstract geometric signs lives on the
     board; each individual occupies a free anchor point and MOVES it live. They avoid the points holding a USTp / USTa / USTi, and
     interact with each other. Behaviours = the 21 interaction units of J.-B. de Panafieu's list (repertoire per species). They absorb
     (and grow by the absorbed surface), digest, reject; birth-death mode and reproduction mode (which forces birth-death) can be switched
     off; the population stays at its target (a death frees a slot, a birth takes one); choice of behaviour = the most convenient
     (utility = expected gain - cost); resources = the other signs and what they reject. Engine = module USTC kept apart (USTc_module/),
     embedded between the USTC:BEGIN / USTC:END markers; the integration is SECTION 17h. Optional 'Mode board USTc'.
   - Species + settings are saved in the project; the individuals are not (press 'Peupler').

 CHANGES IN v48 (vs v47)
   - FIX: the editor view stayed empty / frozen in a real browser. The generator's animation loop ran on the clock of its hidden iframe,
     which browsers do not tick; it now runs on this window's requestAnimationFrame (GEN.hote).
   - A USTp WITHOUT a sign (old project, v44 item) opened in the editor is TRANSLATED into a sign (GEN.ancien: shapes, sizes, anchors,
     the four motions, the hierarchy — an approximate equivalent) instead of starting from a blank one.

 CHANGES IN v47 (vs v46)
   - The new USTp editor uses the WINDOW MODEL of the app (SECTIONS 13c / 13e / 13k) instead of a visible iframe: the same editor panel
     (title bar: Vue / Éditeur, apply, tuck away, docked <-> floating, close), the same two parts — VIEW (the generator's toolbar, sign,
     timeline, curve) and EDITOR (its parameter panel + Annuler / Appliquer) — side by side with the splitter when docked, each detachable
     into its own floating window, hidden / recalled, remembered from one session to the next. bGen() builds that shell; the generator's
     own elements are MOVED from its (now always hidden) iframe into the two parts (GEN.monte) and parked back when the editor closes
     (GEN.demonte). The iframe keeps running the generator's script and stays the render engine. Generator CSS is injected scoped to .genui.

 CHANGES IN v46 (vs v45)
   - VECTOR DISPLAY: a USTp item made with the new editor is shown as SVG, on the board and in the catalogue. Its canvas stays in
     place (events, layout, transform box) but is made invisible (filter: opacity(0)); an <svg class="gen-svg"> laid exactly over it
     shows the sign (genSvgDraw). The canvas is still painted, only as the source of the PNG snapshot and of the external window.
   - MASTER FX apply to those items: vibration / deform (a jitter of the SVG group), particles (SVG circles).
   - The seven built-in presets are now generator signs (GEN.exemples), so their previews are drawn by the generator too.

 CHANGES IN v45 (vs v44)
   - NEW USTp EDITOR: the USTp editor is now the SIGN GENERATOR (générateur de signes), a separate single-file tool embedded here
     as a base64 block (between the GEN-EDITOR markers, just before the script block) and loaded into the #gen-frame iframe.
     The same iframe is the EDITOR (shown in the USTp stage tab) and the RENDER ENGINE of the new items (dUgen calls its
     window.GEN.dessine). A USTp item edited there stores its sign in `gen` (the generator's own JSON); dU() draws such an item
     with the generator. Items WITHOUT `gen` (built-in presets, old projects) are still drawn by the v44 renderer; opening one
     in the editor starts from a new simple sign, and 'Appliquer' replaces the old description (Annuler keeps it).
     The v44 editor (SECTION 17: bSyn / wireSyn / curve editor) is still in the file and is used only if the iframe failed to load.
     To UPGRADE the embedded editor from a newer generator file:  node maj_editeur_ustp.js <this file> <generateur_signes_vNN.html>
     See SECTION 17g.

 CHANGES IN v44 (vs v43)
   - BOARD: DOUBLE-CLICK an item to get its TRANSFORM BOX (corner squares = scale, round handle = rotate, body = move; Escape leaves). The editor
     now opens with Cmd / Ctrl + double-click or Enter. Outside that mode a drag still carries the item to another point. See SECTION 13l.
   - USTa editor: its two parts (VIEW and SETTINGS: tools, brushes, colours, onion skin, export) are now really mounted. They used to be looked
     up before the window was in the document, so the editor opened with a title bar only. The window is now added to the board first.
   - RECALL ARROWS: every hidden window (a USTa / USTp part hidden with its button or its '-' icon, a floating Catalogue / Edit / Outputs
     hidden) leaves a small arrow tab at the right edge of the screen; click = show it again (SECTION 13e, winTrayRender).
   - USTa export (SECTION 14d): PNG sequence (.zip), WebM, MP4 / MOV / AVI (ffmpeg.wasm) from the Export section of the settings part.

 CHANGES IN v43 (vs v42)
   - Catalogue: tile-size slider + grid / list switch (list = names + ONE live preview of the hovered/selected item).
   - Double-press on a catalogue tile or on an occupied board point opens its editor; Cmd/Ctrl + C / X / V / D cut, copy,
     paste, duplicate (tiles or board points, depending on where you clicked last). See SECTION 13b.
   - Stage tabs above the board (Board / USTp editor / USTa editor). Editors are DOCKED by default (they fill the board area
     in their own tab) and can be switched to FLOATING windows over the board (and back) from their title bar. See SECTION 13c.
   - Editors can be TUCKED AWAY without closing (title-bar button, click on a floating editor's tab, or Escape) and recalled from their tab.
   - ADOBE-STYLE DOCKING: grips tear a panel off, blue drop zones dock it left / right / bottom, splitters resize docked panels, floating windows
     resize from every edge (SECTION 13e).
   - WINDOW MODEL: every panel has an icon at its top right. Catalogue, Edit and Outputs turn into floating, movable, resizable
     windows (and dock back where they were); the USTp / USTa editors use the same icon (docked tab <-> floating). See SECTION 13e.
   - PROJECT: Projet menu / Cmd+S / Cmd+O save and open a .ustproj.json file; an autosave (localStorage, every 15 s) is offered back
     at start-up. Native prompt / confirm / alert are replaced by non-blocking in-page dialogs (SECTION 13f). See 13g.
   - Readability: texts have a minimum contrast and size, A- / A+ in the top bar scales every text (SECTION 13h); UI texts are accented.
   - Board tools: Alignement H / V / Dist. work on the selected points and the 'Déplacer' tool drags them (SECTION 13i).
   - Undo / redo: Cmd+Z, Cmd+Shift+Z (Ctrl+Y) and two top-bar buttons; one step per gesture, labelled by what changed (SECTION 13j).
   - USTp editor: the VIEW (workspace) and the EDITOR (parameters) are two parts, side by side when docked, each detachable into its own window (SECTION 13k).
   - The editors' work surfaces (USTp preview, USTa drawing area) use the board background colour instead of a grey square.
   - PRECOMPOSITION: the USTp editor workspace is an adjustable w x h frame (px of output at size 100%, stored in `precomp`),
     shown in the board colour on the panel-coloured background (two surfaces only, like graphic software), the view fits it in the
     window ('Fit', wheel zoom down to 5 %); '= Board' snaps it to the output resolution.
     On the board the item's box (selection frame, size) is that frame. See SECTION 13d.
```
