/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟪 SECTION 21b — TMN · GENERATION « SLONIMSKY » (v125)
 *
 * The generator of the residency « Le rêve de l'automate » (LAN), _SLONIMSKY TEST/_generator: slon_gen.js (engine, 35 pattern
 * types after the contents of the « Thesaurus of Scales and Melodic Patterns », + maqam / makam / raga) and the composition layer
 * of slon_gen_V2a.js (cells laid out over bars, pauses, regularity, density, variation, register, accents, seed).
 * The two are included BELOW UNCHANGED (only the Max interface is left out; the pitches keep their cents for the micro-tones),
 * closed in the SLON scope so that their short names (O, C, ev, mod, line…) do not meet the player's.
 * Then: the result (notes in grid steps) → TMN events (spelling in the key, rests, chords, quarter tones, staves by register),
 * and the « Générer » band of the TMN editor. Settings are kept per TMN (u.tmn.gen).
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
const SLON = (function () {
// ======================== slon_gen.js (engine) ========================
// slon_gen.js -- pattern / scale generator engine, 35 generator types.
// Original code. Works as a Max [js] object and in plain JavaScriptCore (see export_all.py).
// Every generator returns a list of events {t:beat, d:beats, p:[midi pitches], v:voice}.
//
// Type list follows the chapter headings of the contents (pages 4-5) of the "Thesaurus".
// How each type is realised is MY interpretation of the heading -- compare with the book.
//
// Max messages (inlet 0):
//   type <1..35>        select generator        set <key> <values...>   set an option
//   generate            print event list        play / stop             timed playback
//   dump                output every event, instantly      list          post the type list
//   sets <n>            post count of n-note set classes     scales       post named scales
// outlets: 0 = "t d v p1 p2.." event lines (dump/generate) | 1 = "pitch vel dur voice" (play) | 2 = bang at end

var TYPES = [
  null,
  "Tritone Progression", "Ditone Progression", "Sesquitone Progression", "Whole-Tone Progression",
  "Semitone Progression", "Quadritone Progression", "Sesquiquadritone Progression", "Quinquetone Progression",
  "Diatessaron Progression", "Septitone Progression", "Diapente Progression", "Sesquiquinquetone Progression",
  "Heptatonic Scales", "Heptatonic Arpeggios", "Pentatonic Scales", "Bitonal Arpeggios",
  "Twelve-Tone Patterns", "Crossing Intervals", "Twelve Tones into Four Exclusive Triads",
  "Quadritonal Arpeggios", "Invertible Dodecaphonic Progressions", "Intervallic Series",
  "Mirror Interval Progressions", "Complementary Scales", "Permutations", "Pandiatonic Progressions",
  "Double Notes", "Plural Scales and Arpeggios", "Polytonal Scales", "Polyrhythmic Scales",
  "Polytonal Polyrhythmic Scales", "Palindromic Canons", "Autochordal Harmonization",
  "Harmonization in Major Triads and Seventh-Chords", "Synopsis of Chords"
];
// chapters 1-12: [octaves, parts]  -> pillar step = octaves*12/parts semitones
var DIV = [null, [1,2],[1,3],[1,4],[1,6],[1,12],[2,3],[3,4],[5,6],[5,12],[7,6],[7,12],[11,12]];

var SCALES = {
  major:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10], dorian:[0,2,3,5,7,9,10], phrygian:[0,1,3,5,7,8,10],
  lydian:[0,2,4,6,7,9,11], mixolydian:[0,2,4,5,7,9,10], locrian:[0,1,3,5,6,8,10],
  harmonicminor:[0,2,3,5,7,8,11], melodicminor:[0,2,3,5,7,9,11], harmonicmajor:[0,2,4,5,7,8,11],
  doubleharmonic:[0,1,4,5,7,8,11], hungarianminor:[0,2,3,6,7,8,11], neapolitanminor:[0,1,3,5,7,8,11],
  neapolitanmajor:[0,1,3,5,7,9,11], lydianaugmented:[0,2,4,6,8,9,11], lydiandominant:[0,2,4,6,7,9,10],
  altered:[0,1,3,4,6,8,10], enigmatic:[0,1,4,6,8,10,11],
  wholetone:[0,2,4,6,8,10], octatonic12:[0,1,3,4,6,7,9,10], octatonic21:[0,2,3,5,6,8,9,11],
  augmented:[0,3,4,7,8,11], prometheus:[0,2,4,6,9,10], blues:[0,3,5,6,7,10], chromatic:[0,1,2,3,4,5,6,7,8,9,10,11],
  pentmajor:[0,2,4,7,9], pentminor:[0,3,5,7,10], hirajoshi:[0,2,3,7,8], insen:[0,1,5,7,10], iwato:[0,1,5,6,10],
  yo:[0,2,5,7,9], egyptian:[0,2,5,7,10], kumoi:[0,2,3,7,9]
};
var CHORDS = {
  maj:[0,4,7], min:[0,3,7], dim:[0,3,6], aug:[0,4,8], sus4:[0,5,7], sus2:[0,2,7],
  maj7:[0,4,7,11], dom7:[0,4,7,10], min7:[0,3,7,10], m7b5:[0,3,6,10], dim7:[0,3,6,9], minmaj7:[0,3,7,11], aug7:[0,4,8,10],
  maj6:[0,4,7,9], min6:[0,3,7,9], dom9:[0,4,7,10,14], maj9:[0,4,7,11,14], min9:[0,3,7,10,14], dom7b9:[0,4,7,10,13],
  dom7s11:[0,4,7,10,18], maj7s11:[0,4,7,11,18], dom13:[0,4,7,10,14,21], quartal3:[0,5,10], quartal4:[0,5,10,15]
};
var CELLS = {
  inter1:[0,1], inter2:[0,1,2], inter3:[0,1,2,3], infra1:[0,-1], infra2:[0,-1,-2], infra3:[0,-1,-2,-3],
  ultra1:[0,7], ultra2:[0,8,7], ultra3:[0,10,9,8], infrainter:[0,-1,1], sym1:[0,1,-1], plain:[0]
};


// ---------- maqam (24-EDO, unit = quarter tone) and makam (Arel-Ezgi-Uzdilek, 53 commas/octave) ----------
// [tonic semitone from C, asc intervals, desc intervals|null]; arabic = quarter-tone steps, turkish = commas
var AR = {  // cumulative quarter-tone positions of the 7 degrees
  Rast:[0,[0,4,7,10,14,18,21],[0,4,7,10,14,18,20]], Bayyati:[2,[0,3,5,10,14,16,20],null], Saba:[2,[0,3,5,8,14,16,20],null],
  Sikah:[3.5,[0,3,7,11,14,17,21],null], Huzam:[3.5,[0,5,7,11,15,17,21],null], Nahawand:[0,[0,4,6,10,14,16,22],[0,4,6,10,14,16,20]],
  Ajam_Ashiran:[10,[0,4,8,10,14,18,22],null], Hijaz:[2,[0,2,8,10,14,16,20],null], Hijaz_Kar:[0,[0,2,8,10,14,16,22],null],
  Kurd:[2,[0,2,6,10,14,16,20],null], Nakriz:[0,[0,4,6,12,14,18,20],null], Nawa_Athar:[0,[0,4,6,12,14,16,22],null]
};
var TR = {  // intervals in commas (9 = whole tone); tonic in semitones from C
  Cargah:[0,[9,9,4,9,9,9,4]], Puselik:[9,[9,4,9,9,4,9,9]], Kurdi:[9,[4,9,9,9,4,9,9]], Rast_T:[7,[9,8,5,9,9,8,5]],
  Ussak:[9,[8,5,9,9,4,9,9]], Huseyni:[9,[8,5,9,9,5,8,9]], Neva:[9,[8,5,9,9,9,4,9]], Hicaz_T:[9,[5,12,5,9,9,4,9]],
  Saba_T:[9,[8,5,4,14,4,9,9]], Humayun:[9,[5,12,5,9,4,9,9]], Uzzal:[9,[5,12,5,9,5,8,9]], Zengule:[9,[5,12,5,9,4,13,5]],
  Karcigar:[9,[9,4,9,4,14,4,9]], Suzinak:[7,[9,8,5,9,4,13,5]], Segah:[10.774,[5,9,5,12,4,9,9]], Huzzam:[10.774,[5,9,4,13,4,14,4]]
};
function maqamInfo(name) {   // -> {tonic, asc:[semitones rel. tonic], desc:[...]|null}
  var m;
  if (AR[name]) { m = AR[name]; return { tonic: m[0], asc: m[1].map(function (q) { return q / 2; }), desc: m[2] ? m[2].map(function (q) { return q / 2; }) : null }; }
  if (TR[name]) { m = TR[name]; var c = 0, a = [0]; for (var i = 0; i < m[1].length - 1; i++) { c += m[1][i]; a.push(c * 12 / 53); } return { tonic: m[0], asc: a, desc: null }; }
  return null;
}

// ---------- raga: Hindustani thaats/ragas (aroha / avaroha) and the 72 Carnatic melakarta scales ----------
// swaras as semitones from Sa.  "raga:<Name>" = just intonation (5-limit cents below); "raga12:<Name>" = 12-tone equal.
var JI = [0, 112, 204, 316, 386, 498, 590, 702, 814, 884, 1018, 1088];
var RAGAS = {
  Bilawal:[[0,2,4,5,7,9,11]], Khamaj:[[0,2,4,5,7,9,11],[0,2,4,5,7,9,10]], Kafi:[[0,2,3,5,7,9,10]], Asavari:[[0,2,3,5,7,8,10]],
  Bhairavi:[[0,1,3,5,7,8,10]], Bhairav:[[0,1,4,5,7,8,11]], Kalyan_Yaman:[[0,2,4,6,7,9,11]], Marwa:[[0,1,4,6,7,9,11]],
  Purvi:[[0,1,4,6,7,8,11]], Todi:[[0,1,3,6,7,8,11]], Bhoopali:[[0,2,4,7,9]], Durga:[[0,2,5,7,9]], Malkauns:[[0,3,5,8,10]],
  Hindol:[[0,4,6,9,11]], Hamsadhwani:[[0,2,4,7,11]], Charukeshi:[[0,2,4,5,7,8,10]], Lalit:[[0,1,4,5,6,9,11]],
  Darbari_Kanada:[[0,2,3,5,7,8,10]], Bairagi:[[0,1,5,7,10]], Abhogi:[[0,2,3,5,9]], Chandrakauns:[[0,3,5,8,11]], Megh:[[0,2,5,7,10]],
  Shree:[[0,1,4,6,7,11]], Puriya_Dhanashri:[[0,1,4,6,7,9,11]], Ahir_Bhairav:[[0,1,4,5,7,9,10]], Jaunpuri:[[0,2,3,5,7,8,10]],
  Desh:[[0,2,5,7,11],[0,2,4,5,7,9,10]], Pahadi:[[0,2,4,7,9]], Bhimpalasi:[[0,3,5,7,10],[0,2,3,5,7,9,10]],
  Bageshri:[[0,3,5,9,10],[0,2,3,5,7,9,10]], Bihag:[[0,4,5,7,11],[0,4,5,6,7,9,11]], Kedar:[[0,5,7,11],[0,2,4,5,6,7,9,11]]
};
var MELA_NAMES = "Kanakangi Ratnangi Ganamurti Vanaspati Manavati Tanarupi Senavati Hanumatodi Dhenuka Natakapriya Kokilapriya Rupavati Gayakapriya Vakulabharanam Mayamalavagowla Chakravakam Suryakantam Hatakambari Jhankaradhvani Natabhairavi Keeravani Kharaharapriya Gourimanohari Varunapriya Mararanjani Charukesi Sarasangi Harikambhoji Dheerasankarabharanam Naganandini Yagapriya Ragavardhini Gangeyabhushani Vagadheeswari Shulini Chalanata Salagam Jalarnavam Jhalavarali Navaneetam Pavani Raghupriya Gavambodhi Bhavapriya Shubhapantuvarali Shadvidamargini Suvarnangi Divyamani Dhavalambari Namanarayani Kamavardhini Ramapriya Gamanashrama Viswambari Shamalangi Shanmukhapriya Simhendramadhyamam Hemavati Dharmavati Neetimati Kantamani Rishabhapriya Latangi Vachaspati Mechakalyani Chitrambari Sucharitra Jyotiswarupini Dhatuvardhini Nasikabhushani Kosalam Rasikapriya".split(" ");
(function () {
  var RG = [[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]], DN = [[8,9],[8,10],[8,11],[9,10],[9,11],[10,11]];
  for (var i = 0; i < 72; i++) {
    var rg = RG[Math.floor((i % 36) / 6)], dn = DN[i % 6];
    RAGAS["Mela" + (i < 9 ? "0" : "") + (i + 1) + "_" + MELA_NAMES[i]] = [[0, rg[0], rg[1], i < 36 ? 5 : 6, 7, dn[0], dn[1]]];
  }
})();
function ragaInfo(spec) {   // spec "raga:Name" / "raga12:Name" / "ragad:" / "raga12d:" -> semitone list
  var m = /^(raga12d|raga12|ragad|raga):(.*)$/.exec(spec); if (!m) return null;
  var r = RAGAS[m[2]]; if (!r) return null;
  var l = (m[1].slice(-1) == "d" && r[1]) ? r[1] : r[0];
  var ji = (m[1].indexOf("12") < 0);
  return { asc: r[0].map(function (x) { return ji ? JI[x] / 100 : x; }), pcs: l.map(function (x) { return ji ? JI[x] / 100 : x; }), hasDesc: !!r[1], ji: ji, desc: r[1] ? r[1].map(function (x) { return ji ? JI[x] / 100 : x; }) : null };
}

var O = { type:1, root:48, vel:90, dur:0.25, octaves:0, step:0, cell:"inter1", mode:"updown", scale:"major", scale2:"minor",
          degree:0, offset:7, pattern:[0,1,2,3], stride:1, count:0, stack:2, size:3, chord:"maj", chord2:"maj", role:0,
          row:"cycle:7", op:"all", index:0, intervals:[1,2,3,4], rhythms:[3,4], roles:[0], fold:48, prog:[0], delay:4, perm:4, n:0 };

// ---------- helpers ----------
function mod(a, n) { return ((a % n) + n) % n; }
function floorDiv(a, n) { return Math.floor(a / n); }
function ev(t, d, p, v) { return { t: t, d: d, p: (p instanceof Array) ? p : [p], v: v || 0 }; }
function asArr(x) { return (x instanceof Array) ? x : [x]; }
function foldP(p, lo, hi) { while (p > hi) p -= 12; while (p < lo) p += 12; return p; }
function cellOf(c) { return (c instanceof Array) ? c : (CELLS[c] || CELLS.inter1); }

// set classes: all n-note subsets of the chromatic scale up to transposition
var _sc = {};
function setClasses(n) {
  if (_sc[n]) return _sc[n];
  var out = [], m, bits, r, k;
  for (m = 1; m < 4096; m += 2) {
    bits = 0; for (k = 0; k < 12; k++) if (m & (1 << k)) bits++;
    if (bits != n) continue;
    var best = m;
    for (r = 1; r < 12; r++) if (m & (1 << r)) {
      var mm = 0; for (k = 0; k < 12; k++) if (m & (1 << k)) mm |= 1 << mod(k - r, 12);
      if (mm < best) best = mm;
    }
    if (best == m) { var pcs = []; for (k = 0; k < 12; k++) if (m & (1 << k)) pcs.push(k); out.push(pcs); }
  }
  _sc[n] = out; return out;
}
function nameOfSet(pcs) {
  var key = pcs.join(","), nm;
  for (nm in SCALES) { var s = SCALES[nm]; for (var r = 0; r < s.length; r++) { var rot = []; for (var i = 0; i < s.length; i++) rot.push(mod(s[(i + r) % s.length] - s[r], 12)); rot.sort(function (a, b) { return a - b; }); if (rot.join(",") == key) return nm; } }
  return "";
}
// scale spec: name, or "n:i" (i-th n-note set class). `degree` rotates the mode.
function scalePcs(spec, degree) {
  var pcs;
  if (typeof spec == 'string' && /^raga/.test(spec)) { var ri = ragaInfo(spec); pcs = ri ? ri.pcs.slice() : SCALES.major.slice(); }
  else if (typeof spec == 'string' && spec.indexOf('maq:') == 0) { var mi = maqamInfo(spec.substr(4)); pcs = mi ? mi.asc.slice() : SCALES.major.slice(); }
  else if (typeof spec == 'string' && spec.indexOf('maqd:') == 0) { var md = maqamInfo(spec.substr(5)); pcs = md ? (md.desc || md.asc).slice() : SCALES.major.slice(); }
  else if (spec instanceof Array) pcs = spec.slice();
  else if (/^\d+:\d+$/.test(String(spec))) { var a = String(spec).split(":"); pcs = setClasses(+a[0])[+a[1] % setClasses(+a[0]).length].slice(); }
  else pcs = (SCALES[spec] || SCALES.major).slice();
  var d = degree || 0; if (d) { var b = pcs[mod(d, pcs.length)]; var r = []; for (var i = 0; i < pcs.length; i++) r.push(mod(pcs[mod(i + d, pcs.length)] - b, 12)); pcs = r; }
  return pcs;
}
function degNote(pcs, root, k) { var n = pcs.length; return root + 12 * floorDiv(k, n) + pcs[mod(k, n)]; }
function chordPcs(name) { return (name instanceof Array) ? name : (CHORDS[name] || CHORDS.maj); }
function order(list, mode) {           // apply direction mode to a note list
  var up = list, down = list.slice(0, list.length - 1).reverse();
  if (mode == "up") return up;
  if (mode == "down") return list.slice().reverse();
  return up.concat(down);
}
function line(notes, t0, d, v, rest) {  // notes -> sequential events
  var out = [], t = t0; for (var i = 0; i < notes.length; i++) { out.push(ev(t, d, notes[i], v)); t += d; } return out;
}

// ---------- 1..12 equal-division progressions ----------
function gProgression(o) {
  var dv = DIV[o.type], oct = o.octaves || dv[0], parts = dv[1], step = o.step || (oct * 12 / parts), cell = cellOf(o.cell), up = [], i, j;
  for (i = 0; i < parts; i++) for (j = 0; j < cell.length; j++) up.push(o.root + i * step + cell[j]);
  up.push(o.root + parts * step);
  var notes;
  if (o.mode == "mirror") { notes = up.slice(); for (i = parts - 1; i >= 0; i--) for (j = cell.length - 1; j >= 0; j--) notes.push(o.root + i * step + cell[j]); }
  else notes = order(up, o.mode);
  if (o.fold) notes = notes.map(function (p) { return foldP(p, o.root - 6, o.root - 6 + o.fold); });
  return line(notes, 0, o.dur, 0);
}
// ---------- 13 / 15 scales (heptatonic, pentatonic; any set class) ----------
function patternLine(pcs, o, reps) {
  var out = [], t = 0, n = o.count || pcs.length * (o.octaves || 2), i, k, all = [];
  for (i = 0; i < n; i++) for (k = 0; k < o.pattern.length; k++) all.push(degNote(pcs, o.root, i * o.stride + o.pattern[k]));
  var top = degNote(pcs, o.root, n * o.stride); all.push(top);
  return line(order(all, o.mode), 0, o.dur, 0);
}
function gScale(o) { return patternLine(scalePcs(o.scale, o.degree), o); }
// ---------- 14 scale arpeggios ----------
function gArpeggio(o) {
  var pcs = scalePcs(o.scale, o.degree), all = [], n = o.count || pcs.length * (o.octaves || 1), i, k;
  for (i = 0; i < n; i++) for (k = 0; k < o.size; k++) all.push(degNote(pcs, o.root, i + k * o.stack));
  return line(order(all, o.mode), 0, o.dur, 0);
}
// ---------- 16 bitonal arpeggios ----------
function gBitonal(o) {
  var A = chordPcs(o.chord), B = chordPcs(o.chord2), out = [], t = 0, i, n = Math.max(A.length, B.length), oct = o.octaves || 1, r, k;
  var notesA = [], notesB = [];
  for (r = 0; r < oct; r++) for (k = 0; k < A.length; k++) notesA.push(o.root + 12 * r + A[k]);
  for (r = 0; r < oct; r++) for (k = 0; k < B.length; k++) notesB.push(o.root + o.offset + 12 * r + B[k]);
  if (o.mode == "block") return [ev(0, 1, notesA.concat(notesB), 0)];
  for (i = 0; i < Math.max(notesA.length, notesB.length); i++) {
    if (i < notesA.length) { out.push(ev(t, o.dur, notesA[i], 0)); t += o.dur; }
    if (i < notesB.length) { out.push(ev(t, o.dur, notesB[i], 1)); t += o.dur; }
  }
  return out;
}
// ---------- 17 twelve-tone rows ----------
function mkRow(spec) {
  if (spec instanceof Array) return spec.slice();
  var a = String(spec).split(":"), row = [], i;
  if (a[0] == "cycle") { var m = +a[1]; for (i = 0; i < 12; i++) row.push(mod(i * m, 12)); return row; }
  if (a[0] == "seed") { var s = +a[1] || 1; row = [0,1,2,3,4,5,6,7,8,9,10,11]; for (i = 11; i > 0; i--) { s = (s * 1103515245 + 12345) % 2147483648; var j = s % (i + 1), t = row[i]; row[i] = row[j]; row[j] = t; } return row; }
  return [0,1,2,3,4,5,6,7,8,9,10,11];
}
function rowForm(row, op) {
  var r = row.slice(), i;
  if (op == "I" || op == "RI") r = r.map(function (x) { return mod(2 * row[0] - x, 12); });
  if (op == "R" || op == "RI") r.reverse();
  return r;
}
function gTwelve(o) {
  var row = mkRow(o.row), ops = (o.op == "all") ? ["P","I","R","RI"] : [o.op], out = [], t = 0, k;
  for (var q = 0; q < ops.length; q++) { var f = rowForm(row, ops[q]); for (k = 0; k < 12; k++) { out.push(ev(t, o.dur, o.root + mod(f[k] - f[0], 12) * 1 + (f[k] < f[0] && false ? 12 : 0), 0)); t += o.dur; } }
  return out;
}
// ---------- 18 crossing intervals: one voice up a scale while another comes down ----------
function gCrossing(o) {
  var pcs = scalePcs(o.scale, o.degree), n = pcs.length * (o.octaves || 1), i, out = [], t = 0;
  for (i = 0; i <= n; i++) {
    var a = degNote(pcs, o.root, i), b = degNote(pcs, o.root, n - i);
    if (o.mode == "alt") { out.push(ev(t, o.dur, a, 0)); t += o.dur; out.push(ev(t, o.dur, b, 1)); t += o.dur; }
    else { out.push(ev(t, o.dur, a, 0)); out.push(ev(t, o.dur, b, 1)); t += o.dur; }
  }
  return out;
}
// ---------- 19 / 20 partitions of the 12 tones into exclusive chords ----------
function partitions(types, size, k) {
  var res = [];
  function rec(used, acc) {
    if (acc.length == k) { res.push(acc.slice()); return; }
    var first = 0; while (first < 12 && (used & (1 << first))) first++;
    if (first >= 12) return;
    for (var ti = 0; ti < types.length; ti++) for (var r = 0; r < size; r++) {     // first uncovered pc must be a chord member
      var base = mod(first - types[ti][r], 12), m = 0, ps = [], ok = true, j;
      for (j = 0; j < size; j++) { var pc = mod(base + types[ti][j], 12); if (used & (1 << pc)) { ok = false; break; } m |= 1 << pc; ps.push(pc); }
      if (ok) { acc.push(ps); rec(used | m, acc); acc.pop(); }
    }
  }
  rec(0, []); var seen = {}, uniq = [];
  res.forEach(function (p) { var key = p.map(function (c) { return c.slice().sort(function (a, b) { return a - b; }).join("-"); }).sort().join("|"); if (!seen[key]) { seen[key] = 1; uniq.push(p); } });
  return uniq;
}
function chordTypesList(names) { return names.map(function (n) { return chordPcs(n); }); }
function gPartition(o, size, k, names) {
  var P = partitions(chordTypesList(names), size, k), p = P[mod(o.index, P.length)] || [], out = [], t = 0, i, j;
  for (i = 0; i < p.length; i++) {
    var ps = p[i].map(function (pc) { return o.root + mod(pc - mod(o.root, 12), 12); });
    if (o.mode == "block") { out.push(ev(t, 1, ps, 0)); t += 1; }
    else { var seq = order(ps.concat([ps[0] + 12]), o.mode); for (j = 0; j < seq.length; j++) { out.push(ev(t, o.dur, seq[j], 0)); t += o.dur; } }
  }
  return out;
}
// ---------- 21 invertible dodecaphonic progressions: row, then its inversion continuing from last note ----------
function gInvertible(o) {
  var row = mkRow(o.row), out = [], t = 0, k, cur = o.root, i;
  var fw = [], iv = []; for (k = 1; k < 12; k++) { fw.push(mod(row[k] - row[k - 1], 12)); }
  var notes = [cur]; for (k = 0; k < 11; k++) { cur += (fw[k] > 6 ? fw[k] - 12 : fw[k]); notes.push(cur); }
  var inv = [cur]; for (k = 0; k < 11; k++) { cur -= (fw[k] > 6 ? fw[k] - 12 : fw[k]); inv.push(cur); }
  var all = notes.concat(inv.slice(1)); all = all.map(function (p) { return foldP(p, o.root - 12, o.root + o.fold - 12); });
  return line(all, 0, o.dur, 0);
}
// ---------- 22 intervallic series: growing / shrinking interval sizes ----------
function gIntervalSeries(o) {
  var mx = o.n || 6, seq = [], i, cur = o.root, notes = [o.root], dir = 1;
  for (i = 1; i <= mx; i++) seq.push(i); for (i = mx - 1; i >= 1; i--) seq.push(i);
  seq.forEach(function (s, idx) { var d = (o.mode == "alt") ? (idx % 2 ? -1 : 1) : 1; cur += d * s; notes.push(foldP(cur, o.root - 12, o.root + o.fold - 12)); });
  return line(notes, 0, o.dur, 0);
}
// ---------- 23 mirror interval progressions ----------
function gMirror(o) {
  var iv = o.intervals, notes = [o.root], cur = o.root, k;
  for (k = 0; k < iv.length; k++) { cur += iv[k]; notes.push(cur); }
  for (k = iv.length - 1; k >= 0; k--) { cur += (o.mode == "contrary" ? -iv[k] : iv[k]); notes.push(cur); }   // retrograde intervals (same direction) or mirror
  for (k = 0; k < iv.length; k++) { cur -= iv[k]; notes.push(cur); }
  return line(notes.map(function (p) { return foldP(p, o.root - 12, o.root + o.fold - 12); }), 0, o.dur, 0);
}
// ---------- 24 complementary scales ----------
function gComplement(o) {
  var A = scalePcs(o.scale, o.degree), B = [], k;
  for (k = 0; k < 12; k++) if (A.indexOf(k) < 0) B.push(k);
  var a = []; for (k = 0; k <= A.length; k++) a.push(degNote(A, o.root, k));
  var b = []; for (k = 0; k <= B.length; k++) b.push(degNote(B, o.root, k));
  if (o.mode == "layer") { var out = line(a, 0, o.dur * 2, 0), out2 = line(b, 0, o.dur * 2, 1); return out.concat(out2); }
  return line(a.concat(b), 0, o.dur, 0);
}
// ---------- 25 permutations of a small cell ----------
function permutations(n) {
  var res = [], a = []; for (var i = 0; i < n; i++) a.push(i);
  (function rec(p, rest) { if (!rest.length) { res.push(p); return; } for (var i = 0; i < rest.length; i++) rec(p.concat(rest[i]), rest.slice(0, i).concat(rest.slice(i + 1))); })([], a);
  return res;
}
function gPermutations(o) {
  var pcs = scalePcs(o.scale, o.degree), P = permutations(o.perm), out = [], t = 0, lo = o.index, hi = o.count ? o.index + o.count : P.length, i, k;
  for (i = lo; i < hi && i < P.length; i++) for (k = 0; k < P[i].length; k++) { out.push(ev(t, o.dur, degNote(pcs, o.root, P[i][k]), 0)); t += o.dur; }
  return out;
}
// ---------- 26 pandiatonic progressions: the same degree pattern on roots of a progression ----------
function gPandiatonic(o) {
  var pcs = scalePcs(o.scale, o.degree), out = [], t = 0, r, k;
  for (r = 0; r < o.prog.length; r++) {
    var notes = []; var n = o.count || pcs.length;
    for (var i = 0; i < n; i++) for (k = 0; k < o.pattern.length; k++) notes.push(degNote(pcs, o.root + o.prog[r], i * o.stride + o.pattern[k]));
    for (k = 0; k < notes.length; k++) { out.push(ev(t, o.dur, notes[k], 0)); t += o.dur; }
  }
  return out;
}
// ---------- 27 double notes: each scale note doubled at a fixed scale-degree (or semitone) interval ----------
function gDouble(o) {
  var pcs = scalePcs(o.scale, o.degree), n = pcs.length * (o.octaves || 1), out = [], t = 0, i;
  var seq = []; for (i = 0; i <= n; i++) seq.push(i); seq = order(seq, o.mode);
  for (i = 0; i < seq.length; i++) {
    var a = degNote(pcs, o.root, seq[i]), b = (o.size >= 20) ? a + (o.size - 20) : degNote(pcs, o.root, seq[i] + (o.size - 1));
    out.push(ev(t, o.dur, [a, b], 0)); t += o.dur;
  }
  return out;
}
// ---------- 28 plural scales: several scales at once, each in its own voice ----------
function gPlural(o) {
  var specs = [o.scale, o.scale2], out = [], v;
  for (v = 0; v < specs.length; v++) { var pcs = scalePcs(specs[v], o.degree), n = pcs.length * (o.octaves || 1), notes = [], i; for (i = 0; i <= n; i++) notes.push(degNote(pcs, o.root + (v ? o.offset : 0), i)); out = out.concat(line(order(notes, o.mode), 0, o.dur, v)); }
  return out;
}
// ---------- 29 polytonal scales: same scale in two keys (second key `offset` semitones away) ----------
function gPolytonal(o) { var o2 = copy(o); o2.scale2 = o.scale; return gPlural(o2); }
// ---------- 30 polyrhythmic: voices share one scale but subdivide a bar differently ----------
function gPolyrhythm(o, keys) {
  var pcs = scalePcs(o.scale, o.degree), out = [], bars = o.octaves || 2, v;
  for (v = 0; v < o.rhythms.length; v++) {
    var sub = o.rhythms[v], d = 1 / sub, i, total = bars * sub * (keys ? 1 : 1);
    for (i = 0; i < total * 2; i++) out.push(ev(i * d, d * 0.9, degNote(scalePcs(keys && v ? o.scale2 : o.scale, o.degree), o.root + (keys && v ? o.offset : 0), i), v));
  }
  return out;
}
// ---------- 32 palindromic canons ----------
function gCanon(o) {
  var pcs = scalePcs(o.scale, o.degree), notes = [], i, k, n = o.count || pcs.length;
  for (i = 0; i < n; i++) for (k = 0; k < o.pattern.length; k++) notes.push(degNote(pcs, o.root, i * o.stride + o.pattern[k]));
  var a = line(notes, 0, o.dur, 0), retro = notes.slice().reverse();
  var b = line(retro, o.delay * o.dur, o.dur, 1);
  if (o.mode == "palindrome") return line(notes.concat(retro.slice(1)), 0, o.dur, 0);
  return a.concat(b);
}
// ---------- 33 autochordal harmonization: melody on scale degrees, chord stacked from the same scale ----------
function gAutochord(o) {
  var pcs = scalePcs(o.scale, o.degree), out = [], t = 0, i, k, n = o.count || pcs.length + 1;
  for (i = 0; i < n; i++) {
    var ch = []; for (k = 0; k < o.size; k++) ch.push(degNote(pcs, o.root - 12, i + k * o.stack));
    out.push(ev(t, 1, degNote(pcs, o.root + 12, i), 0)); out.push(ev(t, 1, ch, 1)); t += 1;
  }
  return out;
}
// ---------- 34 harmonization in major triads / seventh chords; melody note plays role `roles[i]` (0 root,1 third,2 fifth,3 seventh) ----------
function gHarmonize(o) {
  var pcs = scalePcs(o.scale, o.degree), out = [], t = 0, i, n = o.count || pcs.length + 1, ct = chordPcs(o.chord);
  for (i = 0; i < n; i++) {
    var m = degNote(pcs, o.root + 12, i), role = o.roles[i % o.roles.length] % ct.length, base = m - ct[role], ch = ct.map(function (x) { return base - 12 + x; });
    out.push(ev(t, 1, m, 0)); out.push(ev(t, 1, ch, 1)); t += 1;
  }
  return out;
}
// ---------- 35 chord synopsis: every chord type on the root, arpeggiated then block ----------
function gSynopsis(o) {
  var out = [], t = 0, nm, names = []; for (nm in CHORDS) names.push(nm);
  var start = o.index || 0, end = o.count ? start + o.count : names.length;
  for (var i = start; i < end && i < names.length; i++) {
    var ps = CHORDS[names[i]].map(function (x) { return o.root + x; });
    for (var k = 0; k < ps.length; k++) { out.push(ev(t, o.dur, ps[k], 0)); t += o.dur; }
    out.push(ev(t, 1, ps, 1)); t += 1.25;
  }
  return out;
}
function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }

