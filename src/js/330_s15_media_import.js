/* ════════════════════════════════════════════════════════════════════════════
 * 🟥 SECTION 15 — MEDIA IMPORT (video / image sequence -> USTi)
 *
 * Pipeline: pick files -> runVidImport() -> frames (PNG data URLs, square-cropped to HD_SZ) -> new USTi in uiL.
 *   - a single video/gif  : decoded with ffmpeg.wasm (extractFramesViaFFmpeg), max 900 frames
 *   - several images      : sorted by name (natural order), max 600 (extractImageFrames)
 * NETWORK: ffmpeg.wasm is downloaded from cdn.jsdelivr.net the FIRST time a video is imported,
 * so video import needs internet access; everything else in the app works offline.
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Draws `src` into a SZ x SZ square canvas, centre-cropped (cover), so any aspect ratio becomes square.
 */
function cropDraw(src, sw, sh, SZ, octx) {
  const sr = 1,
    vr = sw / sh;
  let cw = sw,
    ch = sh,
    sx = 0,
    sy = 0;
  if (vr > sr) {
    cw = ch * sr;
    sx = (sw - cw) / 2;
  } else {
    ch = cw / sr;
    sy = (sh - ch) / 2;
  }
  octx.drawImage(src, sx, sy, cw, ch, 0, 0, SZ, SZ);
}
/**
 * ffmpeg.wasm engine instance and its pending load promise (cached).
 */
let ffmpegInst = null,
  ffmpegLoadPromise = null;

/**
 * Injects a script element once (skipped if the FFmpegWASM global already exists).
 */
function loadScriptOnce(src) {
  return new Promise((res, rej) => {
    if (window.FFmpegWASM) {
      res();
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => res();
    s.onerror = () => rej(new Error('Impossible de charger ' + src));
    document.head.appendChild(s);
  });
}

/**
 * Lazily loads and caches the ffmpeg.wasm engine (script + core + wasm from jsDelivr).
 * Workaround inside: window.Worker is temporarily wrapped so the 814.ffmpeg.js worker chunk is loaded
 * from a blob URL (cross-origin workers are otherwise refused). A failed load resets so it can be retried.
 */
function getFFmpeg() {
  if (ffmpegInst) return Promise.resolve(ffmpegInst);
  if (ffmpegLoadPromise) return ffmpegLoadPromise;
  ffmpegLoadPromise = (async () => {
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js');
    const {
      FFmpeg
    } = window.FFmpegWASM;
    // v115: no dynamic import() (refused for a page opened as a local file: « Failed to fetch dynamically imported module »)
    const toBlobURL = async (url, mime) => URL.createObjectURL(new Blob([await (await fetch(url)).arrayBuffer()], { type: mime }));
    const ff = new FFmpeg();
    const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
    // v115: the core is loaded straight from the CDN with importScripts (allowed cross-origin in a classic worker, even for a page opened as a local file); no blob module
    const coreURL = baseURL + '/ffmpeg-core.js';
    const wasmURL = baseURL + '/ffmpeg-core.wasm';
    const workerChunkURL = await toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js', 'text/javascript');
    const OrigWorker = window.Worker;
    window.Worker = function(url, opts) {
      const s = url instanceof URL ? url.href : String(url);
      // v115: classic worker (importScripts works for the core even when the page is a local file; a module worker would fall back to import(), refused there)
      if (s.indexOf('814.ffmpeg.js') >= 0) return new OrigWorker(workerChunkURL);
      return new OrigWorker(url, opts);
    };
    try {
      await ff.load({
        coreURL,
        wasmURL
      });
    } finally {
      window.Worker = OrigWorker;
    }
    ffmpegInst = ff;
    return ff;
  })();
  ffmpegLoadPromise.catch(() => {
    ffmpegLoadPromise = null;
  });
  return ffmpegLoadPromise;
}
/**
 * Max frames decoded from one video.
 */
const FFMPEG_FRAME_CAP = 900;

/**
 * Uint8Array -> base64 string, in 32 KB chunks (avoids call-stack limits on big PNGs).
 */
function u8ToBase64(u8) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) binary += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
  return btoa(binary);
}
/**
 * Decodes a video/gif into square PNG frames (scale-to-cover + crop to SZ x SZ), max FFMPEG_FRAME_CAP.
 * fps is guessed from frames/duration (duration is parsed from ffmpeg's log), default 25.
 * @param onProgress  callback(text) for the status line      @returns {frames: dataURL[], fps}
 */
