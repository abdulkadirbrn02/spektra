# Spektra

An interactive, browser-based computer vision prototype that simulates an X-ray-style view using face and hand landmarks. It is a visual effect, **not a medical imaging or diagnostic tool**.

## Features

- Live camera, local image/video files, and a built-in sample image
- MediaPipe face and hand landmark detection (one face and up to two hands)
- WebGL 2 skull rendering and hand skeleton drawing
- X-ray, landmark mesh, and original-image views
- Resizable scan regions, full-frame mode, and animated scanning
- PNG screenshots and silent video recording (WebM or MP4, depending on the browser)
- On-device processing; no image upload, backend, or microphone access

## Quick start

Try the [browser demo](https://abdulkadirbrn02.github.io/spektra/) once GitHub Pages has been deployed, or run the source locally.

Requires Python 3.9+ and a modern browser with WebGL 2 and WebAssembly SIMD support. No Python packages are needed.

```bash
git clone https://github.com/abdulkadirbrn02/spektra.git
cd spektra
python3 build.py --serve
```

On Windows, use `py build.py --serve`. To generate a standalone HTML file without starting a server, use `python3 build.py`. The generated `Spektra.html` can be opened directly for the sample and local media; use localhost or HTTPS for reliable camera permission. The source `index.html` is a build template, not the runnable application.

## Architecture

| File | Responsibility |
| --- | --- |
| `main.js` | Media inputs, application state, scan regions, captures and recording |
| `tracker.js` | MediaPipe model loading and landmark inference; Web Worker when supported |
| `render.js` | WebGL 2 skull geometry, hand skeletons, visual overlays |
| `index.html`, `style.css`, `icons.js` | Responsive user interface |
| `build.py` | Packs the code, fonts and model assets into a standalone HTML file |

```text
Camera / local media → MediaPipe landmarks → WebGL & Canvas overlays → display / export
```

## Limitations

Tracking depends on lighting, pose, occlusion, browser support, and device performance. Skeletons and skull placement are approximate graphic overlays, not anatomical measurements. Camera and recording support may vary on mobile devices and embedded browsers.

## Credits and development

Portfolio learning prototype by Abdulkadir Baran, developed with AI-assisted coding. The visual concept was inspired by [this demonstration](https://www.instagram.com/reel/DhKenOKpuJI/); it is an independent implementation.

- Google [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.22-rc.20250304), including bundled face and hand models. Apache 2.0 license notice: [assets/LICENSE.txt](assets/LICENSE.txt).
- [CC0 skull geometry](https://commons.wikimedia.org/wiki/File:Skull_-_Realistic_by_Paul_Kotelevets,_Tonatiuh_de_San_Juli%C3%A1n_(CC0).stl) courtesy of Blender Studio, Dan Ulrich, Paul Kotelevets, Tonatiuh de San Julián, and Julien Kaspar; simplified and converted for rendering.
- Inter, Space Grotesk and DM Mono fonts; their OFL notices are in [fonts/](fonts/).
- The sample portrait was AI-generated for this prototype.

See the [Turkish documentation](README.tr.md) for detailed usage and shortcuts. Third-party assets retain their respective licenses; no additional license is granted for the project source.
