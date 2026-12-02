/* ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
 * 🟦 SECTION 93 — GRAPH PANEL (v120): every node and param of UST.graph in ONE uniform list
 *
 * Top bar ⬡ Graphe. One row = one param, always the same controls, whatever its family:
 *   [label]  [value box (drag / click to type / right-click = range)]  [◇ operator]  [M = MIDI learn]
 * Hover the label to see its path (what OSC and the JSON use); click the label = copy the path.
 * ◇ links the param to an operator of the project bank (mode Plage a → b, ± bipolar, + add, × multiply), at the graph level.
 * FX params keep their own ◇ in the FX card too (same bank): use one or the other, not both (docs/AUDIT.md).
 * Footer: MIDI on / off and the last control seen · WebSocket bridge for OSC · export / import of the graph as JSON.
 * ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════ */
const GRP = { open: false, kind: '', q: '', fold: {}, el: null, x: null, y: 70 };
const grEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GR_KINDS = [['', 'Tout'], ['transport', 'Transport'], ['op', 'Op.'], ['fx', 'FX'], ['plane', 'Plans'], ['point', 'Points'], ['u2live', 'USTp.2 vivants'], ['tmn', 'TMN']];
const GR_MODES = [['plage', 'Plage a → b'], ['bip', '± autour'], ['add', '+ ajoute'], ['mul', '× multiplie']];