function generate(opts) {
  var o = copy(O); for (var k in opts) o[k] = opts[k];
  if (typeof o.scale == 'string' && o.scale.indexOf('maq:') == 0) {
    var mi = maqamInfo(o.scale.substr(4));
    if (mi && !o.noTonic) o.root += mi.tonic;
    o.noTonic = true;
    if (mi && mi.desc && o.mode == 'updown' && [13, 14, 27].indexOf(o.type) >= 0) {
      var a = copy(o); a.mode = 'up'; var b = copy(o); b.mode = 'down'; b.scale = 'maqd:' + o.scale.substr(4);
      var ea = _dispatch(a), eb = _dispatch(b), end = 0, i;
      for (i = 0; i < ea.length; i++) end = Math.max(end, ea[i].t + ea[i].d);
      for (i = 1; i < eb.length; i++) { eb[i].t += end - eb[0].d * 0; } if (eb.length) eb[0].t += end;
      return ea.concat(eb);
    }
  }
  if (typeof o.scale == 'string' && /^raga/.test(o.scale)) {
    var ri = ragaInfo(o.scale);
    if (ri && ri.hasDesc && o.mode == 'updown' && [13, 14, 27].indexOf(o.type) >= 0) {
      var pre = o.scale.split(':')[0], a2 = copy(o); a2.mode = 'up'; var b2 = copy(o); b2.mode = 'down'; b2.scale = pre + 'd:' + o.scale.split(':')[1];
      var ea2 = _dispatch(a2), eb2 = _dispatch(b2), end2 = 0, j;
      for (j = 0; j < ea2.length; j++) end2 = Math.max(end2, ea2[j].t + ea2[j].d);
      for (j = 0; j < eb2.length; j++) eb2[j].t += end2;
      return ea2.concat(eb2);
    }
  }
  return _dispatch(o);
}
function _dispatch(o) {
  var ty = o.type;
  if (ty >= 1 && ty <= 12) return gProgression(o);
  switch (ty) {
    case 13: return gScale(o);
    case 14: return gArpeggio(o);
    case 15: if (o.scale == "major") o.scale = "pentmajor"; return gScale(o);
    case 16: return gBitonal(o);
    case 17: return gTwelve(o);
    case 18: return gCrossing(o);
    case 19: return gPartition(o, 3, 4, ["maj", "min", "dim", "aug"]);
    case 20: return gPartition(o, 4, 3, ["dim7", "dom7", "min7", "maj7", "m7b5", "minmaj7", "aug7", "maj6"]);
    case 21: return gInvertible(o);
    case 22: return gIntervalSeries(o);
    case 23: return gMirror(o);
    case 24: return gComplement(o);
    case 25: return gPermutations(o);
    case 26: return gPandiatonic(o);
    case 27: return gDouble(o);
    case 28: return gPlural(o);
    case 29: return gPolytonal(o);
    case 30: return gPolyrhythm(o, false);
    case 31: return gPolyrhythm(o, true);
    case 32: return gCanon(o);
    case 33: return gAutochord(o);
    case 34: return gHarmonize(o);
    case 35: return gSynopsis(o);
  }
  return [];
}

