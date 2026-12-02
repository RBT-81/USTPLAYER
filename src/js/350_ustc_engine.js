/* USTC:BEGIN — engine module (see USTc_module/ustc.js) */
/* ════════════════════════════════════════════════════════════════════════════
 * USTc — Signes comportementaux en temps réel                         module v0.1
 *
 * Moteur autonome (aucune dépendance au DOM ni au player). Une population de signes géométriques abstraits
 * vit dans un monde 2D (en px de sortie). Chaque individu :
 *   - occupe un SLOT (un point d'ancrage du board) qu'il déplace en temps réel ;
 *   - évite les obstacles (USTp / USTa / USTi posés sur d'autres points), interagit avec les autres USTc ;
 *   - choisit son comportement « au plus commode » (utilité = gain attendu − coût) parmi son répertoire ;
 *   - mange les autres signes ou leurs rejets ; grossit de la surface avalée ; digère puis rejette.
 *
 * Les 21 comportements viennent de la liste d'interactions de mouvement animal de J.-B. de Panafieu
 * (2015, sources d'écriture du projet ZOOZ) : voir BEH ci-dessous, même numérotation.
 *
 * Interface (voir README.md) :
 *   const w = USTC.monde({W,H,seed,cfg,hote});   w.especes = USTC.especesParDefaut();
 *   USTC.pas(w, dt)                              fait avancer la simulation de dt secondes
 *   USTC.prims(w, ind) / USTC.svg(P) / USTC.dessine(ctx,P,cx,cy,scale)   rendu d'un individu (vectoriel)
 *   hote = {prend()->slot|-1, libere(slot), naissance(ind), mort(ind,cause), cache(ind,bool)}   crochets vers le board
 *   w.obst = [{x,y,r}]  à rafraîchir par l'hôte avant chaque pas (USTp/USTa/USTi à éviter)
 * ════════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  /* ── 1. Les comportements (liste J.-B. de Panafieu) ───────────────────────────────────────────────────────── */
  const BEH = [
    { id: '1.1', cle: 'lineaire', cat: 1, nom: 'Déplacement linéaire', court: 'lin' },
    { id: '1.2', cle: 'sinueux', cat: 1, nom: 'Mouvement sinueux', court: 'sin' },
    { id: '1.3', cle: 'saut', cat: 1, nom: 'Saut', court: 'saut' },
    { id: '1.4', cle: 'escalade', cat: 1, nom: 'Escalade', court: 'esc' },
    { id: '2.1', cle: 'synchro', cat: 2, nom: 'Nage synchronisée', court: 'syn' },
    { id: '2.2', cle: 'vol', cat: 2, nom: 'Vol groupé (flocking)', court: 'vol' },
    { id: '2.3', cle: 'essaim', cat: 2, nom: 'Essaimage', court: 'ess' },
    { id: '2.4', cle: 'chaine', cat: 2, nom: 'Formation en chaîne', court: 'cha' },
    { id: '2.5', cle: 'chasse', cat: 2, nom: 'Chasse prédateur-proie', court: 'cha!' },
    { id: '2.6', cle: 'evasion', cat: 2, nom: 'Évasion', court: 'eva' },
    { id: '2.7', cle: 'feinte', cat: 2, nom: 'Feinte', court: 'fei' },
    { id: '3.1', cle: 'parade', cat: 3, nom: 'Parade nuptiale', court: 'par' },
    { id: '3.2', cle: 'agonistique', cat: 3, nom: 'Display agonistique', court: 'ago' },
    { id: '3.3', cle: 'toilettage', cat: 3, nom: 'Toilettage', court: 'toi' },
    { id: '4.1', cle: 'terrier', cat: 4, nom: 'Fouissement (terrier)', court: 'ter' },
    { id: '4.2', cle: 'camouflage', cat: 4, nom: 'Camouflage', court: 'cam' },
    { id: '4.3', cle: 'outil', cat: 4, nom: "Usage d'outil", court: 'out' },
    { id: '5.1', cle: 'immobilite', cat: 5, nom: 'Immobilité', court: 'imm' },
    { id: '5.2', cle: 'sursaut', cat: 5, nom: 'Display de sursaut', court: 'sur' },
    { id: '5.3', cle: 'mimetisme', cat: 5, nom: 'Mimétisme', court: 'mim' },
    { id: '6.1', cle: 'fourragement', cat: 6, nom: 'Fourragement', court: 'fou' }
  ];
  const CATS = { 1: 'Locomotion', 2: 'Mouvement collectif', 3: 'Interactions sociales', 4: 'Interaction avec le milieu', 5: 'Stratégies défensives', 6: 'Exploration' };
  const COURT = {};
  BEH.forEach(b => COURT[b.cle] = b.court);

  /* ── 2. Espèces par défaut ────────────────────────────────────────────────────────────────────────────────── */
  function especesParDefaut() {
    const E = (id, nom, forme, cotes, couleur, taille, vitesse, perception, regime, arme, rep, extra) => Object.assign({
      id, nom, forme, cotes, couleur, taille, vitesse, perception, regime, arme, assim: .55, vie: 220, maturite: 25,
      social: .5, cannibale: false, repertoire: rep
    }, extra || {});
    return [
      E('grain', 'Grain', 'disque', 0, '#ffffff', 44, 110, 330, 'detritivore', .05,
        ['lineaire', 'saut', 'vol', 'evasion', 'immobilite', 'fourragement', 'parade', 'toilettage'], { social: .8, mat: { elas: .3, dens: .3, perm: .6, adh: 0, masse: .4, disp: .8, rec: .3 } }),
      E('fauve', 'Fauve', 'poly', 3, '#ffe9c8', 84, 150, 420, 'carnivore', .25,
        ['lineaire', 'chasse', 'feinte', 'agonistique', 'camouflage', 'parade'], { social: .15, vie: 260, mat: { elas: .5, dens: .7, perm: .05, adh: .1, masse: 1.6, disp: .3, rec: .6 } }),
      E('anneau', 'Anneau', 'anneau', 0, '#d9ecff', 66, 95, 340, 'omnivore', .2,
        ['sinueux', 'synchro', 'essaim', 'evasion', 'sursaut', 'terrier', 'fourragement', 'parade'], { social: .7, mat: { elas: .9, dens: .4, perm: .3, adh: 0, masse: .8, disp: .5, rec: .8 } }),
      E('chaine', 'Chaîne', 'trait', 0, '#ffffff', 62, 85, 300, 'detritivore', .1,
        ['sinueux', 'chaine', 'escalade', 'toilettage', 'fourragement', 'outil', 'parade'], { social: .9, mat: { elas: .6, dens: .5, perm: .2, adh: .7, masse: 1, disp: .4, rec: .6 } }),
      E('mime', 'Mime', 'croix', 0, '#e8ffd9', 54, 120, 330, 'omnivore', .05,
        ['saut', 'mimetisme', 'camouflage', 'sursaut', 'outil', 'immobilite', 'fourragement', 'parade'], { social: .3, mat: { elas: .5, dens: .4, perm: .5, adh: .2, masse: .7, disp: .6, rec: .5 } }),
      E('colosse', 'Colosse', 'poly', 6, '#ffd9e8', 118, 70, 380, 'carnivore', .55,
        ['lineaire', 'agonistique', 'chasse', 'sursaut', 'terrier', 'parade'], { social: .1, vie: 320, maturite: 40, mat: { elas: .2, dens: .9, perm: 0, adh: .3, masse: 3, disp: .2, rec: .4 } })
    ];
  }

  /* ── 3. Utilitaires ───────────────────────────────────────────────────────────────────────────────────────── */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const TAU = Math.PI * 2;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rayon = a => Math.sqrt(Math.max(1, a.area) / Math.PI);
  /* Matière (v0.3) : les mêmes réglages que le générateur USTp (menu Matière d'une forme) */
  const MAT0 = { elas: .5, dens: .5, perm: 0, adh: 0, masse: 1, disp: .5, rec: .6 };
  const MATK = [['elas', 'mElas'], ['dens', 'mDens'], ['perm', 'mPerm'], ['adh', 'mAdh'], ['masse', 'mMasse'], ['disp', 'fDisp'], ['rec', 'fRec']];
  function matiereDe(gen) {   // moyenne des formes (couches) du signe
    const m = Object.assign({}, MAT0), C = gen && gen.couches ? gen.couches.filter(L => !L.mute) : [];
    MATK.forEach(([k, j]) => { let t = 0, n = 0; C.forEach(L => { if (L[j] != null && isFinite(+L[j])) { t += +L[j]; n++; } }); if (n) m[k] = t / n; });
    return m;
  }
  function matVersGen(gen, mat) {   // écrit la matière dans toutes les formes du signe (le poids devient actif)
    if (gen && gen.commun) { MATK.forEach(([k, j]) => { if (mat[k] != null) gen.commun[j] = mat[k]; }); gen.commun.mPoidsOn = 1; }   // v51 : matière commune du signe (éditeur v0.28)
    if (gen && gen.couches) gen.couches.forEach(L => { MATK.forEach(([k, j]) => { if (mat[k] != null) L[j] = mat[k]; }); L.mPoidsOn = 1; });
  }
  const matOf = a => (a.g && a.g.mat) || a.sp.mat || MAT0;
  const masse = a => matOf(a).masse * Math.pow(Math.max(.2, a.corps / Math.max(1, a.base0 || a.corps)), .8);
  const AREA = (diam) => Math.PI * (diam / 2) * (diam / 2);

  /* ── 4. Monde ─────────────────────────────────────────────────────────────────────────────────────────────── */
  function monde(o) {
    o = o || {};
    const w = {
      W: o.W || 1600, H: o.H || 900, u: 1, t: 0, rnd: rng(o.seed || 1), especes: [], pop: [], dechets: [], terriers: [], obst: [],
      cfg: Object.assign({ N: 10, mort: true, repro: false, vitesse: 1, manne: .35, pause: false, etiq: false, ratio: 1.15, mutation: 1, digestion: 1, evit: true, eco: { on: false, mobile: false, x: (o.W || 1600) / 2, y: (o.H || 900) / 2, R: 300, vit: 25, h: 0, pt: -1, set: false } }, o.cfg || {}),
      hote: Object.assign({ prend() { return 0; }, libere() { }, naissance() { }, mort() { }, cache() { } }, o.hote || {}),
      stats: { naiss: 0, morts: 0, absorb: 0, rejets: 0, repro: 0, faim: 0, age: 0, proie: 0 },
      nid: 1, tNaiss: -99, tRepro: -99, tManne: 0, tLibre: null
    };
    w.u = Math.min(w.W, w.H) / 1000;
    w.especes = especesParDefaut();
    return w;
  }
  function especeDe(w, id) { return w.especes.find(e => e.id === id) || w.especes[0]; }

  /* ── 5. Gènes et création ─────────────────────────────────────────────────────────────────────────────────── */
  function genes(w, sp, pa, pb) {
    const R = w.rnd, M = w.cfg.mutation, mut = (v, s, lo, hi) => clamp(v * (1 + (R() - .5) * 2 * s * M), lo, hi);
    const base = { vit: 1, sens: 1, taille: 1, audace: .5, social: sp.social, seuil: .75, assim: sp.assim, vie: 1, teinte: 0 };
    const mix = k => pa && pb ? (R() < .5 ? pa[k] : pb[k]) : pa ? pa[k] : base[k];
    const g = {
      vit: mut(mix('vit'), .08, .6, 1.6), sens: mut(mix('sens'), .08, .6, 1.5), taille: mut(mix('taille'), .07, .7, 1.5),
      audace: clamp(mix('audace') + (R() - .5) * .14 * M, .05, .95), social: clamp(mix('social') + (R() - .5) * .1 * M, 0, 1),
      seuil: clamp(mix('seuil') + (R() - .5) * .08 * M, .5, .95), assim: clamp(mix('assim') + (R() - .5) * .06 * M, .25, .85),
      vie: mut(mix('vie'), .06, .7, 1.4), teinte: clamp(mix('teinte') + (R() - .5) * 10 * M, -40, 40)
    };
    const mb = Object.assign({}, MAT0, sp.mat), pm = pa && pa.mat, qm = pb && pb.mat; g.mat = {};
    Object.keys(MAT0).forEach(k => { const v = pm && qm ? (R() < .5 ? pm[k] : qm[k]) : pm ? pm[k] : mb[k]; g.mat[k] = k === 'masse' ? mut(v, .08, .1, 5) : clamp(v + (R() - .5) * .08 * M, 0, 1); });
    return g;
  }
  function cree(w, sp, x, y, g, opt) {
    opt = opt || {};
    const slot = w.hote.prend();
    if (slot < 0) return null;
    const R = w.rnd, u = w.u;
    g = g || genes(w, sp);
    const base = AREA(sp.taille * u * g.taille);
    const a = {
      id: w.nid++, sp, g, pt: slot, x, y, vx: 0, vy: 0, h: R() * TAU, area: base * (opt.petit ? .35 : 1), corps: base * (opt.petit ? .35 : 1),
      maxi: base * 1.5, E: opt.E != null ? opt.E : .65, age: 0, base0: base, squash: 0, sqA: 0, colle: null, m: 'errance', mT: 0, loc: 'lineaire', digest: [], rep: new Set(sp.repertoire),
      cible: null, vue: [], decT: R() * .3, stun: 0, hesit: 0, gele: 0, camo: 0, display: 0, sous: 0, inside: null, grimpe: 0, mimic: null, mimT: 0,
      lien: {}, part: null, chainePrev: null, outil: null, terrier: null, tx: x, ty: y, wp: null, ph: R() * TAU, sautT: 0, faussV: 0, submit: 0,
      faim0: 0, nes: 0, plan: 0, apparu: 0, vieMax: sp.vie * g.vie * (.85 + R() * .3), dernMange: 0, dernRepro: -99, parade: 0, dansePh: 0,
      cause: null, r: 0, ratio: w.cfg.ratio
    };
    a.r = rayon(a);
    a.sens = sp.perception * u * g.sens;
    a.vmax = sp.vitesse * u * g.vit;
    w.pop.push(a);
    w.hote.naissance(a);
    return a;
  }
  const ctr = w => w.cfg.eco && w.cfg.eco.on ? w.cfg.eco : { x: w.W / 2, y: w.H / 2 };
  function bord(w, r) {
    const E = w.cfg.eco;
    if (E && E.on) { const an = w.rnd() * TAU, rr = Math.max(10, E.R - r - 8); return { x: clamp(E.x + Math.cos(an) * rr, r, w.W - r), y: clamp(E.y + Math.sin(an) * rr, r, w.H - r) }; }
    const R = w.rnd, c = R() * 4 | 0, m = r + 8;
    return c === 0 ? { x: m, y: R() * w.H } : c === 1 ? { x: w.W - m, y: R() * w.H } : c === 2 ? { x: R() * w.W, y: m } : { x: R() * w.W, y: w.H - m };
  }
  function placeLibre(w, r) {
    for (let k = 0; k < 20; k++) {
      let p = { x: r + w.rnd() * (w.W - 2 * r), y: r + w.rnd() * (w.H - 2 * r) };
      const E = w.cfg.eco; if (E && E.on) { const an = w.rnd() * TAU, rr = Math.sqrt(w.rnd()) * Math.max(5, E.R - r - 10); p = { x: clamp(E.x + Math.cos(an) * rr, r, w.W - r), y: clamp(E.y + Math.sin(an) * rr, r, w.H - r) }; }
      if (w.obst.every(o => Math.hypot(o.x - p.x, o.y - p.y) > o.r + r + 20) && w.pop.every(a => !a.inside && Math.hypot(a.x - p.x, a.y - p.y) > a.r + r + 30)) return p;
    }
    return ctr(w);
  }
  function peuple(w, n) {
    for (let i = 0; i < n; i++) {
      const sp = w.especes[w.pop.length % w.especes.length];
      const r = AREA(sp.taille * w.u); const p = placeLibre(w, Math.sqrt(r / Math.PI));
      if (!cree(w, sp, p.x, p.y, null, { E: .5 + w.rnd() * .4 })) break;
    }
  }

  /* ── 6. Perception ────────────────────────────────────────────────────────────────────────────────────────── */
  function visible(a, o, d) {
    if (o.inside || o.sous || o.apparu < .6) return false;
    let rg = a.sens * (1 - .65 * o.camo);
    if (o.gele && d > .25 * a.sens) rg *= .45;
    if (o.loc === 'sinueux') rg *= .85;
    return d < rg;
  }
  const especePercue = o => o.mimic || o.sp;
  const armeDe = o => especePercue(o).arme;
  function carnivore(a) { return a.sp.regime !== 'detritivore'; }
  function lie(a, o) { return (a.lien[o.id] || 0) > .25; }
  /** Ressource : les carnivores ne mangent que des cadavres (en plus des proies vivantes), les détritivores le reste, les omnivores tout. */
  function mangeable(a, p) {
    if (p.mort || p.pris) return false;
    const r = a.sp.regime;
    return r === 'omnivore' || (r === 'carnivore' ? p.type === 'cadavre' : p.type !== 'cadavre' || true);
  }
  function menace(a, o) {
    if (!carnivore(o) || o.corps < a.corps * a.ratio || o.stun > 0 || lie(a, o)) return false;
    if (o.sp === a.sp && !o.sp.cannibale) return false;
    if (a.grimpe && !(o.rep.has('escalade') || o.rep.has('saut'))) return false;
    return true;
  }
  function proie(a, o) {
    if (!carnivore(a) || o.corps * a.ratio > a.corps || lie(a, o) || o.sous) return false;
    if (o.sp === a.sp && !a.sp.cannibale) return false;
    if (o.grimpe && !(a.rep.has('escalade') || a.rep.has('saut'))) return false;
    return true;
  }

  /* ── 7. Décision « au plus commode » ──────────────────────────────────────────────────────────────────────── */
  function mode(a, m, T) { if (a.m !== m) { a.m = m; a.nes = 0; a.plan = 0; } a.mT = T; }
  function obstProche(w, a) {
    let best = null, bd = 1e9;
    for (const o of w.obst) { const d = Math.hypot(o.x - a.x, o.y - a.y) - o.r; if (d < bd) { bd = d; best = o; } }
    const dw = Math.min(a.x, a.y, w.W - a.x, w.H - a.y);
    if (dw < bd) { bd = dw; best = { mur: true, x: a.x, y: a.y, r: 0 }; }
    return { o: best, d: bd };
  }
  function decide(w, a) {
    const R = w.rnd, rep = a.rep, vis = a.vue, hung = 1 - a.E;
    const menaces = [], proies = [], amis = [], pairs = [];
    for (const v of vis) {
      const o = v.o;
      if (menace(a, o)) menaces.push(v);
      else if (proie(a, o)) proies.push(v);
      if (o.sp === a.sp && !o.inside) amis.push(v);
      if (o.sp === a.sp && o.corps > a.corps * .6 && o.age > o.sp.maturite && o !== a) pairs.push(v);
    }
    const near = obstProche(w, a);
    // priorités : ne rien interrompre d'engagé (parade, toilettage, terrier creusé…)
    if (a.mT > 0 && (a.m === 'parade' || a.m === 'toilettage' || (a.m === 'terrier' && a.sous) || a.m === 'sursaut' || a.m === 'agonistique') && !menaces.length) return;
    // 1) menace : choisir l'échappatoire la plus commode
    if (menaces.length) {
      menaces.sort((p, q) => p.d - q.d);
      const t = menaces[0], d = t.d, rel = clamp(d / a.sens, 0, 1);
      const danger = clamp((1 - rel) * (t.o.corps / a.corps) / 1.6 + .25, 0, 1.4) * (1.3 - a.g.audace * .6);
      const mates = amis.length, C = [];
      if (rep.has('immobilite')) C.push(['immobilite', (rel > .4 ? .6 : .12) + (a.camo > .3 ? .1 : 0), 0]);
      if (rep.has('camouflage')) C.push(['camouflage', (rel > .3 ? .5 : .22) + (near.d < a.sens * .5 ? .3 : 0), .05]);
      if (rep.has('terrier')) C.push(['terrier', a.terrier ? .95 : rel > .5 ? .7 : .2, .1]);
      if (rep.has('evasion')) C.push(['evasion', .85, .3]);
      if (rep.has('saut')) C.push(['saut', .72, .2]);
      if (rep.has('escalade')) C.push(['escalade', near.d < a.sens * .8 ? .8 : .15, .15]);
      if (rep.has('sursaut') && d < a.sens * .4 && t.o.corps < a.corps * 3.2) C.push(['sursaut', .8, .25]);
      if (rep.has('feinte')) C.push(['feinte', t.o.m === 'chasse' ? .7 : .2, .2]);
      if (rep.has('mimetisme') && vis.some(v => v.o !== t.o && v.o.sp !== a.sp && armeDe(v.o) > .3)) C.push(['mimetisme', .7, .1]);
      if (mates >= 2) for (const g of ['vol', 'synchro', 'essaim']) if (rep.has(g)) C.push([g, .38 + .12 * mates * a.g.social, .05]);
      if (rep.has('outil') && !a.outil && w.dechets.some(p => !p.pris && Math.hypot(p.x - a.x, p.y - a.y) < a.sens * .4)) C.push(['outil', .6, .15]);
      let bm = 'evasion', bs = -9;
      for (const [m, e, c] of C) { const s = e * danger - c * (1 - danger * .5) + (R() - .5) * .12; if (s > bs) { bs = s; bm = m; } }
      a.cible = t.o.id; a.fuite = t.o;
      if (bm === 'evasion' || bm === 'saut' || bm === 'escalade') { /* fuite active */ }
      mode(a, bm, 1.2 + R() * 1.2);
      return;
    }
    a.fuite = null;
    if (a.sous && !(a.m === 'terrier' && a.mT > 0)) { a.sous = 0; a.nes = 0; w.hote.cache(a, false); }
    if (a.m === 'terrier' && a.sous) return;
    // 2) faim : chasse ou fourragement
    const pellets = w.dechets.filter(p => mangeable(a, p) && Math.hypot(p.x - a.x, p.y - a.y) < a.sens);
    const bestPellet = pellets.reduce((b, p) => { const d = Math.hypot(p.x - a.x, p.y - a.y), s = p.area / (60 + d); return !b || s > b.s ? { p, d, s } : b; }, null);
    const bestPrey = proies.reduce((b, v) => { const s = (v.o.corps * (1 - armeDe(v.o) * .5)) / (80 + v.d * 1.5); return !b || s > b.s ? { v, s } : b; }, null);
    const scores = [];
    if (bestPrey && hung > (a.digest.length ? .6 : .3) && rep.has('chasse')) scores.push(['chasse', bestPrey.s * (a.corps * 0.006 + 1) * (hung + .2) * 55 * (.6 + a.g.audace)]);
    if (bestPellet && hung > .08) scores.push(['fourragement_cible', bestPellet.s * (hung + .25) * 60]);
    if (!bestPellet && !bestPrey && hung > .25 && (rep.has('fourragement') || a.sp.regime !== 'carnivore')) scores.push(['fourragement', .5 * hung]);
    // outil : ramasser un déchet pour s'en servir
    if (rep.has('outil') && !a.outil && bestPellet && bestPellet.d < a.sens * .6 && (bestPrey || R() < .15)) scores.push(['outil', .4]);
    if (a.outil && (bestPrey && bestPrey.v.d < a.sens * .5)) scores.push(['outil', .9]);
    // social
    if (amis.length && hung < .6 && a.g.social > .25) {
      for (const g of ['chaine', 'synchro', 'vol', 'essaim']) if (rep.has(g)) scores.push([g, .22 + a.g.social * .4 + (hung < .3 ? .1 : 0) + (g === 'essaim' && amis.length > 3 ? .15 : 0)]);
    }
    // toilettage : avec un partenaire lié ou voisin proche
    const voisinProche = amis.filter(v => v.d < a.r * 6 + 40).sort((p, q) => p.d - q.d)[0];
    if (rep.has('toilettage') && voisinProche && hung < .55) scores.push(['toilettage', .22 + (lie(a, voisinProche.o) ? .2 : 0) + a.g.social * .15 + (voisinProche.d < a.r * 3.5 + 30 ? .15 : 0)]);
    // parade : mature, bien nourri, reproduction active, partenaire en vue
    if (w.cfg.repro && rep.has('parade') && a.age > a.sp.maturite && a.E > .55 && w.pop.length < w.cfg.N && a.dernRepro < w.t - 14 && pairs.length)
      scores.push(['parade', .9 + (a.E - .55) * .8]);
    // agonistique : concurrent de même régime près d'une ressource
    if (rep.has('agonistique') && hung > .25) {
      const riv = vis.find(v => v.o !== a && v.o.sp.regime === a.sp.regime && v.d < a.r * 8 + 60 && v.o.corps > a.corps * .6 && v.o.corps < a.corps * 1.5 && !lie(a, v.o) && (bestPellet || bestPrey) && (v.o.sp !== a.sp || R() < .3));
      if (riv) scores.push(['agonistique', .45 + hung * .3, riv.o]);
    }
    // mimétisme avant approche / camouflage de guet
    if (rep.has('camouflage') && !bestPrey && hung < .5 && R() < .12) scores.push(['camouflage', .25]);
    if (rep.has('terrier') && !a.terrier && hung < .4 && R() < .06) scores.push(['terrier', .22]);
    if (rep.has('immobilite') && hung < .25) scores.push(['immobilite', .2 + (.25 - hung)]);
    scores.push(['errance', .1]);
    scores.sort((p, q) => (q[1] + (R() - .5) * .08) - (p[1] + (R() - .5) * .08));
    const ch = scores[0];
    switch (ch[0]) {
      case 'chasse': a.cible = bestPrey.v.o.id; mode(a, 'chasse', 2.5 + R() * 1.5); break;
      case 'fourragement_cible': a.pelletCible = bestPellet.p; mode(a, 'cueillette', 2 + R()); break;
      case 'agonistique': a.rival = ch[2]; a.cible = ch[2].id; mode(a, 'agonistique', 3); a.display = 1; break;
      case 'toilettage': a.part = voisinProche.o; mode(a, 'toilettage', 3.5 + R() * 2); break;
      case 'parade': a.part = pairs.sort((p, q) => p.d - q.d)[0].o; a.parade = 0; mode(a, 'parade', 5); break;
      case 'outil': mode(a, 'outil', 3); break;
      default: mode(a, ch[0], 1.5 + R() * 2.5);
    }
  }

  /* ── 8. Pilotage : une accélération par mode ──────────────────────────────────────────────────────────────── */
  function versPoint(a, x, y, k) { const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d * k, y: dy / d * k, d }; }
  function groupe(w, a, kind) {
    // alignement / cohésion / séparation (vol), file indienne (synchro), nuage dense (essaim)
    let n = 0, cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0;
    for (const v of a.vue) {
      const o = v.o; if (o.sp !== a.sp && !lie(a, o)) continue;
      n++; cx += o.x; cy += o.y; ax += o.vx; ay += o.vy;
      const sepD = a.r * 3 + o.r; if (v.d < sepD) { sx += (a.x - o.x) / (v.d + 1); sy += (a.y - o.y) / (v.d + 1); }
    }
    if (!n) return null;
    cx /= n; cy /= n; ax /= n; ay /= n;
    const k = a.vmax;
    if (kind === 'vol') return { x: (cx - a.x) * .8 / Math.max(1, a.sens) * k + ax * .9 + sx * k * 1.2, y: (cy - a.y) * .8 / Math.max(1, a.sens) * k + ay * .9 + sy * k * 1.2 };
    if (kind === 'synchro') {
      const mv = Math.hypot(ax, ay) || 1, dx = ax / mv, dy = ay / mv;   // se placer en file dans le sillage
      const px = cx - dx * a.r * 3.2 - a.x, py = cy - dy * a.r * 3.2 - a.y;
      return { x: ax * 1.1 + px * 1.2 + sx * k, y: ay * 1.1 + py * 1.2 + sy * k };
    }
    // essaim : cohésion forte + agitation chaotique
    return { x: (cx - a.x) * 1.4 + sx * k * .5 + (w.rnd() - .5) * k * 1.4, y: (cy - a.y) * 1.4 + sy * k * .5 + (w.rnd() - .5) * k * 1.4 };
  }
  function pilote(w, a, dt) {
    const R = w.rnd, k = a.vmax, u = w.u, mt = matOf(a), Mm = clamp(masse(a), .3, 4);
    let gx = 0, gy = 0, vit = 1;   // direction souhaitée (vecteur) et facteur de vitesse
    a.gele = 0; a.grimpe = a.m === 'escalade' ? 1 : 0;
    const camoCible = (a.m === 'camouflage' || (a.m === 'chasse' && a.plan === 1)) ? .8 : 0;
    a.camo += (camoCible - a.camo) * Math.min(1, dt * 2);
    a.display = Math.max(0, a.display - dt * (a.m === 'sursaut' || a.m === 'agonistique' ? .6 : 2));
    const libre = a.m === 'errance' || a.m === 'fourragement' || a.m === 'cueillette' || a.m === 'vol' || a.m === 'synchro';
    a.loc = a.rep.has('sinueux') && libre ? 'sinueux' : a.rep.has('saut') && libre && (!a.rep.has('lineaire') || a.id % 2 === 0) ? 'saut' : 'lineaire';
    if (a.m === 'saut' || a.m === 'evasion' && a.rep.has('saut') && !a.rep.has('lineaire')) a.loc = 'saut';
    const cible = a.cible != null ? w.pop.find(o => o.id === a.cible && !o.inside) : null;
    switch (a.m) {
      case 'immobilite': vit = 0; a.gele = 1; break;
      case 'camouflage': vit = .18; gx = Math.cos(a.h); gy = Math.sin(a.h); break;
      case 'evasion': case 'saut': case 'escalade': case 'feinte': case 'mimetisme': case 'sursaut': {
        const f = a.fuite;
        if (!f) { gx = Math.cos(a.h); gy = Math.sin(a.h); break; }
        let dx = a.x - f.x, dy = a.y - f.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        if (a.m === 'evasion') {   // changements brusques de direction et de vitesse
          a.nes -= dt; if (a.nes <= 0) { a.nes = .2 + R() * .3; a.ph = (R() - .5) * 2.1; }
          const c = Math.cos(a.ph), s = Math.sin(a.ph); gx = dx * c - dy * s; gy = dx * s + dy * c; vit = 1.5;
        } else if (a.m === 'saut') { gx = dx; gy = dy; vit = 1.2; }
        else if (a.m === 'escalade') {   // se coller à la surface la plus proche et la longer à l'opposé de la menace
          const ob = obstProche(w, a);
          if (ob.o && !ob.o.mur) {
            const nx = (a.x - ob.o.x), ny = (a.y - ob.o.y), nd = Math.hypot(nx, ny) || 1, tx = -ny / nd, ty = nx / nd, sgn = (tx * dx + ty * dy) >= 0 ? 1 : -1;
            const want = ob.o.r + a.r * 1.05;
            gx = tx * sgn + (nx / nd) * (want - nd) / Math.max(10, a.r * 2); gy = ty * sgn + (ny / nd) * (want - nd) / Math.max(10, a.r * 2); vit = .8;
          } else { const wx = a.x < w.W / 2 ? 1 : -1; gx = dx * .3; gy = dy * .3 + (a.y < w.H / 2 ? 1 : -1) * .0; if (Math.min(a.x, w.W - a.x) < Math.min(a.y, w.H - a.y)) gy = (dy >= 0 ? 1 : -1); else gx = (dx >= 0 ? 1 : -1); vit = .8; }
        } else if (a.m === 'feinte') {
          a.nes += dt;
          if (a.nes < .5) { gx = -dx * .6 + -dy * .8; gy = -dy * .6 + dx * .8; vit = .9; a.faussV = 1; f.deceive = .6; }   // faux départ de côté, vers la menace
          else { gx = dx; gy = dy; vit = 1.7; a.faussV = 0; }
        } else if (a.m === 'sursaut') {
          if (a.nes === 0) { a.display = 1; a.nes = 1; if (d < a.sens * .45 && f.corps < a.corps * 3.2 && R() < clamp(.35 + a.sp.arme * .8, 0, .95)) f.hesit = .9 + R() * .5; }
          vit = a.display > .3 ? 0 : 1; gx = dx; gy = dy;
        } else if (a.m === 'mimetisme') {
          if (!a.mimic) { const mod = a.vue.filter(v => v.o !== f && v.o.sp !== a.sp && armeDe(v.o) > .3).sort((p, q) => armeDe(q.o) - armeDe(p.o))[0]; if (mod) { a.mimic = mod.o.sp; a.mimT = 9; a.E -= .02; } }
          vit = .35; gx = dx; gy = dy;
        }
        break;
      }
      case 'terrier': {
        if (!a.terrier) {
          a.nes += dt; vit = 0;
          if (a.nes > 1.6) { a.terrier = { x: a.x, y: a.y, r: a.r * 1.1, owner: a.id }; w.terriers.push(a.terrier); a.sous = 0; mode(a, 'terrier', 2); }
        } else {
          const tt = a.terrier, d = Math.hypot(tt.x - a.x, tt.y - a.y);
          if (d > a.r * .6) { const v = versPoint(a, tt.x, tt.y, 1); gx = v.x; gy = v.y; vit = 1.2; }
          else { vit = 0; if (!a.sous) { a.sous = 1; w.hote.cache(a, true); } a.mT = Math.max(a.mT, a.fuite ? 2 : 0.001); if (!a.fuite && a.nes > 0) { } a.nes += dt; if (!a.fuite && a.nes > 4) { a.mT = 0; } }
        }
        break;
      }
      case 'chasse': {
        if (!cible) { a.m = 'errance'; break; }
        const d = dist(a, cible);
        // guet camouflé puis sprint
        if (a.rep.has('camouflage') && d > a.sens * .42 && !a.sprint) { a.plan = 1; vit = .5; } else { a.plan = 0; a.sprint = 1; vit = 1.45; }
        // anticipation de la trajectoire (trompée par une feinte)
        const T = clamp(d / (k * vit + 1), 0, 1.2), sg = cible.deceive > 0 ? -1 : 1;
        const px = cible.x + cible.vx * T * sg, py = cible.y + cible.vy * T * sg;
        const v = versPoint(a, px, py, 1); gx = v.x; gy = v.y;
        if (a.rep.has('feinte') && d < a.sens * .3 && d > a.r * 3) { a.nes += dt; if (a.nes % 1.2 < .35) { gx += -v.y * 1.2; gy += v.x * 1.2; } }
        break;
      }
      case 'cueillette': case 'fourragement_cible': {
        const p = a.pelletCible;
        if (!p || p.mort) { a.m = 'errance'; break; }
        const v = versPoint(a, p.x, p.y, 1); gx = v.x; gy = v.y; vit = 1; break;
      }
      case 'fourragement': {
        // recherche systématique : balayage en lignes (boustrophédon) espacées de ~ la portée de perception
        if (!a.wp || Math.hypot(a.wp.x - a.x, a.wp.y - a.y) < a.r * 2 + 20) {
          const sp = Math.max(a.sens * .9, 60 * u), row = a.wpRow == null ? Math.round(a.y / sp) : a.wpRow, dir = a.wpDir == null ? (R() < .5 ? 1 : -1) : a.wpDir;
          const nx = dir > 0 ? w.W - a.r - 10 : a.r + 10;
          if (a.wp && Math.abs(a.wp.x - nx) > 5 && a.wp.fin !== 1) { a.wp = { x: a.wp.x, y: clamp((row + 1) * sp, a.r + 10, w.H - a.r - 10), fin: 1 }; a.wpRow = row + 1; a.wpDir = -dir; }
          else { a.wp = { x: nx, y: clamp(row * sp, a.r + 10, w.H - a.r - 10) }; if (a.wpRow == null) { a.wpRow = row; a.wpDir = dir; } }
          if (a.wpRow * sp > w.H) a.wpRow = 0;
        }
        const v = versPoint(a, a.wp.x, a.wp.y, 1); gx = v.x; gy = v.y; vit = .8; break;
      }
      case 'vol': case 'synchro': case 'essaim': {
        const g = groupe(w, a, a.m);
        if (g) { gx = g.x; gy = g.y; const m = Math.hypot(gx, gy); if (m > 0) { vit = clamp(m / k, .3, 1.2); gx /= m; gy /= m; } if (a.m === 'essaim') a.loc = 'lineaire'; }
        else { a.m = 'errance'; }
        break;
      }
      case 'chaine': {
        // chaque maillon suit le précédent à distance fixe ; le premier errance
        let prev = a.chainePrev ? w.pop.find(o => o.id === a.chainePrev && !o.inside) : null;
        if (!prev || prev.chainePrev === a.id) {
          prev = null; let bd = a.sens;
          for (const v of a.vue) { const o = v.o; if (o.sp !== a.sp || o.chainePrev === a.id || chaineLen(w, o, a) > 6) continue; if (v.d < bd) { bd = v.d; prev = o; } }
          a.chainePrev = prev ? prev.id : null;
        }
        if (prev) { const gapD = a.r + prev.r + a.r * .5, v = versPoint(a, prev.x, prev.y, 1); gx = v.x; gy = v.y; vit = clamp((v.d - gapD) / (a.r * 2), 0, 1.4); a.lienA = prev; if (prev.E > a.E + .1) { prev.E -= .004 * dt * 30; a.E += .004 * dt * 30; } }
        else { gx = Math.cos(a.h); gy = Math.sin(a.h); vit = .6; a.h += (R() - .5) * dt * 1.4; }
        break;
      }
      case 'toilettage': {
        const p = a.part; if (!p || p.inside) { a.m = 'errance'; break; }
        const d = dist(a, p), want = a.r + p.r + 4, ang = Math.atan2(a.y - p.y, a.x - p.x) + dt * .9, tx = p.x + Math.cos(ang) * want, ty = p.y + Math.sin(ang) * want;
        const v = versPoint(a, tx, ty, 1); gx = v.x; gy = v.y; vit = clamp(v.d / (a.r * 2), 0, 1.2);
        if (d < want * 1.6) { a.lien[p.id] = Math.min(1, (a.lien[p.id] || 0) + dt * .12); p.lien[a.id] = Math.min(1, (p.lien[a.id] || 0) + dt * .12); a.E = Math.min(1, a.E + dt * .004); a.lienA = p; }
        break;
      }
      case 'parade': {
        const p = a.part; if (!p || p.inside || !w.cfg.repro) { a.m = 'errance'; break; }
        const d = dist(a, p), want = a.r + p.r + 30 * u;
        a.parade += dt; a.dansePh += dt * 3.2;
        const th = Math.atan2(a.y - p.y, a.x - p.x);
        // figure en huit autour du partenaire, amplitude = condition (énergie)
        const amp = want * (1 + .5 * a.E) * Math.sin(a.dansePh * .5), tx = p.x + Math.cos(th + Math.sin(a.dansePh * .5) * .9) * want + Math.cos(a.dansePh) * amp * .25, ty = p.y + Math.sin(th + Math.sin(a.dansePh * .5) * .9) * want + Math.sin(a.dansePh * 2) * amp * .25;
        const v = versPoint(a, tx, ty, 1); gx = v.x; gy = v.y; vit = clamp(v.d / (a.r * 2) + .2, 0, 1.2); a.lienA = p;
        break;
      }
      case 'agonistique': {
        const r = a.rival; if (!r || r.inside) { a.m = 'errance'; break; }
        const v = versPoint(a, r.x, r.y, 1); const d = v.d, want = a.r + r.r + 14 * u;
        gx = v.x; gy = v.y; vit = clamp((d - want) / (a.r * 2), -.5, 1); a.display = Math.max(a.display, .8);
        break;
      }
      case 'outil': {
        const f = a.fuite, tg = cible;
        if (!a.outil) {
          const p = w.dechets.filter(q => !q.pris).sort((p1, q1) => Math.hypot(p1.x - a.x, p1.y - a.y) - Math.hypot(q1.x - a.x, q1.y - a.y))[0];
          if (!p) { a.m = 'errance'; break; }
          const v = versPoint(a, p.x, p.y, 1); gx = v.x; gy = v.y; vit = 1; if (v.d < a.r + p.r) { p.pris = a; a.outil = p; }
        } else {
          // lancer sur la menace ou sur la proie la plus proche
          let tgt = f && dist(a, f) < a.sens * .5 ? f : null;
          if (!tgt) { const pr = a.vue.filter(v => proie(a, v.o) && v.d < a.sens * .4).sort((p, q) => p.d - q.d)[0]; if (pr) tgt = pr.o; }
          if (tgt) { const p = a.outil; p.pris = null; a.outil = null; p.mort = true; tgt.stun = 1.4 + R() * .6; if (tgt.m === 'chasse') tgt.hesit = 1; w.stats.outil = (w.stats.outil || 0) + 1; if (carnivore(a) && proie(a, tgt)) { a.cible = tgt.id; mode(a, 'chasse', 3); } }
          else { vit = .3; gx = Math.cos(a.h); gy = Math.sin(a.h); }
        }
        break;
      }
      default: {   // errance : marche persistante lissée
        a.h += (R() - .5) * dt * 2.2; gx = Math.cos(a.h); gy = Math.sin(a.h);
        vit = a.E < .2 ? .35 : .55;
      }
    }
    // style de locomotion
    if (a.loc === 'sinueux' && vit > 0) { a.ph += dt * 4; const px = -gy, py = gx, a1 = Math.sin(a.ph) * .9; gx += px * a1; gy += py * a1; }
    let sautMul = 1;
    if (a.loc === 'saut') { a.sautT += dt; const c = (a.sautT % .7) / .7; sautMul = c < .45 ? 2.1 * Math.sin(c / .45 * Math.PI) : 0; a.air = c < .45; }
    else a.air = false;
    // évitement des obstacles (USTp / USTa / USTi) et des murs ; terriers contournés par les autres
    let ax = 0, ay = 0;
    for (const o of (w.cfg.evit ? w.obst : [])) {
      const dx = a.x - o.x, dy = a.y - o.y, d = Math.hypot(dx, dy) || 1, lim = o.r + a.r + 40 * u;
      if (d < lim && !(a.m === 'escalade')) { const f = (lim - d) / lim; ax += dx / d * f * 3.2 * (1 - mt.perm * .85); ay += dy / d * f * 3.2 * (1 - mt.perm * .85); }
    }
    const EC = w.cfg.eco;
    if (EC && EC.on) { const dx = a.x - EC.x, dy = a.y - EC.y, d = Math.hypot(dx, dy) || 1, lim = Math.max(a.r * 1.2, EC.R - a.r); if (d > lim * .72) { const f = (d - lim * .72) / (lim * .28 + 1); ax -= dx / d * f * 3.5; ay -= dy / d * f * 3.5; } }
    const mur = a.r + 30 * u;
    if (a.x < mur) ax += (mur - a.x) / mur * 2.4; if (a.x > w.W - mur) ax -= (a.x - (w.W - mur)) / mur * 2.4;
    if (a.y < mur) ay += (mur - a.y) / mur * 2.4; if (a.y > w.H - mur) ay -= (a.y - (w.H - mur)) / mur * 2.4;
    // séparation douce entre individus (sauf agonistique/capture)
    for (const v of a.vue) { const o = v.o, lim = (a.r + o.r) * 1.05; if (v.d < lim && a.m !== 'chasse' && a.m !== 'toilettage' && a.m !== 'parade' && a.m !== 'agonistique' && !(a.m === 'chaine')) { const mo = masse(o), kf = 1.2 * (1 - mt.perm * .8) * (.6 + .8 * mt.elas) * 2 * mo / (Math.max(.1, masse(a)) + mo); ax += (a.x - o.x) / (v.d + 1) * (lim - v.d) / lim * kf; ay += (a.y - o.y) / (v.d + 1) * (lim - v.d) / lim * kf; } }
    const gm = Math.hypot(gx, gy) || 1;
    // dormance (énergie nulle sans mort) et étourdissement
    let slow = 1;
    if (a.stun > 0) slow = .1; else if (a.hesit > 0) slow = .15; else if (a.E <= .02) slow = .25;
    const sp = k * vit * sautMul * slow / (.85 + .15 * Mm);
    const dvx = gx / gm * sp + ax * k * .8, dvy = gy / gm * sp + ay * k * .8;
    const acc = (a.m === 'evasion' || a.m === 'feinte' ? 9 : 4.5) / (.6 + .4 * Mm);
    a.vx += (dvx - a.vx) * Math.min(1, acc * dt); a.vy += (dvy - a.vy) * Math.min(1, acc * dt);
    const vm = Math.hypot(a.vx, a.vy), vlim = k * 2.4;
    if (vm > vlim) { a.vx *= vlim / vm; a.vy *= vlim / vm; }
    if (vm > 8 * u) { let da = Math.atan2(a.vy, a.vx) - a.h; da = ((da + Math.PI) % TAU + TAU) % TAU - Math.PI; if (a.m !== 'errance') a.h += da * Math.min(1, dt * 6); else a.h += da * Math.min(1, dt * 1.5); }
    a.x += a.vx * dt; a.y += a.vy * dt;
    if ((a.x < a.r && a.vx < 0) || (a.x > w.W - a.r && a.vx > 0)) { a.squash = Math.max(a.squash, Math.min(1, Math.abs(a.vx) / (k + 1)) * mt.elas); a.sqA = 0; a.vx *= -mt.elas * .8; }
    if ((a.y < a.r && a.vy < 0) || (a.y > w.H - a.r && a.vy > 0)) { a.squash = Math.max(a.squash, Math.min(1, Math.abs(a.vy) / (k + 1)) * mt.elas); a.sqA = Math.PI / 2; a.vy *= -mt.elas * .8; }
    a.x = clamp(a.x, a.r, w.W - a.r); a.y = clamp(a.y, a.r, w.H - a.r);
    if (EC && EC.on && !a.sous) { const dx = a.x - EC.x, dy = a.y - EC.y, d = Math.hypot(dx, dy), lim = Math.max(a.r * 1.2, EC.R - a.r); if (d > lim) { const nx = dx / d, ny = dy / d; a.x = EC.x + nx * lim; a.y = EC.y + ny * lim; const vn = a.vx * nx + a.vy * ny; if (vn > 0) { a.vx -= (1 + mt.elas * .8) * vn * nx; a.vy -= (1 + mt.elas * .8) * vn * ny; a.squash = Math.max(a.squash, Math.min(1, vn / (k + 1)) * mt.elas); a.sqA = Math.atan2(ny, nx); } } }
    a.cout = (vm / (k + 1)) * (vm / (k + 1)) * (a.m === 'evasion' ? 1.6 : 1) * (.8 + .2 * Mm);
    if (a.sous) { a.x = a.terrier ? a.terrier.x : a.x; a.y = a.terrier ? a.terrier.y : a.y; }
  }
  function chaineLen(w, o, but) { let n = 0, c = o; while (c && n < 12) { if (c === but) return 99; c = c.chainePrev ? w.pop.find(p => p.id === c.chainePrev) : null; n++; } return n; }

  /* ── 9. Interactions : capture, digestion, rejet, déchets ─────────────────────────────────────────────────── */
  function absorbe(w, h, c) {
    // le chasseur grossit de la surface avalée ; la proie meurt (mode naissance-mort) ou est avalée vivante
    h.digest.push({ area: c.corps, sp: c.sp, ind: w.cfg.mort ? null : c, t: 0, T: clamp(4 + c.corps / h.corps * 10, 4, 14) / Math.max(.2, w.cfg.digestion), couleur: c.sp.couleur });
    h.area += c.corps; h.r = rayon(h); w.stats.absorb++;
    h.dernMange = w.t; h.cible = null; h.sprint = 0; mode(h, 'errance', 1);
    if (w.cfg.mort) { c.cause = 'absorbée'; tue(w, c, 'absorbee'); }
    else { c.inside = h.id; c.m = 'errance'; w.hote.cache(c, true); }
  }
  function tue(w, a, cause) {
    const i = w.pop.indexOf(a); if (i < 0) return;
    w.pop.splice(i, 1);
    if (a.terrier) { const j = w.terriers.indexOf(a.terrier); if (j >= 0) w.terriers.splice(j, 1); }
    if (a.outil) { a.outil.pris = null; }
    // les individus avalés vivants par un mort sont libérés
    for (const o of w.pop) if (o.inside === a.id) { o.inside = null; o.x = a.x; o.y = a.y; w.hote.cache(o, false); }
    for (const o of w.pop) { delete o.lien[a.id]; if (o.chainePrev === a.id) o.chainePrev = null; }
    w.hote.libere(a.pt, a); if (w.pop.length < w.cfg.N) w.tLibre = Math.min(w.tLibre == null ? w.t : w.tLibre, w.t);
    w.hote.mort(a, cause);
    w.stats.morts++; if (cause === 'faim') w.stats.faim++; else if (cause === 'age') w.stats.age++; else if (cause === 'absorbee') w.stats.proie++;
    // un cadavre devient une ressource (sauf si absorbé : sa surface est déjà dans le chasseur)
    if (cause !== 'absorbee') fragmente(w, a.x, a.y, a.corps * .6, a.sp, 'cadavre');
  }
  function dechet(w, x, y, area, sp, type) {
    const R = w.rnd, an = R() * TAU, v = (6 + R() * 14) * w.u;
    return { x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, area, sp, age: 0, vie: 70 + R() * 40, ph: R() * TAU, type: type || 'rejet', pris: null, mort: false, r: Math.sqrt(area / Math.PI) };
  }
  /* fragments : la dispersion règle le nombre de morceaux et leur élan, la recomposition leur durée de vie (v0.3) */
  function fragmente(w, x, y, area, sp, type) {
    const m = Object.assign({}, MAT0, sp.mat), n = 1 + Math.floor(m.disp * 3.99);
    for (let i = 0; i < n; i++) {
      const p = dechet(w, x, y, Math.max(25, area / n), sp, type), f = .6 + m.disp * 1.6;
      p.vx *= f; p.vy *= f; p.vie *= .7 + m.rec * .9; w.dechets.push(p);
    }
  }
  function mange(w, a, p) {
    p.mort = true;
    const g = p.area / Math.max(a.corps, 1) * 1.6;
    a.E = Math.min(1, a.E + g * a.g.assim * 1.3);
    a.corps = Math.min(a.maxi * 1.4, a.corps + p.area * .15 * a.g.assim);
    a.dernMange = w.t;
  }
  /* Heurts entre individus selon la matière : élasticité = rebond, perméabilité = traverse en partie, masse = qui pousse qui
     (le léger bascule), adhérence = collage temporaire (v0.3) */
  function heurts(w, dt) {
    const pop = w.pop, R = w.rnd, hors = { chasse: 1, toilettage: 1, parade: 1, chaine: 1 };
    for (let i = 0; i < pop.length; i++) {
      const a = pop[i]; if (a.inside || a.sous) continue;
      if (a.colle) { const o = a.colle.o; a.colle.t -= dt; if (!pop.includes(o) || o.inside || a.colle.t <= 0) a.colle = null; else { const d = dist(a, o) || 1, ct = (a.r + o.r) * .9, kk = Math.min(1, dt * 3); a.vx += (o.vx - a.vx) * kk * .5; a.vy += (o.vy - a.vy) * kk * .5; const f = (d - ct) / d * kk * .25; a.x += (o.x - a.x) * f; a.y += (o.y - a.y) * f; } }
      for (let j = i + 1; j < pop.length; j++) {
        const b = pop[j]; if (b.inside || b.sous || hors[a.m] || hors[b.m] || lie(a, b)) continue;
        const d = dist(a, b) || 1, lim = (a.r + b.r) * .85; if (d >= lim) continue;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d, ma = Math.max(.1, masse(a)), mb = Math.max(.1, masse(b)), mA = matOf(a), mB = matOf(b);
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, pm = 1 - (mA.perm + mB.perm) / 2 * .9, e = (mA.elas + mB.elas) / 2 * .9;
        if (rel > 0) {
          const J = (1 + e) * rel / (1 / ma + 1 / mb) * pm;
          a.vx -= J / ma * nx; a.vy -= J / ma * ny; b.vx += J / mb * nx; b.vy += J / mb * ny;
          const fa = Math.min(1, rel / (a.vmax + 1)), fb = Math.min(1, rel / (b.vmax + 1));
          a.squash = Math.max(a.squash, fa * mA.elas * (mb / (ma + mb) * 2)); a.sqA = Math.atan2(ny, nx);
          b.squash = Math.max(b.squash, fb * mB.elas * (ma / (ma + mb) * 2)); b.sqA = Math.atan2(ny, nx);
          w.stats.heurts = (w.stats.heurts || 0) + 1;
          if (rel > .4 * Math.max(a.vmax, b.vmax)) {   // le plus léger bascule
            if (mb / ma > 1.6) { a.h += (R() - .5) * Math.min(3, mb / ma); a.hesit = Math.max(a.hesit, .25 * pm); }
            if (ma / mb > 1.6) { b.h += (R() - .5) * Math.min(3, ma / mb); b.hesit = Math.max(b.hesit, .25 * pm); }
          }
          const ad = (mA.adh + mB.adh) / 2;
          if (ad > .25 && !a.colle && !b.colle && R() < ad * .6) { const T = 1.5 + ad * 4; a.colle = { o: b, t: T }; b.colle = { o: a, t: T }; }
        }
        const pen = (lim - d) * pm * .5, sa = pen * mb / (ma + mb) * 2, sb = pen * ma / (ma + mb) * 2;
        a.x -= nx * sa; a.y -= ny * sa; b.x += nx * sb; b.y += ny * sb;
      }
    }
  }
  function interactions(w, dt) {
    const pop = w.pop;
    for (const a of pop.slice()) {
      if (a.inside) continue;
      // cueillette de déchets
      if (a.m !== 'toilettage') {
        for (const p of w.dechets) { if (!mangeable(a, p)) continue; if (Math.hypot(p.x - a.x, p.y - a.y) < a.r + p.r * .6 + 4 && a.E < .98 && !(a.m === 'outil' && !a.outil && a.vue.some(v => proie(a, v.o)))) mange(w, a, p); }
      }
      // capture
      if (a.m === 'chasse' && a.cible != null && a.hesit <= 0 && a.stun <= 0) {
        const c = pop.find(o => o.id === a.cible);
        if (c && !c.inside && !c.sous && proie(a, c) && dist(a, c) < (a.r + c.r) * .8) {
          const mC = matOf(c), mA = matOf(a);
          const def = clamp(armeDe(c) * .6 + (c.m === 'essaim' ? .15 : 0) + (c.air ? .15 : 0) + (c.display > .5 ? .2 : 0) + mC.elas * .1 + mC.dens * .12 - mA.adh * .2, 0, .88);
          if (w.rnd() < mC.perm * .7) {   // perméable : le chasseur passe à travers, la proie perd un fragment
            fragmente(w, c.x, c.y, c.corps * .12, c.sp, 'rejet'); c.corps = Math.max(AREA(c.sp.taille * w.u) * .5, c.corps * .88); a.E = Math.min(1, a.E + .05); a.hesit = .5; a.cible = null; mode(a, 'errance', 1); c.squash = 1; c.sqA = Math.atan2(a.y - c.y, a.x - c.x); w.stats.passe = (w.stats.passe || 0) + 1;
          }
          else if (w.rnd() > def) absorbe(w, a, c);
          else { a.hesit = 1 + w.rnd() + mC.adh * 1.5; c.squash = Math.max(c.squash, .6 * mC.elas); c.sqA = Math.atan2(a.y - c.y, a.x - c.x); a.corps *= .985; a.sprint = 0; c.hesit = 0; mode(a, 'errance', 1); }
        }
      }
      // résolution agonistique : le plus fort impose, l'autre se soumet et se retire
      if (a.m === 'agonistique' && a.rival && !a.rival.inside) {
        const r = a.rival;
        if (dist(a, r) < (a.r + r.r) * 1.7 + 30 * w.u) {
          a.nes += dt;
          if (a.nes > 1.4) {
            const pa = a.corps * (.6 + .4 * masse(a)) * (.5 + a.E) * (1 + (w.rnd() - .5) * .3) * (1 + a.display * .25), pr = r.corps * (.6 + .4 * masse(r)) * (.5 + r.E) * (1 + (w.rnd() - .5) * .3) * (1 + r.display * .25);
            const gagnant = pa >= pr ? a : r, perdant = gagnant === a ? r : a;
            if (Math.abs(pa - pr) / Math.max(pa, pr) < .12 && a.E < .5 && r.E < .5) { a.corps *= .97; r.corps *= .97; a.stun = r.stun = .8; }   // combat : les deux paient
            else { perdant.submit = 4; perdant.fuite = gagnant; mode(perdant, 'evasion', 2.5); perdant.cible = gagnant.id; }
            mode(gagnant, 'errance', 1); gagnant.display = .5; a.rival = null;
          }
        } else a.nes = Math.max(0, a.nes - dt);
      }
      // parade : le partenaire accepte si lui aussi est prêt ; succès après quelques secondes → naissance
      if (a.m === 'parade' && a.part && !a.part.inside && w.cfg.repro) {
        const p = a.part;
        if (a.parade > 1.2 && p.m !== 'parade' && p.age > p.sp.maturite && p.E > .5 && p.mT >= 0 && p.m !== 'chasse' && w.rnd() < .5 * dt + .02) { p.part = a; p.parade = 0; mode(p, 'parade', 5); }
        if (a.parade > 4 && p.m === 'parade' && dist(a, p) < (a.r + p.r) * 4 + 60 * w.u) { reproduit(w, a, p); a.parade = 0; mode(a, 'errance', 1); mode(p, 'errance', 1); }
        else if (a.parade > 4.8) { a.E -= .04; mode(a, 'errance', 1); }
      }
    }
    heurts(w, dt);
    // digestion et rejet
    for (const a of pop.slice()) {
      for (let i = a.digest.length - 1; i >= 0; i--) {
        const d = a.digest[i]; d.t += dt;
        if (d.t >= d.T) {
          a.digest.splice(i, 1); a.area -= d.area; a.r = rayon(a); w.stats.rejets++;
          if (d.ind) {   // avalé vivant (sans naissance-mort) : rendu tel quel, affaibli
            const o = d.ind; o.inside = null; o.x = a.x + Math.cos(a.h) * (a.r + o.r + 4); o.y = a.y + Math.sin(a.h) * (a.r + o.r + 4); o.E = Math.min(o.E, .4); o.stun = .8; o.vx = a.vx; o.vy = a.vy; w.hote.cache(o, false); a.E = Math.min(1, a.E + .08);
          } else {   // rejet sous forme de déchet (fragment du signe avalé, plus petit), le reste est assimilé
            const ass = d.area * a.g.assim;
            a.E = Math.min(1, a.E + ass / Math.max(a.corps, 1) * .9);
            a.corps = Math.min(a.maxi * 1.5, a.corps + ass * .25);
            fragmente(w, a.x - Math.cos(a.h) * (a.r + 6), a.y - Math.sin(a.h) * (a.r + 6), d.area * (1 - a.g.assim) * .9 + 40, d.sp, 'rejet');
          }
        }
      }
      a.area = a.corps + a.digest.reduce((s, d) => s + d.area, 0); a.r = rayon(a);
    }
    // déchets : dérive, usure
    for (const p of w.dechets) {
      if (p.pris) { const h = p.pris, an = w.t * 2 + p.ph; p.x = h.x + Math.cos(an) * h.r * 1.5; p.y = h.y + Math.sin(an) * h.r * 1.5; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= (1 - .4 * dt); p.vy *= (1 - .4 * dt); p.age += dt;
      const EC = w.cfg.eco; if (EC && EC.on) { const dx = p.x - EC.x, dy = p.y - EC.y, d = Math.hypot(dx, dy); if (d > EC.R - 5) { const nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny; p.x = EC.x + nx * (EC.R - 5); p.y = EC.y + ny * (EC.R - 5); if (vn > 0) { p.vx -= 2 * vn * nx; p.vy -= 2 * vn * ny; } } }
      if (p.x < 5 || p.x > w.W - 5) p.vx *= -1; if (p.y < 5 || p.y > w.H - 5) p.vy *= -1;
      p.x = clamp(p.x, 5, w.W - 5); p.y = clamp(p.y, 5, w.H - 5);
      if (p.age > p.vie) p.mort = true;
    }
    w.dechets = w.dechets.filter(p => !p.mort);
    if (w.dechets.length > 70) w.dechets.splice(0, w.dechets.length - 70);
  }

  /* ── 10. Reproduction, naissances, mort ───────────────────────────────────────────────────────────────────── */
  function reproduit(w, a, b) {
    if (w.pop.length >= w.cfg.N) return;
    const g = genes(w, a.sp, a.g, b ? b.g : null);
    const enf = cree(w, a.sp, (a.x + (b ? b.x : a.x)) / 2, (a.y + (b ? b.y : a.y)) / 2, g, { petit: true, E: .55 });
    if (!enf) return;
    enf.apparu = 0; enf.hesit = .5;
    a.E -= .22; a.dernRepro = w.t; if (b) { b.E -= .22; b.dernRepro = w.t; }
    w.tRepro = w.t; w.stats.repro++; w.stats.naiss++;
    const an = w.rnd() * TAU; enf.vx = Math.cos(an) * enf.vmax * .6; enf.vy = Math.sin(an) * enf.vmax * .6;
    // mutation rare du répertoire
    if (w.rnd() < .12) { const k = BEH[w.rnd() * BEH.length | 0].cle; if (enf.rep.has(k) && enf.rep.size > 4) enf.rep.delete(k); else enf.rep.add(k); }
  }
  function naissancesEtMorts(w, dt) {
    // naissance spontanée : maintient la population (sans reproduction) ou après un délai (avec reproduction)
    if (w.cfg.mort || w.cfg.repro) {
      if (w.pop.length >= w.cfg.N) w.tLibre = null;
      else if (w.tLibre == null) w.tLibre = w.t;
      if (w.pop.length < w.cfg.N && w.t - w.tNaiss > 1.6 && (!w.cfg.repro || w.t - w.tLibre > 12)) {
        const adultes = w.pop.filter(a => !a.inside && a.age > a.sp.maturite * .6);
        let sp, g = null;
        if (w.cfg.repro && adultes.length && w.rnd() < .5) { const pa = adultes[w.rnd() * adultes.length | 0]; sp = pa.sp; g = genes(w, sp, pa.g); }
        else {
          // espèce la moins représentée : la diversité tient à la table de départ
          const c = {}; w.especes.forEach(e => c[e.id] = 0); w.pop.forEach(a => c[a.sp.id]++);
          sp = w.especes.slice().sort((p, q) => c[p.id] - c[q.id] || w.rnd() - .5)[0];
        }
        const e = bord(w, 20); const a = cree(w, sp, e.x, e.y, g, { E: .6 });
        if (a) { a.apparu = 0; w.tNaiss = w.t; w.stats.naiss++; const an = Math.atan2(ctr(w).y - a.y, ctr(w).x - a.x); a.vx = Math.cos(an) * a.vmax * .5; a.vy = Math.sin(an) * a.vmax * .5; }
      }
      // surpopulation (N abaissé) : les plus faibles s'éteignent
      if (w.pop.length > w.cfg.N) { const f = w.pop.filter(a => !a.inside).sort((p, q) => p.E - q.E)[0]; if (f && w.rnd() < dt * .6) tue(w, f, 'surnombre'); }
    }
    for (const a of w.pop.slice()) {
      if (!w.cfg.mort) break;
      if (a.age > a.vieMax) tue(w, a, 'age');
      else if (a.E <= 0) { a.faim0 += dt; if (a.faim0 > 6) tue(w, a, 'faim'); } else a.faim0 = 0;
    }
  }

  /* ── 11. Pas de simulation ────────────────────────────────────────────────────────────────────────────────── */
  function pas(w, dtReel) {
    if (w.cfg.pause) return;
    const dtTot = Math.min(dtReel, .1) * w.cfg.vitesse;
    const n = Math.max(1, Math.ceil(dtTot / .033)), dt = dtTot / n;
    for (let s = 0; s < n; s++) pas1(w, dt);
  }
  /* Écosystème autour d'un point : le centre est fixe ou mobile (dérive propre, ou suit un point du board occupé par un autre item,
     voir l'hôte). Tout déplacement du centre emporte l'écosystème d'un bloc (individus, ressources, terriers). */
  function ecoCentre(w, dt) {
    const E = w.cfg.eco; if (!E) return;
    if (!E.on) { E.act = false; return; }
    if (!E.act) { E.act = true; E.lx = E.x; E.ly = E.y; }
    if (E.mobile && !E.suit && E.vit > 0) {
      const u = w.u, mg = Math.max(10, Math.min(E.R * .7, Math.min(w.W, w.H) / 2 - 10)); let sx = Math.cos(E.h), sy = Math.sin(E.h);
      E.h += (w.rnd() - .5) * dt * 1.2;
      if (E.x < mg) sx += (mg - E.x) / mg * 2.5; if (E.x > w.W - mg) sx -= (E.x - (w.W - mg)) / mg * 2.5;
      if (E.y < mg) sy += (mg - E.y) / mg * 2.5; if (E.y > w.H - mg) sy -= (E.y - (w.H - mg)) / mg * 2.5;
      for (const o of w.obst) { const dx = E.x - o.x, dy = E.y - o.y, d = Math.hypot(dx, dy) || 1, lim = o.r + E.R * .55; if (d < lim) { const f = (lim - d) / lim * 2.5; sx += dx / d * f; sy += dy / d * f; } }
      let da = Math.atan2(sy, sx) - E.h; da = ((da + Math.PI) % TAU + TAU) % TAU - Math.PI; E.h += da * Math.min(1, dt * 1.5);
      E.x = clamp(E.x + Math.cos(E.h) * E.vit * u * dt, mg, Math.max(mg, w.W - mg)); E.y = clamp(E.y + Math.sin(E.h) * E.vit * u * dt, mg, Math.max(mg, w.H - mg));
    }
    const dx = E.x - E.lx, dy = E.y - E.ly;
    if (dx || dy) {
      for (const a of w.pop) { a.x += dx; a.y += dy; a.tx += dx; a.ty += dy; if (a.wp && a.wp.x != null) { a.wp.x += dx; a.wp.y += dy; } }
      for (const p of w.dechets) { p.x += dx; p.y += dy; }
      for (const t of w.terriers) { t.x += dx; t.y += dy; }
      E.lx = E.x; E.ly = E.y;
    }
  }
  function pas1(w, dt) {
    const R = w.rnd, u = w.u;
    w.t += dt;
    ecoCentre(w, dt);
    // manne : fragments qui dérivent depuis les bords (apport extérieur d'énergie, réglable ; 0 = écosystème fermé)
    w.tManne += dt * w.cfg.manne;
    while (w.tManne > 1) { w.tManne -= 1; const e = bord(w, 10), an = Math.atan2(ctr(w).y - e.y, ctr(w).x - e.x) + (R() - .5); const p = dechet(w, e.x, e.y, AREA(24 * u) * (.5 + R()), w.especes[R() * w.especes.length | 0], 'manne'); p.vx = Math.cos(an) * 30 * u; p.vy = Math.sin(an) * 30 * u; w.dechets.push(p); }
    const pop = w.pop;
    for (const a of pop) {
      if (a.inside) { const h = pop.find(o => o.id === a.inside); if (h) { a.x = h.x; a.y = h.y; } a.age += dt; continue; }
      a.age += dt; a.apparu = Math.min(1, a.apparu + dt / 1.2);
      a.ratio = w.cfg.ratio; a.squash = Math.max(0, a.squash - dt * 3.5); a.stun = Math.max(0, a.stun - dt); a.hesit = Math.max(0, a.hesit - dt); a.submit = Math.max(0, a.submit - dt);
      a.deceive = Math.max(0, (a.deceive || 0) - dt); a.mT -= dt;
      if (a.mimT > 0) { a.mimT -= dt; if (a.mimT <= 0) a.mimic = null; }
      a.sens = a.sp.perception * u * a.g.sens * (a.gele ? 1 : 1);
    }
    // perception (O(n²), n ≤ ~20)
    for (const a of pop) {
      if (a.inside) continue;
      a.vue = [];
      for (const o of pop) { if (o === a || o.inside) continue; const d = dist(a, o); if (visible(a, o, d)) a.vue.push({ o, d }); }
    }
    for (const a of pop) {
      if (a.inside) continue;
      a.decT -= dt;
      if (a.decT <= 0 || (a.m !== 'errance' && a.mT <= 0)) { a.decT = .25 + R() * .25; if (a.mT <= 0 || a.decT) decide(w, a); }
      pilote(w, a, dt);
    }
    interactions(w, dt);
    // métabolisme, croissance
    for (const a of pop.slice()) {
      if (a.inside) continue;
      const taille = Math.pow(a.corps / AREA(a.sp.taille * u), .75);
      const base = .0055 * taille * (a.gele ? .35 : a.m === 'camouflage' ? .6 : 1);
      const cout = (a.cout || 0) * .012 + (a.display > .5 ? .003 : 0);
      a.E = clamp(a.E - (base + cout) * dt * (a.sous ? .4 : 1), 0, 1);
      if (a.E > .88 && a.corps < a.maxi) a.corps += a.corps * .01 * dt;
      if (a.E < .12 && a.corps > AREA(a.sp.taille * u) * .6) a.corps -= a.corps * .004 * dt;
      // asexué : bourgeonnement quand tout va bien (si la reproduction est active et sans parade dans le répertoire)
      if (w.cfg.repro && !a.rep.has('parade') && a.E > a.g.seuil + .15 && a.age > a.sp.maturite && a.dernRepro < w.t - 20 && w.pop.length < w.cfg.N) reproduit(w, a, null);
      if (!w.cfg.repro && !w.cfg.mort) { /* ni mort ni naissance : population figée */ }
      if (a.outil && a.outil.mort) a.outil = null;
      a.corps = Math.max(a.corps, 1);
    }
    naissancesEtMorts(w, dt);
  }

  /* ── 12. Rendu vectoriel d'un individu (unités locales : rayon = 1, cadre = [-1.8, 1.8]) ─────────────────── */
  const CADRE = 1.8, FPS = 12.5;
  function hash(n) { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; }
  function polyForme(forme, cotes, rot, jit, sd, scx, scy) {
    const pts = [], n = forme === 'disque' || forme === 'anneau' ? 28 : forme === 'etoile' ? Math.max(5, cotes) * 2 : Math.max(3, cotes);
    for (let i = 0; i < n; i++) {
      let r = 1; if (forme === 'etoile') r = i % 2 ? .45 : 1;
      const an = rot + i / n * TAU, j = (k) => (hash(sd + i * 7 + k) - .5) * 2 * jit;
      pts.push([Math.cos(an) * r * scx + j(1), Math.sin(an) * r * scy + j(2)]);
    }
    return pts;
  }
  function prims(w, a, opt) {
    const img = Math.floor(w.t * FPS), sd = (a.id * 977 + img * 131) | 0;
    const P = [], R = w.rnd;
    let alpha = clamp(a.apparu, 0, 1) * (a.submit > 0 ? .75 : 1) * (1 - .62 * a.camo) * (a.sous ? .35 : 1);
    const sp = a.mimic || a.sp, forme = sp.forme, cotes = sp.cotes || 5;
    let tr = .035 + (a.m === 'evasion' || a.m === 'feinte' ? .035 : 0) + (a.stun > 0 ? .05 : 0) - (a.gele ? .03 : 0) - (a.camo > .5 ? .015 : 0);
    tr = Math.max(.004, tr);
    const disp = a.display, sc = 1 + .55 * disp, hop = a.air ? .78 : 1;
    const rot = a.h + (forme === 'poly' || forme === 'trait' || forme === 'croix' || forme === 'etoile' ? 0 : 0) + (a.m === 'agonistique' ? Math.sin(w.t * 9) * .3 : 0);
    const sx = sc * (a.air ? 1.18 : 1), sy = sc * hop;
    if (a.sous) {   // sous terre : anneau pointillé
      for (let i = 0; i < 10; i++) { const an = i / 10 * TAU + w.t * .4; P.push({ k: 'seg', x1: Math.cos(an) * .55, y1: Math.sin(an) * .55, x2: Math.cos(an + .3) * .55, y2: Math.sin(an + .3) * .55 }); }
      return { prims: P, alpha: .6, lw: 1.4, couleur: a.sp.couleur, etiq: etiquette(a) };
    }
    const place = pts => pts.map(p => { const c = Math.cos(rot), s = Math.sin(rot); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; });
    const tourne = (x, y) => [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
    const sansCorps = !!(opt && opt.sansCorps && sp.gen);   // le corps est un signe du générateur USTp, dessiné par l'hôte
    if (sansCorps) { /* surcouche seule */ }
    else if (forme === 'disque') P.push({ k: 'poly', pts: place(polyForme('disque', 0, 0, tr, sd, sx, sy)), clos: 1 });
    else if (forme === 'anneau') { P.push({ k: 'poly', pts: place(polyForme('disque', 0, 0, tr, sd, sx, sy)), clos: 1 }); P.push({ k: 'poly', pts: place(polyForme('disque', 0, 0, tr * .8, sd + 3, .62 * sx, .62 * sy)), clos: 1 }); }
    else if (forme === 'poly' || forme === 'etoile') P.push({ k: 'poly', pts: place(polyForme(forme, cotes, -Math.PI / 2, tr, sd, sx, sy)), clos: 1 });
    else if (forme === 'croix') { const j = k => (hash(sd + k) - .5) * 2 * tr; const A = tourne(-1.1 * sx, 0), B = tourne(1.1 * sx, 0), C = tourne(0, -1.1 * sy), D = tourne(0, 1.1 * sy); P.push({ k: 'seg', x1: A[0] + j(1), y1: A[1] + j(2), x2: B[0] + j(3), y2: B[1] + j(4) }); P.push({ k: 'seg', x1: C[0] + j(5), y1: C[1] + j(6), x2: D[0] + j(7), y2: D[1] + j(8) }); }
    else { const j = k => (hash(sd + k) - .5) * 2 * tr; const A = tourne(-1.3 * sx, 0), B = tourne(1.3 * sx, 0); P.push({ k: 'seg', x1: A[0] + j(1), y1: A[1] + j(2), x2: B[0] + j(3), y2: B[1] + j(4) }); P.push({ k: 'pt', x: j(5) * 2, y: j(6) * 2, r: .06 }); }
    // spikes d'un display (agonistique, sursaut)
    if (disp > .25) for (let i = 0; i < 12; i++) { const an = i / 12 * TAU + w.t * 2; P.push({ k: 'seg', x1: Math.cos(an) * (1.02 * sc), y1: Math.sin(an) * (1.02 * sc), x2: Math.cos(an) * (1.02 * sc + .3 * disp), y2: Math.sin(an) * (1.02 * sc + .3 * disp) }); }
    // digestion : petites formes avalées à l'intérieur
    a.digest.forEach((d, i) => { const k = i / Math.max(1, a.digest.length) * TAU + w.t * .3, rr = .32, cx = Math.cos(k) * .28, cy = Math.sin(k) * .28, p = clamp(d.t / d.T, 0, 1); P.push({ k: 'poly', pts: polyForme(d.sp.forme === 'disque' || d.sp.forme === 'anneau' ? 'disque' : d.sp.forme === 'poly' ? 'poly' : 'poly', d.sp.cotes || 4, w.t, 0, 0, rr * (1 - p * .5), rr * (1 - p * .5)).map(q => [q[0] + cx, q[1] + cy]), clos: 1, alpha: .75 }); });
    // outil porté, étourdissement, liens
    if (a.outil) { const an = w.t * 2; P.push({ k: 'pt', x: Math.cos(an) * 1.45, y: Math.sin(an) * 1.45, r: .1 }); }
    if (a.stun > 0) { const an = w.t * 6; P.push({ k: 'seg', x1: -.25, y1: -1.45, x2: .25, y2: -1.05 }); P.push({ k: 'seg', x1: .25, y1: -1.45, x2: -.25, y2: -1.05 }); }
    const lien = (a.m === 'toilettage' || a.m === 'parade' || a.m === 'chaine') && a.lienA ? a.lienA : null;
    if (lien) { const an = Math.atan2(lien.y - a.y, lien.x - a.x); P.push({ k: 'seg', x1: Math.cos(an) * 1.05, y1: Math.sin(an) * 1.05, x2: Math.cos(an) * 1.6, y2: Math.sin(an) * 1.6 }); }
    if (a.m === 'parade') { const an = w.t * 4; P.push({ k: 'arc', r: 1.35, a1: an, a2: an + 1.1 }); P.push({ k: 'arc', r: 1.55, a1: -an, a2: -an + .8 }); }
    return { prims: P, alpha, lw: 1.7, couleur: a.sp.couleur, etiq: etiquette(a), sc: 1, squash: a.squash || 0, sqA: a.sqA || 0 };
  }
  function etiquette(a) { return COURT[a.m] || a.m.slice(0, 3); }
  /** Un déchet (rejet / cadavre / manne) : petite forme du signe d'origine, éteinte. */
  function primsDechet(w, p) {
    const img = Math.floor(w.t * FPS), sd = (Math.floor(p.ph * 1000) + img * 131) | 0, sp = p.sp;
    const f = sp.forme, P = [], j = .06;
    if (f === 'disque' || f === 'anneau') P.push({ k: 'poly', pts: polyForme('disque', 0, p.ph, j, sd, 1, 1), clos: 1 });
    else if (f === 'poly' || f === 'etoile') P.push({ k: 'poly', pts: polyForme(f, sp.cotes || 4, p.ph + w.t * .3, j, sd, 1, 1), clos: 1 });
    else P.push({ k: 'seg', x1: -1, y1: 0, x2: 1, y2: 0 });
    const fade = clamp((p.vie - p.age) / 12, 0, 1);
    return { prims: P, alpha: .55 * fade, lw: 1.2, couleur: sp.couleur, rot: p.ph + w.t * .3 };
  }

  /* ── 13. Émetteurs : SVG (balisage) et canvas ─────────────────────────────────────────────────────────────── */
  function svg(P, opt) {
    opt = opt || {};
    const col = (opt.couleur || P.couleur || '#fff'), lw = (P.lw || 1.6) * (opt.epaisseur || 1);
    let s = '<g stroke="' + col + '" stroke-width="' + lw.toFixed(2) + '" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="' + (P.alpha != null ? P.alpha.toFixed(2) : 1) + '">';
    const ve = ' vector-effect="non-scaling-stroke"';
    for (const p of P.prims) {
      const op = p.alpha != null ? ' opacity="' + p.alpha + '"' : '';
      if (p.k === 'poly') s += '<polyline' + ve + op + ' points="' + p.pts.concat(p.clos ? [p.pts[0]] : []).map(q => q[0].toFixed(3) + ',' + q[1].toFixed(3)).join(' ') + '"/>';
      else if (p.k === 'seg') s += '<line' + ve + op + ' x1="' + p.x1.toFixed(3) + '" y1="' + p.y1.toFixed(3) + '" x2="' + p.x2.toFixed(3) + '" y2="' + p.y2.toFixed(3) + '"/>';
      else if (p.k === 'pt') s += '<circle' + ve + ' cx="' + p.x.toFixed(3) + '" cy="' + p.y.toFixed(3) + '" r="' + p.r + '" fill="' + col + '"/>';
      else if (p.k === 'arc') { const x1 = Math.cos(p.a1) * p.r, y1 = Math.sin(p.a1) * p.r, x2 = Math.cos(p.a2) * p.r, y2 = Math.sin(p.a2) * p.r; s += '<path' + ve + ' d="M' + x1.toFixed(3) + ' ' + y1.toFixed(3) + 'A' + p.r + ' ' + p.r + ' 0 ' + ((p.a2 - p.a1) > Math.PI ? 1 : 0) + ' 1 ' + x2.toFixed(3) + ' ' + y2.toFixed(3) + '"/>'; }
    }
    return s + '</g>';
  }
  /** Même dessin sur un contexte canvas 2D. (cx, cy) = centre en px ; scale = px par unité locale (rayon = scale). */
  function dessine(ctx, P, cx, cy, scale, couleur) {
    ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = (P.alpha != null ? P.alpha : 1);
    ctx.strokeStyle = couleur || P.couleur || '#fff'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = (P.lw || 1.6); ctx.lineCap = ctx.lineJoin = 'round';
    const X = v => v * scale;
    for (const p of P.prims) {
      const ga = ctx.globalAlpha; if (p.alpha != null) ctx.globalAlpha = ga * p.alpha;
      if (p.k === 'poly') { ctx.beginPath(); p.pts.forEach((q, i) => i ? ctx.lineTo(X(q[0]), X(q[1])) : ctx.moveTo(X(q[0]), X(q[1]))); if (p.clos) ctx.closePath(); ctx.stroke(); }
      else if (p.k === 'seg') { ctx.beginPath(); ctx.moveTo(X(p.x1), X(p.y1)); ctx.lineTo(X(p.x2), X(p.y2)); ctx.stroke(); }
      else if (p.k === 'pt') { ctx.beginPath(); ctx.arc(X(p.x), X(p.y), Math.max(1, X(p.r)), 0, TAU); ctx.fill(); }
      else if (p.k === 'arc') { ctx.beginPath(); ctx.arc(0, 0, X(p.r), p.a1, p.a2); ctx.stroke(); }
      ctx.globalAlpha = ga;
    }
    ctx.restore();
  }

  /* ── 14. Sérialisation (espèces + réglages ; les individus ne sont pas sauvegardés) ──────────────────────── */
  function exporte(w) { return JSON.parse(JSON.stringify({ v: 1, cfg: w.cfg, especes: w.especes })); }
  function importe(w, d) { if (!d) return; if (d.cfg) { Object.assign(w.cfg, d.cfg, { pause: false }); if (w.cfg.eco) { w.cfg.eco.act = false; w.cfg.eco.suit = false; } } if (d.especes && d.especes.length) w.especes = d.especes; w.especes.forEach(s => { s.mat = Object.assign({}, MAT0, s.mat || (s.gen ? matiereDe(s.gen) : null)); }); }

  root.USTC = { version: '0.4', matiereDe, matVersGen, MAT0, pose: (w, sp, x, y, opt) => cree(w, sp, x, y, null, opt), BEH, CATS, COURT, CADRE, monde, especesParDefaut, peuple, cree, pas, prims, primsDechet, svg, dessine, exporte, importe, especeDe, rayon, AREA, tue };
})(typeof window !== 'undefined' ? window : globalThis);

/* USTC:END */