async function extractFramesViaFFmpeg(file, SZ, onProgress) {
  const ff = await getFFmpeg();
  const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, 'mp4'])[1].toLowerCase();
  const inName = 'input.' + ext;
  const buf = new Uint8Array(await file.arrayBuffer());
  await ff.writeFile(inName, buf);
  let durationSec = null;
  const logHandler = ({
    message
  }) => {
    const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(message);
    if (m) durationSec = (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
  };
  ff.on('log', logHandler);
  if (onProgress) onProgress('decodage...');
  await ff.exec(['-i', inName, '-vf', `scale=${SZ}:${SZ}:force_original_aspect_ratio=increase,crop=${SZ}:${SZ}`, '-frames:v', String(FFMPEG_FRAME_CAP), 'frame_%04d.png']);
  const frames = [];
  for (let i = 1; i <= FFMPEG_FRAME_CAP; i++) {
    const nm = 'frame_' + String(i).padStart(4, '0') + '.png';
    let data;
    try {
      data = await ff.readFile(nm);
    } catch (e) {
      break;
    }
    frames.push('data:image/png;base64,' + u8ToBase64(data));
    ff.deleteFile(nm).catch(() => {});
    if (onProgress) onProgress('frame ' + i);
  }
  ff.deleteFile(inName).catch(() => {});
  const fps = (durationSec && durationSec > 0 && frames.length > 0) ? Math.max(1, Math.min(60, Math.round((frames.length / durationSec) * 100) / 100)) : 25;
  return {
    frames,
    fps
  };
}


/* v115 — NATIVE DECODING (fallback when ffmpeg.wasm cannot load or cannot read the file: offline, Safari/Firefox quirks…).
   The browser's own <video> decoder is used: the frame rate is measured with requestVideoFrameCallback when available
   (otherwise 25 fps), then the video is sought frame by frame and each frame drawn square (scale-to-cover + crop). */
