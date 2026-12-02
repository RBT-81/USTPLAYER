/* ════════════════════════════════════════════════════════════════════════════
 * 🟫 SECTION 14d — USTa EXPORT: PNG sequence and video   (new in v44)
 *
 * The 'Export' section of the SETTINGS part. What is exported: the frames [from .. to] of the animation being edited (bitmap + strokes,
 * onion skin never), square, at the chosen size (default = the editor canvas' own resolution), on the chosen background.
 *   PNG  : one PNG per frame, gathered in a .zip written here (CRC-32, no compression: PNGs are already compressed). Transparency OK.
 *          Works offline.
 *   WebM : recorded by the browser (MediaRecorder) in real time (the export lasts as long as the animation). Opaque. Works offline.
 *   MP4 / MOV / AVI : encoded by ffmpeg.wasm (getFFmpeg, SECTION 15), which is downloaded from the internet the first time (about 30 MB).
 *          MP4 = H.264 yuv420p. MOV = H.264, or ProRes 4444 WITH ALPHA when the background is transparent (QuickTime Animation as a
 *          fallback). AVI = MPEG-4. Sizes are rounded to even numbers (H.264 requires it). Opaque except MOV.
 * HOW A FRAME IS DRAWN: a stroke's size is in pixels of the editor canvas (R = its width). So a frame is drawn with R as the reference
 *   size under ctx.scale(S / R): strokes keep the proportions seen on screen, stay sharp at any size, and the strokes' bitmap cache
 *   (keyed by R) is reused. A running export can be cancelled; the frames are snapshotted when it starts, so drawing can go on.
 * ════════════════════════════════════════════════════════════════════════════ */

const AE_EXPORT_FORMATS = {
  png: {
    ext: 'zip',
    alpha: true,
    hint: 'Suite d\'images PNG réunies dans un fichier .zip (une image par fichier). La transparence est possible. Fonctionne sans connexion.'
  },
  mp4: {
    ext: 'mp4',
    alpha: false,
    hint: 'H.264, lisible partout. La première fois, ffmpeg (environ 30 Mo) est chargé depuis internet. Fond opaque.'
  },
  mov: {
    ext: 'mov',
    alpha: true,
    hint: 'H.264 ; avec un fond transparent : ProRes 4444 avec couche alpha. La première fois, ffmpeg est chargé depuis internet.'
  },
  avi: {
    ext: 'avi',
    alpha: false,
    hint: 'MPEG-4, compatibilité maximale. La première fois, ffmpeg est chargé depuis internet. Fond opaque.'
  },
  webm: {
    ext: 'webm',
    alpha: false,
    hint: 'Enregistré par le navigateur en temps réel : l\'export dure autant que l\'animation. Fonctionne sans connexion. Fond opaque.'
  }
};
const AE_EXPORT_SIZES = [0, 512, 720, 1080, 1440, 2048];  // 0 = the editor canvas' own resolution
const aeExp = {  // the choices, kept from one editor session to the next
  fmt: 'png',
  size: 1080,
  bg: 'transparent',
  from: 1,
  to: 1,
  fps: 12
};
let aeExpBusy = false,
  aeExpCancel = false,
  aeExpFF = null;  // the ffmpeg instance while it works (so that Cancel can stop it)

// ----- ZIP (store) -----
const AE_CRC_T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function aeCrc32(u8) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = AE_CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** files: [{name, data: Uint8Array}] -> the bytes of a .zip (entries stored, UTF-8 names). */
function aeZipStore(files) {
  const enc = new TextEncoder(),
    now = new Date(),
    dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
    dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
    parts = [],
    central = [];
  let offset = 0;
  files.forEach(f => {
    const name = enc.encode(f.name),
      crc = aeCrc32(f.data),
      size = f.data.length,
      lh = new DataView(new ArrayBuffer(30)),
      ch = new DataView(new ArrayBuffer(46));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);  // names are UTF-8
    lh.setUint16(8, 0, true);  // stored
    lh.setUint16(10, dosTime, true);
    lh.setUint16(12, dosDate, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, size, true);
    lh.setUint32(22, size, true);
    lh.setUint16(26, name.length, true);
    lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, f.data);
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, dosTime, true);
    ch.setUint16(14, dosDate, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, size, true);
    ch.setUint32(24, size, true);
    ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);  // offset of the local header (the other fields stay 0)
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + size;
  });
  const cdSize = central.reduce((a, p) => a + p.length, 0),
    end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  const all = parts.concat(central, [new Uint8Array(end.buffer)]),
    out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let o = 0;
  all.forEach(p => {
    out.set(p, o);
    o += p.length;
  });
  return out;
}