// ======================== slon_gen_V2a.js (composition layer) ========================
var C = { length: 1, gate: 0.9, bars: 4, cells: 8, cellsize: 0, pause: 20, pauselen: 1, regular: 100, density: 100, variation: "none", vstep: 2,
          lo: 48, hi: 84, vel: 90, accent: 15, human: 6, seed: 1, bt: 4, spb: 4, bpm: 120, auto: 0, send: 1,
          fullrandom: 0, randtype: 0, addbars: 2, addat: 0, params: 1, simple: 1, secbars: 4 };
C.regular = 85;
var C_KEYS = ["length","gate","bars","cells","cellsize","pause","pauselen","regular","density","variation","vstep","lo","hi","vel","accent","human","seed","bt","spb","bpm","auto","send","fullrandom","randtype","addbars","addat","params","simple","secbars"];
var _src = {};                       // engine options (type, root, scale, mode, ...)
var _last = null;                    // last result {notes, bars, bt, spb, summary}

// ---------- full random + add ----------
var SCALE_NAMES = [], CELL_NAMES = [], _k1, _k2;
for (_k1 in SCALES) SCALE_NAMES.push(_k1);
for (_k2 in CELLS) CELL_NAMES.push(_k2);
var MODE_NAMES = ["updown", "up", "down", "mirror", "alt", "same", "block", "palindrome", "layer", "contrary"];
var VAR_NAMES = ["none", "transpose", "invert", "retro", "random"];
var _cursor = 0;                                   // bars of material generated so far (where 'add' goes by default)
function rInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function rPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
// which material fields each pattern type really reads -> the patch hides the others (script hide/show)
var MAT_KEYS = ["root", "scale", "degree", "mode", "cell", "octaves", "stride"];
function matUses(t) {
	if (t >= 1 && t <= 12) return ["root", "cell", "octaves", "mode"];
	if (t == 13 || t == 15) return ["root", "scale", "degree", "octaves", "stride", "mode"];
	if (t == 14 || t == 18 || t == 27 || t == 28 || t == 29) return ["root", "scale", "degree", "octaves", "mode"];
	if (t == 16) return ["root", "octaves", "mode"];
	if (t == 17 || t == 21 || t == 35) return ["root"];
	if (t == 19 || t == 20 || t == 22 || t == 23) return ["root", "mode"];
	if (t == 24) return ["root", "scale", "degree", "mode"];
	if (t == 25 || t == 33 || t == 34) return ["root", "scale", "degree"];
	if (t == 26) return ["root", "scale", "degree", "stride"];
	if (t == 30 || t == 31) return ["root", "scale", "degree", "octaves"];
	if (t == 32) return ["root", "scale", "degree", "stride", "mode"];
	return MAT_KEYS;
}
function pushUse() {
	if (typeof outlet !== "function") return;
	var u = matUses(+(_src.type || 1)), i;
	for (i = 0; i < MAT_KEYS.length; i++) {
		var on = u.indexOf(MAT_KEYS[i]) >= 0 ? "show" : "hide";
		outlet(1, "script", on, "g_" + MAT_KEYS[i] + "_l");
		outlet(1, "script", on, "g_" + MAT_KEYS[i] + "_w");
	}
}
function uiSet(key, v) {}       // tells the patch to show the value (silent 'set')
function setC(key, v, idx) { C[key] = v; uiSet(key, (idx === undefined) ? v : idx); }
function setS(key, v, idx) { _src[key] = v; uiSet(key, (idx === undefined) ? v : idx); }
function randomizeAll() {
	if (C.simple) {                                                  // the 5 entries only: type, root, scale, bars, rests
		if (C.randtype) { var t0 = rInt(1, 35); _src.type = t0; uiSet("type", t0 - 1); pushUse(); }
		setS("root", rInt(36, 60)); var sc0 = rPick(SCALE_NAMES); setS("scale", sc0, SCALE_NAMES.indexOf(sc0));
		setC("secbars", rInt(2, 8)); setC("regular", rInt(40, 100)); setC("seed", rInt(1, 99999));
		return;
	}
	if (C.randtype) { var t = rInt(1, 35); _src.type = t; uiSet("type", t - 1); pushUse(); }
	setS("root", rInt(36, 60));
	var sc = rPick(SCALE_NAMES); setS("scale", sc, SCALE_NAMES.indexOf(sc));
	var md = rPick(MODE_NAMES); setS("mode", md, MODE_NAMES.indexOf(md));
	setS("degree", rInt(0, Math.min(11, SCALES[sc].length - 1)));
	var ce = rPick(CELL_NAMES); setS("cell", ce, CELL_NAMES.indexOf(ce));
	setS("octaves", rInt(1, 3)); setS("stride", rInt(1, 3));
	setC("cells", rInt(3, 16)); setC("cellsize", rPick([0, 0, 3, 4, 5, 6, 8]));
	setC("length", rPick([0.5, 1, 1, 1, 2])); setC("gate", rInt(6, 10) / 10);
	setC("pause", rInt(0, 45)); setC("pauselen", rPick([1, 1, 2, 3]));
	setC("regular", rInt(35, 100)); setC("density", rInt(65, 100));
	var va = rPick(VAR_NAMES); setC("variation", va, VAR_NAMES.indexOf(va));
	setC("vstep", rInt(1, 5) * (Math.random() < 0.5 ? -1 : 1));
	var lo = rInt(36, 52); setC("lo", lo); setC("hi", Math.min(108, lo + rInt(24, 36)));
	setC("vel", rInt(72, 108)); setC("accent", rInt(0, 28)); setC("human", rInt(0, 14));
	setC("seed", rInt(1, 99999));
}
function makeRng(seed) {             // Park-Miller: no dependence on engine details, repeatable
	var s = (Math.abs(Math.floor(seed)) % 2147483646) + 1, i;
	var f = function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
	for (i = 0; i < 5; i++) f();
	return f;
}
function snapTo(x, q) { return Math.round(x / q) * q; }
function clampV(v, a, b) { return Math.max(a, Math.min(b, v)); }
function foldRange(p, lo, hi) {
	if (hi < lo) { var t = lo; lo = hi; hi = t; }
	var n = 0;
	while (p > hi && n++ < 40) p -= 12;
	while (p < lo && n++ < 80) p += 12;
	return clampV(p, lo, hi);
}
// engine events -> items (one item per onset, pitches sorted)
function groupItems(events) {
	var ev = events.slice().sort(function (a, b) { return a.t - b.t; }), items = [], i, last = null;
	for (i = 0; i < ev.length; i++) {
		if (last !== null && Math.abs(ev[i].t - last.t) < 1e-6) { for (var k = 0; k < ev[i].p.length; k++) if (last.p.indexOf(ev[i].p[k]) < 0) last.p.push(ev[i].p[k]); }
		else { last = { t: ev[i].t, p: ev[i].p.slice() }; items.push(last); }
	}
	for (i = 0; i < items.length; i++) items[i].p.sort(function (a, b) { return a - b; });
	return items;
}
function sliceCell(items, k, size) {          // consecutive slice, wrapping round the source
	var out = [], j;
	for (j = 0; j < size; j++) out.push(items[(k * size + j) % items.length].p.slice());
	return out;
}
function varyCell(cell, k, rnd, c) {           // cell = list of pitch arrays
	var mode = c.variation, pivot = cell[0][0], vs = c.vstep, r;
	if (mode === "random") { r = rnd(); mode = (k === 0 || r < 0.25) ? "none" : (r < 0.5 ? "invert" : (r < 0.75 ? "retro" : "transpose")); if (mode === "transpose") vs = (rnd() < 0.5 ? -1 : 1) * c.vstep * (1 + Math.floor(rnd() * 3)); }
	var out = cell.map(function (ps) { return ps.slice(); }), i, j;
	if (mode === "transpose") { var sh = (c.variation === "random") ? vs : k * vs; for (i = 0; i < out.length; i++) for (j = 0; j < out[i].length; j++) out[i][j] += sh; }
	else if (mode === "invert" && (k % 2 === 1 || c.variation === "random")) { for (i = 0; i < out.length; i++) for (j = 0; j < out[i].length; j++) out[i][j] = 2 * pivot - out[i][j]; }
	else if (mode === "retro" && (k % 2 === 1 || c.variation === "random")) out.reverse();
	return out;
}
function compose(srcOpts, cc) {
	var c = {}, key;
	for (key in C) c[key] = C[key];
	for (key in cc) c[key] = cc[key];
	var rnd = makeRng(c.seed);
	var bars = Math.max(1, Math.round((c.simple && cc.bars === undefined) ? c.secbars : c.bars)), bt = Math.max(1, Math.round(c.bt)), spb = Math.max(1, Math.round(c.spb));
	var total = bars * bt * spb, R = clampV(c.regular, 0, 100) / 100, irr = 1 - R;
	var items = groupItems(generate(srcOpts));
	if (!items.length) return { notes: [], bars: bars, bt: bt, spb: spb, summary: "the engine returned no notes for this setting" };
	var n = Math.max(1, Math.round(c.cells));
	if (c.simple) n = 1;                                              // simple mode: no cell unit, the whole pattern is one line that repeats
	var size = c.simple ? items.length : c.cellsize > 0 ? Math.round(c.cellsize) : clampV(Math.round(items.length / n), 1, 12);
	var len = Math.max(0.25, c.length), gate = clampV(c.gate, 0.1, 1);
	var k, i, j, cells = [], rel = [], dur = [];
	for (k = 0; k < n; k++) {
		var cell = varyCell(sliceCell(items, k, size), k, rnd, c), t = 0, evs = [];
		for (i = 0; i < cell.length; i++) {
			var f = 1 + irr * (rnd() * 2 - 0.8);                              // note length factor 0.2 .. 2.2 when irregular
			var sp = Math.max(0.25, snapTo(len * f, 0.25));
			evs.push({ t: t, d: Math.max(0.2, sp * gate), p: cell[i], keep: rnd() * 100 < c.density });
			t += sp;
			if (rnd() * 100 < (c.simple ? (100 - c.regular) * 0.5 : c.pause)) t += Math.max(0.25, snapTo(c.pauselen * (1 + irr * (rnd() - 0.5)), 0.25));
		}
		cells.push(cell); rel.push(evs); dur.push(t);
	}
	if (c.simple) {
		var r0 = rel[0], d0 = Math.max(0.25, dur[0]), reps = Math.max(1, Math.ceil(total / d0));
		rel = []; dur = []; for (k = 0; k < reps; k++) { rel.push(r0); dur.push(d0); }
		n = reps;
	}
	var notes = [], prevEnd = 0, lo = c.lo, hi = c.hi;
	for (k = 0; k < n; k++) {
		var ideal = c.simple ? k * dur[0] : k * total / n, jit = c.simple ? 0 : irr * (total / n) * (rnd() - 0.5);
		var s0 = Math.max(Math.round(ideal + jit), Math.ceil(prevEnd), 0);
		prevEnd = s0 + dur[k];
		for (i = 0; i < rel[k].length; i++) {
			var e = rel[k][i], st = s0 + e.t;
			if (st >= total || !e.keep) continue;
			var isBar = (Math.abs(st % (bt * spb)) < 1e-6), isBeat = (Math.abs(st % spb) < 1e-6);
			for (j = 0; j < e.p.length; j++) {
				var v = c.vel + (isBar ? c.accent * 1.5 : (isBeat ? c.accent : 0)) + (rnd() * 2 - 1) * c.human;
				notes.push({ start: Math.round(st * 1000) / 1000, dur: Math.round(Math.min(e.d, total - st) * 1000) / 1000, pitch: Math.round(foldRange(e.p[j], lo, hi) * 100) / 100, vel: clampV(Math.round(v), 1, 127) });
			}
		}
	}
	notes.sort(function (a, b) { return a.start - b.start || a.pitch - b.pitch; });
	var summary = notes.length + " notes | " + bars + " bars x " + bt + " beats x " + spb + " steps | " + (c.simple ? "" : n + " cells x " + size + " | ") + (TYPES[srcOpts.type] || "?") + " | seed " + c.seed;
	return { notes: notes, bars: bars, bt: bt, spb: spb, cells: n, cellsize: size, summary: summary };
}