function errMsg(e) {
  if (!e) return 'erreur inconnue';
  if (e.message) return e.message;
  if (e.type) return 'événement « ' + e.type + ' »';
  try { return String(e); } catch (_) { return 'erreur inconnue'; }
}
function vidWait(v, ev, ms) {
  return new Promise((res, rej) => {
    let t;
    const ok = () => { clearTimeout(t); v.removeEventListener(ev, ok); v.removeEventListener('error', ko); res(); };
    const ko = () => { clearTimeout(t); v.removeEventListener(ev, ok); v.removeEventListener('error', ko); rej(new Error('format vidéo non lu par ce navigateur')); };
    t = setTimeout(() => { v.removeEventListener(ev, ok); v.removeEventListener('error', ko); rej(new Error('délai dépassé (' + ev + ')')); }, ms);
    v.addEventListener(ev, ok);
    v.addEventListener('error', ko);
  });
}
async function vidMeasureFps(v) {
  if (!v.requestVideoFrameCallback) return 25;
  const times = [];
  await new Promise(res => {
    let n = 0, done = false;
    const end = () => { if (done) return; done = true; try { v.pause(); } catch (_) {} res(); };
    const cb = (now, meta) => { times.push(meta.mediaTime); if (++n < 12 && !done) v.requestVideoFrameCallback(cb); else end(); };
    v.requestVideoFrameCallback(cb);
    v.play().catch(end);
    setTimeout(end, 1500);
  });
  const d = [];
  for (let i = 1; i < times.length; i++) { const x = times[i] - times[i - 1]; if (x > 0.004) d.push(x); }
  if (!d.length) return 25;
  d.sort((a, b) => a - b);
  const fps = 1 / d[0];
  return Math.max(1, Math.min(60, Math.round(fps * 100) / 100));
}
async function extractFramesNative(file, SZ, onProgress) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  const url = URL.createObjectURL(file);
  v.src = url;
  try {
    await vidWait(v, 'loadeddata', 15000);
    if (!v.videoWidth) throw new Error('format vidéo non lu par ce navigateur');
    if (onProgress) onProgress('décodage (navigateur)...');
    const fps = await vidMeasureFps(v);
    const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 1 / fps;
    const n = Math.max(1, Math.min(FFMPEG_FRAME_CAP, Math.round(dur * fps)));
    const oc = document.createElement('canvas');
    oc.width = SZ; oc.height = SZ;
    const octx = oc.getContext('2d');
    const frames = [];
    for (let i = 0; i < n; i++) {
      const t = Math.min(Math.max(0, dur - 0.001), (i + 0.5) / fps);
      if (Math.abs(v.currentTime - t) > 1e-4) { v.currentTime = t; await vidWait(v, 'seeked', 5000); }
      octx.clearRect(0, 0, SZ, SZ);
      cropDraw(v, v.videoWidth, v.videoHeight, SZ, octx);
      frames.push(oc.toDataURL('image/png'));
      if (onProgress && (i % 5 === 0 || i === n - 1)) onProgress('frame ' + (i + 1) + '/' + n);
    }
    return { frames, fps };
  } finally {
    v.removeAttribute('src'); try { v.load(); } catch (_) {}
    URL.revokeObjectURL(url);
  }
}
/* v115: ffmpeg first (exact frames, every codec incl. ProRes), then the browser's decoder; both failures are reported. */
async function extractVideoFrames(file, SZ, onProgress) {
  let e1;
  try {
    const r = await extractFramesViaFFmpeg(file, SZ, onProgress);
    if (r.frames.length) return r;
    e1 = new Error('aucune frame décodée');
  } catch (e) { e1 = e; }
  console.warn('[USTi] ffmpeg :', errMsg(e1), '— essai avec le décodeur du navigateur');
  try {
    return await extractFramesNative(file, SZ, onProgress);
  } catch (e2) {
    throw new Error('ffmpeg : ' + errMsg(e1) + ' / navigateur : ' + errMsg(e2));
  }
}
/**
 * Loads an image File into an HTMLImageElement (object URL — revoke it after use).
 */
function loadImg(file) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('image illisible : ' + file.name));
    img.src = URL.createObjectURL(file);
  });
}
/**
 * Max images accepted in one image sequence.
 */
const IMG_SEQ_CAP = 600;
/**
 * Turns a list of image files into square canvases, in natural filename order (img2 before img10).
 */
async function extractImageFrames(files, SZ, onProgress) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, {
    numeric: true
  }));
  const n = Math.min(IMG_SEQ_CAP, sorted.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    const img = await loadImg(sorted[i]);
    const oc = document.createElement('canvas');
    oc.width = SZ;
    oc.height = SZ;
    cropDraw(img, img.width, img.height, SZ, oc.getContext('2d'));
    URL.revokeObjectURL(img.src);
    out.push(oc);
    if (onProgress) onProgress(i + 1);
  }
  return out;
}

/**
 * Moore-neighbour contour tracing of a blob in a binary mask (VS x VS), starting at (startX,startY).
 * Returns the outline as [{x,y}] in mask pixels. Used only by vectorizeFrame.
 */
