// ===== 13s ENREGISTREMENT DES SORTIES (bounce) (v112) =====
// Records one output as it plays: H.264 / VP9 in real time (MediaRecorder, written to disk as it comes), or a JPEG / PNG
// sequence written image by image into a folder; ProRes 422 HQ / 4444 is made from such a sequence (ffmpeg in the browser
// for short takes, or the « faire_video.command » script written next to the images). The export folder is asked first
// (Chrome / Edge); an optional cache folder receives the images of the ProRes takes. Without folder access (Safari,
// Firefox) the take is downloaded at the end (kept in memory meanwhile).
// Lean: nothing runs while not recording; while recording, the scene is painted ONCE per frame at the recording size and
// the window of that output lays this image down instead of painting the scene a second time.
const REC_FMT = {
  mp4: { l: 'H.264 (MP4) — temps réel', kind: 'mr', ext: 'mp4', mimes: ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.4d0033', 'video/mp4;codecs=avc1', 'video/mp4', 'video/x-matroska;codecs=avc1', 'video/webm;codecs=h264'] },
  webm: { l: 'VP9 (WebM) — temps réel', kind: 'mr', ext: 'webm', mimes: ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'] },
  jpg: { l: 'Suite JPEG', kind: 'seq', type: 'image/jpeg', ext: 'jpg' },
  png: { l: 'Suite PNG (alpha possible)', kind: 'seq', type: 'image/png', ext: 'png', alpha: true },
  prhq: { l: 'ProRes 422 HQ (via images)', kind: 'seq', type: 'image/jpeg', ext: 'jpg', prores: 'hq' },
  pr4: { l: 'ProRes 4444 + alpha (via images)', kind: 'seq', type: 'image/png', ext: 'png', prores: 'a4', alpha: true }
};
const REC_Q = { std: { l: 'Standard', br: 10, jq: .85 }, hi: { l: 'Haute', br: 25, jq: .92 }, max: { l: 'Max', br: 60, jq: .98 } };
var REC = (function () {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('ustplayer.rec') || '{}'); } catch (e) {}
  return { on: false, out: s.out || 'main', fmt: REC_FMT[s.fmt] ? s.fmt : 'mp4', res: s.res || 1, q: REC_Q[s.q] ? s.q : 'hi', alpha: !!s.alpha, dir: null, cache: null, n: 0, drop: 0, pending: 0, last: null, busy: false };
})();
function recSaveCfg() { try { localStorage.setItem('ustplayer.rec', JSON.stringify({ out: REC.out, fmt: REC.fmt, res: REC.res, q: REC.q, alpha: REC.alpha })); } catch (e) {} }
const REC_DIR_OK = typeof window.showDirectoryPicker === 'function';
function recMime(F) { if (typeof MediaRecorder === 'undefined') return ''; for (const m of F.mimes || []) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} } return ''; }
/* ---- folders: remembered between sessions (IndexedDB), permission asked again on REC ---- */
function recIdb(op, k, v) {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('ustplayer-rec', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('h');
      rq.onsuccess = () => { try { const tx = rq.result.transaction('h', op === 'get' ? 'readonly' : 'readwrite'), st = tx.objectStore('h'), r = op === 'get' ? st.get(k) : op === 'del' ? st.delete(k) : st.put(v, k); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } };
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
if (REC_DIR_OK) { recIdb('get', 'dir').then(h => { if (h) { REC.dir = h; recUI(); } }); recIdb('get', 'cache').then(h => { if (h) { REC.cache = h; recUI(); } }); }
async function recPick(which) {
  if (!REC_DIR_OK) { kbToast('Choix de dossier : Chrome / Edge seulement — ici la prise sera téléchargée à la fin'); return false; }
  try {
    const h = await window.showDirectoryPicker({ id: 'ust-rec-' + which, mode: 'readwrite' });
    REC[which] = h; recIdb('put', which, h); recUI(); return true;
  } catch (e) { return false; }
}
async function recPerm(h) {
  if (!h) return false;
  try { if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return true; return (await h.requestPermission({ mode: 'readwrite' })) === 'granted'; } catch (e) { return false; }
}
function recStamp() { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }
async function recWrite(dir, name, data) { const fh = await dir.getFileHandle(name, { create: true }), w = await fh.createWritable(); await w.write(data); await w.close(); }
function recScript(T) {
  const a = T.prores ? XP_FMT[T.prores].args.join(' ') : '-c:v libx264 -pix_fmt yuv420p -crf 16 -preset slow', ext = T.prores ? 'mov' : 'mp4';
  return '#!/bin/bash\n# UST Player — fabrique la vidéo à partir des images de ce dossier (il faut ffmpeg : brew install ffmpeg)\n# Terminal : sh faire_video.command\ncd "$(dirname "$0")"\n' +
    'ffmpeg -y -framerate ' + T.fps + ' -i images/' + T.take + '_%06d.' + T.ext + ' ' + a + ' "' + T.take + '.' + ext + '" && echo "Fait : ' + T.take + '.' + ext + '"\n';
}
/* ---- start / stop ---- */
async function recStart() {
  if (REC.on || REC.busy) return;
  const F = REC_FMT[REC.fmt], o = OUTS.find(x => x.id === REC.out) || OUTS[0];
  REC.out = o.id;
  if (F.kind === 'mr' && !recMime(F)) { typeof uiAlert === 'function' ? uiAlert('Ce navigateur ne sait pas enregistrer en ' + F.l + '. Essayez VP9 (WebM) ou une suite d\'images.') : kbToast('Format indisponible dans ce navigateur'); return; }
  REC.busy = true;
  try {
    let dir = null;
    if (REC_DIR_OK) {
      if (!REC.dir && !(await recPick('dir'))) { kbToast('Enregistrement : choisissez d\'abord le dossier d\'export'); return; }
      if (!(await recPerm(REC.dir))) { kbToast('Accès au dossier d\'export refusé'); return; }
      dir = REC.dir;
      if (F.prores && REC.cache && !(await recPerm(REC.cache))) REC.cache = null;
    }
    const fps = Math.max(1, Math.round(outFPS || 25)), W = Math.max(2, Math.round(outW * REC.res / 2) * 2), H = Math.max(2, Math.round(outH * REC.res / 2) * 2);
    const take = xpNom(o.name) + '_' + recStamp(), cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const T = REC.cur = { F, fmt: REC.fmt, take, fps, W, H, cv, ctx: cv.getContext('2d', { alpha: !!(F.alpha && REC.alpha) }), alpha: !!(F.alpha && REC.alpha), q: REC_Q[REC.q], dir, ext: F.ext, prores: F.prores, files: [], chunks: [], wq: Promise.resolve(), err: '' };
    if (F.kind === 'mr') {
      const mime = recMime(F), st = cv.captureStream(0);
      T.track = st.getVideoTracks()[0];
      T.mr = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: Math.round(T.q.br * 1e6 * Math.max(.25, REC.res * REC.res)) });
      if (/mp4/.test(mime)) T.ext = 'mp4'; else if (/matroska/.test(mime)) T.ext = 'mkv'; else T.ext = 'webm';
      if (dir) { const fh = await dir.getFileHandle(take + '.' + T.ext, { create: true }); T.wr = await fh.createWritable(); }
      T.mr.ondataavailable = e => { if (!e.data || !e.data.size) return; if (T.wr) T.wq = T.wq.then(() => T.wr.write(e.data)).catch(er => { T.err = String(er && er.message || er); }); else T.chunks.push(e.data); };
      T.mr.start(1000);
    } else if (dir) {
      const base = F.prores && REC.cache ? REC.cache : dir;
      T.takeDir = await base.getDirectoryHandle(take, { create: true });
      T.imgDir = await T.takeDir.getDirectoryHandle('images', { create: true });
    }
    T.done = new Set();
    REC.on = true; REC.n = 0; REC.drop = 0; REC.pending = 0; REC.t0 = performance.now(); REC.next = REC.t0; REC.last = null;
    REC.busy = false;   // v112b: the Stop button must not be drawn « busy »
    recUI();
    kbToast('● REC — ' + o.name + ' · ' + F.l);
  } catch (e) { kbToast('Enregistrement impossible : ' + (e && e.message || e)); REC.cur = null; REC.on = false; }
  finally { REC.busy = false; recUI(); }
}
async function recStop() {
  if (!REC.on) return;
  REC.on = false; REC.busy = true; recUI();
  const T = REC.cur, dur = (performance.now() - REC.t0) / 1000, st = m => { const e = document.getElementById('rec-st'); if (e) e.textContent = m; };
  const lim = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  st('Finalisation de la prise…');
  try {
    if (T.mr) {
      await lim(new Promise(r => { T.mr.onstop = r; try { if (T.mr.state === 'inactive') r(); else T.mr.stop(); } catch (e) { r(); } }), 4000);
      T.track && T.track.stop();
      await lim(T.wq, 20000);
      if (T.wr) await T.wr.close();
      else xpSave(new Blob(T.chunks, { type: T.mr.mimeType || 'video/webm' }), T.take + '.' + T.ext);
      REC.last = { take: T.take, file: T.take + '.' + T.ext, n: REC.n, dur, inDir: !!T.wr };
    } else {
      for (let k = 0; REC.pending > 0 && k < 1200; k++) { if (k % 10 === 0) st('Écriture des images… ' + REC.pending); await new Promise(r => setTimeout(r, 50)); }
      // v112b: the numbering follows the clock; images that could not be written (machine too busy) are filled with the
      // previous one, so the sequence has no hole (ffmpeg stops at the first missing number) and keeps its real duration.
      const nm = i => T.take + '_' + String(i).padStart(6, '0') + '.' + T.ext;
      let prev = null, fill = 0;
      const first = [...T.done].sort((a, b) => a - b)[0];
      for (let i = 1; i <= REC.n; i++) {
        if (T.done.has(i)) { prev = i; continue; }
        const src = prev || first;
        if (!src) break;
        if (T.imgDir) { const d = await (await (await T.imgDir.getFileHandle(nm(src))).getFile()).arrayBuffer(); await recWrite(T.imgDir, nm(i), d); }
        else { const f = T.files.find(x => x.name === nm(src)); if (f) T.files.push({ name: nm(i), blob: f.blob }); }
        if (++fill % 10 === 0) st('Images complétées : ' + fill);
      }
      REC.drop = fill;
      const info = T.take + ' — ' + REC.n + ' images, ' + T.W + ' x ' + T.H + ' px, ' + T.fps + ' images/s' + (REC.drop ? ', dont ' + REC.drop + ' image(s) répétée(s) (machine saturée)' : '') + '.\n' +
        'Pour faire la vidéo (' + (T.prores ? 'ProRes' : 'H.264') + ') : ffmpeg (brew install ffmpeg), puis dans le Terminal : sh faire_video.command\n';
      if (T.imgDir) {
        await recWrite(T.takeDir, 'faire_video.command', recScript(T));
        await recWrite(T.takeDir, 'LISEZMOI.txt', info);
      } else {
        const files = [];
        for (const f of T.files) files.push({ name: T.take + '/images/' + f.name, data: new Uint8Array(await f.blob.arrayBuffer()) });
        files.push({ name: T.take + '/faire_video.command', data: new TextEncoder().encode(recScript(T)), exec: true });
        files.push({ name: T.take + '/LISEZMOI.txt', data: new TextEncoder().encode(info) });
        xpSave(xpZip(files), T.take + '.zip');
        T.files = [];
      }
      REC.last = { take: T.take, n: REC.n, dur, seq: true, prores: T.prores, T, inDir: !!T.imgDir };
    }
    kbToast('Enregistré : ' + T.take + (T.err ? ' (erreur d\'écriture : ' + T.err + ')' : ''));
  } catch (e) { kbToast('Fin d\'enregistrement : ' + (e && e.message || e)); }
  finally { REC.busy = false; REC.cur = null; recUI(); }
}
/** ProRes made in the browser from the images of the last take (short takes: everything goes through memory). */
async function recConvert() {
  const L = REC.last;
  if (!L || !L.prores || !L.T || !L.T.imgDir || REC.busy) return;
  const T = L.T, st = document.getElementById('rec-st'), log = m => { if (st) st.textContent = m; };
  REC.busy = true; recUI();
  try {
    const ff = await xpLoad(log), pad = i => String(i).padStart(6, '0');
    for (let i = 1; i <= L.n; i++) {
      let fh;
      try { fh = await T.imgDir.getFileHandle(T.take + '_' + pad(i) + '.' + T.ext); } catch (e) { continue; }
      const d = new Uint8Array(await (await fh.getFile()).arrayBuffer());
      await ff.call({ t: 'write', name: 'r' + pad(i) + '.' + T.ext, data: d }, [d.buffer]);
      if (i % 10 === 0) log('Lecture des images : ' + i + ' / ' + L.n);
    }
    xpProg = p => log('Encodage ProRes… ' + Math.round(Math.max(0, Math.min(1, p)) * 100) + ' %');
    const r = await ff.call({ t: 'exec', args: ['-y', '-framerate', String(T.fps), '-start_number', '1', '-i', 'r%06d.' + T.ext, ...XP_FMT[T.prores].args, 'rec.mov'] });
    xpProg = null;
    if (r.r) throw new Error('ffmpeg : ' + xpLastLog);
    const d = await ff.call({ t: 'read', name: 'rec.mov' });
    const name = T.take + '_' + (T.prores === 'a4' ? 'prores4444' : 'proresHQ') + '.mov';
    await recWrite(T.dir, name, new Blob([d.b], { type: 'video/quicktime' }));
    for (let i = 1; i <= L.n; i++) ff.call({ t: 'rm', name: 'r' + pad(i) + '.' + T.ext });
    ff.call({ t: 'rm', name: 'rec.mov' });
    L.prores = null;
    kbToast('ProRes écrit dans le dossier d\'export : ' + name);
  } catch (e) { xpProg = null; kbToast('Conversion impossible : ' + (e && e.message || e) + ' — utilisez faire_video.command'); }
  finally { REC.busy = false; recUI(); }
}
/* ---- one frame ---- */
function recTick() {
  if (!REC.on || !REC.cur) return;
  const T = REC.cur, now = performance.now(), per = 1000 / T.fps;
  if (now < REC.next - 4) return;
  REC.next = Math.max(REC.next + per, now - per);
  const x = T.ctx;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
  if (T.alpha) x.clearRect(0, 0, T.W, T.H); else { x.fillStyle = '#000'; x.fillRect(0, 0, T.W, T.H); }
  REC.painting = true;
  try { scenePaint(x, T.W, T.H, REC.out); } catch (e) {} finally { REC.painting = false; }
  REC.tPaint = now;
  if (T.mr) { try { T.track.requestFrame(); } catch (e) {} REC.n++; }
  else {
    const i = Math.max(REC.n + 1, Math.floor((now - REC.t0) / per) + 1);   // v112b: the image's place in time
    REC.drop += i - REC.n - 1;
    REC.n = i;
    if (REC.pending > Math.max(8, T.fps)) REC.drop++;
    else {
      const name = T.take + '_' + String(i).padStart(6, '0') + '.' + T.ext;
      REC.pending++;
      T.cv.toBlob(b => {
        if (!b) { REC.pending--; return; }
        if (T.imgDir) recWrite(T.imgDir, name, b).then(() => T.done.add(i)).catch(e => { T.err = String(e && e.message || e); }).finally(() => { REC.pending--; });
        else { T.files.push({ name, blob: b }); T.done.add(i); REC.pending--; }
      }, T.F.type, T.F.type === 'image/jpeg' ? (T.prores ? .95 : T.q.jq) : undefined);
    }
  }
  if (!REC.uiT || now - REC.uiT > 250) { REC.uiT = now; recStatus(); }
}
// the output being recorded: its window lays down the recorded image instead of painting the scene again
const _recScene = scenePaint;
scenePaint = function (ctx, W, H, outId) {
  const T = REC.cur;
  if (REC.on && T && !REC.painting && outId === REC.out && REC.tPaint && performance.now() - REC.tPaint < 2500 / T.fps) {
    const scl = Math.min(W / T.W, H / T.H), w = T.W * scl, h = T.H * scl;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(T.cv, (W - w) / 2, (H - h) / 2, w, h); ctx.restore();
    return;
  }
  return _recScene(ctx, W, H, outId);
};
const _recBrdTick = brdTick;
brdTick = function () { _recBrdTick.apply(this, arguments); try { recTick(); } catch (e) {} };
/* ---- panel ---- */
function recTime(s) { const m = Math.floor(s / 60), r = s - m * 60; return String(m).padStart(2, '0') + ':' + r.toFixed(1).padStart(4, '0'); }
function recStatus() {
  const st = document.getElementById('rec-st'), pill = document.getElementById('rec-pill');
  if (REC.on) {
    const t = recTime((performance.now() - REC.t0) / 1000), s = t + ' · ' + REC.n + ' img' + (REC.drop ? ' · ' + REC.drop + ' à répéter' : '') + (REC.cur && REC.cur.err ? ' · erreur disque' : '');
    if (st) st.textContent = s;
    if (pill) { pill.style.display = ''; pill.textContent = '● REC ' + t; }
  } else {
    if (pill) pill.style.display = 'none';
    if (st && !REC.busy) st.textContent = REC.last ? 'Dernière prise : ' + REC.last.take + ' (' + REC.last.n + ' img, ' + recTime(REC.last.dur) + ')' + (REC.last.inDir ? '' : ' — téléchargée') : '';
  }
}
function recUI() {
  const box = document.getElementById('rec-box');
  if (!box) return;
  const F = REC_FMT[REC.fmt], dn = h => h ? String(h.name).replace(/[<&]/g, '') : '';
  const fmts = Object.keys(REC_FMT).map(k => { const f = REC_FMT[k], ok = f.kind !== 'mr' || !!recMime(f); return '<option value="' + k + '"' + (k === REC.fmt ? ' selected' : '') + (ok ? '' : ' disabled') + '>' + f.l + (ok ? '' : ' (indisponible)') + '</option>'; }).join('');
  box.innerHTML =
    '<div class="rec-row"><span class="rec-l">Source</span><select id="rec-out">' + OUTS.map(o => '<option value="' + o.id + '"' + (o.id === REC.out ? ' selected' : '') + '>' + o.name.replace(/[<&]/g, '') + '</option>').join('') + '</select></div>' +
    '<div class="rec-row"><span class="rec-l">Format</span><select id="rec-fmt">' + fmts + '</select></div>' +
    '<div class="rec-row"><span class="rec-l">Taille</span><select id="rec-res">' + [1, .75, .5].map(r => '<option value="' + r + '"' + (r === REC.res ? ' selected' : '') + '>' + Math.round(outW * r / 2) * 2 + ' × ' + Math.round(outH * r / 2) * 2 + '</option>').join('') + '</select><span class="rec-i">' + Math.round(outFPS || 25) + ' ips</span></div>' +
    '<div class="rec-row"><span class="rec-l">Qualité</span><select id="rec-q">' + Object.keys(REC_Q).map(k => '<option value="' + k + '"' + (k === REC.q ? ' selected' : '') + '>' + REC_Q[k].l + '</option>').join('') + '</select>' +
    (F.alpha ? '<label class="rec-i" title="Fond transparent (sinon noir)"><input type="checkbox" id="rec-alpha"' + (REC.alpha ? ' checked' : '') + '> alpha</label>' : '') + '</div>' +
    (REC_DIR_OK
      ? '<div class="rec-row"><span class="rec-l">Export</span><span class="out-btn rec-dir" data-rp="dir" title="Dossier où sont écrites les prises">' + (REC.dir ? '📁 ' + dn(REC.dir) : 'Choisir le dossier…') + '</span></div>' +
        '<div class="rec-row"><span class="rec-l">Cache</span><span class="out-btn rec-dir" data-rp="cache" title="Dossier des images des prises ProRes (sinon dans le dossier d\'export)">' + (REC.cache ? '📁 ' + dn(REC.cache) : 'dans le dossier d\'export') + '</span>' + (REC.cache ? '<span class="rec-x" data-rp="nocache" title="Revenir au dossier d\'export">×</span>' : '') + '</div>'
      : '<div class="out-info">Ce navigateur ne permet pas de choisir un dossier : la prise est gardée en mémoire puis téléchargée à la fin (prises courtes).</div>') +
    '<div class="rec-row"><span class="out-btn rec-btn' + (REC.on ? ' on' : '') + (REC.busy ? ' dim' : '') + '" id="rec-go">' + (REC.on ? '■ Stop' : '● REC') + '</span></div>' +
    '<div class="out-info" id="rec-st"></div>' +
    (REC.last && REC.last.prores && REC.last.inDir && !REC.on ? '<div class="rec-row"><span class="out-btn' + (REC.busy ? ' dim' : '') + '" id="rec-conv" title="Encode la dernière prise en ProRes dans le navigateur (prises courtes : tout passe par la mémoire). Sinon : faire_video.command dans le dossier de la prise.">Convertir en ProRes ici' + (REC.last.n > 1500 ? ' (prise longue : risqué)' : '') + '</span></div>' : '') +
    '<div class="out-info">Temps réel : la sortie choisie est enregistrée telle qu\'elle joue (preview comprise). ' + (F.kind === 'seq' ? 'Images écrites une par une ; si la machine sature, l\'image précédente est répétée (compteur) pour garder la durée réelle.' : 'Écrit sur le disque au fil de l\'eau.') + '</div>';
  recStatus();
}
(function recInit() {
  const sec = document.getElementById('outs-list') && document.getElementById('outs-list').closest('.out-sec');
  if (!sec) return;
  const d = document.createElement('div');
  d.className = 'out-sec';
  d.innerHTML = '<div class="out-sec-t">Enregistrement (bounce)</div><div id="rec-box"></div>';
  sec.after(d);
  const box = document.getElementById('rec-box');
  box.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'rec-out') REC.out = t.value;
    else if (t.id === 'rec-fmt') REC.fmt = t.value;
    else if (t.id === 'rec-res') REC.res = +t.value;
    else if (t.id === 'rec-q') REC.q = t.value;
    else if (t.id === 'rec-alpha') REC.alpha = t.checked;
    else return;
    if (REC.on && t.id !== 'rec-alpha') kbToast('Réglage pris en compte à la prochaine prise');
    recSaveCfg(); recUI();
  });
  box.addEventListener('click', e => {
    const t = e.target.closest('[data-rp],#rec-go,#rec-conv');
    if (!t) return;
    if (t.id === 'rec-go') { REC.on ? recStop() : recStart(); }
    else if (t.id === 'rec-conv') recConvert();
    else if (t.dataset.rp === 'nocache') { REC.cache = null; recIdb('del', 'cache'); recUI(); }
    else recPick(t.dataset.rp);
  });
  const live = document.querySelector('.topbar .pill.live');
  if (live) { const p = document.createElement('span'); p.className = 'pill rec-pill'; p.id = 'rec-pill'; p.style.display = 'none'; p.title = 'Enregistrement en cours — clic : arrêter'; p.addEventListener('click', () => recStop()); live.after(p); }
  recUI();
})();
const _recOutUI = outUI;
outUI = function () { const r = _recOutUI.apply(this, arguments); if (!REC.on) recUI(); return r; };