var MOTIFS = [[0, 1, 2, 3], [0, 2, 4, 7], [0, 1, 0, 2], [0, 2, 1, 3], [0, 4, 2, 6], [0, 2, 1, 3, 2, 4], [0, 1], [0]];

return { TYPES: TYPES, SCALES: SCALES, CHORDS: CHORDS, CELLS: CELLS, AR: AR, TR: TR, RAGAS: RAGAS, MOTIFS: MOTIFS, C: C, O: O, MODE_NAMES: MODE_NAMES, VAR_NAMES: VAR_NAMES, matUses: matUses,
  generate: generate, compose: compose };
})();

// ======================== TMN side ========================
const TMN_GEN_DEF = { type: 13, root: 60, scale: 'major', mode: 'updown', cell: 'inter1', octaves: 0, degree: 0, stride: 1,
  bars: 4, regular: 85, density: 100, pause: 20, length: 2, variation: 'none', simple: 1, cells: 8, seed: 1, target: 'repartir', auto: true, randtype: false };
const TMN_GEN_FR = { updown: 'monte-descend', up: 'montant', down: 'descendant', mirror: 'miroir', alt: 'alterné', same: 'identique', block: 'en bloc', palindrome: 'palindrome', layer: 'superposé', contrary: 'contraire',
  none: 'aucune', transpose: 'transposée', invert: 'renversée', retro: 'rétrograde', random: 'au hasard' };