function grBuild() {
  const el = document.createElement('div');
  el.id = 'gr-panel'; el.className = 'gr-panel'; el.style.display = 'none';
  el.innerHTML = '<div class="gr-h"><span class="gr-t">⬡ Graphe</span><span class="gr-sub">tous les réglages · MIDI · OSC · JSON</span><span class="gr-x" title="Fermer">×</span></div>' +
    '<div class="gr-filt">' + GR_KINDS.map(([k, l]) => '<span class="gr-k' + (k === GRP.kind ? ' on' : '') + '" data-k="' + k + '">' + l + '</span>').join('') + '<input class="gr-q" placeholder="Chercher…"></div>' +
    '<div class="gr-list"></div>' +
    '<div class="gr-foot">' +
      '<div class="gr-fr"><b>MIDI</b><button class="toggle-btn" data-a="midi">Activer</button><span class="gr-st" data-st="midi">—</span></div>' +
      '<div class="gr-fr"><b>OSC</b><input class="gr-url" value="ws://localhost:8765" title="Adresse du pont WebSocket (node tools/osc-bridge.js)"><button class="toggle-btn" data-a="ws">Connecter</button><span class="gr-st" data-st="ws">off</span></div>' +
      '<div class="gr-fr"><b>JSON</b><button class="toggle-btn" data-a="export" title="Le graphe (structure + valeurs + liens) : docs/GRAPH.md">Exporter</button><button class="toggle-btn" data-a="import" title="Applique les valeurs d\'un fichier ust-graph">Importer…</button><button class="toggle-btn" data-a="remote" title="Ouvre une télécommande (même origine) : tablette, 2e écran">Télécommande</button></div>' +
    '</div>';
  document.body.appendChild(el);
  GRP.el = el;
  // drag by the title bar
  el.querySelector('.gr-h').addEventListener('pointerdown', e => {
    if (e.target.closest('.gr-x')) return;
    const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => { GRP.x = Math.max(0, Math.min(innerWidth - 80, ev.clientX - dx)); GRP.y = Math.max(0, Math.min(innerHeight - 30, ev.clientY - dy)); grPlace(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  el.querySelector('.gr-x').onclick = () => grToggle(false);
  el.querySelector('.gr-filt').addEventListener('click', e => { const k = e.target.closest('.gr-k'); if (!k) return; GRP.kind = k.dataset.k; el.querySelectorAll('.gr-k').forEach(x => x.classList.toggle('on', x === k)); grRender(); });
  el.querySelector('.gr-q').addEventListener('input', e => { GRP.q = e.target.value.trim().toLowerCase(); grRender(); });
  el.querySelector('.gr-foot').addEventListener('click', grFoot);
  const L = el.querySelector('.gr-list');
  L.addEventListener('input', grInput); L.addEventListener('change', grInput);
  L.addEventListener('click', e => {
    const h = e.target.closest('.gr-nh'); if (h) { GRP.fold[h.dataset.n] = h.dataset.f !== '1'; grRender(); return; }
    const lb = e.target.closest('.gr-pl'); if (lb) { const p = lb.closest('.gr-p').dataset.p; try { navigator.clipboard.writeText(p); } catch (x) {} lb.classList.add('cp'); setTimeout(() => lb.classList.remove('cp'), 600); return; }
    const m = e.target.closest('.gr-m'); if (m) grLearn(m.closest('.gr-p').dataset.p, m, e.altKey);
  });
  UST.graph.on(e => { if (!GRP.open) return; if (e.type === 'nodes') grRenderSoon(); });
  UST.bridge.onStatus(s => { const x = el.querySelector('[data-st=ws]'); if (x) x.textContent = s; el.querySelector('[data-a=ws]').textContent = s === 'connecté' ? 'Déconnecter' : 'Connecter'; });
  UST.midi.on(key => { const x = el.querySelector('[data-st=midi]'); if (x) x.textContent = UST.midi.inputs().join(', ') + ' · ' + key; });
  // values moved elsewhere (mouse in the player, operators, MIDI, OSC): the open panel follows, 8 times a second
  setInterval(() => { if (GRP.open && !document.hidden) grValues(); }, 125);
}
function grPlace() { const el = GRP.el; if (GRP.x == null) GRP.x = Math.max(10, innerWidth - 420); el.style.left = GRP.x + 'px'; el.style.top = GRP.y + 'px'; }
function grToggle(on) {
  if (!GRP.el) grBuild();
  GRP.open = on == null ? !GRP.open : on;
  GRP.el.style.display = GRP.open ? 'flex' : 'none';
  document.getElementById('btn-graph')?.classList.toggle('on', GRP.open);
  if (GRP.open) { grPlace(); UST.graph.changed(); grRender(); }
}
let grRT = 0;
function grRenderSoon() { if (!grRT) grRT = setTimeout(() => { grRT = 0; grRender(); }, 120); }
function grFmt(P, v) { return P.step && P.step < 1 ? (+v).toFixed(Math.min(4, Math.max(0, -Math.floor(Math.log10(P.step))))) : String(Math.round(+v)); }
function grRow(n, k, P) {
  const path = n.id + '/' + k, v = P.get(), L = UST.graph.links()[path], mk = UST.midi.bindingOf(path);
  let ctl;
  if (P.type === 'number') ctl = '<input type="range" data-v min="' + P.min + '" max="' + P.max + '" step="' + (P.step || 'any') + '" value="' + v + '">';
  else if (P.type === 'enum') ctl = '<select data-v>' + P.options.map(o => '<option value="' + grEsc(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + grEsc(o.label) + '</option>').join('') + '</select>';
  else if (P.type === 'bool') ctl = '<input type="checkbox" data-v' + (v ? ' checked' : '') + '>';
  else if (P.type === 'trigger') ctl = '<button class="toggle-btn" data-v>▶</button>';
  else ctl = '<input data-v value="' + grEsc(v) + '">';
  const ops = projOps || [];
  let h = '<div class="gr-p' + (L ? ' lk' : '') + '" data-p="' + grEsc(path) + '"><span class="gr-pl" title="' + grEsc(path) + ' — clic : copier le chemin">' + grEsc(P.label) + (P.unit ? ' <i>' + grEsc(P.unit) + '</i>' : '') + '</span><span class="gr-pc">' + ctl + '</span>' +
    (P.type === 'number' ? '<select class="gr-op' + (L ? ' on' : '') + '" data-l="op" title="Opérateur de la banque du projet qui fait varier ce réglage"><option value="">◇</option>' + ops.map(o => '<option value="' + o.id + '"' + (L && L.op === o.id ? ' selected' : '') + '>◇ ' + grEsc(o.nom || o.type) + '</option>').join('') + '</select>' : '<span class="gr-op-x"></span>') +
    '<span class="gr-m' + (mk ? ' on' : '') + '" title="' + (mk ? 'MIDI : ' + mk + ' — clic : réapprendre, Alt+clic : délier' : 'MIDI learn : clic puis bouger un bouton / fader / pad') + '">M</span></div>';
  if (L) {
    const lo = Math.min(P.min, L.a ?? P.min), hi = Math.max(P.max, L.b ?? P.max), span = P.max - P.min;
    h += '<div class="gr-lk" data-p="' + grEsc(path) + '"><select data-l="m">' + GR_MODES.map(([m, l]) => '<option value="' + m + '"' + (L.m === m ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
      (L.m === 'plage' ? '<span>a</span><input type="range" data-l="a" min="' + lo + '" max="' + hi + '" step="' + (P.step || 'any') + '" value="' + (L.a ?? P.min) + '"><span>b</span><input type="range" data-l="b" min="' + lo + '" max="' + hi + '" step="' + (P.step || 'any') + '" value="' + (L.b ?? P.max) + '">'
        : '<span>' + (L.m === 'mul' ? 'profondeur' : 'amplitude') + '</span><input type="range" data-l="d" min="' + (L.m === 'mul' ? 0 : -span) + '" max="' + (L.m === 'mul' ? 1 : span) + '" step="' + (L.m === 'mul' ? .01 : (P.step || 'any')) + '" value="' + (L.d ?? (L.m === 'mul' ? 1 : span / 4)) + '">') +
      '<span class="gr-base">base ' + grFmt(P, UST.graph.base(path)) + '</span></div>';
  }
  return h;
}
function grRender() {
  if (!GRP.el || !GRP.open) return;
  const L = GRP.el.querySelector('.gr-list'), st = L.scrollTop, q = GRP.q;
  let h = '';
  for (const n of UST.graph.list(GRP.kind || undefined)) {
    const keys = Object.keys(n.params).filter(k => !q || (n.label + ' ' + n.params[k].label + ' ' + n.id + '/' + k).toLowerCase().includes(q));
    if (!keys.length) continue;
    const folded = GRP.fold[n.id] ?? (n.kind === 'point' || n.kind === 'fx');
    h += '<div class="gr-n"><div class="gr-nh" data-n="' + grEsc(n.id) + '" data-f="' + (folded ? 1 : 0) + '"><span class="gr-tw">' + (folded && !q ? '▸' : '▾') + '</span>' + (n.color ? '<span class="gr-dot" style="background:' + grEsc(n.color) + '"></span>' : '') + grEsc(n.label) + '<span class="gr-id">' + grEsc(n.id) + '</span></div>';
    if (!folded || q) h += keys.map(k => grRow(n, k, n.params[k])).join('');
    h += '</div>';
  }
  L.innerHTML = h || '<div class="gr-empty">Rien à régler ici pour l\'instant.</div>';
  L.scrollTop = st;
}
/** Light refresh of the shown values (no rebuild): what moved elsewhere. Skips the control being edited. */
function grValues() {
  GRP.el.querySelectorAll('.gr-p').forEach(r => {
    const P = UST.graph.param(r.dataset.p), c = r.querySelector('[data-v]'); if (!P || !c || c === document.activeElement) return;
    const v = P.get();
    if (c.type === 'checkbox') c.checked = !!v;
    else if (c.tagName === 'SELECT') { if (c.value !== String(v)) c.value = String(v); }
    else if (c.type === 'range') { if (+c.value !== +v) { c.value = v; scrubRefresh(c); } }
  });
}
function grInput(e) {
  const t = e.target, r = t.closest('[data-p]'); if (!r) return;
  const path = r.dataset.p, P = UST.graph.param(path); if (!P) return;
  if (t.hasAttribute('data-v')) {
    if (t.tagName === 'BUTTON') return;
    UST.graph.set(path, t.type === 'checkbox' ? t.checked : t.tagName === 'SELECT' && P.options && typeof P.options[0].value === 'number' ? +t.value : t.type === 'range' ? +t.value : t.value, 'ui');
    return;
  }
  const l = t.dataset.l; if (!l || (e.type === 'input' && t.tagName === 'SELECT')) return;
  const cur = UST.graph.links()[path];
  if (l === 'op') { UST.graph.link(path, t.value ? Object.assign({ m: 'plage', a: P.min, b: P.max }, cur, { op: t.value }) : null); grRender(); return; }
  if (!cur) return;
  const nl = Object.assign({}, cur);
  if (l === 'm') { nl.m = t.value; if (nl.m !== 'plage' && nl.d == null) nl.d = nl.m === 'mul' ? 1 : (P.max - P.min) / 4; UST.graph.link(path, nl); grRender(); return; }
  nl[l] = +t.value; UST.graph.links()[path] = nl;   // a / b / d: no re-render while dragging
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.gr-list button[data-v]')) { const p = e.target.closest('.gr-p').dataset.p; UST.graph.set(p, 1, 'ui'); } });
function grLearn(path, el, unbind) {
  if (unbind) { UST.midi.unbind(path); grRender(); return; }
  const go = () => { el.classList.add('learn'); el.textContent = '…'; UST.midi.learn(path, (p, key) => { grRender(); const x = GRP.el.querySelector('[data-st=midi]'); if (x) x.textContent = 'appris : ' + key + ' → ' + p; }); };
  if (UST.midi.enabled) go();
  else UST.midi.enable().then(() => { grMidiStatus(); go(); }).catch(err => uiAlert(err.message || String(err)));
}
function grMidiStatus() { const x = GRP.el.querySelector('[data-st=midi]'), b = GRP.el.querySelector('[data-a=midi]'); if (x) x.textContent = UST.midi.enabled ? (UST.midi.inputs().join(', ') || 'aucune entrée') : '—'; if (b) b.classList.toggle('on', UST.midi.enabled); }
function grFoot(e) {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'midi') UST.midi.enable().then(grMidiStatus).catch(err => uiAlert(err.message || String(err)));
  else if (a === 'ws') { if (UST.bridge.status === 'connecté') UST.bridge.disconnect(); else UST.bridge.connect(GRP.el.querySelector('.gr-url').value.trim()); }
  else if (a === 'export') {
    const blob = new Blob([JSON.stringify(UST.graph.toJSON(), null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a');
    l.href = u; l.download = 'ust-graph.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  } else if (a === 'import') {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then(t => { const d = JSON.parse(t); const n = UST.graph.apply(d, 'import'); if (d.links) UST.graph.loadLinks({ links: d.links }); grRender(); uiAlert(n + ' valeur(s) appliquée(s).'); }).catch(err => uiAlert('Fichier illisible : ' + err.message)); };
    i.click();
  } else if (a === 'remote') grRemote();
}
/** A remote control in a new window of the same origin: big faders for the params chosen with ★ … here: the transport,
 *  the operators and the planes. It talks to the player through BroadcastChannel only (no server). */
function grRemote() {
  const w = window.open('', 'ust-remote', 'width=420,height=720'); if (!w) { uiAlert('Fenêtre bloquée par le navigateur.'); return; }
  const doc = UST.graph.toJSON(), rows = [];
  for (const n of doc.nodes) if (n.kind !== 'point') for (const k in n.params) { const P = n.params[k]; if (P.type === 'number') rows.push({ path: n.id + '/' + k, label: n.label + ' · ' + P.label, P }); }
  w.document.open();
  w.document.write('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>UST — télécommande</title><style>body{margin:0;background:#111;color:#ddd;font:14px system-ui;padding:12px}h1{font-size:15px;margin:0 0 10px;color:#8bf}.r{margin:10px 0}.r b{display:block;font-weight:400;font-size:12px;color:#999;margin-bottom:4px}.r input{width:100%;height:36px;accent-color:#78b4ff}.r span{float:right;color:#8bf}</style><h1>⬡ UST Player — télécommande</h1><div id=L></div><script>' +
    'const rows=' + JSON.stringify(rows) + ',bc=new BroadcastChannel("ust-graph"),L=document.getElementById("L");' +
    'L.innerHTML=rows.map((r,i)=>\'<div class=r><b>\'+r.label.replace(/</g,"&lt;")+\'<span id=v\'+i+\'>\'+(+r.P.value).toFixed(2)+\'</span></b><input type=range data-i=\'+i+\' min=\'+r.P.min+\' max=\'+r.P.max+\' step=\'+(r.P.step||"any")+\' value=\'+r.P.value+\'></div>\').join("");' +
    'L.oninput=e=>{const i=+e.target.dataset.i,r=rows[i];bc.postMessage({type:"set",path:r.path,value:+e.target.value});document.getElementById("v"+i).textContent=(+e.target.value).toFixed(2)};' +
    'bc.onmessage=e=>{const m=e.data;if(m.type!=="value")return;const i=rows.findIndex(r=>r.path===m.path);if(i<0)return;const s=L.querySelector("[data-i=\\""+i+"\\"]");if(s&&document.activeElement!==s){s.value=m.value;document.getElementById("v"+i).textContent=(+m.value).toFixed(2)}};' +
    '<\/script>');
  w.document.close();
}
// top-bar button, right after « Op. »
(function () {
  const ops = document.getElementById('btn-ops'); if (!ops) return;
  const b = document.createElement('button');
  b.className = 'toggle-btn'; b.id = 'btn-graph'; b.textContent = '⬡ Graphe';
  b.title = 'Graphe : tous les réglages du projet dans une seule liste — opérateurs, MIDI learn, OSC, export JSON';
  ops.insertAdjacentElement('afterend', b);
  b.addEventListener('click', () => grToggle());
})();
