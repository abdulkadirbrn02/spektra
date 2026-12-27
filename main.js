const app = $('app'),
  stage = $('stage'),
  canvas = $('view'),
  ctx = canvas.getContext('2d', { alpha: false });
const video = $('video'),
  picture = new Image(),
  demoPic = new Image();
const output = surface(),
  film = surface(),
  capture = surface(),
  reduced = surface(),
  effect = surface(),
  glow = surface();
const filmCtx = film.getContext('2d', { alpha: false }),
  shot = capture.getContext('2d', { alpha: false });
const eff = effect.getContext('2d'),
  soft = glow.getContext('2d');
let source = 'demo',
  mirror = false,
  mode = 'xray',
  region = 'manual',
  boxes = [],
  historyStack = [],
  selection = -1;
let example,
  landmarks = { face: [], hands: [] },
  edges = [],
  skull,
  dragging = null;
let strength = 1,
  poseDirty = true,
  dirty = true,
  messageID,
  faceCamera = 'user';
let stream,
  mediaURL,
  srcID = 0,
  pendingCam = 0,
  enginePromise,
  lastTime = -1,
  busy = false,
  fresh = false;
let recorder,
  recording = false,
  startTime = 0,
  lastRender = 0,
  lastClick = null;
let initialFit = true;
let crop = { x: 0, y: 0, w: 1, h: 1 },
  lastLayoutRatio = 0;
