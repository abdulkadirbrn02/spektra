// Koordinatlar metre veya milimetre ölçümü değildir. Amaç, bir kamera efektidir.
const clamp = (a, l = 0, h = 1) => Math.min(h, Math.max(l, a));
const mix = (a, b, t) => a + (b - a) * t;
const mid = (a, b, t = 0.5) => ({
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
  z: mix(a.z || 0, b.z || 0, t),
});
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const dist3 = (a, b) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
function surface(w = 1, h = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function skullRenderer() {
  const target = surface(640, 640);
  const gl = target.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(kind, source) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  shader(
    gl.VERTEX_SHADER,
    `#version 300 es
  in vec3 aPos;
  in vec3 aNorm;
  out vec3 n;
  out vec3 pos;
  uniform vec3 pose;
  void main(){
    float c=cos(pose.x),s=sin(pose.x),b=cos(pose.y),a=sin(pose.y);
    mat3 rotation=mat3(c,0,-s, 0,1,0, s,0,c)*mat3(1,0,0, 0,b,-a, 0,a,b);
    vec3 p=aPos*0.01;
    float chin=smoothstep(61.,77.,p.y+max(-p.z-12.,0.)*0.42);
    float drop=chin*pose.z*smoothstep(-79.,14.,p.z);
    p.y+=drop;p.z-=drop*0.31;
    pos=rotation*p; n=rotation*aNorm;
    gl_Position=vec4(pos.x/202.,-pos.y/202.,-pos.z/265.,1.);
  }`
  );
  shader(
    gl.FRAGMENT_SHADER,
    `#version 300 es
  precision highp float;
  in vec3 n;
  in vec3 pos;
  uniform float layer;
  out vec4 frag;
  float grain(vec2 uv){vec3 q=fract(vec3(uv.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){
    float dotN=abs(normalize(n).z);
    float side=1.-dotN;
    float rim=pow(side,3.4);
    float grain1=grain(floor(gl_FragCoord.xy));
    float speck=step(.966,grain1)*(.32+side*.56);
    float k=(.043+.18*side*side+1.14*rim+speck*.61)*(.66+.64*grain1);
    k*=.92+.08*sin(gl_FragCoord.y*1.58);
    k*=.40+.60*smoothstep(-128.,-5.,pos.z);
    if(layer>0.5) k*=.16;
    frag=vec4(vec3(k*.88,k*.81,k),min(1.,k));
  }`
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const bytes = unpack('skull').buffer,
    count = new Uint32Array(bytes, 0, 1)[0];
  function attribute(name, arr, type, norm) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    const index = gl.getAttribLocation(program, name);
    gl.vertexAttribPointer(index, 3, type, norm, 0, 0);
    gl.enableVertexAttribArray(index);
  }
  attribute('aPos', new Int16Array(bytes, 4, count * 3), gl.SHORT, false);
  attribute('aNorm', new Int8Array(bytes, 4 + count * 6, count * 3), gl.BYTE, true);
  const triangles = new Uint16Array(bytes, 4 + count * 9 + (count % 2));
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
  const pose = gl.getUniformLocation(program, 'pose'),
    layer = gl.getUniformLocation(program, 'layer');
  gl.clearColor(0, 0, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE);
  return (yaw, pitch, open) => {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(pose, yaw, pitch, open);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.uniform1f(layer, 0);
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.uniform1f(layer, 1);
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    return target;
  };
}
function head(ctx, points, skull, mirrored) {
  const p = points;
  let l = mid(p[33], p[133]),
    r = mid(p[263], p[362]);
  // Aynalanan kamerada gözlerin ekran sırası tersine döner.
  if (mirrored) [l, r] = [r, l];
  const eyes = mid(l, r);
  const sx = (dist3(l, r) / 63) * 0.66 + (dist3(p[234], p[454]) / 147) * 0.34;
  const sy = clamp(dist3(eyes, p[152]) / 114, sx * 0.87, sx * 1.13);
  const yaw = clamp(Math.atan2(r.z - l.z, dist(l, r)), -1.06, 1.06);
  const pitch = clamp(Math.atan2(p[152].z - p[10].z, dist(p[10], p[152])) - 0.1, -0.68, 0.68);
  const open = clamp(dist(p[13], p[14]) / sy, 0, 29);
  if (sx < 0.05 || !Number.isFinite(sy)) return;
  ctx.save();
  ctx.translate(eyes.x, eyes.y - 1.25 * sy);
  ctx.rotate(angle(l, r));
  ctx.scale(sx, sy * (1 - open * 0.0055));
  if (skull) {
    ctx.drawImage(skull(yaw, pitch, open), -202, -202, 404, 404);
  } else {
    ctx.strokeStyle = '#f1ddff';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      ctx.stroke(
        new Path2D(
          'M -58 23 Q -92 -86 0 -104 Q 92 -86 58 23 L 50 81 L 17 103 Q 0 111 -17 103 L -50 81 Z M-58 23 L-33 42 L-28 60 L28 60 L33 42 L58 23 M0 14 L-9 39 Q0 36 9 39 Z'
        )
      );
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(31 * sign, 0, 21, 17, sign * -0.2, 0, 6.29);
        ctx.stroke();
      }
      for (let j = -4; j < 4; j++) ctx.strokeRect(j * 7, 57 + open, 7, 16);
      ctx.scale(0.992, 0.992);
      ctx.globalAlpha = 0.25;
    }
  }
  ctx.restore();
}