const TMN_ALLOWED = [4, 3, 2, 1.5, 1, .75, .5, .375, .25, .125];
/** A MIDI pitch (cents allowed) spelled in the key: { s (diatonic step), a (alteration), q (quarter tone) }. */
function tmnSpell(m, key) {
  const fr = m - Math.floor(m);
  if (Math.abs(fr - .5) < .2) {   // a quarter tone: ¼ above the lower note or ¼ below the upper one, whichever spells simpler (mi ¼♭ rather than ré♯ +¼)
    const A = tmnSpell1(Math.floor(m), key), B = tmnSpell1(Math.ceil(m), key);
    const n = (Math.abs(B.a) < Math.abs(A.a) || (Math.abs(B.a) === Math.abs(A.a) && key <= 0)) ? Object.assign(B, { q: -1 }) : Object.assign(A, { q: 1 });
    delete n.score; return n;
  }
  const n = tmnSpell1(Math.round(m), key); delete n.score; return n;
}
function tmnSpell1(base, key) {
  const pc = ((base % 12) + 12) % 12, sgn = key < 0 ? -1 : 1;
  let best = null;
  for (let L = 0; L < 7; L++) {
    let a = pc - TMN_SEMI[L]; if (a > 6) a -= 12; if (a < -6) a += 12; if (a < -2 || a > 2) continue;
    const score = (a === tmnKeyAlter(key, L) ? 0 : 10) + Math.abs(a) * 3 + (a && Math.sign(a) !== sgn ? 1 : 0);
    if (!best || score < best.score) best = { L, a, score };
  }
  const o = Math.round((base - best.a - TMN_SEMI[best.L]) / 12) - 1;
  return { s: o * 7 + best.L, a: best.a, score: best.score };
}
/** Greedy cut of a length (quarter notes) into durations a TMN can write. */
function tmnChop(x) { const out = []; let r = Math.round(x * 8) / 8; let n = 0; while (r > 1e-6 && n++ < 64) { const d = TMN_ALLOWED.find(v => v <= r + 1e-6) || .125; out.push(d); r -= d; } return out; }
/** Notes of the composer ({ start, dur, pitch } in steps) → TMN events of one staff. */
function tmnEventsFrom(notes, spb, total, key) {
  const q = 1 / spb, by = new Map();
  for (const n of notes) { const k = Math.round(n.start * 1000); if (!by.has(k)) by.set(k, []); by.get(k).push(n); }
  const starts = [...by.keys()].sort((a, b) => a - b).map(k => k / 1000), ev = [];
  let t = 0;
  const rests = len => tmnChop(len).forEach(d => ev.push({ d, rest: true, n: [] }));
  starts.forEach((st, i) => {
    if (st > t + 1e-6) rests((st - t) * q);
    const grp = by.get(Math.round(st * 1000)), next = i + 1 < starts.length ? starts[i + 1] : total;
    const gap = Math.max(1, next - st), len = Math.min(gap, Math.max(1, Math.ceil(Math.max(...grp.map(n => n.dur)) - 1e-6)));
    const parts = tmnChop(len * q), seen = new Set(), ns = [];
    for (const n of grp) { const sp = tmnSpell(n.pitch, key), k = sp.s + ':' + sp.a + ':' + (sp.q || 0); if (!seen.has(k)) { seen.add(k); ns.push(sp); } }
    ns.sort((p, r) => p.s - r.s);
    ev.push({ d: parts[0], n: ns });
    if (parts.length > 1 || gap > len) rests(gap * q - parts[0]);
    t = next;
  });
  if (total > t + 1e-6) rests((total - t) * q);
  return ev;
}
function tmnGenOf(T) { return T.gen || (T.gen = Object.assign({}, TMN_GEN_DEF)); }
/** Runs the generator with the settings of the TMN and writes the result: active staff (replace / add) or every staff by register. */
function tmnGenerate(u, opts) {
  const T = tmnNorm(u.tmn), G = tmnGenOf(T), spb = 4, bt = Math.max(1, Math.round(tmnMeas(T)));
  const P = T.parts[Math.min(TMNE.part || 0, T.parts.length - 1)], C = TMN_CLEFS[P.clef] || TMN_CLEFS.G2;
  const centre = Pp => { const c = TMN_CLEFS[Pp.clef] || TMN_CLEFS.G2, s = c.b + 4; return 12 * (Math.floor(s / 7) + 1) + TMN_SEMI[((s % 7) + 7) % 7]; };
  const all = G.target === 'repartir' && T.parts.length > 1;
  const lo = all ? Math.min(...T.parts.map(centre)) - 14 : centre(P) - 12, hi = all ? Math.max(...T.parts.map(centre)) + 14 : centre(P) + 12;
  const src = { type: +G.type, root: +G.root, scale: G.scale, mode: G.mode, cell: G.cell, octaves: +G.octaves, degree: +G.degree, stride: +G.stride || 1 };
  const cc = { bars: +G.bars, secbars: +G.bars, simple: G.simple ? 1 : 0, cells: +G.cells, regular: +G.regular, density: +G.density, pause: +G.pause, length: +G.length, variation: G.variation, seed: +G.seed, bt, spb, lo, hi, vel: T.vel || 90 };
  const R = SLON.compose(src, cc);
  if (!R.notes.length) { flashTmn('Le générateur n\'a rien donné pour ces réglages'); return R; }
  const total = R.bars * bt * spb;
  if (all) {
    const cs = T.parts.map(centre), buckets = T.parts.map(() => []);
    for (const n of R.notes) { let k = 0; cs.forEach((c, i) => { if (Math.abs(n.pitch - c) < Math.abs(n.pitch - cs[k])) k = i; }); buckets[k].push(n); }
    T.parts.forEach((Pp, i) => { Pp.ev = tmnEventsFrom(buckets[i], spb, total, T.key); });
    T.bars = R.bars;
  } else if (G.target === 'ajouter') {
    const cur = P.ev.reduce((s, e) => s + e.d, 0), M = tmnMeas(T), pad = Math.ceil(cur / M - 1e-6) * M - cur;
    if (pad > 1e-6) tmnChop(pad).forEach(d => P.ev.push({ d, rest: true, n: [] }));
    P.ev.push(...tmnEventsFrom(R.notes, spb, total, T.key));
    T.bars = T.bars ? Math.ceil(P.ev.reduce((s, e) => s + e.d, 0) / M - 1e-6) : 0;
  } else { P.ev = tmnEventsFrom(R.notes, spb, total, T.key); T.bars = R.bars; }
  T.genInfo = R.summary;
  TMNP.delete(u.id);
  return R;
}
function tmnGenRandom(G) {
  const rI = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), rP = A => A[Math.floor(Math.random() * A.length)];
  if (G.randtype) G.type = rI(1, 35);
  G.root = rI(48, 67); G.scale = rP(Object.keys(SLON.SCALES)); G.mode = rP(SLON.MODE_NAMES.slice(0, 5)); G.degree = rI(0, Math.min(6, SLON.SCALES[G.scale].length - 1));
  G.cell = rP(Object.keys(SLON.CELLS)); G.octaves = rI(1, 2); G.stride = rI(1, 3); G.cells = rI(3, 12); G.length = rP([1, 2, 2, 2, 4]);
  G.pause = rI(0, 40); G.regular = rI(40, 100); G.density = rI(65, 100); G.variation = rP(SLON.VAR_NAMES); G.seed = rI(1, 99999); G.simple = Math.random() < .4 ? 1 : 0;
}
/** The « Générer » band of the TMN editor (added under « Notes animées »). */
function tmnGenBand(el) {
  const nn = m => 'C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')[m % 12] + (Math.floor(m / 12) - 1);
  const sc = '<optgroup label="Gammes">' + Object.keys(SLON.SCALES).map(k => `<option value="${k}">${k}</option>`).join('') + '</optgroup>' +
    '<optgroup label="Ensembles (classes de hauteurs)"><option value="7:0">7 notes · classe 0</option><option value="7:20">7 notes · classe 20</option><option value="6:10">6 notes · classe 10</option><option value="5:12">5 notes · classe 12</option></optgroup>' +
    '<optgroup label="Maqam arabes (¼ de ton)">' + Object.keys(SLON.AR).map(k => `<option value="maq:${k}">${k}</option>`).join('') + '</optgroup>' +
    '<optgroup label="Makam turcs">' + Object.keys(SLON.TR).map(k => `<option value="maq:${k}">${k}</option>`).join('') + '</optgroup>' +
    '<optgroup label="Ragas (12 tons égaux)">' + Object.keys(SLON.RAGAS).filter(k => !/^Mela/.test(k)).map(k => `<option value="raga12:${k}">${k}</option>`).join('') + '</optgroup>' +
    '<optgroup label="Ragas (intonation juste)">' + Object.keys(SLON.RAGAS).filter(k => !/^Mela/.test(k)).map(k => `<option value="raga:${k}">${k}</option>`).join('') + '</optgroup>' +
    '<optgroup label="Melakarta (72)">' + Object.keys(SLON.RAGAS).filter(k => /^Mela/.test(k)).map(k => `<option value="raga12:${k}">${k.replace('_', ' · ')}</option>`).join('') + '</optgroup>';
  const opt = (A, fr) => A.map(k => `<option value="${k}">${fr ? (TMN_GEN_FR[k] || k) : k}</option>`).join('');
  const b = document.createElement('div'); b.className = 'tm-pal tm-cont tm-gen';
  b.innerHTML = `<span class="tm-lab" title="Générateur Slonimsky (résidence « Le rêve de l'automate », LAN) : moteur slon_gen + composition V2a">Générer</span>
    <select data-g="type" title="Type de motif (les 35 rubriques du Thesaurus de Slonimsky)">${SLON.TYPES.map((t, i) => i ? `<option value="${i}">${i} · ${t}</option>` : '').join('')}</select>
    <label data-gk="root">fond. <select data-g="root">${Array.from({ length: 49 }, (_, i) => 36 + i).map(m => `<option value="${m}">${nn(m)}</option>`).join('')}</select></label>
    <label data-gk="scale">gamme <select data-g="scale">${sc}</select></label>
    <label data-gk="degree">degré <input type="range" data-g="degree" min="0" max="11" step="1"></label>
    <label data-gk="mode">sens <select data-g="mode">${opt(SLON.MODE_NAMES, 1)}</select></label>
    <label data-gk="cell">cellule <select data-g="cell">${opt(Object.keys(SLON.CELLS))}</select></label>
    <label data-gk="octaves">oct. <input type="range" data-g="octaves" min="0" max="4" step="1"></label>
    <label data-gk="stride">pas <input type="range" data-g="stride" min="1" max="4" step="1"></label>
    <span class="tm-sep"></span>
    <label>mesures <input type="range" data-g="bars" min="1" max="32" step="1"></label>
    <label title="Valeur de base des notes">valeur <select data-g="length"><option value="1">double</option><option value="2">croche</option><option value="4">noire</option><option value="8">blanche</option></select></label>
    <label title="Régularité (100 = grille stricte ; moins = départs, durées et silences irréguliers)">régularité <input type="range" data-g="regular" min="0" max="100" step="1"></label>
    <label title="Pourcentage des notes du motif gardées">densité <input type="range" data-g="density" min="10" max="100" step="1"></label>
    <label title="Pourcentage de notes suivies d'un silence (mode cellules)">silences <input type="range" data-g="pause" min="0" max="60" step="1"></label>
    <label title="Ligne : le motif entier se répète ; cellules : il est découpé en cellules réparties sur les mesures"><select data-g="simple"><option value="1">ligne</option><option value="0">cellules</option></select></label>
    <label class="tm-gcells">× <input type="range" data-g="cells" min="1" max="24" step="1"></label>
    <label>variation <select data-g="variation">${opt(SLON.VAR_NAMES, 1)}</select></label>
    <label title="Même réglages + même graine = même résultat">graine <input type="range" data-g="seed" min="1" max="99999" step="1"></label><button class="toggle-btn" data-ga="seed" title="Nouvelle graine">🎲</button>
    <label title="Où écrire le résultat"><select data-g="target"><option value="repartir">toutes les portées (par registre)</option><option value="remplacer">remplacer la portée active</option><option value="ajouter">ajouter à la portée active</option></select></label>
    <button class="toggle-btn tm-gbtn" data-ga="gen" title="Générer avec ces réglages">Générer</button>
    <button class="toggle-btn" data-ga="rand" title="Tout au hasard, puis générer">Tout au hasard</button>
    <label title="Le type aussi, pour « Tout au hasard »"><input type="checkbox" data-g="randtype"> type</label>
    <label title="Regénérer à chaque changement de réglage"><input type="checkbox" data-g="auto"> auto</label>
    <span class="tm-ginfo"></span>`;
  const anim = el.querySelector('.tm-anim'); (anim || el.querySelector('.tm-staff')).insertAdjacentElement(anim ? 'afterend' : 'beforebegin', b);
  const run = () => { const u = TMNE.item; if (!u) return; tmnPush(); tmnGenerate(u); TMNE.sel = Math.max(0, tmnP().ev.length - 1); tmnChanged(); tmnGenSync(); };
  b.addEventListener('change', e => {
    const k = e.target.dataset.g; if (!k || !TMNE.item) return; const G = tmnGenOf(tmnT());
    G[k] = e.target.type === 'checkbox' ? e.target.checked : (['scale', 'mode', 'cell', 'variation', 'target'].includes(k) ? e.target.value : +e.target.value);
    tmnGenSync(); if (G.auto && !['target', 'auto', 'randtype'].includes(k)) run();
  });
  b.addEventListener('click', e => {
    const a = e.target.closest('[data-ga]'); if (!a || !TMNE.item) return; const G = tmnGenOf(tmnT());
    if (a.dataset.ga === 'seed') { G.seed = 1 + Math.floor(Math.random() * 99998); tmnGenSync(); if (G.auto) run(); }
    else if (a.dataset.ga === 'rand') { tmnGenRandom(G); tmnGenSync(); run(); }
    else run();
  });
}
function tmnGenSync() {
  const b = TMNE.el && TMNE.el.querySelector('.tm-gen'); if (!b || !TMNE.item) return;
  const G = tmnGenOf(tmnT());
  b.querySelectorAll('[data-g]').forEach(x => { const v = G[x.dataset.g]; if (x.type === 'checkbox') x.checked = !!v; else x.value = v; if (x.type === 'range') { try { scrubRefresh(x); } catch (e) {} } });
  const uses = SLON.matUses(+G.type);
  b.querySelectorAll('[data-gk]').forEach(l => { l.style.display = uses.indexOf(l.dataset.gk) >= 0 ? '' : 'none'; });
  b.querySelector('.tm-gcells').style.display = G.simple ? 'none' : '';
  b.querySelector('.tm-ginfo').textContent = tmnT().genInfo || '';
}
// the band is added when the editor is built, and kept in step when it shows another TMN
{ const _build = tmnEdBuild; tmnEdBuild = function () { _build(); tmnGenBand(TMNE.el); }; }
{ const _sync = tmnEdSync; tmnEdSync = function () { _sync(); tmnGenSync(); }; }
