const $ = (id) => document.getElementById(id);
const paths = {
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.83c-.8.3-1 .75-1 1.67M12 17h.01',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  file: 'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  video: 'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm12 5 6-4v12l-6-4',
  cameraOff: 'M2 2l20 20M8 5h6q2 0 2 2v7M4 5q-2 0-2 2v10q0 2 2 2h10q2 0 2-2M16 10l6-4v12l-3-2',
  mirror: 'M12 2v4m0 4v4m0 4v4M8 5v14H2zM16 5v14h6z',
  switch: 'M3 11a9 9 0 0 1 16-5l2 2m-5 0h5V3M21 13a9 9 0 0 1-16 5l-2-2m0 5v-5h5',
  demo: 'M4 4h16v16H4zM4 17l6-6 4 4 3-3 3 3M15 8h.1',
  full: 'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
  small: 'M3 9h6V3m6 0v6h6M9 21v-6H3m12 6v-6h6',
  face: 'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M8 9v1m8-1v1m-4 0v3h-1m-2 2q3 3 6 0',
  hand: 'M7 13V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6.5a1.6 1.6 0 0 1 3.2 0V12 7a1.6 1.6 0 0 1 3.2 0v8a7 7 0 0 1-12.6 4.2l-5-7a1.65 1.65 0 0 1 2.4-2.1Z',
  scan: 'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M2 12h20m-14-4h8M8 16h8',
  mesh: 'M12 2l9 6-2 10-7 4-7-4L3 8zM3 8l9 5 9-5M12 2v11l7 5M5 18l7-5v9',
  original: 'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0ZM5.8 18.2 18.2 5.8',
  auto: 'M3 8h18v8H3zM7 4h10M7 20h10M7 12h10',
  expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M7 7h10v10H7z',
  undo: 'M8 5 3 10l5 5M3 10h12a6 6 0 0 1 6 6v2',
  bin: 'M3 6h18m-12 0V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  reset: 'M3 11A9 9 0 1 1 5.5 18M3 4v7h7',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  photo: 'M2 9q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM8 13a4 4 0 0 1 8 0 4 4 0 0 1-8 0',
  close: 'M6 6l12 12M6 18 18 6',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4l13 8-13 8z',
  drag: 'M4 3l16 8-7 2-2 7zM14 14l6 6',
};
function icon(target, name) {
  target.querySelector('svg')?.remove();
  target.insertAdjacentHTML(
    'afterbegin',
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      paths[name] +
      '"/></svg>'
  );
}
document.querySelectorAll('[data-icon]').forEach((el) => icon(el, el.dataset.icon));
