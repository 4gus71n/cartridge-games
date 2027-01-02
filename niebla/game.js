// Niebla: low-res WebGL renderer (vertex snap, affine textures, fog, flashlight, dither), input, audio, UI.
(() => {
  const L = window.Logic, $ = id => document.getElementById(id);
  const SAVE = 'niebla.save', LANG = 'niebla.lang';
  let lang = localStorage.getItem(LANG) || ((navigator.language || 'en').startsWith('es') ? 'es' : 'en');
  let T = TEXT[lang];
  function applyText() {
    T = TEXT[lang];
    document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = T[el.dataset.i18n]; });
    $('lang').textContent = T.lang;
    syncMute();
  }

  // ---------------------------------------------------------------- texture atlas (procedural)
  const AT = 256, TS = 32;
  const atlas = document.createElement('canvas'); atlas.width = atlas.height = AT;
  const g = atlas.getContext('2d');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const TILE = {}; let slot = 0;
  function tile(name, draw) {
    const x = (slot % 8) * TS, y = Math.floor(slot / 8) * TS; slot++;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, TS, TS); g.clip(); draw(g); g.restore();
    TILE[name] = [x / AT, y / AT, TS / AT, TS / AT];
  }
  const fill = (c, x = 0, y = 0, w = TS, h = TS) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const speckle = (n, cols, a = 1) => { g.globalAlpha = a; for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(Math.floor(rnd() * TS), Math.floor(rnd() * TS), 1, 1); } g.globalAlpha = 1; };
  tile('white', () => fill('#fff'));
  tile('cobble', () => {
    fill('#4a4843');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const o = (y % 2) * 4, v = 90 + Math.floor(rnd() * 40);
      fill(`rgb(${v},${v - 4},${v - 10})`, x * 8 + o + 1, y * 8 + 1, 6, 6);
    }
    speckle(80, ['#222', '#777']);
  });
  tile('plaza', () => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) fill((x + y) % 2 ? '#8d887c' : '#b3ad9f', x * 8, y * 8, 8, 8); speckle(90, ['#555', '#ccc'], .6); });
  const facade = (name, wall, trim) => tile(name, () => {
    fill(wall); speckle(140, ['#000', '#fff'], .08);
    fill(trim, 0, 0, TS, 3); fill('rgba(0,0,0,.25)', 0, 3, TS, 1);
    for (const x of [4, 19]) {
      fill(trim, x - 1, 8, 11, 20); fill('#141414', x, 9, 9, 18); fill('#2c3336', x + 1, 10, 3, 16); fill('#2c3336', x + 5, 10, 3, 16);
      fill('#1d1b19', x - 2, 26, 13, 3); fill('#3a3632', x - 2, 29, 13, 1); // balcony ledge
    }
  });
  facade('facA', '#a4865a', '#c8b48e');
  facade('facB', '#7f8c8e', '#b8c0bc');
  facade('facC', '#9a6a5c', '#c4a490');
  facade('facD', '#8e8a78', '#bab49c');
  tile('shop', () => {
    fill('#6a6258'); speckle(120, ['#000', '#fff'], .1);
    fill('#2b2a28', 3, 6, 26, 26); for (let y = 7; y < 32; y += 2) fill('#4b4a46', 4, y, 24, 1); // rolling shutter
    fill('#c8b48e', 0, 0, TS, 4);
  });
  tile('stone', () => { fill('#8b857a'); for (let y = 0; y < 32; y += 8) { fill('#6c675e', 0, y, TS, 1); for (let x = (y / 8 % 2) * 8; x < 32; x += 16) fill('#6c675e', x, y, 1, 8); } speckle(160, ['#5a564e', '#a9a396']); });
  tile('door', () => { fill('#8b857a'); fill('#3b2616', 4, 4, 24, 28); fill('#2a190e', 15, 4, 2, 28); for (let y = 8; y < 30; y += 6) fill('#52351f', 5, y, 22, 2); fill('#8b857a', 4, 0, 24, 4); g.fillStyle = '#8b857a'; g.beginPath(); g.moveTo(4, 4); g.lineTo(16, 0); g.lineTo(28, 4); g.fill(); });
  tile('hole', () => { fill('#8b857a'); fill('#050202', 4, 4, 24, 28); });
  tile('wood', () => { for (let x = 0; x < 4; x++) { const v = 70 + Math.floor(rnd() * 30); fill(`rgb(${v + 20},${v},${v - 20})`, x * 8, 0, 7, TS); fill('#1c140c', x * 8 + 7, 0, 1, TS); } speckle(60, ['#2a1e12'], .8); });
  tile('water', () => { fill('#262c2c'); for (let i = 0; i < 18; i++) fill('#3d4646', Math.floor(rnd() * 28), Math.floor(rnd() * 32), 4 + Math.floor(rnd() * 6), 1); });
  tile('iron', () => { fill('#2e3432'); speckle(100, ['#1c201f', '#48504d']); fill('#3c4441', 0, 0, TS, 2); fill('#3c4441', 0, 16, TS, 2); });
  tile('roof', () => { fill('#3b3834'); for (let y = 0; y < 32; y += 4) fill('#2f2c29', 0, y, TS, 1); speckle(80, ['#555', '#222']); });
  tile('rust', () => { fill('#4a1e10'); speckle(400, ['#2a0e06', '#6a2a12', '#7a3a1a', '#1a0602']); for (let i = 0; i < 6; i++) fill('#1b0703', Math.floor(rnd() * 30), 0, 1, TS); });
  tile('grate', () => { fill('#1a0a06'); for (let i = 0; i < 32; i += 8) { fill('#5a2a14', i, 0, 2, TS); fill('#5a2a14', 0, i, TS, 2); } speckle(90, ['#7a3a1a', '#000']); });
  tile('fire', () => { fill('#1a0d06'); for (let i = 0; i < 70; i++) { const c = ['#ff9a2a', '#ff5a10', '#ffd060', '#a02006'][Math.floor(rnd() * 4)]; fill(c, Math.floor(rnd() * 30), Math.floor(rnd() * 30), 2, 2); } });
  tile('tree', () => {
    g.clearRect(0, 0, TS, TS); fill('#3a2c1e', 14, 16, 4, 16);
    for (let i = 0; i < 260; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 13; fill(['#2c3424', '#3c4630', '#1e2418'][i % 3], Math.floor(16 + Math.cos(a) * r), Math.floor(12 + Math.sin(a) * r * .8), 2, 2); }
  });
  tile('palm', () => {
    g.clearRect(0, 0, TS, TS); fill('#5a4a34', 15, 8, 3, 24);
    g.strokeStyle = '#38442c'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; g.beginPath(); g.moveTo(16, 8); g.quadraticCurveTo(16 + Math.cos(a) * 9, 2, 16 + Math.cos(a) * 15, 8 + Math.abs(Math.sin(a)) * 9); g.stroke(); }
  });
  tile('salvo', () => { fill('#a39a86'); for (let y = 2; y < 32; y += 8) for (let x = 2; x < 32; x += 6) fill('#3a3a38', x, y, 3, 5); speckle(100, ['#000', '#fff'], .1); });
  tile('paper', () => { fill('#e8e0c8'); fill('#a02020', 6, 8, 14, 2); fill('#2040a0', 8, 16, 16, 2); fill('#202020', 5, 24, 20, 1); });
  tile('blood', () => { g.clearRect(0, 0, TS, TS); for (let i = 0; i < 200; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 14; fill(i % 2 ? '#3a0604' : '#550a06', Math.floor(16 + Math.cos(a) * r), Math.floor(16 + Math.sin(a) * r), 2, 2); } });
  tile('car', () => { fill('#1a1a1a'); fill('#e0b828', 0, 0, TS, 20); fill('#222', 0, 8, TS, 2); fill('#2a3036', 4, 2, 24, 5); speckle(80, ['#604808', '#000'], .5); });
  tile('chain', () => { g.clearRect(0, 0, TS, TS); g.strokeStyle = '#3a2418'; for (let i = -32; i < 32; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 32); g.moveTo(i + 32, 0); g.lineTo(i, 32); g.stroke(); } });
  // street name plates: 64x16, white enamel with blue text (like the real Montevideo plates)
  const SIGN = {}; let sy = 192, sx = 0;
  function sign(text) {
    if (SIGN[text]) return SIGN[text];
    if (sx >= AT) { sx = 0; sy += 16; }
    g.fillStyle = '#1a2f6a'; g.fillRect(sx, sy, 64, 16); g.fillStyle = '#e8e6de'; g.fillRect(sx + 1, sy + 1, 62, 14);
    const s = text.toUpperCase(); let size = 1; const w = Pixel.textWidth(s, size);
    const sc = Math.min(1, 58 / w); g.save(); g.translate(sx + 32 - w * sc / 2, sy + 5); g.scale(sc, 1); Pixel.text(g, s, 0, 0, 1, '#1a2f6a'); g.restore();
    SIGN[text] = [sx / AT, sy / AT, 64 / AT, 16 / AT]; sx += 64; return SIGN[text];
  }

  // ---------------------------------------------------------------- GL setup
  const canvas = $('gl');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  const VS = `
  attribute vec3 p; attribute vec2 uv; attribute vec4 tl; attribute vec4 col;
  uniform mat4 vp; uniform vec2 res;
  varying vec3 vuv; varying vec4 vtl; varying vec4 vcol; varying vec3 vwp;
  void main() {
    vec4 c = vp * vec4(p, 1.0);
    if (c.w > 0.05) { vec2 h = res * 0.5; c.xy = floor(c.xy / c.w * h + 0.5) / h * c.w; } // PS1 vertex snap
    gl_Position = c; vuv = vec3(uv * c.w, c.w); vtl = tl; vcol = col; vwp = p;
  }`;
  const FS = `
  precision mediump float;
  uniform sampler2D tex; uniform vec3 fogc; uniform vec2 fogr; uniform vec3 cam; uniform vec3 lp; uniform vec3 ld;
  uniform float lon; uniform float amb; uniform float ow; uniform float time; uniform vec4 rust; uniform vec4 grate;
  varying vec3 vuv; varying vec4 vtl; varying vec4 vcol; varying vec3 vwp;
  float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 uv = fract(vuv.xy / vuv.z);                       // affine (no perspective correction)
    vec4 c = texture2D(tex, vtl.xy + uv * vtl.zw);
    if (c.a < 0.5) discard;
    vec3 col = c.rgb * vcol.rgb;
    if (ow > 0.0 && vcol.a > 0.0) {                         // otherworld: rust over everything static, grates on the floor
      vec2 q = vwp.y < 0.05 ? vwp.xz * 0.5 : vec2(vwp.x + vwp.z, vwp.y) * 0.4;
      vec3 r = texture2D(tex, (vwp.y < 0.05 ? grate.xy + fract(q) * grate.zw : rust.xy + fract(q) * rust.zw)).rgb;
      col = mix(col, r * (0.6 + 0.6 * c.r), ow * 0.8);
    }
    vec3 L = vwp - lp; float dl = length(L);
    float cone = smoothstep(0.80, 0.94, dot(L / max(dl, 0.001), ld));
    float fl = lon * cone * clamp(1.0 - dl / (15.0 + ow * 4.0), 0.0, 1.0) * (1.7 + ow * 1.3) + lon * clamp(1.0 - dl / 2.5, 0.0, 1.0) * 0.5;
    col *= amb + fl;
    float d = distance(vwp, cam);
    float f = smoothstep(fogr.x, fogr.y, d) * (vcol.a < 0.0 ? 0.55 : 1.0);
    col = mix(col, fogc, f);
    col += (hash(gl_FragCoord.xy + fract(time) * 97.0) - 0.5) * 0.06;  // film grain
    vec2 fc = mod(gl_FragCoord.xy, 4.0);                  // 4x4 ordered dither down to 5 bits
    float b = mod(fc.x * 4.0 + fc.y * 7.0, 16.0) / 16.0 - 0.5;
    col = floor(col * 31.0 + b + 0.5) / 31.0;
    gl_FragColor = vec4(col, 1.0);
  }`;
  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  const U = {}; for (const n of ['vp', 'res', 'tex', 'fogc', 'fogr', 'cam', 'lp', 'ld', 'lon', 'amb', 'ow', 'time', 'rust', 'grate']) U[n] = gl.getUniformLocation(prog, n);
  const A = { p: [3, 0], uv: [2, 3], tl: [4, 5], col: [4, 9] }, STRIDE = 13;
  for (const k in A) A[k].push(gl.getAttribLocation(prog, k));

  // ---------------------------------------------------------------- geometry
  class Buf { constructor() { this.a = []; } }
  // quad a-b-c-d (counter-clockwise from outside), uv spans (0,0)..(uw,vh)
  function quad(B, a, b, c, d, tl, uw, vh, col, fogMul = 1) {
    const s = fogMul < 1 ? -1 : (col[3] === undefined ? 1 : col[3]);
    const v = [[a, 0, vh], [b, uw, vh], [c, uw, 0], [d, 0, 0]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const [pp, u, w] = v[i]; B.a.push(pp[0], pp[1], pp[2], u, w, tl[0], tl[1], tl[2], tl[3], col[0], col[1], col[2], s); }
  }
  const SH = { top: 1, s: 0.78, n: 0.62, e: 0.9, w: 0.7, bot: 0.45 }; // fake sun from the south-east
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3]];
  // axis-aligned box, tiles per face ({side, top}), uv repeat per metre (us)
  function box(B, x0, y0, z0, x1, y1, z1, tl, col = [1, 1, 1, 1], us = 0.25, fogMul = 1, skipBottom = true) {
    const side = tl.side || tl, top = tl.top || side;
    const w = (x1 - x0) * us, d = (z1 - z0) * us, h = (y1 - y0) * (tl.vs || us);
    quad(B, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side, w, h, mul(col, SH.s), fogMul);
    quad(B, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], side, w, h, mul(col, SH.n), fogMul);
    quad(B, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side, d, h, mul(col, SH.e), fogMul);
    quad(B, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side, d, h, mul(col, SH.w), fogMul);
    quad(B, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, w, d, mul(col, SH.top), fogMul);
    if (!skipBottom) quad(B, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], top, w, d, mul(col, SH.bot), fogMul);
  }
  // transformed box for characters: m = 3x4 affine [r00 r01 r02 tx, ...], box centred on local origin
  function tbox(B, m, sx, sy, sz, col, tl = TILE.white) {
    const P = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
    const a = sx / 2, b = sy / 2, c = sz / 2;
    const v = [P(-a, -b, c), P(a, -b, c), P(a, b, c), P(-a, b, c), P(a, -b, -c), P(-a, -b, -c), P(-a, b, -c), P(a, b, -c)];
    const k = [0.82, 0.62, 0.9, 0.7, 1, 0.5];
    const F = [[0, 1, 2, 3], [4, 5, 6, 7], [1, 4, 7, 2], [5, 0, 3, 6], [3, 2, 7, 6], [5, 4, 1, 0]];
    F.forEach((f, i) => quad(B, v[f[0]], v[f[1]], v[f[2]], v[f[3]], tl, 1, 1, [col[0] * k[i], col[1] * k[i], col[2] * k[i], 0]));
  }
  const M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    mul(a, b) { const r = new Array(12); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j]; r[i * 4 + 3] = a[i * 4] * b[3] + a[i * 4 + 1] * b[7] + a[i * 4 + 2] * b[11] + a[i * 4 + 3]; } return r; },
    t: (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z],
    ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; },
    rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; },
    rz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; },
  };
  const chain = (...ms) => ms.reduce((a, b) => M.mul(a, b));

  const C = L.CELL;
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function buildWorld() {
    const B = new Buf(), MAP = L.MAP, W = L.W, H = L.H;
    const code = (x, z) => (x < 0 || z < 0 || x >= W || z >= H ? '~' : MAP[z][x]);
    const tall = c => c === '#' || c === 'C' || c === 'S' || c === 'W';
    const height = (x, z) => 6.5 + Math.floor(hash(x, z) * 3) * 3 + (hash(z, x) > 0.8 ? 3 : 0);
    const facs = ['facA', 'facB', 'facC', 'facD'];
    // far water so the river has no edge
    quad(B, [-80, -1.2, 180], [260, -1.2, 180], [260, -1.2, -80], [-80, -1.2, -80], TILE.water, 60, 60, [0.9, 0.95, 0.95, 1]);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const c = MAP[z][x], x0 = x * C, z0 = z * C, x1 = x0 + C, z1 = z0 + C;
      if (c === '.' || c === 'P' || c === 'I' || c === 'M' || c === 'G') {
        const t = c === 'P' || c === 'I' ? TILE.plaza : c === 'M' ? TILE.stone : TILE.cobble;
        quad(B, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], t, 2, 2, [0.85, 0.85, 0.85, 1]);
        // quay walls down to the water
        if (code(x, z + 1) === '~') quad(B, [x0, -1.3, z1], [x1, -1.3, z1], [x1, 0, z1], [x0, 0, z1], TILE.stone, 1, 0.3, mul([1, 1, 1, 1], SH.s));
        if (code(x, z - 1) === '~') quad(B, [x1, -1.3, z0], [x0, -1.3, z0], [x0, 0, z0], [x1, 0, z0], TILE.stone, 1, 0.3, mul([1, 1, 1, 1], SH.n));
        if (code(x - 1, z) === '~') quad(B, [x0, -1.3, z0], [x0, -1.3, z1], [x0, 0, z1], [x0, 0, z0], TILE.stone, 1, 0.3, mul([1, 1, 1, 1], SH.w));
      } else if (c === 'D') {
        box(B, x0, -0.3, z0, x1, 0, z1, { side: TILE.wood, top: TILE.wood }, [0.8, 0.8, 0.8, 1]);
        for (const px of [x0 + 0.2, x1 - 0.4]) box(B, px, -1.6, z0 + 1.8, px + 0.25, 0.9, z0 + 2.05, TILE.wood, [0.6, 0.6, 0.6, 1]);
      } else if (c === '#') {
        const h = height(x, z), f = TILE[facs[Math.floor(hash(Math.floor(x / 3), Math.floor(z / 3)) * 4)]];
        const sides = [[0, 1, [x0, z1], [x1, z1], SH.s], [0, -1, [x1, z0], [x0, z0], SH.n], [1, 0, [x1, z1], [x1, z0], SH.e], [-1, 0, [x0, z0], [x0, z1], SH.w]];
        for (const [dx, dz, a, b, k] of sides) {
          const n = code(x + dx, z + dz);
          const col = [k, k, k, 1];
          if (!tall(n)) {
            quad(B, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 3.5, b[1]], [a[0], 3.5, a[1]], hash(x * 3 + dx, z * 5 + dz) > 0.55 ? TILE.shop : f, 1, 1, col);
            quad(B, [a[0], 3.5, a[1]], [b[0], 3.5, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], f, 1, (h - 3.5) / 3, col);
            // cornice
            const ox = dx * 0.35, oz = dz * 0.35;
            quad(B, [a[0] + ox, h - 0.5, a[1] + oz], [b[0] + ox, h - 0.5, b[1] + oz], [b[0] + ox, h, b[1] + oz], [a[0] + ox, h, a[1] + oz], TILE.stone, 1, 0.2, mul(col, 0.9));
            if (hash(x + 9, z + 3) > 0.55) { // iron balcony on the 2nd floor
              const bx0 = Math.min(a[0], b[0]) + (dz ? 1 : 0), bx1 = Math.max(a[0], b[0]) - (dz ? 1 : 0);
              const bz0 = Math.min(a[1], b[1]) + (dx ? 1 : 0), bz1 = Math.max(a[1], b[1]) - (dx ? 1 : 0);
              const ex = dx * 0.7, ez = dz * 0.7;
              box(B, Math.min(bx0, bx0 + ex), 4.4, Math.min(bz0, bz0 + ez), Math.max(bx1, bx1 + ex), 4.55, Math.max(bz1, bz1 + ez), TILE.iron, [0.7, 0.7, 0.7, 1]);
              box(B, dx > 0 ? bx1 + ex - 0.06 : dx < 0 ? bx0 + ex : bx0, 4.55, dz > 0 ? bz1 + ez - 0.06 : dz < 0 ? bz0 + ez : bz0,
                dx > 0 ? bx1 + ex : dx < 0 ? bx0 + ex + 0.06 : bx1, 5.5, dz > 0 ? bz1 + ez : dz < 0 ? bz0 + ez + 0.06 : bz1, { side: TILE.chain, vs: 1, top: TILE.iron }, [0.5, 0.5, 0.5, 1], 1);
            }
          } else if (n === '#' && height(x + dx, z + dz) < h) {
            quad(B, [a[0], height(x + dx, z + dz), a[1]], [b[0], height(x + dx, z + dz), b[1]], [b[0], h, b[1]], [a[0], h, a[1]], f, 1, (h - height(x + dx, z + dz)) / 3, col);
          }
        }
        quad(B, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], TILE.roof, 1, 1, [0.8, 0.8, 0.8, 1]);
      } else if (c === 'W') {
        box(B, x0 + 0.6, 0, z0, x1 - 0.6, 5.5, z1, TILE.stone, [0.9, 0.9, 0.85, 1]);
      }
    }
    // --- Ciudadela gate (cell 33,12): two pillars, lintel, pediment
    { const x0 = 33 * C, z0 = 12 * C; const st = TILE.stone, k = [0.95, 0.93, 0.86, 1];
      box(B, x0 + 0.4, 0, z0 - 0.2, x1f(x0) - 0.4, 7.5, z0 + 0.6, st, k); box(B, x0 + 0.4, 0, z0 + 3.4, x1f(x0) - 0.4, 7.5, z0 + 4.2, st, k);
      box(B, x0 + 0.2, 5.2, z0, x0 + C - 0.2, 7.9, z0 + C, st, k); box(B, x0 + 0.6, 7.9, z0 + 0.6, x0 + C - 0.6, 8.8, z0 + C - 0.6, st, k); }
    function x1f(x0) { return x0 + C; }
    // --- Catedral (cells 16..20 x 8..11): nave, two towers with domes, door facing the plaza (east)
    { const st = { side: TILE.stone, top: TILE.roof }, k = [1, 0.96, 0.9, 1];
      box(B, 64, 0, 36, 84, 15, 44, st, k);
      box(B, 70, 15, 37, 84, 18, 43, st, k);
      for (const [za, zb] of [[32, 36.5], [43.5, 48]]) {
        box(B, 78, 0, za, 84, 24, zb, st, k); box(B, 78.6, 24, za + 0.6, 83.4, 27, zb - 0.6, st, k);
        const cx = 81, cz = (za + zb) / 2, r = 2.1; // dome as a stepped pyramid
        for (let i = 0; i < 4; i++) box(B, cx - r + i * 0.5, 27 + i * 0.8, cz - r + i * 0.5, cx + r - i * 0.5, 27.8 + i * 0.8, cz + r - i * 0.5, st, [0.55, 0.62, 0.7, 1]);
        box(B, cx - 0.1, 30.2, cz - 0.1, cx + 0.1, 32, cz + 0.1, TILE.iron, [0.6, 0.6, 0.6, 1]);
      }
      box(B, 64, 0, 32, 78, 11, 36.5, st, k); box(B, 64, 0, 43.5, 78, 11, 48, st, k);
      box(B, 83.6, 11, 37, 84.6, 17, 43, st, k); // pediment
    }
    // --- Plaza Matriz: fountain, trees, benches
    { const fx = 24.5 * C, fz = 10 * C, st = TILE.stone, k = [0.95, 0.95, 0.9, 1];
      box(B, fx - 2.1, 0, fz - 2.1, fx + 2.1, 0.6, fz + 2.1, { side: st, top: TILE.water }, k);
      box(B, fx - 0.35, 0, fz - 0.35, fx + 0.35, 2.6, fz + 0.35, st, k);
      box(B, fx - 1.1, 2.6, fz - 1.1, fx + 1.1, 2.9, fz + 1.1, st, k);
      box(B, fx - 0.2, 2.9, fz - 0.2, fx + 0.2, 3.9, fz + 0.2, TILE.iron, [0.7, 0.7, 0.7, 1]);
      for (const [tx, tz] of [[88.5, 33.5], [107.5, 33.5], [88.5, 46.5], [107.5, 46.5], [98, 33], [98, 47]]) tree(B, tx, tz, 'tree', 5.5);
      for (const [bx, bz] of [[92, 36], [104, 36], [92, 44], [104, 44]]) bench(B, bx, bz);
    }
    // --- Plaza Independencia: Artigas monument, palms, the crashed taxi
    { const ax = 38 * C, az = 12 * C, br = [0.42, 0.38, 0.3, 1], st = TILE.stone;
      box(B, ax - 2.6, 0, az - 2.6, ax + 2.6, 0.5, az + 2.6, st, [0.9, 0.9, 0.9, 1]);
      box(B, ax - 1.8, 0.5, az - 1.8, ax + 1.8, 5.5, az + 1.8, st, [0.95, 0.92, 0.88, 1]);
      box(B, ax - 1.3, 5.5, az - 0.5, ax + 1.3, 6.6, az + 0.5, TILE.white, br);           // horse body
      for (const [lx, lz] of [[-1, -0.3], [-1, 0.3], [1, -0.3], [1, 0.3]]) box(B, ax + lx - 0.12, 5.5, az + lz - 0.12, ax + lx + 0.12, 5.5, az + lz + 0.12, TILE.white, br);
      box(B, ax - 1.9, 6.2, az - 0.25, ax - 1.1, 7.4, az + 0.25, TILE.white, br);          // neck + head
      box(B, ax - 0.2, 6.6, az - 0.3, ax + 0.3, 7.9, az + 0.3, TILE.white, br);            // rider
      box(B, ax - 0.1, 7.9, az - 0.15, ax + 0.2, 8.3, az + 0.15, TILE.white, br);
      for (const [tx, tz] of [[140, 20], [156, 20], [164, 30], [140, 76], [156, 78], [164, 66], [148, 36], [148, 64]]) tree(B, tx, tz, 'palm', 7);
      for (const [bx, bz] of [[144, 40], [160, 40], [144, 60], [160, 60]]) bench(B, bx, bz);
      // taxi, nose into a lamp post
      const cx = 36.2 * C, cz = 15.3 * C;
      box(B, cx - 2.1, 0.3, cz - 0.9, cx + 2.1, 1.1, cz + 0.9, { side: TILE.car, top: TILE.white, vs: 1 / 0.8 }, [0.9, 0.75, 0.2, 0]);
      box(B, cx - 1.1, 1.1, cz - 0.8, cx + 0.9, 1.7, cz + 0.8, TILE.white, [0.25, 0.27, 0.3, 0]);
      for (const wx of [-1.4, 1.4]) for (const wz of [-0.95, 0.85]) box(B, cx + wx - 0.35, 0, cz + wz, cx + wx + 0.35, 0.65, cz + wz + 0.1, TILE.white, [0.08, 0.08, 0.08, 0]);
    }
    // --- Palacio Salvo, looming through the fog beyond the plaza (fog thinned on it)
    { const st = { side: TILE.salvo, top: TILE.roof }, k = [1, 1, 1, 1];
      box(B, 168, 0, 44, 180, 30, 60, st, k, 0.25, 0.55); box(B, 170, 30, 47, 178, 48, 57, st, k, 0.25, 0.55);
      box(B, 171.5, 48, 49.5, 176.5, 58, 54.5, st, k, 0.25, 0.55); box(B, 173, 58, 51, 175, 66, 53, st, k, 0.25, 0.55);
      box(B, 173.8, 66, 51.8, 174.2, 72, 52.2, TILE.iron, [0.6, 0.6, 0.6, 1], 0.25, 0.55); }
    // --- Mercado del Puerto: iron roof on columns, clock tower, the grill that never goes out
    { const x0 = 3 * C, z0 = 3 * C, x1 = 9 * C, z1 = 7 * C, ir = [0.75, 0.75, 0.75, 1];
      quad(B, [x0, 7, z0], [x1, 7, z0], [x1, 7, z1], [x0, 7, z1], TILE.iron, 6, 4, [0.55, 0.55, 0.55, 1]); // ceiling seen from below
      box(B, x0 - 0.3, 7, z0 - 0.3, x1 + 0.3, 7.8, z1 + 0.3, { side: TILE.iron, top: TILE.roof }, ir);
      box(B, x0 + 8, 7.8, z0 + 4, x1 - 8, 9.5, z1 - 4, { side: TILE.iron, top: TILE.roof }, ir);
      box(B, 22.5, 9.5, 18.5, 25.5, 14, 21.5, TILE.stone, [0.9, 0.9, 0.85, 1]);              // clock tower
      quad(B, [23.2, 11.5, 21.55], [24.8, 11.5, 21.55], [24.8, 13.1, 21.55], [23.2, 13.1, 21.55], TILE.paper, 1, 1, [0.9, 0.9, 0.8, 1]);
      for (const [px, pz] of L.PROPS.slice(2, 8)) box(B, px - 0.18, 0, pz - 0.18, px + 0.18, 7, pz + 0.18, TILE.iron, ir);
      for (const px of [x0, x1]) for (let pz = z0; pz <= z1; pz += 4) box(B, px - 0.15, 0, pz - 0.15, px + 0.15, 7, pz + 0.15, TILE.iron, ir);
      const [gx, gz] = L.PROPS[8];
      box(B, gx - 1.2, 0, gz - 0.9, gx + 1.2, 1.0, gz + 0.9, { side: TILE.stone, top: TILE.fire }, [1, 1, 1, 1]);
      box(B, gx - 1.2, 1.0, gz - 0.9, gx + 1.2, 3.2, gz - 0.7, TILE.iron, [0.6, 0.6, 0.6, 1]);
      for (const [tx, tz] of [[15, 21], [29, 14], [29, 24]]) { box(B, tx - 1, 0.75, tz - 0.6, tx + 1, 0.85, tz + 0.6, TILE.wood, [0.8, 0.8, 0.8, 1]); box(B, tx - 0.1, 0, tz - 0.1, tx + 0.1, 0.75, tz + 0.1, TILE.iron, ir); }
    }
    // --- street lamps + name plates at every corner
    for (const r of L.EW) for (const c of L.NS) {
      const cx = c * C, cz = r * C;
      if (L.cellAt(cx + 0.5, cz + 0.5) !== '.') continue;
      const px = cx + 0.45, pz = cz + 0.45;
      box(B, px - 0.08, 0, pz - 0.08, px + 0.08, 4.6, pz + 0.08, TILE.iron, [0.6, 0.6, 0.6, 1]);
      box(B, px - 0.22, 4.6, pz - 0.22, px + 0.22, 5.1, pz + 0.22, TILE.white, [0.75, 0.72, 0.6, 1]);
      const sa = L.STREETS[r], sb = L.AVENUES[c];
      if (sa) { const t = sign(sa); quad(B, [px + 0.1, 2.6, pz], [px + 1.7, 2.6, pz], [px + 1.7, 3.0, pz], [px + 0.1, 3.0, pz], t, 1, 1, [1, 1, 1, 1]); quad(B, [px + 1.7, 2.6, pz - 0.02], [px + 0.1, 2.6, pz - 0.02], [px + 0.1, 3.0, pz - 0.02], [px + 1.7, 3.0, pz - 0.02], t, 1, 1, [0.8, 0.8, 0.8, 1]); }
      if (sb) { const t = sign(sb); quad(B, [px, 3.1, pz + 1.7], [px, 3.1, pz + 0.1], [px, 3.5, pz + 0.1], [px, 3.5, pz + 1.7], t, 1, 1, [0.9, 0.9, 0.9, 1]); quad(B, [px - 0.02, 3.1, pz + 0.1], [px - 0.02, 3.1, pz + 1.7], [px - 0.02, 3.5, pz + 1.7], [px - 0.02, 3.5, pz + 0.1], t, 1, 1, [0.7, 0.7, 0.7, 1]); }
    }
    // the radio bench on Sarandí
    bench(B, 29.5 * C, 12.5 * C + 1.6);
    return new Float32Array(B.a);
  }
  function tree(B, x, z, kind, h) {
    const t = TILE[kind], w = h * 0.55, col = [0.75, 0.75, 0.75, 1];
    quad(B, [x - w, 0, z], [x + w, 0, z], [x + w, h, z], [x - w, h, z], t, 1, 1, col);
    quad(B, [x, 0, z - w], [x, 0, z + w], [x, h, z + w], [x, h, z - w], t, 1, 1, mul(col, 0.8));
  }
  function bench(B, x, z) {
    box(B, x - 0.9, 0.42, z - 0.25, x + 0.9, 0.5, z + 0.25, TILE.wood, [0.8, 0.8, 0.8, 1]);
    box(B, x - 0.9, 0.5, z + 0.2, x + 0.9, 0.95, z + 0.27, TILE.wood, [0.8, 0.8, 0.8, 1]);
    for (const dx of [-0.8, 0.7]) box(B, x + dx, 0, z - 0.2, x + dx + 0.1, 0.42, z + 0.2, TILE.iron, [0.6, 0.6, 0.6, 1]);
  }

  let staticData, staticVBO, dynVBO, texObj;
  function uploadStatic() {
    staticData = buildWorld();
    staticVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, staticVBO); gl.bufferData(gl.ARRAY_BUFFER, staticData, gl.STATIC_DRAW);
    dynVBO = gl.createBuffer();
    texObj = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texObj);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  function bindAttribs() {
    for (const k in A) { const [n, off, loc] = A[k]; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4); }
  }

  // ---------------------------------------------------------------- characters
  const SKIN = [0.78, 0.62, 0.5], JACKET = [0.32, 0.34, 0.24], JEANS = [0.2, 0.25, 0.36], DARK = [0.12, 0.1, 0.09];
  function drawPlayer(B, p) {
    const base = chain(M.t(p.x, 0, p.z), M.ry(p.yaw));
    const walk = Math.sin(p.anim * 9) * Math.min(1, p.spd / 2) * 0.7;
    const bob = Math.abs(Math.sin(p.anim * 9)) * 0.05 * Math.min(1, p.spd / 2);
    for (const s of [-1, 1]) tbox(B, chain(base, M.t(0.11 * s, 0.9, 0), M.rx(walk * s), M.t(0, -0.45, 0)), 0.17, 0.9, 0.2, JEANS);
    const torso = chain(base, M.t(0, 0.9 + bob, 0));
    tbox(B, chain(torso, M.t(0, 0.33, 0)), 0.46, 0.66, 0.26, JACKET);
    tbox(B, chain(torso, M.t(0, 0.78, 0.02)), 0.22, 0.24, 0.22, SKIN);
    tbox(B, chain(torso, M.t(0, 0.92, -0.01)), 0.24, 0.07, 0.24, DARK);
    tbox(B, chain(torso, M.t(0.08, 0.48, 0.14)), 0.08, 0.08, 0.06, p.light ? [1, 0.95, 0.7] : [0.3, 0.3, 0.3]); // flashlight in pocket
    const sw = p.swing > 0 ? Math.sin((1 - p.swing / 0.45) * Math.PI) : 0;
    tbox(B, chain(torso, M.t(-0.3, 0.6, 0), M.rx(-walk * 0.8), M.t(0, -0.3, 0)), 0.13, 0.6, 0.13, JACKET);
    const arm = chain(torso, M.t(0.3, 0.6, 0), M.rx(walk * 0.8 - sw * 2.2), M.rz(-sw * 0.5), M.t(0, -0.3, 0));
    tbox(B, arm, 0.13, 0.6, 0.13, JACKET);
    if (p.armed) tbox(B, chain(arm, M.t(0, -0.3, 0.05), M.rx(1.35), M.t(0, -0.0, 0.42)), 0.06, 0.06, 0.9, [0.45, 0.32, 0.22]);
  }
  function drawEnemy(B, e, t, ow) {
    const dead = e.state === 'dead';
    const skin = e.hurt > 0 ? [1, 0.25, 0.2] : ow ? [0.5, 0.3, 0.26] : [0.42, 0.48, 0.44], rag = ow ? [0.18, 0.06, 0.04] : [0.2, 0.22, 0.22];
    let base = chain(M.t(e.x, 0, e.z), M.ry(e.yaw));
    if (dead) { base = chain(base, M.t(0, 0.15, 0), M.rx(-Math.PI / 2), M.t(0, -0.0, 0)); }
    const lurch = dead ? 0 : Math.sin(e.wob * 5), tw = dead ? 0 : Math.sin(e.wob * 17 + e.x) * (hash(Math.floor(e.wob * 3), e.z) > 0.8 ? 0.6 : 0.05);
    for (const s of [-1, 1]) tbox(B, chain(base, M.t(0.12 * s, 0.85, 0), M.rx(lurch * 0.35 * s), M.t(0, -0.42, 0)), 0.16, 0.85, 0.18, rag);
    const torso = chain(base, M.t(0, 0.85, 0), M.rx(dead ? 0 : 0.45 + lurch * 0.05), M.rz(lurch * 0.1));
    tbox(B, chain(torso, M.t(0, 0.34, 0)), 0.44, 0.7, 0.26, rag);
    tbox(B, chain(torso, M.t(0, 0.8, 0.06), M.rz(tw), M.rx(0.3)), 0.2, 0.28, 0.22, skin);       // twitching head
    tbox(B, chain(torso, M.t(0, 0.78, 0.18), M.rz(tw)), 0.12, 0.05, 0.02, [0.02, 0, 0]);          // no face: a slit
    for (const s of [-1, 1]) tbox(B, chain(torso, M.t(0.29 * s, 0.62, 0), M.rx(dead ? 0 : -0.5 - lurch * 0.15 * s), M.t(0, -0.42, 0)), 0.11, 0.86, 0.11, skin);
  }
  function drawSpots(B, t, f) {
    for (const s of L.SPOTS) {
      if (!s.item || f[s.flag] || (s.need && !f[s.need])) continue;
      const y = s.id === 'radio' ? 0.56 : s.id === 'key' ? 1.05 : 0.08, blink = Math.sin(t * 6) > 0.6;
      const col = s.heal ? [0.8, 0.15, 0.12] : s.id === 'pipe' ? [0.45, 0.32, 0.22] : s.id === 'drawing' ? [0.95, 0.92, 0.82] : [0.6, 0.6, 0.55];
      const m = chain(M.t(s.x, y, s.z), M.ry(s.id === 'pipe' ? 0.3 : 0));
      if (s.id === 'pipe') tbox(B, m, 0.9, 0.06, 0.06, col);
      else if (s.id === 'drawing') tbox(B, m, 0.4, 0.01, 0.3, [1, 1, 1], TILE.paper);
      else tbox(B, m, 0.2, s.heal ? 0.28 : 0.14, 0.12, col);
      if (blink) tbox(B, chain(M.t(s.x, y + 0.35, s.z), M.ry(t * 3)), 0.08, 0.08, 0.08, [3, 3, 3]); // the PS1 glint
    }
  }
  function drawBlood(B, e) {
    quad(B, [e.x - 1, 0.02, e.z + 1], [e.x + 1, 0.02, e.z + 1], [e.x + 1, 0.02, e.z - 1], [e.x - 1, 0.02, e.z - 1], TILE.blood, 1, 1, [1, 1, 1, 0]);
  }

  // ---------------------------------------------------------------- matrices
  function persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
  function lookAt(e, c) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx; l = Math.hypot(xx, xz); xx /= l; xz /= l; // up=(0,1,0) × z
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  }
  function mm(a, b) { const r = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; }

  // ---------------------------------------------------------------- audio
  const AU = { ctx: null };
  function audioInit() {
    if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = AU.ctx = new AC();
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = noise;
    AU.master = ctx.createGain(); AU.master.gain.value = Juice.muted ? 0 : 1; AU.master.connect(ctx.destination);
    const loop = (filterType, freq, q, gain) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q; const gn = ctx.createGain(); gn.gain.value = gain; s.connect(f); f.connect(gn); gn.connect(AU.master); s.start(); return gn; };
    AU.wind = loop('lowpass', 380, 0.5, 0.12);
    AU.stat = loop('bandpass', 2600, 0.6, 0);
    const drone = ctx.createGain(); drone.gain.value = 0.05; drone.connect(AU.master); AU.drone = drone;
    for (const f of [55, 55.6, 82.4]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(drone); o.start(); }
    const dark = ctx.createGain(); dark.gain.value = 0; dark.connect(AU.master); AU.dark = dark;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 41.2; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; o.connect(lp); lp.connect(dark); o.start();
  }
  function burst(freq, dur, vol, type = 'bandpass', q = 1) {
    const ctx = AU.ctx; if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = AU.noise; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const gn = ctx.createGain(); const t = ctx.currentTime; gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(gn); gn.connect(AU.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(type, f0, f1, dur, vol, at = 0) {
    const ctx = AU.ctx; if (!ctx) return;
    const o = ctx.createOscillator(), gn = ctx.createGain(), t = ctx.currentTime + at; o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.3, dur / 4)); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(AU.master); o.start(t); o.stop(t + dur + 0.05);
  }
  const siren = () => { for (let i = 0; i < 3; i++) { tone('triangle', 240, 640, 2.4, 0.16, i * 4.6); tone('triangle', 640, 220, 2.2, 0.16, i * 4.6 + 2.4); tone('sawtooth', 120, 320, 2.4, 0.03, i * 4.6); } };
  const groan = () => { tone('sawtooth', 110 + Math.random() * 30, 55, 0.9, 0.06); burst(500, 0.6, 0.05, 'lowpass'); };

  // ---------------------------------------------------------------- state
  let S = null, enemies = [], running = false, paused = true, msgQ = [], msgCb = null, ow = 0, owTarget = 0;
  const cam = { yaw: 0, x: 0, y: 0, z: 0 };
  const input = { sx: 0, sy: 0, keys: {} };
  function save() { localStorage.setItem(SAVE, JSON.stringify({ ...S, dead: enemies.filter(e => e.state === 'dead').map(e => e.id) })); }
  function load() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } }
  function begin(data) {
    S = data || L.newGame();
    S.dead = S.dead || [];
    if (data) S.hp = Math.max(S.hp, 6);
    const otherworld = !!S.flags.open;
    enemies = L.spawnEnemies(otherworld);
    for (const e of enemies) if (S.dead.includes(e.id)) e.state = 'dead';
    ow = owTarget = otherworld ? 1 : 0;
    Object.assign(P, { x: S.x, z: S.z, yaw: S.yaw, anim: 0, spd: 0, swing: 0, light: true, armed: !!S.flags.pipe, iframes: 0 });
    cam.yaw = P.yaw;
    ['title', 'dead', 'end', 'map'].forEach(id => { $(id).hidden = true; });
    document.body.classList.remove('intitle');
    running = true; paused = false;
    $('lit').classList.toggle('on', P.light);
    if (!data) say(T.intro, () => toast(T[L.objective(S.flags)]));
    else toast(T[L.objective(S.flags)]);
  }
  const P = {};

  function say(text, cb) { msgQ = text.split('|'); msgCb = cb || null; paused = true; nextMsg(); }
  function nextMsg() {
    const box = $('msg');
    if (!msgQ.length) { box.hidden = true; paused = false; const cb = msgCb; msgCb = null; if (cb) cb(); return; }
    box.hidden = false; box.textContent = msgQ.shift(); Juice.sfx('tap', { volume: 0.4 });
  }
  let toastT = 0;
  function toast(s) { if (!s) return; const el = $('toast'); el.textContent = s; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { el.style.opacity = 0; }, 4500); }

  function act() {
    if (!$('msg').hidden) { nextMsg(); return; }
    if (paused) return;
    const s = L.nearestSpot(P.x, P.z, S.flags);
    if (!s) { Juice.sfx('tap', { volume: 0.3 }); return; }
    const r = L.useSpot(s, S.flags);
    if (!r) return;
    const before = L.objective(S.flags);
    if (r.set) S.flags[r.set] = true;
    if (r.heal) { S.hp = Math.min(L.MAX_HP, S.hp + r.heal); Juice.sfx('coin'); }
    if (s.item && !r.heal) Juice.sfx('key');
    if (r.set === 'pipe') P.armed = true;
    const after = L.objective(S.flags);
    Object.assign(S, { x: P.x, z: P.z, yaw: P.yaw });
    if (r.otherworld) {
      say(T[r.text], () => {
        siren(); owTarget = 1; $('flash').animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 1800 });
        Juice.shake(document.body, 10); Juice.haptic('heavy');
        setTimeout(() => { const keepDead = enemies.filter(e => e.state === 'dead'); enemies = L.spawnEnemies(true).concat(keepDead); save(); }, 2500);
        toast(T[after]);
      });
      return;
    }
    if (r.text === 'ending') { save(); say(T.ending, ending); return; }
    save();
    say(T[r.text], () => { if (after !== before) toast(T[after]); });
  }
  function ending() {
    running = false; localStorage.removeItem(SAVE);
    const m = Math.floor(S.time / 60), s = Math.floor(S.time % 60);
    $('endp').textContent = T.endstats.replace('{t}', `${m}:${String(s).padStart(2, '0')}`).replace('{k}', S.kills);
    $('end').hidden = false; Juice.sfx('win');
  }
  function attack() {
    if (paused || P.swing > 0) return;
    P.swing = 0.45; P.hitDone = false; burst(900, 0.18, 0.08, 'highpass');
  }

  // ---------------------------------------------------------------- loop
  let last = performance.now(), stepAcc = 0, groanT = 3, clankT = 4;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (running && !paused) update(dt);
    if (running || !$('title').hidden) render(now / 1000);
  }
  function update(dt) {
    S.time += dt;
    ow += Math.sign(owTarget - ow) * Math.min(Math.abs(owTarget - ow), dt / 4);
    // movement, camera-relative
    let sx = input.sx, sy = input.sy;
    const k = input.keys;
    if (k.ArrowLeft || k.a) sx = -1; if (k.ArrowRight || k.d) sx = 1; if (k.ArrowUp || k.w) sy = -1; if (k.ArrowDown || k.s) sy = 1;
    const mag = Math.min(1, Math.hypot(sx, sy));
    if (mag > 0.15) {
      const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
      const mx = fx * -sy + rx * sx, mz = fz * -sy + rz * sx, ml = Math.hypot(mx, mz);
      const want = Math.atan2(mx, mz);
      let da = Math.atan2(Math.sin(want - P.yaw), Math.cos(want - P.yaw));
      P.yaw += Math.sign(da) * Math.min(Math.abs(da), dt * 9);
      const spd = (mag > 0.85 || k.Shift ? 4.3 : 2.4 * mag) * (P.swing > 0 ? 0.35 : 1);
      P.spd = spd;
      [P.x, P.z] = L.move(P.x, P.z, mx / ml * spd * dt, mz / ml * spd * dt, 0.35);
      P.anim += dt * (spd / 2.4);
      let dc = Math.atan2(Math.sin(P.yaw - cam.yaw), Math.cos(P.yaw - cam.yaw));
      if (Math.abs(da) < 2.5) cam.yaw += dc * Math.min(1, dt * 1.6);
      stepAcc += dt * spd;
      if (stepAcc > 1.5) { stepAcc = 0; const pier = L.cellAt(P.x, P.z) === 'D'; burst(pier ? 300 : 700, 0.09, 0.09, 'bandpass', 2); }
    } else P.spd = 0;
    if (P.swing > 0) {
      P.swing -= dt;
      if (!P.hitDone && P.swing < 0.27) {
        P.hitDone = true;
        const hits = L.swing(P, enemies, P.armed);
        for (const e of hits) {
          Juice.sfx('hit'); Juice.haptic('medium');
          if (e.state === 'dead') { S.kills++; burst(200, 0.5, 0.2, 'lowpass'); }
        }
        if (hits.length) Juice.shake(document.body, 4);
      }
    }
    P.iframes = Math.max(0, P.iframes - dt);
    for (const e of enemies) {
      const wasIdle = e.state === 'idle';
      const d = L.stepEnemy(e, P, dt, P.light);
      if (wasIdle && e.state === 'chase' && Math.random() < 0.6) groan();
      if (d && P.iframes === 0) {
        S.hp -= d; P.iframes = 0.6; Juice.sfx('hit'); Juice.haptic('heavy'); Juice.shake(document.body, 9); tone('sine', 90, 40, 0.3, 0.3);
        $('hurt').animate([{ opacity: 1 }, { opacity: 0.2 + 0.6 * (1 - S.hp / L.MAX_HP) }], { duration: 500, fill: 'forwards' });
        if (S.hp <= 0) { die(); return; }
      }
    }
    groanT -= dt; if (groanT < 0) { groanT = 5 + Math.random() * 8; if (enemies.some(e => e.state === 'chase')) groan(); }
    if (AU.ctx) {
      const lvl = S.flags.radio ? L.staticLevel(P, enemies) : 0;
      AU.stat.gain.value = Math.pow(lvl, 1.4) * 0.5 * (0.6 + Math.random() * 0.4);
      AU.dark.gain.value = ow * 0.12; AU.drone.gain.value = 0.05 * (1 - ow * 0.5);
      if (ow > 0.5 && (clankT -= dt) < 0) { clankT = 3 + Math.random() * 5; burst(1500 + Math.random() * 2000, 0.5, 0.12, 'bandpass', 8); }
    }
    if (S.hp < L.MAX_HP * 0.35) $('hurt').style.opacity = 0.35 + 0.25 * Math.sin(S.time * 6);
  }
  function die() {
    running = false; Juice.sfx('lose'); tone('sawtooth', 200, 30, 2, 0.15);
    setTimeout(() => { $('dead').hidden = false; }, 900);
  }

  let RW = 0, RH = 0;
  function resize() {
    const w = innerWidth, h = innerHeight;
    RW = 240; RH = Math.round(240 * h / w);
    if (w > h) { RH = 200; RW = Math.round(200 * w / h); }
    canvas.width = RW; canvas.height = RH;
  }
  function render(t) {
    const wantW = innerWidth > innerHeight ? Math.round(200 * innerWidth / innerHeight) : 240;
    if (canvas.width !== wantW) resize();
    gl.viewport(0, 0, RW, RH);
    const titleMode = !running;
    let eye, target;
    if (titleMode && !S) { // slow drift down Sarandí for the title screen
      const x = 31 * C - t * 0.8 % 60; eye = [x, 2.2, 12.5 * C]; target = [x - 5, 2.4, 12.5 * C + Math.sin(t * 0.2)];
    } else {
      const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
      const reach = L.camReach(P.x, P.z, -fx, -fz, 5.2);
      eye = [P.x - fx * reach, 3.1, P.z - fz * reach]; target = [P.x + fx * 3, 1.1, P.z + fz * 3];
    }
    const asp = RW / RH;
    const vp = mm(persp(asp < 1 ? 1.25 : 0.95, asp, 0.1, 120), lookAt(eye, target));
    const dark = ow;
    const fogc = [0.56 * (1 - dark) + 0.13 * dark, 0.56 * (1 - dark) + 0.03 * dark, 0.54 * (1 - dark) + 0.02 * dark];
    gl.clearColor(fogc[0], fogc[1], fogc[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.vp, false, vp); gl.uniform2f(U.res, RW, RH);
    gl.uniform3fv(U.fogc, fogc); gl.uniform2f(U.fogr, 3 - dark, 26 - dark * 10);
    gl.uniform3fv(U.cam, eye);
    const lyaw = titleMode && !S ? 0 : P.yaw;
    gl.uniform3f(U.lp, (P.x || 0) + Math.sin(lyaw) * 0.2, 1.3, (P.z || 0) + Math.cos(lyaw) * 0.2);
    const ld = [Math.sin(lyaw), -0.2, Math.cos(lyaw)], dl = Math.hypot(...ld); gl.uniform3f(U.ld, ld[0] / dl, ld[1] / dl, ld[2] / dl);
    gl.uniform1f(U.lon, titleMode && !S ? 0 : (P.light ? 1 : 0)); gl.uniform1f(U.amb, 1.0 - 0.7 * dark); gl.uniform1f(U.ow, dark); gl.uniform1f(U.time, t);
    gl.uniform4fv(U.rust, TILE.rust); gl.uniform4fv(U.grate, TILE.grate); gl.uniform1i(U.tex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, staticVBO); bindAttribs(); gl.drawArrays(gl.TRIANGLES, 0, staticData.length / STRIDE);
    if (!S) return;
    const B = new Buf();
    drawPlayer(B, P);
    for (const e of enemies) {
      if (Math.abs(e.x - P.x) > 34 || Math.abs(e.z - P.z) > 34) continue;
      if (e.state === 'dead') drawBlood(B, e);
      drawEnemy(B, e, t, ow > 0.5);
    }
    drawSpots(B, t, S.flags);
    if (S.flags.open) { quad(B, [84.05, 0, 38.2], [84.05, 0, 41.8], [84.05, 5, 41.8], [84.05, 5, 38.2], TILE.hole, 1, 1, [1, 1, 1, 0]); }
    else quad(B, [84.05, 0, 38.2], [84.05, 0, 41.8], [84.05, 5, 41.8], [84.05, 5, 38.2], TILE.door, 1, 1, [0.9, 0.9, 0.9, 0]);
    const dyn = new Float32Array(B.a);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynVBO); gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.STREAM_DRAW); bindAttribs(); gl.drawArrays(gl.TRIANGLES, 0, dyn.length / STRIDE);
  }

  // ---------------------------------------------------------------- map screen
  function openMap() {
    if (!running || paused) return;
    paused = true; $('map').hidden = false;
    const cv = $('mapc'), s = 8, m = cv.getContext('2d'); cv.width = L.W * s; cv.height = (L.H - 1) * s;
    const col = { '~': '#2a3238', '#': '#5b5140', '.': '#cfc3a4', P: '#d8cfb2', I: '#d8cfb2', C: '#8a6a3a', M: '#a59772', D: '#8a6a44', W: '#3e3628', G: '#cfc3a4', S: '#5b5140' };
    for (let z = 0; z < L.H - 1; z++) for (let x = 0; x < L.W; x++) { m.fillStyle = col[L.MAP[z][x]]; m.fillRect(x * s, z * s, s, s); }
    const lab = (txt, x, y) => Pixel.text(m, txt.toUpperCase(), x, y, 1, '#3a2e1e');
    lab('CATEDRAL', 15 * s, 9.5 * s); lab('MATRIZ', 22 * s + 2, 9.5 * s); lab('MERCADO', 3 * s + 2, 4.5 * s); lab('INDEP.', 35 * s, 7.5 * s);
    lab('SARANDÍ', 10 * s, 12 * s + 1); Pixel.text(m, 'MUELLE', 15 * s + 2, 0.4 * s, 1, '#cfc3a4');
    const goal = { obj_gate: [33.5, 12.5], obj_church: [21, 10], obj_market: [5.5, 5], obj_back: [21, 10], obj_pier: [13.5, 0.6] }[L.objective(S.flags)];
    if (goal) { m.strokeStyle = '#c0140c'; m.lineWidth = 2; m.beginPath(); m.arc(goal[0] * s, goal[1] * s, 7, 0, 7); m.stroke(); }
    const px = P.x / C * s, pz = P.z / C * s;
    m.fillStyle = '#c0140c'; m.beginPath(); m.moveTo(px + Math.sin(P.yaw) * 6, pz + Math.cos(P.yaw) * 6);
    m.lineTo(px + Math.sin(P.yaw + 2.5) * 4, pz + Math.cos(P.yaw + 2.5) * 4); m.lineTo(px + Math.sin(P.yaw - 2.5) * 4, pz + Math.cos(P.yaw - 2.5) * 4); m.fill();
    $('objt').textContent = T[L.objective(S.flags)];
    $('stat').textContent = S.hp > 6 ? T.fine : S.hp > 3 ? T.caution : T.danger;
    Juice.sfx('tap');
  }

  // ---------------------------------------------------------------- input
  const stick = $('stick'), base = $('base'), knob = $('knob'); let sid = null, ox = 0, oy = 0;
  stick.addEventListener('pointerdown', e => {
    audioInit();
    if (!$('msg').hidden) { nextMsg(); return; }
    sid = e.pointerId; ox = e.clientX; oy = e.clientY; stick.setPointerCapture(sid);
    const r = stick.getBoundingClientRect();
    for (const el of [base, knob]) { el.style.display = 'block'; el.style.left = (ox - r.left) + 'px'; el.style.top = (oy - r.top) + 'px'; }
  });
  stick.addEventListener('pointermove', e => {
    if (e.pointerId !== sid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), R = 60;
    if (l > R) { dx *= R / l; dy *= R / l; }
    input.sx = dx / R; input.sy = dy / R;
    const r = stick.getBoundingClientRect(); knob.style.left = (ox - r.left + dx) + 'px'; knob.style.top = (oy - r.top + dy) + 'px';
  });
  const endStick = e => { if (e.pointerId !== sid) return; sid = null; input.sx = input.sy = 0; base.style.display = knob.style.display = 'none'; };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  const btn = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); fn(); });
  btn('atk', () => { if (!$('msg').hidden) nextMsg(); else attack(); });
  btn('act', act);
  btn('lit', () => { if (paused) return; P.light = !P.light; $('lit').classList.toggle('on', P.light); burst(3000, 0.05, 0.2, 'highpass'); });
  btn('mapb', openMap);
  btn('mapx', () => { $('map').hidden = true; paused = false; });
  $('msg').addEventListener('pointerdown', e => { e.stopPropagation(); nextMsg(); });
  document.addEventListener('pointerdown', e => { if (!$('msg').hidden && e.target === canvas) nextMsg(); });
  addEventListener('keydown', e => {
    input.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; audioInit();
    if (e.key === ' ') { if (!$('msg').hidden) nextMsg(); else attack(); }
    if (e.key === 'e' || e.key === 'Enter') act();
    if (e.key === 'f') $('lit').dispatchEvent(new PointerEvent('pointerdown'));
    if (e.key === 'm') { if ($('map').hidden) openMap(); else { $('map').hidden = true; paused = false; } }
  });
  addEventListener('keyup', e => { input.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
  function syncMute() { const on = !Juice.muted; $('snd').textContent = on ? Pixel.ICON.soundOn : Pixel.ICON.soundOff; $('snd2').textContent = on ? T.sound_on : T.sound_off; if (AU.master) AU.master.gain.value = on ? 1 : 0; }
  const toggleMute = () => { Juice.setMuted(!Juice.muted); syncMute(); };
  btn('snd', toggleMute); $('snd2').onclick = () => { audioInit(); toggleMute(); };
  $('lang').onclick = () => { lang = lang === 'en' ? 'es' : 'en'; localStorage.setItem(LANG, lang); applyText(); };
  $('newg').onclick = () => { audioInit(); localStorage.removeItem(SAVE); begin(null); Juice.sfx('whoosh'); };
  $('cont').onclick = () => { audioInit(); begin(load()); };
  $('retry').onclick = () => { begin(load()); };
  $('again').onclick = () => { S = null; $('end').hidden = true; showTitle(); };
  function showTitle() { document.body.classList.add('intitle'); $('title').hidden = false; $('cont').hidden = !load(); running = false; }

  applyText();
  resize(); uploadStatic(); showTitle();
  requestAnimationFrame(frame);
  window.__niebla = { get S() { return S; }, P, cam, enemies: () => enemies, begin, act, openMap, get ow() { return ow; }, set owTarget(v) { owTarget = v; ow = v; } };
})();
