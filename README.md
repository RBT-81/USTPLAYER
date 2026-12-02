# UST Player

**FR —** Logiciel de VJ / partition animée développé dans le cadre de la thèse de doctorat de Romain Blanc-Tailleur
(EnsAD, programme SACRe) sur les **idéogrammes dynamiques** (Unités Sémiotiques Temporelles). On place des signes animés
sur un board (USTp procéduraux, USTa dessinés, USTi vidéo, USTc comportementaux, USTp.2 physiques), on les compose en plans
et en effets, et on les joue en direct sur une ou plusieurs sorties. L'interface est en français (anglais disponible).

**EN —** A VJ / animated-score application built for a PhD on *dynamic ideograms* (Temporal Semiotic Units). Animated signs are
placed on a board, composed in planes and FX chains and played live on one or several outputs. UI in French (English available);
code and comments in English.

## Run it

The app is **one self-contained HTML file**: open `index.html` (or any `ust_player_vNNN_*.html`) in Chrome or Edge.
No server, no install. (Web MIDI, the pipette and some exports need Chrome / Edge.)

## Work on it

The single file is **built** from the sources in `src/`:

```sh
python3 tools/build.py                 # → dist/index.html  (+ dist/ustp2.html, dist/generateur_ustp1.html standalone)
python3 tools/build.py --release v121  # also copies to index.html, versions/v121/index.html, ust_player_v121.html
```

Never edit `index.html` or `dist/` by hand: edit `src/`, rebuild, reload. Python 3 only, no dependency.

| Where | What |
|---|---|
| `src/index.template.html` | page skeleton with the placeholders the build fills |
| `src/body.html` | static HTML of the player |
| `src/css/NN_*.css` | stylesheet, in cascade order |
| `src/js/NNN_*.js` | the player's script, in **dependency order** (one global scope, see below) |
| `src/shared/*.js` | code shared by the player and the embedded editors (operators engine) |
| `src/ustp1/generateur.html` | the USTp.1 sign generator (embedded page) |
| `src/ustp2/ustp2.html` | the USTp.2 matter / physics editor (embedded page) |
| `src/build.json` | version + manifest (order of the files) + embedded pages |
| `tools/build.py` | the build |
| `tools/osc-bridge.js` | OSC ⇄ WebSocket bridge (node) for Max, Pd, TouchDesigner, Resolume, a 3D engine… |
| `docs/` | architecture, graph protocol, audit & roadmap, changelog |

Start with **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**, then [CONTRIBUTING.md](CONTRIBUTING.md).
Interfaces (MIDI, OSC, tablet, other software, 3D): **[docs/GRAPH.md](docs/GRAPH.md)**.
What is left to clean and where the project goes: **[docs/AUDIT.md](docs/AUDIT.md)**.

## Control from outside (v120)

Every setting of the project is a param of one graph (`UST.graph`), with a path such as `transport/bpm`, `fx:<id>/hue`,
`plane:0/opa`, `op:<id>/per`. Top bar **⬡ Graphe** lists them all, links any of them to an operator, learns a MIDI control,
connects to the OSC bridge, exports / imports the graph as JSON, and opens a remote control page.

```sh
npm install ws && node tools/osc-bridge.js      # then ⬡ Graphe › OSC › Connecter
# from Max / Pd / TouchDesigner:  /ust/transport/bpm 128     /ust/norm/plane:0/opa 0.5
```

## License / credits

© Romain Blanc-Tailleur — EnsAD. UST: Delalande & MIM (Laboratoire Musique et Informatique de Marseille). See docs/CHANGELOG.md.
