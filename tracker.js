// Bu işlev tek başına bir Worker içinde de çalışır.
async function createTracker(urls, faceBytes, handBytes) {
  const { FaceLandmarker, HandLandmarker } = await import(urls.lib);
  const files = { wasmLoaderPath: urls.loader, wasmBinaryPath: urls.wasm };
  const face = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: faceBytes, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.45,
    minFacePresenceConfidence: 0.45,
  });
  const hands = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: handBytes, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.42,
    minHandPresenceConfidence: 0.4,
  });
  const edges = FaceLandmarker.FACE_LANDMARKS_TESSELATION.map((e) => [e.start, e.end]);
  let last = 0;
  function detect(frame, stamp) {
    last = Math.max(last + 1, Math.floor(stamp));
    const f = face.detectForVideo(frame, last),
      h = hands.detectForVideo(frame, last);
    return { face: f.faceLandmarks[0] || [], hands: h.landmarks };
  }
  return { detect, edges };
}

function workerMain() {
  let detector;
  self.onmessage = async ({ data }) => {
    try {
      if (data.urls) {
        const locations = Object.fromEntries(
          Object.entries(data.urls).map(([k, b]) => [k, URL.createObjectURL(b)])
        );
        detector = await createTracker(locations, data.face, data.hand);
        Object.values(locations).forEach((u) => URL.revokeObjectURL(u));
        self.postMessage({ edges: detector.edges });
      } else {
        const { frame, stamp, id } = data;
        try {
          self.postMessage({ result: detector.detect(frame, stamp), id });
        } finally {
          frame.close();
        }
      }
    } catch (e) {
      self.postMessage({ error: String(e) });
    }
  };
}

function unpack(id) {
  const string = atob(document.getElementById('asset-' + id).textContent);
  const a = new Uint8Array(string.length);
  for (let i = 0; i < string.length; i++) a[i] = string.charCodeAt(i);
  return a;
}
async function unzip(id) {
  const stream = new Blob([unpack(id)]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function loadEngine() {
  const objectURL = (content, type = 'text/javascript') =>
    URL.createObjectURL(new Blob([content], { type }));
  const blob = (content, type = 'text/javascript') => new Blob([content], { type });
  const blobs = {
    lib: blob(await unzip('lib')),
    loader: blob(await unzip('loader')),
    wasm: blob(await unzip('wasm'), 'application/wasm'),
  };
  let urls = {};
  const face = await unzip('face'),
    hand = await unzip('hand');
  try {
    if (
      typeof Worker !== 'undefined' &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof createImageBitmap !== 'undefined'
    ) {
      let worker, fail;
      const source = objectURL(createTracker.toString() + '\n(' + workerMain.toString() + ')()');
      try {
        worker = new Worker(source);
        let pending;
        worker.onmessage = ({ data }) => (data.error ? fail(Error(data.error)) : pending(data));
        worker.onerror = (e) => fail(Error(e.message || 'Worker'));
        function send(data, transfer) {
          return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(Error('Zaman aşımı')), 20000);
            pending = (r) => {
              clearTimeout(timer);
              resolve(r);
            };
            fail = (e) => {
              clearTimeout(timer);
              reject(e);
            };
            worker.postMessage(data, transfer || []);
          });
        }
        const init = await send({ urls: blobs, face, hand });
        return {
          engine: 'worker',
          edges: init.edges,
          async predict(input, stamp) {
            const frame = await createImageBitmap(input);
            return (await send({ frame, stamp }, [frame])).result;
          },
        };
      } catch (err) {
        console.warn('İşçi başlatılamadı, ana iş parçacığı deneniyor.', err);
        worker?.terminate();
      } finally {
        URL.revokeObjectURL(source);
      }
    }
    urls = Object.fromEntries(Object.entries(blobs).map(([k, b]) => [k, URL.createObjectURL(b)]));
    const local = await createTracker(urls, face, hand);
    return {
      engine: 'main',
      edges: local.edges,
      async predict(input, t) {
        return local.detect(input, t);
      },
    };
  } finally {
    Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
  }
}