// ----- sizes, names, frames -----
function aeEven(n) {
  return Math.max(2, Math.floor(n / 2) * 2);
}

function aeRefSize() {
  return animEdCanvas && animEdCanvas.width ? animEdCanvas.width : 800;
}

function aeExpSizePx() {
  return aeEven(aeExp.size ? aeExp.size : aeRefSize());
}

/** The CSS colour of the chosen background, or null for transparent. */
function aeExpBgCss(bg) {
  return bg === 'transparent' ? null : bg === 'board' ? boardBgColor : bg === 'white' ? '#ffffff' : '#000000';
}

function aeExpName() {
  const u = uaL.find(x => x.id === animEdId);
  return ((u && u.name) || 'usta').replace(/[\\/:*?"<>|\s]+/g, '_');
}

/** The frames [from..to] as they are now (strokes arrays copied, so that drawing can go on while the export runs). */
function aeExpFrames() {
  const n = aeFrames.length,
    from = Math.max(1, Math.min(n, aeExp.from | 0 || 1)),
    to = Math.max(from, Math.min(n, aeExp.to | 0 || n));
  return aeFrames.slice(from - 1, to).map(f => ({
    img: f.img,
    _im: f._im,
    paths: (f.paths || []).slice()
  }));
}

function aeImgOf(fr) {
  const im = fr._im || (fr._im = Object.assign(new Image(), {
    src: fr.img
  }));
  if (im.complete && im.naturalWidth) return Promise.resolve(im);
  return new Promise((res, rej) => {
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image de fond illisible'));
  });
}

/** Draws one frame on ctx (S x S px): background, then bitmap, then strokes - at reference size R under a scale of S / R. */
async function aeRenderTo(ctx, S, fr, bgCss) {
  const R = aeRefSize();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, S, S);
  if (bgCss) {
    ctx.fillStyle = bgCss;
    ctx.fillRect(0, 0, S, S);
  }
  ctx.save();
  ctx.scale(S / R, S / R);
  if (fr.img) {
    const im = await aeImgOf(fr);
    ctx.drawImage(im, 0, 0, R, R);
  }
  (fr.paths || []).forEach(p => {
    ctx.save();
    dP(ctx, R, p);
    ctx.restore();
  });
  ctx.restore();
}

function aeCanvasPng(cv) {
  return new Promise((res, rej) => cv.toBlob(b => b ? b.arrayBuffer().then(ab => res(new Uint8Array(ab))) : rej(new Error('rendu impossible')), 'image/png'));
}

function aeExpCheck() {
  if (aeExpCancel) throw new Error('annulé');
}

function aeBreathe() {
  return new Promise(r => setTimeout(r, 0));
}

// ----- the three ways to produce a file -----
async function aeExportPng(frames, S, bg, name) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d'),
    files = [],
    pad = Math.max(4, String(frames.length).length);
  for (let i = 0; i < frames.length; i++) {
    aeExpCheck();
    await aeRenderTo(ctx, S, frames[i], bg);
    files.push({
      name: name + '_' + String(i + 1).padStart(pad, '0') + '.png',
      data: await aeCanvasPng(cv)
    });
    aeExpUi(true, 'Image ' + (i + 1) + ' / ' + frames.length, (i + 1) / frames.length);
    if (i % 4 === 3) await aeBreathe();
  }
  aeExpCheck();
  return new Blob([aeZipStore(files)], {
    type: 'application/zip'
  });
}

/** The candidate ffmpeg command lines for a format, tried in order until one succeeds. */
function aeFfmpegArgs(fmt, fps, alpha) {
  const inp = ['-framerate', String(fps), '-i', 'f%05d.png'],
    h264 = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '18'];
  if (fmt === 'mp4') return [inp.concat(h264, ['-movflags', '+faststart', 'out.mp4'])];
  if (fmt === 'mov') return alpha ? [inp.concat(['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', 'out.mov']), inp.concat(['-c:v', 'qtrle', '-pix_fmt', 'argb', 'out.mov'])] : [inp.concat(h264, ['out.mov'])];
  if (fmt === 'avi') return [inp.concat(['-c:v', 'mpeg4', '-q:v', '2', '-pix_fmt', 'yuv420p', 'out.avi'])];
  return [];
}