// Parmak, tarak ve bilek kemikleri için her karede aynı dokuyu kullan.
function boneTexture(tip, seed) {
  const c = surface(152, 408),
    g = c.getContext('2d');
  let state = 17 + seed * 313;
  function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  g.translate(76, 4);
  const edge = new Path2D();
  edge.moveTo(-50, 29);
  edge.bezierCurveTo(-40, 4, -19, 12, 0, 13);
  edge.bezierCurveTo(18, 14, 45, 1, 51, 29);
  edge.bezierCurveTo(60, 66, 30, 72, 31, 150);
  if (tip) {
    edge.bezierCurveTo(29, 235, 34, 282, 43, 316);
    edge.bezierCurveTo(51, 401, -50, 393, -42, 319);
    edge.bezierCurveTo(-34, 270, -31, 227, -31, 151);
  } else {
    edge.bezierCurveTo(26, 298, 49, 282, 49, 335);
    edge.bezierCurveTo(52, 377, 29, 385, 0, 382);
    edge.bezierCurveTo(-30, 388, -59, 369, -49, 329);
    edge.bezierCurveTo(-41, 287, -23, 297, -31, 151);
  }
  edge.bezierCurveTo(-32, 65, -60, 84, -50, 29);
  edge.closePath();
  const gr = g.createLinearGradient(-54, 0, 54, 0);
  for (const [pos, opacity] of [
    [0, 0.72],
    [0.13, 0.41],
    [0.32, 0.13],
    [0.5, 0.07],
    [0.73, 0.15],
    [0.94, 0.43],
    [1, 0.76],
  ])
    gr.addColorStop(pos, 'rgba(237,215,255,' + opacity + ')');
  g.fillStyle = gr;
  g.fill(edge);
  g.strokeStyle = '#fff0ff';
  g.lineWidth = 4;
  g.stroke(edge);
  g.save();
  g.clip(edge);
  g.globalCompositeOperation = 'lighter';
  for (const d of [-1, 1]) {
    g.save();
    g.scale(d, 1);
    for (let j = 0; j < 9; j++) {
      g.beginPath();
      g.moveTo(38 - rand() * 25, 32);
      g.bezierCurveTo(11 + rand() * 33, 69, 24 - rand() * 17, 117, 24 + rand() * 3, 220);
      g.quadraticCurveTo(21 + rand() * 15, 306, rand() * 48 - 9, 358);
      g.lineWidth = 1.35;
      g.strokeStyle = 'rgba(225,206,253,.13)';
      g.stroke();
    }
    g.restore();
  }
  for (let i = 0; i < 960; i++) {
    const x = rand() * 110 - 55,
      y = rand() * 390;
    g.fillStyle = 'rgba(212,197,255,' + rand() * (y < 80 || y > 310 ? 0.54 : 0.26) + ')';
    g.fillRect(x, y, rand() * 2 + 1, rand() * 3.5 + 1);
  }
  for (const d of [1, -1]) {
    g.save();
    g.scale(d, 1);
    for (let i = 0; i < 25; i++) {
      const dx = rand() * 12;
      g.strokeStyle = 'rgba(201,183,244,' + rand() * 0.13 + ')';
      g.lineWidth = rand() * 2;
      g.beginPath();
      g.moveTo(rand() * 30, 14);
      g.bezierCurveTo(54 - dx, 39, 14 + dx, 124, 19 + dx, 228);
      g.quadraticCurveTo(23 + dx, 321, rand() * 47, 371);
      g.stroke();
    }
    g.restore();
  }
  g.restore();
  for (const y of [38, 352]) {
    g.beginPath();
    g.ellipse(0, y, 41, 20, 0, 0, Math.PI * 2);
    g.lineWidth = 2.1;
    g.strokeStyle = '#ffeaff96';
    g.stroke();
  }
  return c;
}
const bones = [boneTexture(false, 1), boneTexture(false, 2), boneTexture(true, 3)];
function hand(ctx, p, mode) {
  const base = p[0],
    dir = angle(base, p[9]),
    len = dist3(base, p[9]);
  const size = (len * 0.56 + dist3(p[5], p[17]) * 0.64) / 136;
  if (size < 0.03) return;
  const palm = (t, u) => {
    const a = mid(base, p[9], t);
    return { x: a.x + (p[17].x - p[5].x) * u, y: a.y + (p[17].y - p[5].y) * u };
  };
  let seed = 0;
  function bone(a, b, width, tip = false) {
    const w = width * size,
      d = dist(a, b);
    if (!Number.isFinite(d) || d < 0.01) return;
    if (mode === 'mesh') {
      ctx.strokeStyle = 'rgba(201,255,106,.9)';
      ctx.lineWidth = 1.4 * size;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      return;
    }
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(angle(a, b) - Math.PI / 2);
    ctx.drawImage(
      bones[tip ? 2 : seed++ % 2],
      -0.77 * w,
      -d * 0.013,
      1.54 * w,
      Math.max(d * 1.036, w * 0.5)
    );
    ctx.restore();
  }
  const starts = [1, 5, 9, 13, 17];
  for (const [j, k] of starts.entries()) {
    const w = [19.5, 15.8, 16.8, 15.9, 14.1][j];
    if (j !== 0) bone(palm(0.205, (j - 2.5) * 0.137), p[k], w * 1.12);
    for (let i = k; i < k + 3; i++)
      bone(
        p[i],
        i === k + 2 ? mid(p[i], p[i + 1], 1.13) : p[i + 1],
        w * [1, 0.87, 0.75][i - k],
        i === k + 2
      );
  }
  if (mode === 'mesh') {
    for (const [i, j] of [
      [0, 1],
      [1, 5],
      [5, 9],
      [9, 13],
      [13, 17],
      [17, 0],
      [0, 5],
      [0, 9],
      [0, 13],
    ])
      bone(p[i], p[j], 1);
    for (const a of p) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3.25 * size, 0, 6.29);
      ctx.fillStyle = '#f8ffdd';
      ctx.fill();
    }
    return;
  }
  for (const [i, [t, u]] of [
    [0.22, -0.275],
    [0.16, -0.16],
    [0.155, 0.003],
    [0.167, 0.185],
    [0.025, -0.178],
    [0.02, 0.01],
    [0.046, 0.2],
    [0.059, 0.31],
  ].entries()) {
    const pt = palm(t, u);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.scale(size, size);
    ctx.rotate(dir + i * 1.5);
    ctx.strokeStyle = '#faefffb0';
    ctx.fillStyle = '#e7ceff43';
    ctx.lineWidth = 1.15;
    ctx.stroke(new Path2D('M-9 0Q-8 -12 3 -10Q10 -10 9 3Q7 10 -6 8Z'));
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 6, 0.2, 0, 6.29);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  bone(palm(0.005, -0.12), palm(-0.72, -0.04), 38);
  bone(palm(-0.01, 0.19), palm(-0.72, 0.26), 26);
}
function mesh(ctx, p, edges) {
  ctx.beginPath();
  for (const [i, j] of edges) {
    ctx.moveTo(p[i].x, p[i].y);
    ctx.lineTo(p[j].x, p[j].y);
  }
  ctx.lineWidth = 0.87;
  ctx.strokeStyle = 'rgba(201,255,123,.72)';
  ctx.stroke();
  ctx.fillStyle = 'white';
  for (const pt of p) ctx.fillRect(pt.x - 0.8, pt.y - 0.8, 1.6, 1.6);
}
function guides(ctx, p, width) {
  if (!p.length) return;
  const s = clamp(width / 1240, 0.66, 1.8);
  ctx.save();
  ctx.strokeStyle = 'rgba(250,249,255,.62)';
  ctx.lineWidth = 0.92 * s;
  ctx.beginPath();
  for (const [i, j] of [
    [10, 152],
    [468, 473],
    [61, 291],
  ]) {
    const a = p[i],
      b = p[j];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.setLineDash([s * 4, s * 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const i of [10, 234, 454, 152, 468, 473, 1, 61, 291]) {
    const { x, y } = p[i];
    ctx.strokeRect(x - 3.2 * s, y - 3.2 * s, 6.4 * s, 6.4 * s);
  }
  ctx.restore();
}
function drawFrame(ctx, b, i, active, unit, hud) {
  const { x, y, w, h } = b,
    s = unit;
  if (w < 1 || h < 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#fff9';
  ctx.lineWidth = 0.86 * s;
  ctx.strokeRect(0, 0, w, h);
  ctx.beginPath();
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
  ]) {
    const count = Math.floor((dy ? h : w) / (s * 10));
    for (let j = 1; j < count; j++) {
      const len = (j % 5 === 0 ? 6 : 2.2) * s,
        t = (j * (dy ? h : w)) / count;
      ctx.moveTo(t * dx, t * dy);
      ctx.lineTo(t * dx + len * dy, t * dy + len * dx);
      ctx.moveTo(w - t * dx, h - t * dy);
      ctx.lineTo(w - t * dx - len * dy, h - t * dy - len * dx);
    }
  }
  ctx.strokeStyle = '#fff8';
  ctx.stroke();
  const pad = 5 * s,
    a = Math.min(16 * s, w * 0.26, h * 0.26);
  ctx.lineWidth = 2.3 * s;
  ctx.strokeStyle = active ? '#d6ff65' : '#fff';
  ctx.beginPath();
  for (const u of [0, 1])
    for (const v of [0, 1]) {
      const xx = u ? w + pad : -pad,
        yy = v ? h + pad : -pad;
      ctx.moveTo(xx + (u ? -a : a), yy);
      ctx.lineTo(xx, yy);
      ctx.lineTo(xx, yy + (v ? -a : a));
    }
  ctx.stroke();
  if (hud && w > 58 * s && h > 28 * s) {
    ctx.font = s * 10.4 + 'px Mono,monospace';
    ctx.shadowColor = '#09090f';
    ctx.shadowBlur = 3 * s;
    ctx.fillStyle = active ? '#ddff87' : 'white';
    const text = 'XR / ' + String(i + 1).padStart(2, '0');
    if (y > 24 * s) ctx.fillText(text, 2 * s, -11 * s);
    if (x + w + 85 * s < ctx.canvas.width && h > 88 * s) {
      ctx.fillStyle = '#ffffffc9';
      for (const [j, str] of [
        'X ' + Math.round(x),
        'Y ' + Math.round(y),
        'W ' + Math.round(w),
        'H ' + Math.round(h),
      ].entries()) {
        ctx.fillText(str, w + 15 * s, (17 + 13 * j) * s);
      }
    }
  }
  ctx.restore();
}
