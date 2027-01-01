// Salvador Goes Home — original 16-bit action-RPG style artwork, painted in code.
// Everything is baked once into small canvases (terrain, trees, sprites); game.js only blits them.
(function (root) {
  'use strict';
  const T = 16;
  const INK = '#24122a';
  const GRASS = ['#1f6b3f', '#2f8a44', '#46a548', '#66bd4c', '#8fd457', '#c3ec7a'];
  const PATH = ['#8a5a3c', '#b07c4c', '#cf9f62', '#e4bd7e', '#f3d79e', '#fdeec4'];
  const WATER = ['#1b4f9c', '#2468ba', '#3387d3', '#54aae6', '#8bd3f5', '#e2fbff'];
  const EARTH = ['#4a2c33', '#6d4238', '#93603f', '#b98452'];
  const LEAF = ['#123f3a', '#1b5c40', '#2a7d42', '#46a044', '#76c34b', '#b6e566'];
  const LEAF_TEAL = ['#12384a', '#17555a', '#22796a', '#3b9d74', '#6fc486', '#b5e8a2'];
  const LEAF_PINK = ['#5b2458', '#8c3a74', '#c35c90', '#e788ab', '#f8b4c6', '#ffe3e6'];
  const LEAF_GOLD = ['#5c2c2c', '#8f4a2c', '#c2742e', '#e2a03a', '#f5c95a', '#fdeb9c'];
  const STONE = ['#343350', '#53557a', '#7b80a0', '#a4aabf', '#cdd2d8', '#f2f2e6'];
  const WOOD = ['#3d2030', '#643632', '#8f5637', '#b97d46', '#dba862', '#f4d391'];
  const ITEM = {
    gold: ['#7a3d1c', '#c87a1c', '#f5b52c', '#ffe27a', '#fffbd6'], red: ['#5e1230', '#a81f3c', '#e8483f', '#ff917a', '#ffe0d0'],
    orange: ['#6a2418', '#b9481c', '#f07c2a', '#ffb566', '#ffedc8'], sky: ['#1c2f78', '#2a63bd', '#3fa2ec', '#8bd6ff', '#e8fbff'],
    lilac: ['#3a1f74', '#6741b4', '#9a72e6', '#cbacff', '#f4eaff'], green: ['#11503c', '#1c8246', '#3fbb4d', '#94e574', '#ecffd0'],
  };

  // ---------- helpers ----------
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
  function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function hash(x, y) { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y, s) {
    x /= s; y /= s; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  }
  // One-pixel dark contour around a finished sprite, the signature of 16-bit character art.
  function outline(src, color = INK) {
    const w = src.width, h = src.height, [out, g] = canvas(w + 2, h + 2), d = src.getContext('2d').getImageData(0, 0, w, h).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 100;
    g.fillStyle = color;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1);
    g.drawImage(src, 1, 1); return out;
  }
  function flip(src) { const [c, g] = canvas(src.width, src.height); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; }
  function stamp(g, rows, x, y, pal) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (pal[r[i]]) { g.fillStyle = pal[r[i]]; g.fillRect(x + i, y + j, 1, 1); } }); }
  function shadow(g, x, y, rx, ry) {
    g.fillStyle = 'rgba(24,20,56,.34)';
    for (let j = -ry; j <= ry; j++) { const half = Math.round(rx * Math.sqrt(1 - (j * j) / ((ry + .4) * (ry + .4)))); g.fillRect(Math.round(x) - half, Math.round(y) + j, half * 2, 1); }
  }
  // Leaf masses: overlapping lit lobes, front lobes last, with a leafy scallop texture.
  function foliage(w, h, lobes, ramp, seed) {
    const [c, g] = canvas(w, h), img = g.createImageData(w, h), cols = ramp.map(rgb);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let hit = null, d2 = 0;
      const wob = (hash((x >> 1) + seed, (y >> 1) + seed * 3) - .5) * .22;
      for (const l of lobes) { const nx = (x - l[0]) / l[2], ny = (y - l[1]) / (l[3] || l[2]), d = nx * nx + ny * ny; if (d < 1 + wob) { hit = [nx, ny]; d2 = d; } }
      if (!hit) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d2));
      let v = -.5 * hit[0] - .72 * hit[1] + .5 * nz;
      v += ((w / 2 - x) / w) * .35 + ((h / 2 - y) / h) * .6;
      const cell = (x + ((y >> 1) & 1) * 2) & 3; // small rows of leaf tips
      v += (cell === 0 ? -.2 : cell === 2 ? .14 : 0) + (hash(x + seed, y) - .5) * .3;
      if (d2 > .86) v -= .3;
      const k = cols[clamp(Math.floor((v + .95) * 2.75), 0, 5)], i = (y * w + x) * 4;
      img.data[i] = k[0]; img.data[i + 1] = k[1]; img.data[i + 2] = k[2]; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c;
  }
  // Rounded solid lit from the top left (rocks, gems).
  function solid(w, h, ramp, seed, rough = .3) {
    const [c, g] = canvas(w, h), n = ramp.length;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = (x + .5 - w / 2) / (w / 2), ny = (y + .5 - h / 2) / (h / 2), d = nx * nx + ny * ny;
      if (d > 1) continue;
      const v = -.5 * nx - .65 * ny + .55 * Math.sqrt(1 - d) + (noise(x + seed * 9, y, 3) - .5) * rough * 2;
      R(g, x, y, 1, 1, ramp[clamp(Math.floor((v + .75) / 1.65 * n), 0, n - 1)]);
    }
    return c;
  }

  // ---------- trees, bushes, rocks ----------
  function tree(ramp, seed, size) {
    const big = size === 1, w = big ? 50 : 34, h = big ? 58 : 40, m = w / 2, [c, g] = canvas(w, h);
    const tw = big ? 10 : 7, ty = big ? 36 : 25;
    for (let y = ty; y < h - 1; y++) {
      const flare = Math.max(0, y - (h - 7)), half = tw / 2 + flare * .8;
      for (let x = Math.round(m - half); x < m + half; x++) {
        const k = (x - m + half) / (half * 2) + (hash(x + seed, y >> 2) - .5) * .4;
        if (y > h - 4 && hash(x >> 1, seed) > .6) continue;
        R(g, x, y, 1, 1, WOOD[clamp(4 - Math.floor(k * 4.4) - (y < ty + 7 ? 2 : 0), 0, 4)]);
      }
    }
    const s = big ? 1 : .66, j = i => (hash(seed, i) - .5) * 3;
    const lobes = [[25, 12, 12], [14, 16, 11], [36, 16, 11], [8, 25, 8], [42, 25, 8], [25, 22, 14], [15, 31, 10], [35, 31, 10], [25, 35, 10]]
      .map((l, i) => [(l[0] + j(i)) * s + (big ? 0 : .5), (l[1] + j(i + 20)) * s, l[2] * s]);
    g.drawImage(foliage(w, Math.round(46 * s), lobes, ramp, seed), 0, 0);
    return outline(c, ramp === LEAF_PINK ? '#421a48' : '#0e2a34');
  }
  function bush(ramp, seed, berries) {
    const c = foliage(24, 17, [[7, 8, 6], [17, 8, 6], [12, 6, 6], [5, 12, 5], [19, 12, 5], [12, 12, 6]], ramp, seed), g = c.getContext('2d');
    if (berries) for (const [x, y] of [[6, 7], [12, 4], [17, 8], [10, 11]]) { R(g, x, y, 2, 2, berries); R(g, x, y, 1, 1, '#fff'); }
    return outline(c, '#0e2a34');
  }
  function rock() {
    const [c, g] = canvas(22, 17); g.drawImage(solid(12, 10, STONE, 4), 10, 6); g.drawImage(solid(16, 14, STONE, 1), 0, 1);
    for (const [x, y] of [[4, 2], [5, 1], [6, 1], [7, 2], [8, 2], [9, 3], [14, 7], [15, 7]]) R(g, x, y, 2, 1, GRASS[3]);
    return outline(c);
  }

  // ---------- terrain ----------
  function bakeGround(world, school) {
    const W = world.cols * T, H = world.rows * T, [c, g] = canvas(W, H), img = g.createImageData(W, H), N = W * H;
    const P = new Uint8Array(N), A = new Uint8Array(N), F = new Uint8Array(N);
    const isPath = (x, y) => { const t = world.grid[clamp(y, 0, world.rows - 1)][clamp(x, 0, world.cols - 1)]; return t === ',' || t === 'G' || ((x === 5 || x === 6) && (y === 4 || y === 5 || (y > 58 && y < 65))) ? 1 : 0; };
    const isWater = (x, y) => world.grid[clamp(y, 0, world.rows - 1)][clamp(x, 0, world.cols - 1)] === '~' ? 1 : 0;
    const isWood = (x, y) => { const t = world.grid[clamp(y, 0, world.rows - 1)][clamp(x, 0, world.cols - 1)]; return t === '#' || t === 'T' ? 1 : 0; };
    const field = (f, x, y) => { x = x / T - .5; y = y / T - .5; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v; };
    // Tile masks are warped into soft, natural borders so no grid is visible.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, wx = x + (noise(x, y, 11) - .5) * 13 + (noise(x + 90, y, 4) - .5) * 4, wy = y + (noise(x, y + 400, 11) - .5) * 13 + (hash(x >> 1, 7) - .5) * 3;
      if (field(isPath, wx, wy) > .47) P[i] = 1;
      if (field(isWater, wx, wy) > .42) { A[i] = 1; P[i] = 0; }
      if (field(isWood, wx, wy) > .55) F[i] = 1;
    }
    const grass = new Int8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = noise(x, y, 26) * .6 + noise(x + 50, y, 9) * .4;
      grass[y * W + x] = (n > .6 ? 3 : 2) - (F[y * W + x] ? 1 : 0);
    }
    const TUFT = [[' h   h ', ' h h h ', 'hh h hh', 'dh d hd', ' ddddd '], ['  h h ', 'h h hh', 'dhhdh ', ' dddd '], [' h ', 'hdh', ' d ']];
    for (let cy = 0; cy < H; cy += 7) for (let cx = 0; cx < W; cx += 8) {
      const r = hash(cx, cy + 5); if (r < .3) continue;
      const t = TUFT[r > .8 ? 0 : r > .55 ? 1 : 2], ox = cx + (hash(cx, cy) * 6 | 0), oy = cy + (hash(cy, cx) * 5 | 0);
      t.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const x = ox + i, y = oy + j; if (row[i] !== ' ' && x < W && y < H) grass[y * W + x] += row[i] === 'h' ? 1 : -1; } });
    }
    const pal = [GRASS, PATH, WATER, EARTH].map(r => r.map(rgb));
    const at = (m, x, y) => m[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; let set = 0, k = clamp(grass[i], 0, 5);
      if (A[i]) {
        let bank = 0; for (let j = 1; j <= 7; j++) if (!at(A, x, y - j)) { bank = j; break; }
        if (bank && bank <= 5) { set = 3; k = bank === 1 ? 3 : bank < 4 ? 2 - (hash(x >> 2, y >> 1) > .6 ? 1 : 0) : bank === 4 ? 1 : 0; }
        else {
          set = 2; let near = 9; for (const r of [1, 3, 6]) if (near === 9 && (!at(A, x - r, y) || !at(A, x + r, y) || !at(A, x, y + r))) near = r;
          const rip = Math.sin(y * 1.15 + Math.sin(x * .28) * 1.6 + noise(x, y, 8) * 5);
          k = near === 1 || bank === 6 ? 5 : near === 3 ? 4 : near === 6 ? 3 : 1 + (noise(x, y, 14) > .5 ? 1 : 0) + (rip > .86 ? 2 : 0);
        }
      } else if (P[i]) {
        set = 1; const n = noise(x, y, 18) * .65 + noise(x, y + 70, 5) * .35; k = n > .62 ? 4 : n > .38 ? 3 : 2;
        const r = hash(x, y); if (r > .975) k = 5; else if (r < .02) k--;
        if (!at(P, x, y - 1) || !at(P, x, y - 2)) k = 0; else if (!at(P, x, y - 4)) k = 1; else if (!at(P, x - 2, y)) k = 1; else if (!at(P, x + 1, y) || !at(P, x, y + 1)) k = 2;
      } else {
        if (at(P, x, y + 1) || at(P, x + 1, y) || at(P, x - 1, y)) k = 4;
        else if (at(P, x, y + 3) || at(P, x - 3, y) || at(P, x + 3, y)) k = clamp(k + 1, 0, 4);
        if (at(P, x, y - 1)) k = 1;
        if (at(A, x, y + 1)) k = 5; else if (at(A, x, y - 1) || at(A, x - 1, y) || at(A, x + 1, y)) k = 1;
      }
      const q = pal[set][k]; img.data[i * 4] = q[0]; img.data[i * 4 + 1] = q[1]; img.data[i * 4 + 2] = q[2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // Pebbles, flowers, mushrooms, reeds and lily pads.
    const FLOWER = ['.a.a.', 'aabaa', '.bbb.', 'aabaa', '.a.a.'], tints = [['#fff6f0', '#f7b733'], ['#ff8fb0', '#fff0a8'], ['#ffd94f', '#c8641e'], ['#b79cff', '#fff6c8']];
    for (let ty = 6; ty < world.rows - 1; ty++) for (let tx = 1; tx < world.cols - 1; tx++) {
      const X = tx * T, Y = ty * T, r = hash(tx * 3, ty * 5), i = (Y + 8) * W + X + 8, blocked = [...world.items, ...world.chests].some(o => o.x === tx && o.y === ty);
      if (blocked) continue;
      if (P[i]) {
        if (r > .62) for (let k = 0; k < 2; k++) { const px = X + 2 + (hash(tx + k, ty) * 11 | 0), py = Y + 3 + (hash(ty, tx + k) * 9 | 0); R(g, px, py + 1, 4, 2, PATH[0]); R(g, px, py, 3, 2, STONE[3]); R(g, px, py, 2, 1, STONE[5]); }
      } else if (!A[i] && !F[i] && world.grid[ty][tx] === '.') {
        if (r > .6) { const col = tints[(ty / 6 | 0) % 4]; for (let k = 0; k < 3; k++) { const px = X + [1, 8, 4][k] + (hash(tx, ty + k) * 3 | 0), py = Y + [2, 5, 10][k]; R(g, px + 1, py + 4, 3, 3, GRASS[0]); R(g, px + 2, py + 4, 1, 3, GRASS[4]); stamp(g, FLOWER, px, py, { a: col[0], b: col[1] }); } }
        else if (r < .1) { for (const [mx, my] of [[3, 5], [9, 8]]) { R(g, X + mx, Y + my + 5, 6, 1, GRASS[0]); R(g, X + mx + 2, Y + my + 3, 2, 3, '#fff0d8'); R(g, X + mx + 1, Y + my, 4, 1, '#f2574a'); R(g, X + mx, Y + my + 1, 6, 2, '#d43a42'); R(g, X + mx + 1, Y + my + 1, 1, 1, '#fff'); R(g, X + mx + 4, Y + my + 1, 1, 1, '#fff'); } }
      }
    }
    for (const [x, y] of [[23, 402], [36, 418], [24, 428]]) if (at(A, x, y) && at(A, x + 8, y)) { shadow(g, x + 5, y + 3, 6, 2); g.drawImage(solid(11, 6, LEAF.slice(2), 3, .1), x, y); R(g, x + 5, y + 2, 5, 1, WATER[2]); if (x === 36) stamp(g, FLOWER, x + 1, y - 3, { a: '#ffd3e4', b: '#ffe27a' }); }
    wall(g, world); g.drawImage(school, 14, 0);
    return c;
  }
  function wall(g, world) {
    const y0 = world.gateY * T - 9;
    R(g, 0, y0 + 24, world.cols * T, 5, 'rgba(24,20,56,.34)');
    for (let x = 0; x < world.cols * T; x++) if (x < 78 || x > 113) R(g, x, y0, 1, 25, STONE[0]);
    for (let r = 0; r < 3; r++) for (let x = -(r % 2) * 6; x < world.cols * T; x += 12) {
      if (x + 11 > 78 && x < 113) continue;
      const y = y0 + 6 + r * 6, k = hash(x, r) > .5 ? 2 : 1;
      R(g, x, y, 11, 5, STONE[k]); R(g, x, y, 10, 1, STONE[k + 1]); R(g, x, y, 1, 4, STONE[k + 1]);
    }
    for (let x = 0; x < world.cols * T; x += 10) { if (x + 9 > 78 && x < 113) continue; R(g, x, y0, 9, 5, STONE[3]); R(g, x, y0, 9, 2, STONE[5]); R(g, x + 8, y0 + 1, 1, 4, STONE[2]); }
    for (let x = 0; x < world.cols * T; x++) { if (x > 76 && x < 115) continue; const d = Math.floor(noise(x, 9, 7) * 20 - 6); for (let j = 0; j < d; j++) R(g, x, y0 + j, 1, 1, LEAF[clamp(5 - (j >> 1) - (hash(x, j) > .6 ? 1 : 0), 1, 5)]); }
  }

  // ---------- school: tiled roof, timber frame, bell tower ----------
  function school(label) {
    const [c, g] = canvas(164, 100), ROOF = ['#5a1f38', '#8e2f3e', '#c24c40', '#e5774a', '#f8ab64', '#ffd998'], PL = ['#b58a72', '#dcb48a', '#f3d9a8', '#fff1cc'];
    R(g, 10, 44, 144, 50, PL[2]);
    for (let y = 46; y < 84; y++) for (let x = 10; x < 154; x++) { const n = noise(x, y, 6); if (n > .68) R(g, x, y, 1, 1, PL[3]); else if (n < .28) R(g, x, y, 1, 1, PL[1]); }
    R(g, 10, 48, 144, 5, PL[0]);
    for (let r = 0; r < 2; r++) for (let x = 10 - r * 5; x < 154; x += 10) { const a = Math.max(10, x), k = hash(x, r) > .5 ? 3 : 2, w = Math.min(154, x + 9) - a; if (w > 0) { R(g, a, 83 + r * 6, w + 1, 6, STONE[1]); R(g, a, 83 + r * 6, w, 5, STONE[k]); R(g, a, 83 + r * 6, w, 1, STONE[k + 1]); } }
    for (const x of [10, 54, 104, 149]) { R(g, x, 48, 5, 46, WOOD[1]); R(g, x, 48, 3, 46, WOOD[3]); R(g, x, 48, 1, 46, WOOD[4]); }
    // roof: scalloped tiles, darker toward the eaves
    for (let y = 12; y < 50; y++) {
      const inset = Math.max(0, Math.round((40 - y) * .42)), row = (y - 12) / 6 | 0, ry = (y - 12) % 6;
      for (let x = 2 + inset; x < 162 - inset; x++) {
        const cx = (x + (row % 2) * 4) % 8;
        let k = 3 - (row > 4 ? 1 : 0) + (cx > 0 && cx < 4 ? 1 : 0) - (ry > 3 ? 1 : 0);
        if (ry === 5 || (ry === 4 && (cx === 0 || cx === 7)) || cx === 7) k = 1;
        if (x > 110 && k > 1) k--; R(g, x, y, 1, 1, ROOF[k]);
      }
    }
    R(g, 14, 11, 136, 3, ROOF[4]); R(g, 14, 11, 136, 1, ROOF[5]); R(g, 1, 48, 162, 3, WOOD[1]); R(g, 1, 48, 162, 1, WOOD[4]);
    // bell tower
    R(g, 66, 12, 32, 30, PL[2]); R(g, 90, 12, 8, 30, PL[1]); R(g, 66, 12, 3, 30, WOOD[3]); R(g, 95, 12, 3, 30, WOOD[1]); R(g, 66, 40, 32, 3, WOOD[2]);
    R(g, 74, 18, 16, 20, INK); R(g, 76, 16, 12, 2, INK);
    R(g, 80, 20, 4, 2, '#fff0a0'); R(g, 78, 22, 8, 7, '#f0ad2c'); R(g, 79, 22, 2, 7, '#ffe27a'); R(g, 76, 29, 12, 3, '#c87a1c'); R(g, 77, 29, 5, 1, '#ffe27a'); R(g, 81, 32, 3, 2, '#7a3d1c');
    for (let y = 0; y < 14; y++) { const h = 4 + Math.round(y * 1.25); for (let x = 82 - h; x < 82 + h; x++) R(g, x, y, 1, 1, ROOF[y === 13 ? 1 : clamp((x < 82 ? 4 : 2) - (y % 4 === 3 ? 1 : 0), 0, 5)]); }
    // windows with warm light and flower boxes
    for (const x of [22, 119]) {
      R(g, x - 2, 56, 24, 24, WOOD[1]); R(g, x - 1, 56, 22, 22, WOOD[4]);
      for (let y = 0; y < 18; y++) for (let i = 0; i < 18; i++) R(g, x + 1 + i, 58 + y, 1, 1, i + y < 9 ? '#d5f6ff' : i + y < 13 ? '#7fcdf0' : i + y < 24 ? '#4a93d6' : '#3569b0');
      R(g, x + 9, 58, 2, 18, WOOD[4]); R(g, x + 1, 66, 18, 2, WOOD[4]);
      R(g, x - 3, 78, 26, 5, WOOD[1]); R(g, x - 3, 78, 26, 2, WOOD[3]);
      g.drawImage(foliage(26, 8, [[5, 5, 5], [13, 4, 5], [21, 5, 5]], LEAF, x), x - 3, 72);
      for (let i = 0; i < 5; i++) { R(g, x - 1 + i * 5, 73 + (i % 2) * 2, 3, 2, i % 2 ? '#ffd94f' : '#ff7f9f'); R(g, x - 1 + i * 5, 73 + (i % 2) * 2, 1, 1, '#fff'); }
    }
    // double door and steps
    R(g, 65, 62, 34, 32, WOOD[0]); R(g, 68, 60, 28, 3, WOOD[0]); R(g, 68, 64, 28, 30, WOOD[2]); R(g, 70, 62, 24, 2, WOOD[2]);
    for (let x = 69; x < 95; x += 4) { R(g, x, 64, 1, 30, WOOD[4]); R(g, x + 3, 64, 1, 30, WOOD[1]); }
    R(g, 81, 62, 2, 32, WOOD[0]); for (const x of [71, 85]) { R(g, x, 67, 8, 9, WOOD[0]); R(g, x + 1, 68, 6, 7, '#ffd878'); R(g, x + 1, 68, 3, 3, '#fff6c8'); } R(g, 78, 81, 2, 3, '#ffd94f'); R(g, 84, 81, 2, 3, '#ffd94f');
    R(g, 61, 92, 42, 4, STONE[4]); R(g, 61, 92, 42, 1, STONE[5]); R(g, 61, 96, 42, 3, STONE[1]);
    const w = Pixel.textWidth(label, 1) + 12, sx = Math.round(82 - w / 2);
    R(g, sx - 1, 45, w + 2, 15, INK); R(g, sx, 46, w, 13, WOOD[3]); R(g, sx, 46, w, 1, WOOD[5]); R(g, sx, 57, w, 2, WOOD[1]);
    Pixel.text(g, label, sx + 7, 50, 1, WOOD[0]); Pixel.text(g, label, sx + 6, 49, 1, '#fff6d8');
    const ivy = foliage(18, 42, [[9, 6, 7], [6, 14, 6], [12, 20, 6], [7, 28, 6], [10, 35, 6]], LEAF, 5); g.drawImage(ivy, 145, 52); g.drawImage(foliage(16, 26, [[8, 19, 7], [5, 11, 5], [10, 5, 4]], LEAF, 8), 2, 68);
    return outline(c);
  }

  // ---------- people ----------
  const FRONT = ['......ooo.ooo.....', '...oooHyyoHyHoo...', '..oHyHHyHHHyHHHo..', '.oHyyHhHHyHhHyHHo.', '.oHHhHHyyHHHHHhHo.', 'ohHHHyHHHhHyyHHHho', 'oHyHhHHhHHHHhHyHHo', 'oHHHhhshhHhshhHHHo', 'ohHhsssshhssshhHho', '.ohslsssssssssSho.', '.ossleesssseelsso.', '.oSsswessssewssSo.', '..oscwessssewcso..', '..oSssssmmssssSo..', '...oSSssssssSSo...', '....ooSSSSSSoo....'];
  const BACK = [...FRONT.slice(0, 7), 'oHHHhHHyHHhHHHhHHo', 'ohHhHyHHHhHHyHHHho', '.ohHHHhHHHyHHhHho.', '.oHhHHHyHhHHHHhHo.', '.ohHyHhHHHHhyHHho.', '..ohHHHhyHHHHhho..', '..oohhHHhhHHhhoo..', '....oohhhhhhoo....', '......oSSSSo......'];
  const SIDE = [...FRONT.slice(0, 7), 'oHHHhHHhHHhshhsho.', 'ohHHHyHHhHhsssso..', 'oHyHHHhHHhssssslo.', 'ohHHhHHhSsssseeso.', '.ohHHhhsSssswesso.', '.oohHhhSssssweco..', '...ohhSSssssssmo..', '....ooSSsssssso...', '......ooSSSSoo....'];
  const BROWN = { h: '#4b2424', H: '#7c4428', y: '#b87a40' };
  const skin = { s: '#fbcb9c', S: '#dc9470', l: '#ffe6c4', c: '#f59a84', e: '#2b2140', w: '#ffffff', m: '#b84a4a' };
  const DINO = ['....ggg', '....gwg', 'g..gggg', 'gg.ggG.', '.ggggG.', '..gggG.', '..g..g.'];
  function person(dir, step, o) {
    const sk = o.skin || skin, tall = o.tall || 0, [c, g] = canvas(26, 34 + tall), X = 4, side = dir === 'side', sw = step === 1 ? 1 : step === 3 ? -1 : 0, up = o.cheer ? 1 : 0;
    const by = 15 + (sw ? 0 : 1), hip = by + 8 + (tall >> 1), foot = 31 + tall;
    const leg = (x, lift, fx) => { R(g, x, hip + 3, 4, foot - hip - 3 - lift, o.bare ? sk.s : o.pants[1]); R(g, x + 3, hip + 3, 1, foot - hip - 3 - lift, o.bare ? sk.S : o.pants[0]); if (o.bare) R(g, x, foot - lift - 2, 4, 1, '#fff'); R(g, x - (fx < 0 ? 1 : 0), foot - lift - 1, 5, 3, o.shoe[1]); R(g, x - (fx < 0 ? 1 : 0), foot - lift + 1, 5, 1, o.shoe[0]); };
    const arm = (x, dy, h = 8) => { R(g, x, by + 1 + dy, 3, 4, o.shirt[1]); R(g, x, by + 1 + dy, 1, 3, o.shirt[2]); R(g, x, by + 5 + dy, 3, h - 5, sk.s); R(g, x + 2, by + 5 + dy, 1, h - 5, sk.S); };
    if (side) {
      if (!up) arm(X + 9 - sw * 3, 0); leg(X + 7 - sw * 3, sw < 0 ? 0 : sw, 1); leg(X + 6 + sw * 3, 0, 1);
      R(g, X + 5, hip, 8, 4, o.pants[1]); R(g, X + 5, hip, 8, 1, o.pants[2]); R(g, X + 5, hip + 3, 8, 1, o.pants[2]);
      R(g, X + 5, by, 8, 8 + (tall >> 1), o.shirt[1]); R(g, X + 5, by, 2, 7, o.shirt[0]); R(g, X + 10, by, 2, 5, o.shirt[2]);
      if (o.dino) stamp(g, DINO.map(r => r.slice(2)), X + 8, by + 1, { g: '#6fe25c', G: '#2fa24c', w: '#fff' });
      arm(X + 6 + sw * 3, 0);
    } else {
      leg(X + 4, sw > 0 ? 2 : 0, -1); leg(X + 10, sw < 0 ? 2 : 0, 1);
      R(g, X + 4, hip, 10, 5, o.pants[1]); R(g, X + 4, hip, 10, 1, o.pants[2]); R(g, X + 8, hip + 2, 2, 3, o.pants[0]); if (o.bare) { R(g, X + 4, hip + 4, 4, 1, o.pants[2]); R(g, X + 10, hip + 4, 4, 1, o.pants[2]); }
      R(g, X + 3, by, 12, 8 + (tall >> 1), o.shirt[1]); R(g, X + 3, by, 2, 6, o.shirt[2]); R(g, X + 13, by, 2, 8, o.shirt[0]);
      if (o.dino && dir === 'down') stamp(g, DINO, X + 5, by + 1, { g: '#6fe25c', G: '#2fa24c', w: '#fff' });
      if (up) { for (const x of [X, X + 15]) { R(g, x, by - 7, 3, 7, sk.s); R(g, x, by, 3, 3, o.shirt[1]); } } else { arm(X + 1, sw); arm(X + 14, -sw); }
    }
    const hy = by - 15;
    if (o.long) { for (const x of [X + 1, X + 13]) { R(g, x, hy + 8, 4, 16, o.hair.h); R(g, x + 1, hy + 8, 2, 14, o.hair.H); } if (dir === 'up') { R(g, X + 3, hy + 12, 12, 12, o.hair.h); R(g, X + 6, hy + 12, 3, 10, o.hair.H); } }
    stamp(g, dir === 'down' ? FRONT : dir === 'up' ? BACK : SIDE, X, hy, { o: INK, ...o.hair, ...sk });
    if (o.beard) { R(g, X + 4, hy + 13, 10, 1, o.hair.H); R(g, X + 5, hy + 14, 8, 1, o.hair.H); R(g, X + 7, hy + 13, 4, 1, sk.m); }
    return outline(c);
  }
  const KID = { hair: BROWN, shirt: ['#15121f', '#2a2838', '#4d4c66'], pants: ['#254a8e', '#3d74c4', '#9cc8f0'], shoe: ['#c8ccd8', '#e8433f'], bare: true, dino: true };
  // Mum: brown skin, long black hair. Dad: brown hair like Salvador, black T-shirt, jean shorts.
  const MUM = { skin: { ...skin, s: '#c48658', S: '#945c3a', l: '#dca47a', c: '#d06e5c' }, hair: { h: '#100c16', H: '#262030', y: '#463c54' }, shirt: ['#a83a68', '#e8689a', '#ffa8c4'], pants: ['#4a3a86', '#6c58b4', '#9a86dc'], shoe: ['#4a2034', '#8a3c50'], tall: 5, long: true };
  const DAD = { hair: BROWN, shirt: KID.shirt, pants: KID.pants, shoe: ['#2c1c24', '#5c3c34'], tall: 6, beard: true, bare: true };
  function sheet(o) {
    const s = { down: [], up: [], right: [], left: [] };
    for (let i = 0; i < 4; i++) { s.down.push(person('down', i, o)); s.up.push(person('up', i, o)); const r = person('side', i, o); s.right.push(r); s.left.push(flip(r)); }
    s.cheer = [person('down', 0, { ...o, cheer: true }), person('down', 1, { ...o, cheer: true })]; return s;
  }

  // ---------- Homero, the Siamese cat ----------
  const CP = { c: '#f2dcb8', C: '#cda684', W: '#fff6e0', p: '#6b4238', P: '#472836', b: '#52c8ff', e: '#1c2c60', n: '#ff9aa8' };
  const CSIDE = ['...............p....p...', '...............pp..pp...', '...............pnppnp...', '..............cppppppc..', '..............cpbeppbp..', '..............ccpbppep..', '.......cccccccccppnnpp..', '.....ccWWWWWcccccpppp...', '....ccWWWWWWWccccWcc....', '....cccWWWWWcccccWc.....', '....CccccccccccccC......', '....CCCCcccccCCCCc......'];
  const CFRONT = ['pp........pp', 'pPp......pPp', 'pnpp....ppnp', 'pnccccccccnp', 'cWWccccccccc', 'cWccppppcccc', 'cbbppppppbbc', 'cbeppppppebc', 'ccpppnnpppcC', '.cpppPPpppC.', '..cppppppC..'];
  const CBACK = ['pp........pp', 'pPp......pPp', 'pPpp....ppPp', 'pcccccccccCp', 'cWWWcccccccc', 'cWWccccccccC', 'cWcccccccccC', 'cccccccccccC', 'ccccccccccCC', '.ccccccccCC.', '..cCCCCCCC..'];
  function catSprite(dir, f) {
    const [c, g] = canvas(26, 24), s = f % 2;
    if (dir === 'side') {
      for (let i = 0; i < 12; i++) R(g, 5 - Math.round(Math.sin(i / 11 * 2.6) * 4) + (s && i > 7 ? 1 : 0), 13 - i, 2, 2, i > 8 ? CP.P : CP.p);
      const a = f === 1 ? 2 : f === 3 ? -2 : 0;
      for (const [x, d, back] of [[6, -a, 1], [15, a, 1], [5, a, 0], [14, -a, 0]]) { R(g, x + d, 14, 3, 5, back ? CP.C : CP.c); R(g, x + d, 18, 3, 3, back ? CP.P : CP.p); }
      stamp(g, CSIDE, 1, 4 - s, CP);
    } else {
      const X = 7, l = f === 1 ? 1 : 0, r = f === 3 ? 1 : 0;
      if (dir === 'down') { for (let i = 0; i < 9; i++) R(g, X + 12 + Math.round(Math.sin(i / 3 + s) * 1.5), 15 - i, 2, 2, i > 6 ? CP.P : CP.p); }
      R(g, X + 1, 11, 10, 9, CP.c); R(g, X + 9, 12, 2, 8, CP.C); if (dir === 'down') { R(g, X + 3, 12, 6, 6, CP.W); }
      R(g, X + 1, 18 - l, 3, 4, CP.p); R(g, X + 8, 18 - r, 3, 4, CP.p); R(g, X + 1, 21 - l, 3, 1, CP.P); R(g, X + 8, 21 - r, 3, 1, CP.P);
      stamp(g, dir === 'down' ? CFRONT : CBACK, X, 2 - s, CP);
      if (dir === 'up') for (let i = 0; i < 10; i++) R(g, X + 5 + Math.round(Math.sin(i / 3 + s) * 2), 18 - i, 2, 2, i > 7 ? CP.P : CP.p);
    }
    return outline(c, '#2c1830');
  }
  function catSheet() { const s = { down: [], up: [], right: [], left: [] }; for (let i = 0; i < 4; i++) { s.down.push(catSprite('down', i)); s.up.push(catSprite('up', i)); const r = catSprite('side', i); s.right.push(r); s.left.push(flip(r)); } return s; }

  // ---------- treasures, chests, gate and car ----------
  const KEY = ['..3333.....', '.322223....', '32....21...', '32....21...', '322..2212..', '.3222221...', '..32221....', '...321.....', '...321.....', '...321.....', '...32221...', '...32111...', '...321.....', '...322221..', '...321111..', '....11.....'];
  const SMALLKEY = ['.333.......', '32.233333333', '32.222222222', '.222....2.2', '........1.1'];
  const rampPal = r => ({ 1: r[1], 2: r[2], 3: r[3] });
  function item(it) {
    const r = ITEM[it.color];
    if (it.kind === 'key') { const [c, g] = canvas(12, 16); stamp(g, KEY, 0, 0, rampPal(r)); return outline(c); }
    // a glossy round charm in a gold ring
    const [c, g] = canvas(24, 24); g.drawImage(solid(24, 24, ITEM.gold.slice(1), 2, .05), 0, 0); g.drawImage(solid(20, 20, r.slice(0, 4), 3, .05), 2, 2);
    R(g, 6, 4, 5, 1, r[4]); R(g, 5, 5, 3, 2, r[4]);
    const s = 2, x = 12 - Math.floor(Pixel.textWidth(it.label, s) / 2), y = 5;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2], [1, 2]]) Pixel.text(g, it.label, x + dx, y + dy, s, r[0]);
    Pixel.text(g, it.label, x, y, s, '#fffdf0'); return outline(c);
  }
  function chest(it, open) {
    const r = ITEM[it.color], [c, g] = canvas(26, 30), G = ITEM.gold;
    R(g, 1, 15, 24, 14, WOOD[2]); for (let y = 15; y < 29; y += 4) { R(g, 1, y, 24, 1, WOOD[4]); R(g, 1, y + 3, 24, 1, WOOD[1]); }
    if (open) {
      R(g, 1, 1, 24, 9, r[1]); R(g, 2, 1, 22, 2, r[3]); R(g, 3, 4, 20, 6, WOOD[0]); R(g, 1, 10, 24, 6, INK);
      for (let i = 0; i < 10; i++) { R(g, 3 + i * 2, 11 + (i * 7 % 3), 3, 5 - (i * 7 % 3), G[2]); R(g, 3 + i * 2, 11 + (i * 7 % 3), 1, 1, G[4]); }
      R(g, 6, 9, 3, 3, ITEM.sky[3]); R(g, 16, 10, 3, 3, ITEM.red[3]);
    } else {
      for (let y = 4; y < 15; y++) { const inset = y === 4 ? 3 : y === 5 ? 1 : 0; R(g, 1 + inset, y, 24 - inset * 2, 1, r[y < 6 ? 3 : y < 11 ? 2 : 1]); }
      R(g, 5, 5, 8, 1, r[4]); R(g, 1, 14, 24, 2, INK);
    }
    for (const x of [1, 22]) { R(g, x, open ? 15 : 6, 3, open ? 14 : 23, G[2]); R(g, x, open ? 15 : 6, 1, open ? 14 : 23, G[3]); R(g, x + 2, open ? 15 : 6, 1, open ? 14 : 23, G[1]); }
    R(g, 1, 28, 24, 1, WOOD[0]);
    // the matching picture on an ivory crest
    R(g, 5, 13, 16, 14, G[1]); R(g, 5, 13, 15, 13, G[3]); R(g, 6, 14, 14, 12, '#fff8e0'); R(g, 6, 25, 14, 1, '#dcc49c');
    if (it.kind === 'key') stamp(g, SMALLKEY, 7, 17, { 1: r[0], 2: r[1], 3: r[2] }); else Pixel.text(g, it.label, 10, 16, 1, r[1]);
    return outline(c);
  }
  function pillar() {
    const [c, g] = canvas(18, 46);
    R(g, 2, 14, 14, 30, STONE[2]); for (let y = 14; y < 44; y += 7) { R(g, 2, y, 14, 1, STONE[4]); R(g, 2, y + 6, 14, 1, STONE[0]); R(g, y % 2 ? 7 : 10, y, 1, 7, STONE[1]); } R(g, 2, 14, 2, 30, STONE[4]); R(g, 13, 14, 3, 30, STONE[1]);
    R(g, 0, 11, 18, 4, STONE[3]); R(g, 0, 11, 18, 1, STONE[5]); R(g, 0, 40, 18, 5, STONE[2]); R(g, 0, 40, 18, 1, STONE[4]);
    g.drawImage(solid(11, 11, ITEM.sky, 2, .05), 3, 0); R(g, 6, 2, 2, 2, '#fff'); return outline(c);
  }
  function door() {
    const [c, g] = canvas(16, 30);
    for (let x = 0; x < 16; x += 4) { const top = Math.round((15 - x) * .3); R(g, x, top, 4, 30 - top, WOOD[3]); R(g, x, top, 1, 30 - top, WOOD[5]); R(g, x + 3, top, 1, 30 - top, WOOD[1]); }
    for (const y of [9, 22]) { R(g, 0, y, 16, 3, STONE[1]); R(g, 0, y, 16, 1, STONE[3]); for (const x of [2, 9]) R(g, x, y + 1, 1, 1, STONE[5]); }
    R(g, 13, 15, 2, 4, ITEM.gold[2]); return outline(c);
  }
  function car() {
    // Compact electric SUV (BYD Yuan Pro look): tall body, floating black roof pillar, roof rails, black cladding, LED strips.
    const [c, g] = canvas(72, 42), r = ['#4a5068', '#8a92aa', '#c4cad8', '#e6eaf2', '#ffffff'], K = ['#15131c', '#262433', '#3c3a4c'];
    R(g, 18, 4, 36, 2, STONE[3]); R(g, 18, 4, 36, 1, STONE[5]); R(g, 20, 6, 2, 1, K[1]); R(g, 50, 6, 2, 1, K[1]);
    for (let y = 7; y < 19; y++) {
      const a = 21 - Math.round((y - 7) * 0.95), b = 57 + Math.round((y - 7) * 0.3);
      R(g, a, y, b - a, 1, y < 9 ? K[2] : r[3]);
      if (y >= 9 && y < 17) for (let x = a + 2; x < b - 2; x++) {
        if (x >= 35 && x < 38) { R(g, x, y, 1, 1, K[0]); continue; }
        if (x >= 49) { R(g, x, y, 1, 1, x < 51 ? K[1] : K[0]); continue; }
        const d = (x + y) % 20; R(g, x, y, 1, 1, d < 4 ? '#e2fbff' : d < 7 ? '#a8e4fa' : y > 14 ? '#2f5f8e' : '#4f8fc4');
      }
    }
    for (let y = 17; y < 34; y++) { const f = y < 21 ? 20 - y : 0, bk = y < 19 ? 19 - y : 0; R(g, 2 + f * 2, y, 67 - f * 2 - bk, 1, r[y < 19 ? 4 : y < 22 ? 3 : y < 27 ? 2 : 1]); }
    R(g, 4, 23, 64, 1, r[4]); R(g, 26, 22, 4, 1, K[1]); R(g, 42, 22, 4, 1, K[1]); R(g, 36, 18, 1, 11, r[0]); R(g, 20, 18, 1, 11, r[0]);
    R(g, 0, 28, 72, 7, K[1]); R(g, 0, 28, 72, 1, K[2]); R(g, 2, 20, 8, 2, '#dff6ff'); R(g, 2, 20, 8, 1, '#ffffff'); R(g, 1, 22, 3, 1, '#ffe27a');
    R(g, 63, 19, 7, 2, '#ff3b4a'); R(g, 63, 19, 7, 1, '#ff9a9a'); R(g, 1, 31, 4, 2, STONE[4]);
    const wheel = cx => { for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = Math.hypot(x, y); if (d < 9.4) R(g, cx + x, 33 + y, 1, 1, d < 7.6 ? K[0] : K[2]); } for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const d = Math.hypot(x, y); if (d >= 7.6) continue; const rim = d < 4.6 ? ((Math.abs(x) < 1 || Math.abs(y) < 1 || Math.abs(x) === Math.abs(y)) ? STONE[4] : STONE[1]) : d < 5.6 ? STONE[3] : '#17131f'; if (d < 1.5) R(g, cx + x, 33 + y, 1, 1, K[2]); else R(g, cx + x, 33 + y, 1, 1, rim); } };
    wheel(15); wheel(55);
    return outline(c);
  }
  function butterfly(col) { return [0, 1].map(f => { const [c, g] = canvas(7, 6); if (f) { R(g, 2, 1, 1, 3, col); R(g, 4, 1, 1, 3, col); } else { R(g, 0, 0, 3, 3, col); R(g, 4, 0, 3, 3, col); R(g, 1, 3, 2, 2, col); R(g, 4, 3, 2, 2, col); R(g, 1, 1, 1, 1, '#fff'); R(g, 5, 1, 1, 1, '#fff'); } R(g, 3, 1, 1, 4, INK); return c; }); }
  function cloud() {
    const [c, g] = canvas(120, 60); g.fillStyle = '#10204c';
    for (let y = 0; y < 60; y++) for (let x = 0; x < 120; x++) { const nx = (x - 60) / 58, ny = (y - 30) / 28; if (nx * nx + ny * ny + (noise(x, y, 14) - .5) * .9 < .75) g.fillRect(x, y, 1, 1); }
    return c;
  }

  // ---------- one bundle, plus the depth-sorted scenery list ----------
  function build(world, label) {
    const a = { school: school(label), kid: sheet(KID), mum: sheet(MUM), dad: sheet(DAD), cat: catSheet(), items: {}, chests: {}, opened: {}, pillar: pillar(), door: door(), car: car(), rock: rock(), cloud: cloud(), flies: [butterfly('#ffd94f'), butterfly('#ff9ac0'), butterfly('#8fd8ff')] };
    for (const it of world.items) { a.items[it.id] = item(it); a.chests[it.id] = chest(it, false); a.opened[it.id] = chest(it, true); }
    const big = [tree(LEAF, 1, 1), tree(LEAF_TEAL, 2, 1), tree(LEAF, 3, 1), tree(LEAF_PINK, 4, 1), tree(LEAF_GOLD, 5, 1)];
    const small = [tree(LEAF, 6, 0), tree(LEAF_TEAL, 7, 0), tree(LEAF_PINK, 8, 0)];
    const bushes = [bush(LEAF, 1), bush(LEAF_TEAL, 2), bush(LEAF, 3, '#ff6a6a'), bush(LEAF, 4, '#ffd94f')];
    a.ground = bakeGround(world, a.school);
    const g = a.ground.getContext('2d'), props = [];
    const add = (img, x, base, sh) => { props.push({ img, x: Math.round(x - img.width / 2), y: Math.round(base - img.height + 1), base }); shadow(g, x + 2, base - 1, sh, Math.max(2, sh >> 2)); };
    for (let y = 6; y < world.rows - 1; y++) for (let x = 1; x < world.cols - 1; x++) {
      const t = world.grid[y][x], X = x * T + 8, B = y * T + 15;
      if (t === 'R') add(a.rock, X, B, 11);
      if (t === 'T') { if (x > 1 && x < 10 && hash(x, y) > .45) add(small[hash(y, x) > .85 ? 2 : (y >> 2) % 2], X, B, 11); else add(bushes[Math.floor(hash(x * 7, y) * 4)], X + (hash(y, x) - .5) * 4, B, 10); }
    }
    for (let y = 6, i = 0; y < world.rows + 2; y += 2, i++) for (const right of [0, 1]) {
      if (Math.abs(y - world.gateY) < 2) continue;
      const h = hash(i + right * 40, 11), themed = y < 11 || y > 60 ? .5 : .88, k = h > themed ? 3 : h > themed - .1 ? 4 : (i + right) % 3;
      add(big[k], (right ? 183 : 9) + (hash(i, right) - .5) * 8, (y + right * .9) * T + 10, 17);
    }
    props.sort((p, q) => p.base - q.base); a.props = props; return a;
  }
  root.Art = { build, shadow, ITEM, INK, R };
})(window);