function mooreTrace(mask, VS, startX, startY) {
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1]
  ];
  const isFg = (x, y) => x >= 0 && x < VS && y >= 0 && y < VS && mask[y * VS + x] === 1;
  const contour = [{
    x: startX,
    y: startY
  }];
  let cx = startX,
    cy = startY,
    dir = 6;
  const maxSteps = VS * VS * 4;
  let steps = 0;
  do {
    let found = false;
    for (let i = 0; i < 8; i++) {
      const d = (dir + i) % 8,
        nx = cx + dirs[d][0],
        ny = cy + dirs[d][1];
      if (isFg(nx, ny)) {
        cx = nx;
        cy = ny;
        contour.push({
          x: cx,
          y: cy
        });
        dir = (d + 5) % 8;
        found = true;
        break;
      }
    }
    if (!found) break;
    steps++;
  } while (!(cx === startX && cy === startY) && steps < maxSteps);
  return contour;
}

/**
 * EXPERIMENTAL bitmap -> vector tracing: 80x80 grayscale, 3x3 blur, Otsu threshold, flood-fill blobs,
 * Moore contour (<= ~40 points), blob colour = average RGB. Returns USTa-style strokes.
 * NOTE: currently UNUSED — imported frames are kept as bitmaps.
 */
function vectorizeFrame(srcCanvas) {
  try {
    const VS = 80;
    const vc = document.createElement('canvas');
    vc.width = VS;
    vc.height = VS;
    const vctx = vc.getContext('2d');
    vctx.drawImage(srcCanvas, 0, 0, VS, VS);
    const imgData = vctx.getImageData(0, 0, VS, VS);
    const gray = new Float32Array(VS * VS);
    for (let i = 0; i < VS * VS; i++) gray[i] = 0.299 * imgData.data[i * 4] + 0.587 * imgData.data[i * 4 + 1] + 0.114 * imgData.data[i * 4 + 2];
    const blurred = new Float32Array(VS * VS);
    for (let y = 0; y < VS; y++)
      for (let x = 0; x < VS; x++) {
        let sum = 0,
          cnt = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx,
              ny = y + dy;
            if (nx >= 0 && nx < VS && ny >= 0 && ny < VS) {
              sum += gray[ny * VS + nx];
              cnt++;
            }
          }
        blurred[y * VS + x] = sum / cnt;
      }
    const hist = new Array(256).fill(0);
    for (let i = 0; i < VS * VS; i++) hist[Math.max(0, Math.min(255, Math.round(blurred[i])))]++;
    const total = VS * VS;
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0,
      wB = 0,
      maxVar = 0,
      threshold = 127;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = total - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB,
        mF = (sum - sumB) / wF;
      const vBet = wB * wF * (mB - mF) * (mB - mF);
      if (vBet > maxVar) {
        maxVar = vBet;
        threshold = t;
      }
    }
    const corners = [blurred[0], blurred[VS - 1], blurred[(VS - 1) * VS], blurred[VS * VS - 1]];
    const cornerAvg = corners.reduce((a, b) => a + b, 0) / 4;
    const fgIsDark = cornerAvg >= threshold;
    const mask = new Uint8Array(VS * VS);
    for (let i = 0; i < VS * VS; i++) {
      const isDark = blurred[i] < threshold;
      mask[i] = (isDark === fgIsDark) ? 1 : 0;
    }
    const visited = new Uint8Array(VS * VS);
    const paths = [];
    const minBlobSize = 12;
    for (let y = 0; y < VS; y++)
      for (let x = 0; x < VS; x++) {
        const idx = y * VS + x;
        if (mask[idx] !== 1 || visited[idx]) continue;
        const stack = [idx];
        visited[idx] = 1;
        const blobPixels = [idx];
        while (stack.length) {
          const cur = stack.pop();
          const cx = cur % VS,
            cy = (cur - cx) / VS;
          [
            [cx - 1, cy],
            [cx + 1, cy],
            [cx, cy - 1],
            [cx, cy + 1]
          ].forEach(([nx, ny]) => {
            if (nx >= 0 && nx < VS && ny >= 0 && ny < VS) {
              const nidx = ny * VS + nx;
              if (mask[nidx] === 1 && !visited[nidx]) {
                visited[nidx] = 1;
                stack.push(nidx);
                blobPixels.push(nidx);
              }
            }
          });
        }
        if (blobPixels.length < minBlobSize) continue;
        const contour = mooreTrace(mask, VS, x, y);
        if (contour.length < 3) continue;
        let rs = 0,
          gs = 0,
          bs = 0;
        blobPixels.forEach(p => {
          rs += imgData.data[p * 4];
          gs += imgData.data[p * 4 + 1];
          bs += imgData.data[p * 4 + 2];
        });
        const cn = blobPixels.length,
          col = 'rgb(' + Math.round(rs / cn) + ',' + Math.round(gs / cn) + ',' + Math.round(bs / cn) + ')';
        const step = Math.max(1, Math.floor(contour.length / 40));
        const pts = [];
        for (let i = 0; i < contour.length; i += step) pts.push({
          x: contour[i].x / VS,
          y: contour[i].y / VS
        });
        pts.push({
          x: contour[0].x / VS,
          y: contour[0].y / VS
        });
        paths.push({
          points: pts,
          color: col,
          size: 1.5,
          opacity: 1
        });
      }
    return paths;
  } catch (e) {
    return [];
  }
}
/**
 * File extensions treated as a video container (single-file import goes through ffmpeg).
 */