async function aeExportFfmpeg(fmt, frames, S, bg, fps) {
  aeExpUi(true, 'Chargement de ffmpeg…', 0);
  let ff;
  try {
    ff = await getFFmpeg();
  } catch (e) {
    throw new Error('ffmpeg n\'a pas pu être chargé (une connexion internet est nécessaire la première fois) : ' + (e && e.message || e));
  }
  aeExpFF = ff;
  aeExpCheck();
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d'),
    written = [],
    out = 'out.' + fmt;
  try {
    for (let i = 0; i < frames.length; i++) {
      aeExpCheck();
      await aeRenderTo(ctx, S, frames[i], bg);
      const fname = 'f' + String(i + 1).padStart(5, '0') + '.png';
      await ff.writeFile(fname, await aeCanvasPng(cv));
      written.push(fname);
      aeExpUi(true, 'Image ' + (i + 1) + ' / ' + frames.length, .5 * (i + 1) / frames.length);
      if (i % 4 === 3) await aeBreathe();
    }
    aeExpCheck();
    const onProg = ev => aeExpUi(true, 'Encodage…', .5 + .5 * Math.max(0, Math.min(1, ev && ev.progress || 0)));
    if (ff.on) ff.on('progress', onProg);
    let code = -1;
    try {
      for (const args of aeFfmpegArgs(fmt, fps, !bg && fmt === 'mov')) {
        aeExpCheck();
        aeExpUi(true, 'Encodage…', .5);
        code = await ff.exec(args);
        if (code === 0) break;
      }
    } finally {
      if (ff.off) ff.off('progress', onProg);
    }
    aeExpCheck();
    if (code !== 0) throw new Error('ffmpeg a échoué (code ' + code + ')');
    const data = await ff.readFile(out);
    return new Blob([data], {
      type: fmt === 'mov' ? 'video/quicktime' : fmt === 'avi' ? 'video/x-msvideo' : 'video/mp4'
    });
  } finally {
    for (const n of written.concat([out])) {
      try {
        await ff.deleteFile(n);
      } catch (e) {}
    }
  }
}

function aePickRecorderType() {
  if (typeof MediaRecorder === 'undefined') return null;
  return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || null;
}

async function aeExportRecorder(frames, S, bg, fps, mime) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  if (!cv.captureStream) throw new Error('ce navigateur ne sait pas enregistrer un canevas');
  const ctx = cv.getContext('2d'),
    stream = cv.captureStream(0),
    track = stream.getVideoTracks()[0],
    rec = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: Math.round(S * S * fps * .25)
    }),
    chunks = [];
  rec.ondataavailable = e => {
    if (e.data && e.data.size) chunks.push(e.data);
  };
  const stopped = new Promise(res => {
    rec.onstop = res;
  });
  rec.start();
  const t0 = performance.now();
  try {
    for (let i = 0; i < frames.length; i++) {
      aeExpCheck();
      await aeRenderTo(ctx, S, frames[i], bg || '#000000');
      if (track && track.requestFrame) track.requestFrame();
      aeExpUi(true, 'Enregistrement ' + (i + 1) + ' / ' + frames.length, (i + 1) / frames.length);
      const wait = t0 + (i + 1) * 1000 / fps - performance.now();  // real time: one frame lasts 1 / fps
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
    }
  } finally {
    if (rec.state !== 'inactive') rec.stop();
  }
  await stopped;
  return new Blob(chunks, {
    type: mime.split(';')[0]
  });
}

function aeDownload(blob, name) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ----- run / cancel / UI -----
async function aeExportRun() {
  if (aeExpBusy || !aeFrames.length) return;
  const f = AE_EXPORT_FORMATS[aeExp.fmt],
    S = aeExpSizePx(),
    frames = aeExpFrames(),
    fps = Math.max(1, Math.min(120, +aeExp.fps || aeFPS || 12)),
    video = aeExp.fmt !== 'png';
  let bg = aeExpBgCss(aeExp.bg);
  if (!f.alpha && !bg) bg = '#000000';  // video without alpha needs an opaque background
  aeExpBusy = true;
  aeExpCancel = false;
  aeExpUi(true, 'Préparation…', 0);
  try {
    let blob;
    if (aeExp.fmt === 'png') blob = await aeExportPng(frames, S, bg, aeExpName());
    else if (aeExp.fmt === 'webm') {
      const mime = aePickRecorderType();
      if (!mime) throw new Error('ce navigateur ne sait pas enregistrer de WebM');
      blob = await aeExportRecorder(frames, S, bg, fps, mime);
    } else blob = await aeExportFfmpeg(aeExp.fmt, frames, S, bg, fps);
    aeExpCheck();
    aeDownload(blob, aeExpName() + '_' + S + 'px' + (video ? '_' + fps + 'fps' : '') + '.' + f.ext);
    kbToast('Export terminé : ' + frames.length + ' image' + (frames.length > 1 ? 's' : ''));
  } catch (e) {
    if (aeExpCancel || /annul/i.test(e && e.message || '')) kbToast('Export annulé');
    else uiAlert('Export impossible : ' + (e && e.message || e));
  } finally {
    aeExpBusy = false;
    aeExpCancel = false;
    aeExpFF = null;
    aeExpUi(false);
  }
}