const pressed = (id, on) => $(id).setAttribute('aria-pressed', String(on));
function notice(text, ms = 3100) {
  clearTimeout(messageID);
  $('note').textContent = text;
  $('note').hidden = false;
  messageID = setTimeout(() => ($('note').hidden = true), ms);
}
function loading(text = '') {
  $('loader').hidden = !text;
  $('waitText').textContent = text;
}
function setCount() {
  $('faceCount').textContent = (landmarks.face.length ? 1 : 0) + ' yüz';
  $('handCount').textContent = landmarks.hands.length + ' el';
}
function resize(c, w, h) {
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
}
function large() {
  return !!document.fullscreenElement || app.classList.contains('wide');
}
function layout() {
  if (!film.width || !film.height) return;
  const original = film.width / film.height,
    mobile = innerWidth <= 620,
    sample = source === 'demo';
  const maxH = Math.max(250, innerHeight - (innerWidth <= 820 ? 282 : 226));
  const fit = stage.clientWidth / maxH;
  let ar = sample
    ? clamp(fit, mobile ? 0.955 : 1.46, mobile ? 1.23 : 2.16)
    : clamp(Math.max(fit, original), mobile ? 0.67 : 1, 2.4);
  if (!sample && mobile && original > 1.3) ar = original;
  if (!large()) stage.style.setProperty('--ar', ar.toFixed(4));
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (!w || !h) return;
  if (!recording) {
    const scale = Math.min(1920 / Math.max(w, h), Math.max(1.35, devicePixelRatio, 1152 / Math.max(w, h)));
    const W = Math.max(2, Math.round((w * scale) / 2) * 2),
      H = Math.max(2, Math.round((h * scale) / 2) * 2);
    resize(canvas, W, H);
    resize(effect, W, H);
    resize(glow, Math.round(W / 3), Math.round(H / 3));
  }
  const W = canvas.width,
    H = canvas.height;
  const priorRatio = lastLayoutRatio;
  lastLayoutRatio = W / H;
  const pristine = sample && boxes.length === 2 && !historyStack.length && !dragging;
  const ratio = sample
    ? Math.max(W / film.width, H / film.height)
    : Math.min(W / film.width, H / film.height);
  const fw = ratio * film.width,
    fh = ratio * film.height;
  crop = {
    x: sample ? clamp(W * 0.5 - fw * (mirror ? 0.408 : 0.592), W - fw, 0) : (W - fw) / 2,
    y: sample ? clamp(H * 0.43 - fh * 0.41, H - fh, 0) : (H - fh) / 2,
    w: fw,
    h: fh,
  };
  if (pristine && Math.abs(priorRatio - W / H) > 0.002) boxes = defaults();
  poseDirty = dirty = true;
}
function defaults() {
  if (source === 'demo') {
    return [
      [0.326, 0.198, 0.243, 0.361],
      [0.64, 0.239, 0.248, 0.395],
    ].map(([x, y, w, h]) => {
      const a = clamp((crop.x + crop.w * (mirror ? 1 - x - w : x)) / canvas.width, 0.032, 0.84);
      const b = clamp((crop.y + crop.h * y) / canvas.height, 0.055, 0.83);
      return {
        x: a,
        y: b,
        w: Math.min(0.97 - a, (w * crop.w) / canvas.width),
        h: Math.min(0.955 - b, (h * crop.h) / canvas.height),
      };
    });
  }
  // Kaynak ilk kez algılandığında pencereleri yüze ve ellere yerleştir.
  // Kullanıcı kamerada hareket ettiğinde pencereler ekrandaki yerlerini korur.
  const frames = [];
  function around(x, y, width, height) {
    const w = clamp(width / canvas.width, 0.1, 0.95),
      h = clamp(height / canvas.height, 0.075, 0.92);
    frames.push({
      x: clamp(x / canvas.width - w / 2, 0.015, 0.985 - w),
      y: clamp(y / canvas.height - h / 2, 0.028, 0.972 - h),
      w,
      h,
    });
  }
  const face = points(landmarks.face);
  if (face.length) {
    const eyes = mid(face[468], face[473]),
      mouth = mid(face[61], face[291]);
    const width = dist3(face[234], face[454]) * 1.22;
    const height = dist(eyes, mouth);
    if (landmarks.hands.length) {
      const c = mid(eyes, mouth, 0.42);
      around(c.x, c.y, width, Math.max(height * 2.35, width * 0.76));
    } else {
      around(eyes.x, eyes.y, width * 1.08, height * 0.96);
      around(mouth.x, mouth.y + height * 0.09, width * 0.97, height * 0.75);
    }
  }
  for (const ps of landmarks.hands) {
    const hand = points(ps);
    const xs = hand.map((p) => p.x),
      ys = hand.map((p) => p.y);
    const xmin = Math.min(...xs),
      xmax = Math.max(...xs),
      ymin = Math.min(...ys),
      ymax = Math.max(...ys);
    around((xmin + xmax) / 2, (ymin + ymax) / 2, (xmax - xmin) * 1.29, (ymax - ymin) * 1.06);
  }
  if (frames.length) return frames;
  const wide = canvas.width / canvas.height > 1.38;
  return wide
    ? [
        { x: 0.24, y: 0.218, w: 0.52, h: 0.249 },
        { x: 0.24, y: 0.54, w: 0.52, h: 0.232 },
      ]
    : [
        { x: 0.11, y: 0.255, w: 0.78, h: 0.19 },
        { x: 0.11, y: 0.517, w: 0.78, h: 0.194 },
      ];
}
function status() {
  $('undo').disabled = !historyStack.length;
  $('clear').disabled = !boxes.length && region === 'manual';
  pressed('scan', region === 'scan');
  pressed('all', region === 'all');
  pressed('mirror', mirror);
  document
    .querySelectorAll('[data-mode]')
    .forEach((b) => b.setAttribute('aria-pressed', String(mode === b.dataset.mode)));
  const off = mode === 'off';
  canvas.style.cursor = off ? 'default' : 'crosshair';
  $('tip').lastChild.textContent = off
    ? 'Efekti yeniden görmek için Röntgen veya Ağ seç.'
    : region === 'manual'
      ? 'Sürükleyerek alan çiz. Taşımak için içinden, boyutlandırmak için köşesinden tut.'
      : region === 'scan'
        ? 'Hareketli taramayı kapatmak için tekrar Tara’ya bas.'
        : 'Çizdiğin alanlara dönmek için tüm alan simgesine tekrar bas.';
  dirty = true;
}
function snap() {
  return { boxes: boxes.map((b) => ({ ...b })), region };
}
function remember(item = snap()) {
  historyStack.push(item);
  if (historyStack.length > 60) historyStack.shift();
}
function restore(item) {
  boxes = item.boxes;
  region = item.region;
  selection = -1;
  status();
}
function reset(keep = true) {
  if (keep) remember();
  else historyStack = [];
  boxes = defaults();
  region = 'manual';
  selection = -1;
  mode = 'xray';
  poseDirty = true;
  status();
}
function asPixels(b) {
  return { x: b.x * canvas.width, y: b.y * canvas.height, w: b.w * canvas.width, h: b.h * canvas.height };
}
function points(arr) {
  return arr.map((p) => ({
    x: crop.x + (mirror ? 1 - p.x : p.x) * crop.w,
    y: crop.y + p.y * crop.h,
    z: p.z * crop.w,
  }));
}
function visibleRectangles(time) {
  if (region === 'all') return [{ x: 0, y: 0, w: canvas.width, h: canvas.height }];
  if (region === 'scan')
    return [
      asPixels({ x: 0.055, y: 0.07 + 0.635 * (0.5 - 0.5 * Math.cos(time * 0.0014)), w: 0.89, h: 0.225 }),
    ];
  return boxes.map(asPixels);
}
function drawBones(face, hands) {
  eff.clearRect(0, 0, effect.width, effect.height);
  eff.save();
  eff.globalCompositeOperation = 'lighter';
  if (face.length) {
    if (mode === 'mesh') mesh(eff, face, edges);
    else head(eff, face, skull, mirror);
  }
  for (const ps of hands) hand(eff, ps, mode);
  eff.restore();
  soft.clearRect(0, 0, glow.width, glow.height);
  soft.drawImage(effect, 0, 0, glow.width, glow.height);
  poseDirty = false;
}
function paint(time) {
  if (!example) return;
  const W = canvas.width,
    H = canvas.height,
    s = Math.max(0.88, W / 1380);
  const face = points(landmarks.face),
    hands = landmarks.hands.map(points);
  ctx.fillStyle = '#090a0c';
  ctx.fillRect(0, 0, W, H);
  // Geniş ve dikey kaynaklar, kendi en boy oranlarını korur.
  ctx.save();
  if (mirror) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(film, mirror ? W - crop.x - crop.w : crop.x, crop.y, crop.w, crop.h);
  ctx.restore();
  if (mode !== 'off') {
    if ($('guides').checked) guides(ctx, face, W);
    const windows = visibleRectangles(time);
    if (windows.length) {
      if (poseDirty) drawBones(face, hands);
      ctx.save();
      ctx.beginPath();
      for (const b of windows) ctx.rect(b.x, b.y, b.w, b.h);
      ctx.clip();
      ctx.fillStyle = mode === 'xray' ? 'rgba(15,10,32,.44)' : 'rgba(6,17,17,.47)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, 0.89 * strength);
      ctx.drawImage(effect, 0, 0);
      ctx.globalAlpha = 0.17 * strength + Math.max(0, strength - 1);
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.globalAlpha = 0.26 * strength;
      if ('filter' in ctx) ctx.filter = 'blur(' + Math.round(s * 5) + 'px)';
      ctx.drawImage(glow, 0, 0, W, H);
      ctx.restore();
      if (region !== 'all')
        windows.forEach((b, i) =>
          drawFrame(ctx, b, i, dragging?.index === i, s, $('hud').checked && canvas.clientWidth > 560)
        );
    }
  }
  if (recording && recordSurface === output) exportView();
  dirty = false;
  lastRender = time;
}
function setSource(name) {
  source = name;
  initialFit = name !== 'demo';
  $('sourceName').textContent = {
    demo: 'ÖRNEK GÖRÜNTÜ',
    camera: 'CANLI',
    image: 'FOTOĞRAF',
    video: 'VİDEO',
  }[source];
  $('demo').hidden = source === 'demo';
  $('switchCam').hidden = source !== 'camera';
  $('player').hidden = source !== 'video';
  $('camera').querySelector('span').textContent = source === 'camera' ? 'Kapat' : 'Kamerayı aç';
  icon($('camera'), source === 'camera' ? 'cameraOff' : 'video');
  mirror = source === 'camera' && faceCamera === 'user';
  landmarks = name === 'demo' ? example.res : { face: [], hands: [] };
  setCount();
  layout();
  reset(false);
}
function copyFrame(media, c, g) {
  const w = media.videoWidth || media.naturalWidth || media.width,
    h = media.videoHeight || media.naturalHeight || media.height;
  const k = Math.min(1, 1920 / Math.max(w, h));
  resize(c, Math.round(w * k), Math.round(h * k));
  g.drawImage(media, 0, 0, c.width, c.height);
}
function stopSource() {
  srcID++;
  pendingCam++;
  fresh = false;
  lastTime = -1;
  if (recording) stopRecord();
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.pause();
  video.srcObject = null;
  video.removeAttribute('src');
  video.load();
  if (mediaURL) URL.revokeObjectURL(mediaURL);
  mediaURL = null;
  loading();
}
function demo() {
  stopSource();
  copyFrame(demoPic, film, filmCtx);
  setSource('demo');
}
function engine() {
  if (!enginePromise)
    enginePromise = loadEngine().catch((error) => {
      enginePromise = null;
      throw error;
    });
  return enginePromise;
}
function failVision(err, id) {
  if (id !== srcID) return;
  console.warn(err);
  demo();
  notice('Takip başlatılamadı. WebGL 2 açıkken güncel Chrome veya Edge ile tekrar dene.', 6500);
}
async function prepare(id) {
  loading('Yüz ve el takibi hazırlanıyor…');
  try {
    const tracker = await engine();
    if (id !== srcID) return;
    edges = tracker.edges;
    fresh = true;
  } catch (err) {
    failVision(err, id);
  }
}
function filterLandmarks(old, current) {
  if (!old?.length || old.length !== current.length) return current;
  return current.map((p, i) => {
    const a = old[i],
      delta = dist(a, p);
    return mid(a, p, clamp(0.55 + delta * 19, 0.55, 1));
  });
}
async function recognize(time) {
  if (busy || !fresh || source === 'demo') return;
  const still = source === 'image';
  if (!still && (video.readyState < 2 || video.currentTime === lastTime)) return;
  busy = true;
  const id = srcID;
  try {
    if (still) {
      fresh = false;
      copyFrame(picture, capture, shot);
    } else {
      lastTime = video.currentTime;
      copyFrame(video, capture, shot);
    }
    const k = Math.min(1, 860 / Math.max(capture.width, capture.height));
    resize(reduced, Math.round(capture.width * k), Math.round(capture.height * k));
    reduced.getContext('2d').drawImage(capture, 0, 0, reduced.width, reduced.height);
    const tracker = await engine();
    if (id !== srcID) return;
    let data = await tracker.predict(reduced, time);
    // Statik fotoğrafta önceki kaynağın izleme durumu bir karede temizlenmeyebilir.
    if (still && (!data.face.length || !data.hands.length))
      data = await tracker.predict(reduced, time + 35);
    if (id !== srcID) return;
    if (!still) {
      data.face = filterLandmarks(landmarks.face, data.face);
      data.hands = data.hands.map((h) => {
        const near = landmarks.hands.find((other) => dist(other[0], h[0]) < 0.1);
        return filterLandmarks(near, h);
      });
    }
    landmarks = data;
    setCount();
    loading();
    const change = film.width !== capture.width || film.height !== capture.height;
    copyFrame(capture, film, filmCtx);
    if (change) layout();
    if (initialFit && (landmarks.face.length || landmarks.hands.length)) {
      initialFit = false;
      if (!historyStack.length && !dragging && region === 'manual') boxes = defaults();
    }
    poseDirty = dirty = true;
    if (still && !data.face.length && !data.hands.length)
      notice('Bu görüntüde yüz veya el bulunamadı. Daha aydınlık bir fotoğraf dene.', 5000);
  } catch (err) {
    failVision(err, id);
  } finally {
    busy = false;
  }
}
function loop(time) {
  if (source === 'video' && video.duration) $('seek').value = (1000 * video.currentTime) / video.duration;
  if (recording) {
    const t = Math.max(0, Math.floor((time - startTime) / 1000));
    $('clock').textContent = [Math.floor(t / 60), t % 60].map((x) => String(x).padStart(2, '0')).join(':');
  }
  if (fresh && !busy) recognize(time);
  if (dirty || ((region === 'scan' || recording) && time - lastRender >= 32)) paint(time);
  requestAnimationFrame(loop);
}
async function openCamera(facing = 'user') {
  if (!navigator.mediaDevices?.getUserMedia) {
    notice(
      'Kamera için dosyayı doğrudan Chrome’da veya localhost üzerinde aç. Dosya aç ile de deneyebilirsin.',
      6600
    );
    return;
  }
  const token = ++pendingCam;
  loading('Kamera izni bekleniyor…');
  let media;
  try {
    media = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
      audio: false,
    });
    if (token !== pendingCam) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stopSource();
    const id = srcID;
    stream = media;
    faceCamera = media.getVideoTracks()[0].getSettings?.().facingMode || facing;
    video.srcObject = media;
    video.muted = true;
    video.loop = false;
    await video.play();
    if (id !== srcID) return;
    copyFrame(video, film, filmCtx);
    setSource('camera');
    media.getVideoTracks()[0].onended = () => {
      if (srcID === id) {
        demo();
        notice('Kamera bağlantısı kesildi.');
      }
    };
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        if (id === srcID) $('switchCam').hidden = list.filter((d) => d.kind === 'videoinput').length < 2;
      })
      .catch(() => {});
    await prepare(id);
  } catch (err) {
    if (media && media !== stream) return;
    if (!media && token !== pendingCam) return;
    if (media) demo();
    loading();
    const why =
      err.name === 'NotAllowedError'
        ? 'Kamera izni verilmedi. Tarayıcı ayarlarından kameraya izin ver veya bir dosya aç.'
        : err.name === 'NotFoundError'
          ? 'Kamera bulunamadı. Dosya aç ile fotoğraf veya video seçebilirsin.'
          : 'Kamera açılamadı. Kamerayı kullanan başka bir uygulama varsa kapatıp tekrar dene.';
    notice(why, 5500);
  }
}
async function loadFile(file) {
  if (!file) return;
  stopSource();
  const id = srcID;
  loading('Dosya açılıyor…');
  try {
    mediaURL = URL.createObjectURL(file);
    if (file.type.startsWith('video/') || /\.(webm|mp4|mov|m4v|ogv)$/i.test(file.name)) {
      video.src = mediaURL;
      video.loop = true;
      video.muted = true;
      await video.play();
      if (id !== srcID) return;
      copyFrame(video, film, filmCtx);
      setSource('video');
      icon($('pause'), 'pause');
    } else {
      picture.src = mediaURL;
      await picture.decode();
      if (id !== srcID) return;
      copyFrame(picture, film, filmCtx);
      setSource('image');
    }
    await prepare(id);
  } catch (err) {
    if (id !== srcID) return;
    demo();
    notice('Dosya açılamadı. JPG, PNG, MP4 veya WebM ile tekrar dene.', 4600);
  }
}