const VID_CONTAINER_EXT = /\.(mp4|mov|avi|mkv|webm|m4v|mxf|gif)$/i;

/**
 * Shows/hides the import status line under the 'Video / images' button (empty text hides it).
 */
function sImpStatus(msg) {
  const el = document.getElementById('vid-import-status');
  if (!el) return;
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
}
/**
 * Import entry point: single video -> ffmpeg; otherwise treat the files as an image sequence. Adds a USTi and reports progress.
 */
async function runVidImport(files, name) {
  if (!files || !files.length) return;
  const SZ = HD_SZ;
  const isSingleMedia = files.length === 1 && VID_CONTAINER_EXT.test(files[0].name);
  const label = name || (files[0].name || 'Import').replace(/\.[^.]+$/, '');
  const _st = window.sImpStatus, pre = runVidImport.prefix || '', sImpStatus = m => _st(m ? pre + m : m);   // v97: « Import 2/5 — … »
  sImpStatus('Import "' + label + '": preparation...');
  try {
    let frames, fps;
    if (isSingleMedia) {
      const res = await extractVideoFrames(files[0], SZ, st => sImpStatus('Import "' + label + '": ' + st));
      frames = res.frames.map(img => ({
        paths: [],
        img
      }));
      fps = res.fps;
    } else {
      const raw = await extractImageFrames(files, SZ, i => sImpStatus('Import "' + label + '": image ' + i));
      frames = raw.map(cv => ({
        paths: [],
        img: cv.toDataURL('image/png')
      }));
      fps = 25;
    }
    if (!frames.length) throw new Error('aucune frame decodee');
    const id = 'i' + Date.now() + Math.random().toString(36).slice(2, 6);  // v97: several imports in the same millisecond
    uiL.push({
      id,
      name: label,
      frames,
      fps,
      playT: 0,
      cvs: []
    });
    bUSTi();
    sImpStatus('Import "' + label + '" termine (' + frames.length + ' frames, ' + fps + ' ips).');
    setTimeout(() => sImpStatus(''), 4000);
  } catch (e) {
    if (runVidImport.batch) runVidImport.batch.push('« ' + label + ' » : ' + errMsg(e));  // v97: reported at the end of a multiple import
    else uiAlert("Échec de l'import : " + errMsg(e));
    sImpStatus('');
  }
}
/* v97 — MULTIPLE IMPORT. The files picked (or dropped on the catalogue) are split into groups, each becoming its own USTi:
   - every video / GIF is one USTi;
   - still images are grouped by name: "marche_001.png … marche_024.png" -> one sequence « marche »; images whose names differ
     (other than a trailing number) are separate USTi (one image each, or their own sequence).
   Groups are imported one after the other; a failed group is reported at the end without stopping the others. */