function aeExportCancel() {
  if (!aeExpBusy) return;
  aeExpCancel = true;
  if (aeExpFF && aeExpFF.terminate) {  // stops ffmpeg at once; the instance is reloaded next time
    try {
      aeExpFF.terminate();
    } catch (e) {}
    ffmpegInst = null;
    ffmpegLoadPromise = null;
  }
}

/** The progress strip and the Export button; written by id because the settings part is rebuilt now and then. */
function aeExpUi(show, txt, frac) {
  const box = document.getElementById('ae-exp-prog'),
    bar = document.getElementById('ae-exp-bar'),
    t = document.getElementById('ae-exp-txt'),
    go = document.getElementById('ae-exp-go');
  if (box) box.style.display = show ? 'flex' : 'none';
  if (bar && frac != null) bar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
  if (t && txt != null) t.textContent = txt;
  if (go) {
    go.classList.toggle('busy', aeExpBusy);
    go.textContent = aeExpBusy ? 'Export en cours…' : '\u2B07 Exporter';
  }
}

/** Puts the choices into the controls (format buttons, size list, background, range, fps, hint). */
function aeExportSync() {
  const f = AE_EXPORT_FORMATS[aeExp.fmt],
    n = aeFrames.length;
  if (!f.alpha && aeExp.bg === 'transparent') aeExp.bg = 'black';  // no alpha in this format
  aeExp.from = Math.max(1, Math.min(n, aeExp.from | 0 || 1));
  aeExp.to = Math.max(aeExp.from, Math.min(n, aeExp.to | 0 || n));
  document.querySelectorAll('[data-xf]').forEach(b => b.classList.toggle('on', b.dataset.xf === aeExp.fmt));
  const sz = document.getElementById('ae-exp-size'),
    bg = document.getElementById('ae-exp-bg'),
    fr = document.getElementById('ae-exp-from'),
    to = document.getElementById('ae-exp-to'),
    fp = document.getElementById('ae-exp-fps'),
    hint = document.getElementById('ae-exp-hint');
  if (sz) sz.value = String(aeExp.size);
  if (bg) {
    bg.value = aeExp.bg;
    Array.prototype.forEach.call(bg.options || [], o => {
      o.disabled = o.value === 'transparent' && !f.alpha;
    });
  }
  if (fr) fr.value = aeExp.from;
  if (to) to.value = aeExp.to;
  if (fp) fp.value = aeExp.fps;
  if (hint) hint.textContent = f.hint;
}

function aeExportInit() {
  const n = aeFrames.length;
  aeExp.from = 1;  // each editor session starts with the whole animation, at its own speed
  aeExp.to = n;
  aeExp.fps = aeFPS || 12;
  const sz = document.getElementById('ae-exp-size');
  if (sz) {
    sz.innerHTML = '';
    AE_EXPORT_SIZES.forEach(v => {
      const o = document.createElement('option');
      o.value = String(v);
      o.textContent = v ? v + ' × ' + v + ' px' : 'Éditeur (' + aeRefSize() + ' px)';
      sz.appendChild(o);
    });
    sz.addEventListener('change', () => {
      aeExp.size = +sz.value;
    });
  }
  document.querySelectorAll('[data-xf]').forEach(b => b.addEventListener('click', () => {
    aeExp.fmt = b.dataset.xf;
    aeExportSync();
  }));
  const bg = document.getElementById('ae-exp-bg');
  if (bg) bg.addEventListener('change', () => {
    aeExp.bg = bg.value;
  });
  [
    ['ae-exp-from', 'from'],
    ['ae-exp-to', 'to'],
    ['ae-exp-fps', 'fps']
  ].forEach(([id, k]) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => {
      aeExp[k] = +el.value || aeExp[k];
      aeExportSync();
    });
  });
  const go = document.getElementById('ae-exp-go');
  if (go) go.addEventListener('click', aeExportRun);
  const cancel = document.getElementById('ae-exp-cancel');
  if (cancel) cancel.addEventListener('click', aeExportCancel);
  aeExportSync();
  aeExpUi(aeExpBusy);  // an export may be running while the panel was rebuilt
}