// Alanlar [0,1] aralığında saklanır. Dokunma ve fare aynı yolu kullanır.
function pointer(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: clamp((ev.clientX - r.left) / r.width), y: clamp((ev.clientY - r.top) / r.height) };
}
function hit(p, kind) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    r = kind === 'touch' ? 23 : 13;
  for (let index = boxes.length - 1; index >= 0; --index) {
    const b = boxes[index];
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        if (Math.hypot((p.x - b.x - b.w * i) * w, (p.y - b.y - b.h * j) * h) < r)
          return {
            index,
            op: 'scale',
            anchor: { x: b.x + (1 - i) * b.w, y: b.y + (1 - j) * b.h },
            cursor: i === j ? 'nwse-resize' : 'nesw-resize',
          };
      }
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
      return { index, op: 'move', cursor: 'move' };
  }
  return { index: -1, op: 'draw', cursor: 'crosshair' };
}
function erase(i) {
  if (i < 0 || !boxes[i]) return;
  remember();
  boxes.splice(i, 1);
  selection = -1;
  status();
}
canvas.addEventListener('pointerdown', (e) => {
  if (dragging || e.button !== 0 || mode === 'off') return;
  const p = pointer(e),
    before = snap();
  if (region !== 'manual') {
    region = 'manual';
    boxes = [];
  }
  const h = hit(p, e.pointerType);
  if (h.index < 0 && boxes.length >= 12) {
    notice('En fazla 12 alan açabilirsin. Silmek için bir alana çift dokun.');
    return;
  }
  if (h.index < 0) {
    h.index = boxes.length;
    boxes.push({ ...p, w: 0, h: 0 });
    h.anchor = p;
  }
  canvas.setPointerCapture(e.pointerId);
  selection = h.index;
  dragging = { ...h, p, pointer: e.pointerId, old: { ...boxes[h.index] }, before, moved: false };
  canvas.style.cursor = h.op === 'move' ? 'grabbing' : h.cursor;
  dirty = true;
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointer(e);
  if (!dragging) {
    canvas.style.cursor =
      mode === 'off' ? 'default' : region === 'manual' ? hit(p, e.pointerType).cursor : 'crosshair';
    return;
  }
  if (e.pointerId !== dragging.pointer) return;
  const { index, op, anchor, old, p: start } = dragging;
  const dx = p.x - start.x,
    dy = p.y - start.y;
  if (!dragging.moved && Math.hypot(dx * canvas.clientWidth, dy * canvas.clientHeight) < 3) return;
  dragging.moved = true;
  if (op === 'move')
    boxes[index] = {
      ...old,
      x: clamp(old.x + dx, 0.006, 0.994 - old.w),
      y: clamp(old.y + dy, 0.006, 0.994 - old.h),
    };
  else
    boxes[index] = {
      x: Math.min(anchor.x, p.x),
      y: Math.min(anchor.y, p.y),
      w: Math.abs(anchor.x - p.x),
      h: Math.abs(anchor.y - p.y),
    };
  dirty = true;
});
function finishDrag(e) {
  if (!dragging || dragging.pointer !== e.pointerId) return;
  const { index, op, before, moved } = dragging,
    b = boxes[index];
  dragging = null;
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  if (
    !b ||
    e.type === 'pointercancel' ||
    b.w * canvas.clientWidth < 16 ||
    b.h * canvas.clientHeight < 16 ||
    !moved
  ) {
    restore(before);
    if (!moved && op !== 'draw' && e.type === 'pointerup') {
      const now = performance.now();
      selection = index;
      if (lastClick?.index === index && now - lastClick.time < 380) {
        erase(index);
        lastClick = null;
      } else lastClick = { index, time: now };
    }
  } else {
    remember(before);
    lastClick = null;
  }
  status();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(type, finishDrag);
function setMode(value) {
  mode = value;
  poseDirty = true;
  status();
}
function toggleRegion(value) {
  remember();
  region = region === value ? 'manual' : value;
  selection = -1;
  setMode(mode === 'off' ? 'xray' : mode);
}
// Dikey bir kaynağın yanlarında kalan boşluğu fotoğrafa ve kayda ekleme.
let recordSurface;
function exportView() {
  if (source === 'demo') return canvas;
  const w = 2 * Math.floor(Math.min(crop.w, canvas.width) / 2),
    h = 2 * Math.floor(Math.min(crop.h, canvas.height) / 2);
  if (canvas.width - w < 3 && canvas.height - h < 3) return canvas;
  resize(output, w, h);
  output
    .getContext('2d')
    .drawImage(
      canvas,
      Math.round((canvas.width - w) / 2),
      Math.round((canvas.height - h) / 2),
      w,
      h,
      0,
      0,
      w,
      h
    );
  return output;
}
function download(blob, ext) {
  if (!blob || !blob.size) {
    notice('Görüntü kaydedilemedi.');
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download =
    'Spektra-' +
    new Date()
      .toISOString()
      .replace(/[^0-9]/g, '')
      .slice(0, 14) +
    '.' +
    ext;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
function stopRecord() {
  if (recording && recorder?.state !== 'inactive') recorder.stop();
  recording = false;
  $('recordTimer').hidden = true;
  pressed('record', false);
  $('record').querySelector('span').textContent = 'Kayıt';
  $('record').title = 'Sessiz video kaydı başlat (V)';
  $('record').setAttribute('aria-label', 'Sessiz video kaydı başlat');
  layout();
}
function record() {
  if (recording) {
    stopRecord();
    return;
  }
  if (!window.MediaRecorder || !canvas.captureStream) {
    notice('Bu tarayıcı video kaydını desteklemiyor.');
    return;
  }
  if (!$('loader').hidden) {
    notice('Görüntü hazır olunca kayda başlayabilirsin.');
    return;
  }
  paint(performance.now());
  recordSurface = exportView();
  const track = recordSurface.captureStream(30);
  try {
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) =>
      MediaRecorder.isTypeSupported(t)
    );
    const rec = new MediaRecorder(track, {
      ...(type ? { mimeType: type } : {}),
      videoBitsPerSecond: 6000000,
    });
    const parts = [];
    recorder = rec;
    rec.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    rec.onstop = () => {
      track.getTracks().forEach((t) => t.stop());
      const mt = rec.mimeType || type || 'video/webm';
      if (parts.length) download(new Blob(parts, { type: mt }), mt.includes('mp4') ? 'mp4' : 'webm');
      else notice('Yeterli video karesi yok. Lütfen daha uzun bir kayıt al.');
    };
    rec.onerror = () => {
      stopRecord();
      notice('Video kaydı durdu.');
    };
    rec.start(1000);
    startTime = performance.now();
    recording = true;
    $('clock').textContent = '00:00';
    $('recordTimer').hidden = false;
    pressed('record', true);
    $('record').querySelector('span').textContent = 'Durdur';
    $('record').title = 'Durdur ve indir (V)';
    $('record').setAttribute('aria-label', 'Durdur ve indir');
    dirty = true;
  } catch (e) {
    track.getTracks().forEach((t) => t.stop());
    notice('Video kaydı başlatılamadı. Chrome veya Edge ile tekrar dene.');
  }
}
function panel(show) {
  $('panel').hidden = !show;
  $('tune').setAttribute('aria-expanded', String(show));
}
$('tune').onclick = () => panel($('panel').hidden);
$('closePanel').onclick = () => panel(false);
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#panel,#tune')) panel(false);
});
$('strength').oninput = (e) => {
  strength = Number(e.target.value) / 100;
  $('amount').textContent = '%' + e.target.value;
  dirty = true;
};
$('hud').onchange = $('guides').onchange = () => (dirty = true);
$('record').onclick = record;
$('photo').onclick = () => {
  paint(performance.now());
  exportView().toBlob((b) => download(b, 'png'), 'image/png');
};
$('camera').onclick = () => (source === 'camera' ? demo() : openCamera());
$('switchCam').onclick = () => openCamera(faceCamera === 'user' ? 'environment' : 'user');
$('openFile').onclick = () => $('file').click();
$('file').onchange = () => {
  loadFile($('file').files[0]);
  $('file').value = '';
};
$('demo').onclick = demo;
$('mirror').onclick = () => {
  mirror = !mirror;
  const flip = (bs) => bs.forEach((b) => (b.x = 1 - b.x - b.w));
  flip(boxes);
  historyStack.forEach((item) => flip(item.boxes));
  if (source === 'demo') crop.x = canvas.width - crop.x - crop.w;
  poseDirty = true;
  status();
};
$('full').onclick = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  if (app.classList.contains('wide')) app.classList.remove('wide');
  else
    try {
      await app.requestFullscreen();
    } catch (e) {
      app.classList.add('wide');
    }
  icon($('full'), large() ? 'small' : 'full');
  layout();
};
document.addEventListener('fullscreenchange', () => {
  icon($('full'), large() ? 'small' : 'full');
  layout();
});
$('pause').onclick = () => {
  if (video.paused) video.play().catch(() => notice('Video oynatılamadı.'));
  else video.pause();
};
video.onpause = () => icon($('pause'), 'play');
video.onplay = () => icon($('pause'), 'pause');
$('seek').oninput = () => {
  if (Number.isFinite(video.duration)) video.currentTime = (video.duration * $('seek').value) / 1000;
};
$('help').onclick = () => $('info').showModal();
$('closeHelp').onclick = () => $('info').close();
$('info').onclick = (e) => {
  if (e.target === $('info')) {
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      $('info').close();
  }
};
$('undo').onclick = () => {
  if (historyStack.length) restore(historyStack.pop());
};
$('reset').onclick = () => reset();
$('clear').onclick = () => {
  remember();
  restore({ boxes: [], region: 'manual' });
};
$('all').onclick = () => toggleRegion('all');
$('scan').onclick = () => toggleRegion('scan');
document.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
document.addEventListener('keydown', (e) => {
  if (e.repeat || $('info').open || dragging || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === 'z') {
      e.preventDefault();
      $('undo').click();
    }
    return;
  }
  if (e.altKey) return;
  if (k === 'escape') {
    panel(false);
    if (app.classList.contains('wide')) $('full').click();
  }
  if (k === 'delete' || k === 'backspace') {
    if (selection >= 0) {
      e.preventDefault();
      erase(selection);
    }
  }
  if (['1', '2', '3'].includes(k)) setMode(['xray', 'mesh', 'off'][Number(k) - 1]);
  const id = { s: 'scan', a: 'all', r: 'reset', p: 'photo', v: 'record', f: 'full' }[k];
  if (id) $(id).click();
});
stage.addEventListener('dragover', (e) => e.preventDefault());
stage.addEventListener('drop', (e) => {
  e.preventDefault();
  loadFile(e.dataTransfer.files[0]);
});
window.addEventListener('pagehide', () => {
  stream?.getTracks().forEach((t) => t.stop());
  if (recording) stopRecord();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted && source === 'camera') demo();
});
window.addEventListener('resize', layout);
async function boot() {
  example = JSON.parse($('example').textContent);
  edges = example.edges;
  $('licenses').textContent = $('license-text').textContent;
  demoPic.src = 'data:image/jpeg;base64,' + $('portrait').textContent;
  await demoPic.decode();
  try {
    skull = skullRenderer();
  } catch (err) {
    console.warn(err);
  }
  demo();
  new ResizeObserver(() => {
    layout();
  }).observe(stage);
  requestAnimationFrame(loop);
  document.fonts.ready.then(() => (dirty = true));
}
document.addEventListener('DOMContentLoaded', () =>
  boot().catch((e) => {
    console.error(e);
    notice('Örnek görüntü yüklenemedi. Dosyayı güncel bir tarayıcıda aç.', 10000);
  })
);