function impGroups(files) {
  const groups = [], seq = new Map();
  files.forEach(f => {
    if (VID_CONTAINER_EXT.test(f.name)) { groups.push({ name: f.name.replace(/\.[^.]+$/, ''), files: [f] }); return; }
    if (!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|bmp|tiff?|svg)$/i.test(f.name)) return;
    const base = f.name.replace(/\.[^.]+$/, ''), key = base.replace(/[\s._-]*\d+$/, '').toLowerCase() || base.toLowerCase();
    if (!seq.has(key)) { const g = { name: base.replace(/[\s._-]*\d+$/, '') || base, files: [] }; seq.set(key, g); groups.push(g); }
    seq.get(key).files.push(f);
  });
  return groups;
}
async function runVidImportMulti(files) {
  const groups = impGroups(files);
  if (!groups.length) { uiAlert('Aucun fichier vidéo ou image reconnu.'); return; }
  if (groups.length === 1) { await runVidImport(groups[0].files, groups[0].name); return; }
  const errs = [];
  runVidImport.batch = errs;
  try {
    for (let k = 0; k < groups.length; k++) {
      runVidImport.prefix = 'Import ' + (k + 1) + '/' + groups.length + ' — ';
      await runVidImport(groups[k].files, groups[k].name);
    }
  } finally {
    runVidImport.batch = null;
    runVidImport.prefix = '';
  }
  const ok = groups.length - errs.length;
  sImpStatus(ok + ' USTi importé' + (ok > 1 ? 's' : '') + (errs.length ? ', ' + errs.length + ' échec' + (errs.length > 1 ? 's' : '') : '') + '.');
  setTimeout(() => sImpStatus(''), 5000);
  if (errs.length) uiAlert("Certains imports ont échoué :\n" + errs.join('\n'));
}
// files dropped from the computer onto the catalogue: imported as USTi (the USTi tab comes forward)
(function() {
  const cat = document.getElementById('cat');
  if (!cat) return;
  const hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  cat.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; cat.classList.add('file-over'); });
  cat.addEventListener('dragleave', e => { if (!cat.contains(e.relatedTarget)) cat.classList.remove('file-over'); });
  cat.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    cat.classList.remove('file-over');
    const fs = [...e.dataTransfer.files];
    if (!fs.length) return;
    const t = document.getElementById('ctb-dl');
    if (t) t.click();
    runVidImportMulti(fs);
  });
})();

// '+ Nouveau USTa': create an empty animation (1 blank frame, 12 fps) and open the drawing editor.
document.getElementById('new-usta').addEventListener('click', () => {
  const id = 'a' + Date.now();
  uaL.push({
    id,
    name: 'USTa ' + (uaL.length + 1),
    frames: [{
      paths: []
    }],
    fps: 12,
    playT: 0,
    cvs: []
  });
  bAnim();
  oAE(id);
});
// '+ Nouveau USTp': create a default instance and open the editor.
// (Created in the OLD format with an instance-level motionId; oSyn() copies it onto the shape when the editor opens.)
document.getElementById('new-ust').addEventListener('click', () => {
  const id = 'u' + Date.now();
  uL.push({
    id,
    name: 'USTp ' + (uL.length + 1),
    color: '#ffffff',
    shapes: [shDefault()],
    motionId: 'ondulation',
    motionParams: {},
    hierarchy: hierDefault(),
    cycle: cycleDefault(),
    gen: genWin() ? JSON.parse(genWin().GEN.neuf()) : undefined,  // v45: new items are generator signs
    cvs: [],
    t: 0
  });
  bProc();
  oSyn(id);
});


