// Mar del Muerto sprite "pre-renderer": a tiny orthographic ray tracer that turns 3D primitives
// (ellipsoids, boxes, cylinders, capsules) into shaded pixel sprites, the way old isometric RPGs
// pre-rendered their 3D models. Plus the character / prop models and the floor / wall textures.
(function (root) {
  'use strict';
  const K = 24, KZ = 29.4, DZ = K / KZ; // screen px per world unit (x), per unit of height
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const VD = nrm([-1, -1, -DZ]);           // view ray (away from the viewer)
  const LIGHT = nrm([-0.35, 0.75, 1.2]);   // key light from the top-left of the screen
  const proj = (x, y, z) => [(x - y) * K, (x + y) * K / 2 - z * KZ];

  // ---- noise
  const hash3 = (x, y, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440670441); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const fade = t => t * t * (3 - 2 * t);
  function noise(x, y, z = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    const L = (a, b, t) => a + (b - a) * t, h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
    return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
  }
  const fbm = (x, y, z = 0) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z + 7) * 0.3 + noise(x * 4.3, y * 4.3, z + 3) * 0.1;
  const rgb = c => typeof c === 'string' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mulc = (a, f) => [a[0] * f, a[1] * f, a[2] * f];

  // ---- 3×3 matrices (row-major arrays of 9)
  const mm = (A, B) => { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; };
  const mv = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
  const mtv = (M, v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]];
  function inv(m) {
    const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
  }
  const Rz = a => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  const Ry = a => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
  const Rx = a => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
  const S = (x, y, z) => [x, 0, 0, 0, y, 0, 0, 0, z];

  // ---- primitives. t: e ellipsoid, b box, c cylinder (local z axis), k capsule (a→b, radius r)
  // opts: yaw (z), pitch (y), roll (x); col; tex; emit; spec
  function prim(t, c, size, o = {}) {
    const M = mm(Rz(o.yaw || 0), mm(Ry(o.pitch || 0), mm(Rx(o.roll || 0), S(size[0], size[1], size[2]))));
    return Object.assign({}, o, { t, c, M, col: rgb(o.col || '#888888') });
  }
  const E = (c, r, o) => prim('e', c, r, o), B = (c, h, o) => prim('b', c, h, o), C = (c, r, h, o) => prim('c', c, [r, r, h], o);
  const Kp = (a, b, r, o = {}) => Object.assign({}, o, { t: 'k', a, b, r, col: rgb(o.col || '#888888') });
  function finish(p) {
    if (p.t === 'k') { p.c = mix(p.a, p.b, 0.5); p.R = Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1], p.a[2] - p.b[2]) / 2 + p.r; }
    else {
      p.Mi = inv(p.M);
      const cols = [0, 1, 2].map(j => Math.hypot(p.M[j], p.M[3 + j], p.M[6 + j]));
      p.R = p.t === 'e' ? Math.max(...cols) : Math.hypot(...cols);
    }
    return p;
  }
  // rotate/translate a whole model (list of prims) by matrix R about the origin, then add offset
  function xform(ps, R, off = [0, 0, 0]) {
    const T = v => { const r = mv(R, v); return [r[0] + off[0], r[1] + off[1], r[2] + off[2]]; };
    return ps.map(p => p.t === 'k' ? Object.assign({}, p, { a: T(p.a), b: T(p.b) }) : Object.assign({}, p, { c: T(p.c), M: mm(R, p.M) }));
  }
  function hit(p, O, D) { // → [t, normal] or null
    if (p.t === 'k') {
      const ba = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]], oa = [O[0] - p.a[0], O[1] - p.a[1], O[2] - p.a[2]];
      const baba = dot(ba, ba), bard = dot(ba, D), baoa = dot(ba, oa), rdoa = dot(D, oa), oaoa = dot(oa, oa);
      const a = baba - bard * bard; let b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - p.r * p.r * baba, h = b * b - a * c, t = -1;
      if (h >= 0) {
        t = (-b - Math.sqrt(h)) / a;
        const y = baoa + t * bard;
        if (!(y > 0 && y < baba)) {
          const oc = y <= 0 ? oa : [O[0] - p.b[0], O[1] - p.b[1], O[2] - p.b[2]];
          b = dot(D, oc); c = dot(oc, oc) - p.r * p.r; h = b * b - c;
          t = h > 0 ? -b - Math.sqrt(h) : -1;
        }
      }
      if (t <= 0) return null;
      const P = [O[0] + D[0] * t - p.a[0], O[1] + D[1] * t - p.a[1], O[2] + D[2] * t - p.a[2]], k = Math.max(0, Math.min(1, dot(P, ba) / baba));
      return [t, nrm([P[0] - ba[0] * k, P[1] - ba[1] * k, P[2] - ba[2] * k]), P];
    }
    const o = mv(p.Mi, [O[0] - p.c[0], O[1] - p.c[1], O[2] - p.c[2]]), d = mv(p.Mi, D);
    let t = -1, n = null;
    if (p.t === 'e') {
      const a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1, h = b * b - a * c;
      if (h < 0) return null;
      t = (-b - Math.sqrt(h)) / a; if (t <= 0) return null;
      n = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    } else if (p.t === 'b') {
      let tn = -1e9, tf = 1e9, ax = 0;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (Math.abs(o[i]) > 1) return null; continue; }
        let t1 = (-1 - o[i]) / d[i], t2 = (1 - o[i]) / d[i]; if (t1 > t2) [t1, t2] = [t2, t1];
        if (t1 > tn) { tn = t1; ax = i; } if (t2 < tf) tf = t2; if (tn > tf) return null;
      }
      if (tn <= 0) return null;
      t = tn; n = [0, 0, 0]; n[ax] = -Math.sign(d[ax]);
    } else { // cylinder
      const a = d[0] * d[0] + d[1] * d[1], b = o[0] * d[0] + o[1] * d[1], c = o[0] * o[0] + o[1] * o[1] - 1;
      let best = 1e9;
      if (a > 1e-9) { const h = b * b - a * c; if (h >= 0) { const ts = (-b - Math.sqrt(h)) / a, z = o[2] + d[2] * ts; if (ts > 0 && Math.abs(z) <= 1) { best = ts; n = [o[0] + d[0] * ts, o[1] + d[1] * ts, 0]; } } }
      if (Math.abs(d[2]) > 1e-9) for (const s of [-1, 1]) { const tc = (s - o[2]) / d[2], x = o[0] + d[0] * tc, y = o[1] + d[1] * tc; if (tc > 0 && tc < best && x * x + y * y <= 1) { best = tc; n = [0, 0, s]; } }
      if (best === 1e9) return null;
      t = best;
    }
    const lp = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    return [t, nrm(mtv(p.Mi, n)), lp];
  }

  const TEX = {
    noise: (c, lp, wp) => mulc(c, 0.82 + 0.36 * noise(wp[0] * 14, wp[1] * 14, wp[2] * 14)),
    cloth: (c, lp, wp) => mulc(c, 0.86 + 0.22 * noise(wp[0] * 30, wp[1] * 30, wp[2] * 30) + 0.06 * Math.sin(wp[2] * 90)),
    wood: (c, lp) => mulc(c, 0.78 + 0.16 * Math.sin(lp[0] * 9 + noise(lp[0] * 3, lp[1] * 20, lp[2] * 20) * 4) + 0.1 * noise(lp[0] * 40, lp[1] * 4, lp[2] * 4)),
    rust: (c, lp, wp) => { const n = fbm(wp[0] * 9, wp[1] * 9, wp[2] * 9); return n > 0.55 ? mix(c, [120, 60, 24], (n - 0.55) * 2.2) : mulc(c, 0.85 + n * 0.3); },
    stone: (c, lp, wp) => mulc(c, 0.75 + 0.45 * fbm(wp[0] * 7, wp[1] * 7, wp[2] * 7)),
    stripes: (c, lp) => (Math.floor((lp[0] + 1) * 3.5) % 2 ? [220, 212, 196] : c),
    blood: (c, lp, wp) => { const n = fbm(wp[0] * 11, wp[1] * 11, wp[2] * 11 + 5); return n > 0.6 ? mix(mulc(c, 0.9), [92, 8, 8], Math.min(1, (n - 0.6) * 5)) : mulc(c, 0.85 + 0.25 * noise(wp[0] * 30, wp[1] * 30, wp[2] * 30)); },
    rot: (c, lp, wp) => { const n = fbm(wp[0] * 12, wp[1] * 12, wp[2] * 12); return n > 0.62 ? mix(c, [70, 20, 20], (n - 0.62) * 3) : n < 0.3 ? mix(c, [150, 150, 110], 0.25) : c; },
    ribs: (c, lp, wp) => (Math.sin(lp[0] * 26) > 0.55 && lp[2] > 0.1 && lp[1] > 0.2 ? [200, 190, 170] : TEX.rot(c, lp, wp)),
  };

  // Render prims to a canvas: w×h, world origin at pixel (ax, ay).
  function render(ps, w, h, ax, ay) {
    ps = ps.map(finish);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), img = g.createImageData(w, h), D = img.data;
    const zb = new Float32Array(w * h).fill(1e9), who = new Int16Array(w * h).fill(-1);
    const nx = new Float32Array(w * h), ny = new Float32Array(w * h), nz = new Float32Array(w * h);
    const hx = new Float32Array(w * h * 3), lx = new Float32Array(w * h * 3);
    ps.forEach((p, pi) => {
      const [cx, cy] = proj(p.c[0], p.c[1], p.c[2]), rx = p.R * K * 1.5 + 2, ry = p.R * KZ * 1.3 + 2;
      const x0 = Math.max(0, Math.floor(ax + cx - rx)), x1 = Math.min(w - 1, Math.ceil(ax + cx + rx)), y0 = Math.max(0, Math.floor(ay + cy - ry)), y1 = Math.min(h - 1, Math.ceil(ay + cy + ry));
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const sx = px + 0.5 - ax, sy = py + 0.5 - ay, gx = (sx / K + 2 * sy / K) / 2, gy = (2 * sy / K - sx / K) / 2;
        const O = [gx - VD[0] * 20, gy - VD[1] * 20, -VD[2] * 20];
        const r = hit(p, O, VD);
        const i = py * w + px;
        if (!r || r[0] >= zb[i]) continue;
        zb[i] = r[0]; who[i] = pi; nx[i] = r[1][0]; ny[i] = r[1][1]; nz[i] = r[1][2];
        hx[i * 3] = O[0] + VD[0] * r[0]; hx[i * 3 + 1] = O[1] + VD[1] * r[0]; hx[i * 3 + 2] = O[2] + VD[2] * r[0];
        lx[i * 3] = r[2][0]; lx[i * 3 + 1] = r[2][1]; lx[i * 3 + 2] = r[2][2];
      }
    });
    for (let i = 0; i < w * h; i++) {
      const pi = who[i]; if (pi < 0) continue;
      const p = ps[pi], n = [nx[i], ny[i], nz[i]], wp = [hx[i * 3], hx[i * 3 + 1], hx[i * 3 + 2]], lp = [lx[i * 3], lx[i * 3 + 1], lx[i * 3 + 2]];
      let c = p.tex ? TEX[p.tex](p.col, lp, wp) : p.col;
      let lum;
      if (p.emit) lum = 1.15;
      else {
        const dif = Math.max(0, dot(n, LIGHT)), rim = Math.pow(1 - Math.max(0, -dot(n, VD)), 3);
        lum = 0.3 + 0.1 * n[2] + 0.85 * dif + rim * 0.35 + Math.min(0, wp[2] - 0.15) * 1.2; // slight contact darkening near the ground
        if (p.spec) { const hv = nrm([LIGHT[0] - VD[0], LIGHT[1] - VD[1], LIGHT[2] - VD[2]]); lum += Math.pow(Math.max(0, dot(n, hv)), 24) * p.spec; }
      }
      const gr = 0.94 + 0.12 * hash3(i, pi, 7);
      D[i * 4] = Math.min(255, c[0] * lum * gr); D[i * 4 + 1] = Math.min(255, c[1] * lum * gr); D[i * 4 + 2] = Math.min(255, c[2] * lum * gr); D[i * 4 + 3] = 255;
    }
    // soft dark outline so figures read on dark floors
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (who[i] >= 0) continue;
      if (who[i - 1] >= 0 || who[i + 1] >= 0 || who[i - w] >= 0 || who[i + w] >= 0) { D[i * 4 + 3] = 110; }
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  // ---------------------------------------------------------------- characters
  // Looks: colours + body options. z = zombie pose, wide = belly, s = scale (bosses)
  const LOOKS = {
    hero: { skin: '#c08a64', hair: '#2a1c12', shirt: '#5a4028', pants: '#2c3650', shoes: '#1c1612', jacket: 1 },
    walker: { skin: '#8a9474', hair: '#2a2a20', shirt: '#4c5464', pants: '#3a3428', shoes: '#1c1a16', z: 1 },
    runner: { skin: '#98a07c', hair: '#4a3020', shirt: '#8a2424', pants: '#283040', shoes: '#c8c8c0', z: 1, fast: 1 },
    bloater: { skin: '#7c8a5c', hair: '#1a1a14', shirt: '#8a8468', pants: '#3a3a30', shoes: '#1c1a16', z: 1, wide: 1 },
    spitter: { skin: '#90a858', hair: '#1a1a14', shirt: '#3a4a2a', pants: '#2a2a22', shoes: '#1c1a16', z: 1, hunch: 1 },
    banero: { skin: '#84947a', hair: '#1a1a14', shirt: '#e0b020', pants: '#c02a1a', shoes: '#84947a', z: 1, s: 1.45, shorts: 1 },
    cuidacoches: { skin: '#8a9474', hair: '#3a3a34', shirt: '#e86a10', pants: '#2a2a2a', shoes: '#1c1a16', z: 1, s: 1.45, hat: '#2a2a2a' },
    capitan: { skin: '#74846c', hair: '#d8d8d0', shirt: '#1c2848', pants: '#1a1e30', shoes: '#0a0a0a', z: 1, s: 1.5, hat: '#e8e8e0', coat: 1 },
    chola: { skin: '#c08a64', hair: '#c0b8b0', shirt: '#5a2a4a', pants: '#3a2a3a', shoes: '#1c1612', dress: 1 },
    tano: { skin: '#b07a58', hair: '#1a1410', shirt: '#8a7a6a', pants: '#3a3a3a', shoes: '#1c1612', wide: 0.5, hat: '#3a4a3a', apron: 1 },
  };
  const WEAPON = { // [kind, length, colour]
    stick: ['club', 0.55, '#6a4a28'], knife: ['blade', 0.22, '#c8c8cc'], bat: ['club', 0.6, '#a87a48'], pipe: ['club', 0.6, '#808080'],
    facon: ['blade', 0.32, '#d8d8dc'], machete: ['blade', 0.5, '#b8b8bc'], axe: ['axe', 0.62, '#9a2a1a'], harpoon: ['spear', 1.0, '#9a9aa0'], chainsaw: ['saw', 0.5, '#d86a10'],
  };
  // anim: idle | walk (frame 0-7) | atk (0-3) | dead
  function human(look, anim, frame, weapon) {
    const o = LOOKS[look], s = o.s || 1, P = [], zz = !!o.z, wide = o.wide || 0;
    const ph = frame / 8 * Math.PI * 2;
    let swing = 0, bob = 0, lean = zz ? 0.22 : 0.04, atk = -1;
    if (o.hunch) lean = 0.45;
    if (anim === 'walk') { swing = Math.sin(ph) * (zz ? (o.fast ? 0.6 : 0.35) : 0.55); bob = Math.abs(Math.cos(ph)) * 0.03; }
    if (anim === 'atk') atk = frame / 3;
    if (atk >= 0 && zz) lean += Math.sin(atk * Math.PI) * 0.25;
    const V = (x, y, z) => [x * s, y * s, z * s];
    const hipZ = 0.8 + bob;
    const up = (x, y, z) => { const dz = z - hipZ; return V(x + dz * Math.sin(lean), y, hipZ + dz * Math.cos(lean)); };
    // legs
    for (const side of [1, -1]) {
      const a = swing * side * (zz && side < 0 ? 0.6 : 1); // zombies drag one leg
      const hip = [0, side * 0.085, hipZ], knee = [hip[0] + Math.sin(a) * 0.37, hip[1], hip[2] - Math.cos(a) * 0.37];
      const sa = a - Math.max(0, -Math.cos(ph + (side > 0 ? 0 : Math.PI))) * (anim === 'walk' ? 0.55 : 0);
      const ank = [knee[0] + Math.sin(sa) * 0.37, knee[1], Math.max(0.05, knee[2] - Math.cos(sa) * 0.37)];
      const legCol = o.shorts ? o.skin : o.pants;
      P.push(Kp(V(...hip), V(...knee), 0.068 * s * (1 + wide * 0.3), { col: o.shorts ? o.pants : o.pants, tex: 'cloth' }));
      P.push(Kp(V(...knee), V(...ank), 0.056 * s, { col: legCol, tex: o.shorts || zz ? (zz ? 'rot' : 'noise') : 'cloth' }));
      P.push(E(V(ank[0] + 0.05, ank[1], 0.04), [0.085 * s, 0.045 * s, 0.04 * s], { col: o.shoes }));
    }
    if (o.dress) P.push(E(V(0, 0, 0.48), [0.2 * s, 0.22 * s, 0.34 * s], { col: o.shirt, tex: 'cloth' }));
    // pelvis + torso
    P.push(E(V(0, 0, hipZ + 0.02), [0.12 * s * (1 + wide * 0.4), 0.15 * s * (1 + wide * 0.4), 0.1 * s], { col: o.pants, tex: 'cloth' }));
    const tc = up(0, 0, hipZ + 0.27);
    P.push(E(tc, [0.13 * s * (1 + wide * 0.9), 0.185 * s * (1 + wide * 0.55), 0.27 * s], { col: o.shirt, tex: zz ? 'blood' : 'cloth', pitch: lean }));
    if (wide) P.push(E(up(0.08 * (1 + wide), 0, hipZ + 0.18), [0.16 * s * wide + 0.05, 0.17 * s * (1 + wide * 0.4), 0.18 * s], { col: o.skin, tex: 'rot', pitch: lean }));
    if (o.jacket) P.push(E(up(0.0, 0, hipZ + 0.33), [0.135 * s, 0.195 * s, 0.2 * s], { col: '#3a2c1e', tex: 'cloth', pitch: lean }));
    if (o.coat) P.push(E(up(-0.01, 0, hipZ + 0.1), [0.15 * s, 0.2 * s, 0.38 * s], { col: o.shirt, tex: 'cloth', pitch: lean }));
    if (o.apron) P.push(B(up(0.1, 0, hipZ + 0.05), [0.04 * s, 0.15 * s, 0.3 * s], { col: '#d8d0c0', tex: 'cloth', pitch: lean }));
    // head
    const neck = up(0.01, 0, hipZ + 0.52), head = up(0.03 + (zz ? 0.05 : 0), 0, hipZ + 0.66 - (zz ? 0.03 : 0));
    P.push(Kp(up(0, 0, hipZ + 0.45), neck, 0.045 * s, { col: o.skin }));
    P.push(E(head, [0.11 * s, 0.1 * s, 0.125 * s], { col: o.skin, tex: zz ? 'rot' : null, roll: zz ? 0.25 : 0 }));
    P.push(E([head[0] - 0.03 * s, head[1], head[2] + 0.03 * s], [0.108 * s, 0.108 * s, 0.11 * s], { col: o.hair, tex: 'noise' }));
    if (o.hat) { P.push(E([head[0] - 0.01 * s, head[1], head[2] + 0.07 * s], [0.115 * s, 0.115 * s, 0.06 * s], { col: o.hat })); P.push(B([head[0] + 0.1 * s, head[1], head[2] + 0.055 * s], [0.07 * s, 0.09 * s, 0.01 * s], { col: o.hat })); }
    for (const side of [1, -1]) P.push(E([head[0] + 0.095 * s, head[1] + side * 0.04 * s, head[2] + 0.01 * s], [0.018 * s, 0.018 * s, 0.014 * s], zz ? { col: '#f0d848', emit: 1 } : { col: '#1a1010' }));
    if (zz) P.push(E([head[0] + 0.1 * s, head[1], head[2] - 0.055 * s], [0.02 * s, 0.045 * s, 0.018 * s], { col: '#2a0606' }));
    // arms
    let hand = null, fdir = null;
    for (const side of [1, -1]) {
      const sh = up(0, side * 0.2 * (1 + wide * 0.35), hipZ + 0.46);
      let ua, fa;
      if (zz) { ua = 1.35 + Math.sin(ph + side) * 0.08 + (atk >= 0 ? Math.sin(atk * Math.PI) * 0.35 : 0); fa = ua + 0.15; }
      else if (atk >= 0 && side < 0) { ua = -2.5 + atk * 3.7; fa = ua + 0.2; }
      else { ua = -swing * side * 0.7 + 0.08; fa = ua + 0.35; }
      if (look === 'capitan' && side < 0 && atk < 0) { ua = 0.5; fa = 1.2; }
      const el = [sh[0] + Math.sin(ua) * 0.27 * s, sh[1] + side * 0.015 * s, sh[2] - Math.cos(ua) * 0.27 * s];
      const hd = [el[0] + Math.sin(fa) * 0.25 * s, el[1], el[2] - Math.cos(fa) * 0.25 * s];
      P.push(Kp(sh, el, 0.05 * s, { col: o.jacket ? '#3a2c1e' : o.shirt, tex: 'cloth' }));
      P.push(Kp(el, hd, 0.043 * s, { col: zz || o.shorts ? o.skin : o.jacket ? '#3a2c1e' : o.skin, tex: zz ? 'rot' : null }));
      P.push(E(hd, [0.045 * s, 0.04 * s, 0.045 * s], { col: o.skin }));
      if (side < 0) { hand = hd; fdir = [Math.sin(fa), 0, -Math.cos(fa)]; }
    }
    if (look === 'capitan') weapon = 'harpoon';
    if (weapon && WEAPON[weapon]) {
      const [kind, len, col] = WEAPON[weapon], L = len * s, tip = [hand[0] + fdir[0] * L, hand[1], hand[2] + fdir[2] * L];
      const pitch = Math.atan2(fdir[0], fdir[2]);
      if (kind === 'club') P.push(Kp(hand, tip, 0.03 * s, { col, tex: 'wood', spec: 0.3 }));
      else if (kind === 'blade') { P.push(B(mix(hand, tip, 0.55), [0.012 * s, 0.03 * s, L * 0.45], { col, pitch, spec: 1.2 })); P.push(Kp(hand, mix(hand, tip, 0.12), 0.025 * s, { col: '#3a2818' })); }
      else if (kind === 'axe') { P.push(Kp(hand, tip, 0.026 * s, { col: '#6a4a2a', tex: 'wood' })); P.push(B(mix(hand, tip, 0.9), [0.1 * s, 0.015 * s, 0.07 * s], { col, pitch, spec: 0.6 })); }
      else if (kind === 'spear') { const back = [hand[0] - fdir[0] * 0.3 * s, hand[1], hand[2] - fdir[2] * 0.3 * s]; P.push(Kp(back, tip, 0.02 * s, { col, spec: 0.8 })); P.push(E(tip, [0.03 * s, 0.03 * s, 0.03 * s], { col: '#d0d0d8', spec: 1 })); }
      else { P.push(B(mix(hand, tip, 0.25), [0.09 * s, 0.05 * s, 0.07 * s], { col, pitch, spec: 0.4 })); P.push(B(mix(hand, tip, 0.7), [0.015 * s, 0.03 * s, L * 0.35], { col: '#a0a0a8', pitch, spec: 1 })); }
    }
    return P;
  }
  function seal(king, anim, frame, stone) {
    const s = king ? 2.0 : 1.05, ph = frame / 8 * Math.PI * 2, P = [];
    const body = stone ? '#8a857a' : king ? '#4a4840' : '#5c564a', V = (x, y, z) => [x * s, y * s, z * s];
    const bob = anim === 'walk' ? Math.abs(Math.sin(ph)) * 0.05 : 0, lunge = anim === 'atk' ? Math.sin(frame / 3 * Math.PI) * 0.18 : 0;
    const tex = stone ? 'stone' : 'ribs';
    P.push(E(V(-0.15, 0, 0.2 + bob * 0.5), [0.5 * s, 0.25 * s, 0.2 * s], { col: body, tex }));
    P.push(E(V(0.22 + lunge * 0.5, 0, 0.36 + bob), [0.24 * s, 0.2 * s, 0.28 * s], { col: body, tex, pitch: 0.5 }));
    const hd = V(0.38 + lunge, 0, 0.66 + bob - lunge * 0.6);
    P.push(E(hd, [0.13 * s, 0.11 * s, 0.11 * s], { col: body, tex: stone ? 'stone' : 'rot' }));
    P.push(E([hd[0] + 0.12 * s, hd[1], hd[2] - 0.03 * s], [0.08 * s, 0.065 * s, 0.055 * s], { col: stone ? body : '#6a6052', tex: stone ? 'stone' : null }));
    if (!stone) for (const side of [1, -1]) P.push(E([hd[0] + 0.08 * s, hd[1] + side * 0.055 * s, hd[2] + 0.04 * s], [0.02 * s, 0.02 * s, 0.018 * s], { col: '#f0d848', emit: 1 }));
    if (anim === 'atk' && !stone) P.push(E([hd[0] + 0.15 * s, hd[1], hd[2] - 0.07 * s], [0.05 * s, 0.05 * s, 0.025 * s], { col: '#3a0808' }));
    for (const side of [1, -1]) {
      const sw = anim === 'walk' ? Math.sin(ph + (side > 0 ? 0 : Math.PI)) * 0.3 : 0;
      P.push(E(V(0.18 + sw * 0.2, side * 0.22, 0.08), [0.17 * s, 0.06 * s, 0.025 * s], { col: stone ? body : '#3e3a32', yaw: side * 0.6 + sw, pitch: -0.2 }));
      P.push(E(V(-0.68, side * 0.1, 0.06), [0.14 * s, 0.05 * s, 0.02 * s], { col: stone ? body : '#3e3a32', yaw: side * 0.9 }));
    }
    if (king) P.push(E(V(0.4, 0, 0.82 + bob), [0.1 * s, 0.1 * s, 0.03 * s], { col: '#c8a030', spec: 1 })); // rusted crown
    return P;
  }
  // model for an actor facing dir (0..7 → world angle dir·45°)
  function actorModel(look, dir, anim, frame, weapon) {
    let P = look === 'seal' || look === 'lobo' ? seal(look === 'lobo', anim === 'dead' ? 'idle' : anim, frame) : human(look, anim === 'dead' ? 'idle' : anim, frame, anim === 'dead' ? null : weapon);
    if (anim === 'dead') P = xform(P, Ry(look === 'seal' || look === 'lobo' ? 0.0 : -1.5), [0, 0, look === 'seal' || look === 'lobo' ? -0.05 : 0.1]);
    if (anim === 'dead' && (look === 'seal' || look === 'lobo')) P = xform(P, Rx(1.3), [0, 0, 0.1]);
    return xform(P, Rz(dir * Math.PI / 4));
  }
  const actorScale = look => look === 'lobo' ? 2 : (LOOKS[look] && LOOKS[look].s) || 1;

  // ---------------------------------------------------------------- props
  function propModel(k, v = 0) {
    const P = [];
    switch (k) {
      case 'car': {
        const col = ['#6a3428', '#3a4a5a', '#5a5a52', '#7a6a2a'][v % 4], yaw = v % 2 ? Math.PI / 2 : 0;
        P.push(B([0, 0, 0.24], [0.62, 0.3, 0.13], { col, tex: 'rust', spec: 0.4 }), B([-0.05, 0, 0.44], [0.32, 0.27, 0.1], { col, tex: 'rust' }), B([-0.05, 0, 0.44], [0.33, 0.24, 0.085], { col: '#141820', spec: 1 }));
        for (const x of [-0.38, 0.38]) for (const y of [-0.28, 0.28]) P.push(C([x, y, 0.12], 0.12, 0.05, { col: '#151515', roll: Math.PI / 2 }));
        P.push(E([0.62, 0.18, 0.26], [0.02, 0.05, 0.04], { col: '#d8d0a0' }), E([0.62, -0.18, 0.26], [0.02, 0.05, 0.04], { col: '#d8d0a0' }));
        return xform(P, Rz(yaw));
      }
      case 'bench': for (let i = 0; i < 3; i++) P.push(B([0, -0.05 + i * 0.09, 0.3], [0.45, 0.035, 0.02], { col: '#6a4a2a', tex: 'wood' })); P.push(B([0, 0.2, 0.5], [0.45, 0.02, 0.1], { col: '#6a4a2a', tex: 'wood', roll: -0.2 }));
        for (const x of [-0.38, 0.38]) P.push(B([x, 0.05, 0.15], [0.03, 0.15, 0.15], { col: '#2a2a2a', spec: 0.5 })); return P;
      case 'lamp': P.push(C([0, 0, 0.05], 0.09, 0.05, { col: '#2a2a2a' }), C([0, 0, 0.95], 0.03, 0.9, { col: '#343434', spec: 0.6 }), B([0.12, 0, 1.85], [0.14, 0.02, 0.02], { col: '#2a2a2a' }), E([0.24, 0, 1.78], [0.07, 0.07, 0.08], { col: '#f8e0a0', emit: 1 })); return P;
      case 'palm': { let p = [0, 0, 0]; for (let i = 0; i < 5; i++) { const q = [p[0] + 0.05 * i, p[1], p[2] + 0.42]; P.push(Kp(p, q, 0.085 - i * 0.008, { col: '#6a5034', tex: 'noise' })); p = q; }
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; P.push(E([p[0] + Math.cos(a) * 0.38, p[1] + Math.sin(a) * 0.38, p[2] - 0.08], [0.42, 0.09, 0.02], { col: '#34502a', tex: 'noise', yaw: a, pitch: 0.35 })); }
        P.push(E([p[0] + 0.05, p[1], p[2] - 0.05], [0.07, 0.07, 0.07], { col: '#5a4020' })); return P; }
      case 'barrel_fire': P.push(C([0, 0, 0.26], 0.2, 0.26, { col: '#5a3a28', tex: 'rust', spec: 0.3 }), C([0, 0, 0.5], 0.17, 0.01, { col: '#1a0c06' })); return P;
      case 'bonfire': for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P.push(Kp([Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.06], [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.22], 0.05, { col: '#4a3020', tex: 'wood' })); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; P.push(E([Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.04], [0.08, 0.07, 0.06], { col: '#6a645a', tex: 'stone' })); } return P;
      case 'statue': P.push(B([0, 0, 0.22], [0.42, 0.42, 0.22], { col: '#8a8478', tex: 'stone' }), B([0, 0, 0.46], [0.46, 0.46, 0.03], { col: '#9a9488', tex: 'stone' })); return P.concat(xform(seal(false, 'idle', 0, true), Rz(Math.PI * 0.75), [0, 0, 0.48]));
      case 'kiosk': P.push(B([0, 0, 0.5], [0.38, 0.38, 0.5], { col: '#3a4a5a', tex: 'rust' }), B([0.39, 0, 0.55], [0.01, 0.3, 0.25], { col: '#181a1e', spec: 1 }), B([0.1, 0, 1.08], [0.5, 0.45, 0.04], { col: '#a8322a', tex: 'stripes', pitch: 0.18 })); return P;
      case 'dumpster': P.push(B([0, 0, 0.3], [0.45, 0.3, 0.3], { col: '#2e4a2e', tex: 'rust' }), B([0, 0.05, 0.63], [0.46, 0.32, 0.03], { col: '#243c24', roll: 0.15 }), E([0.2, -0.38, 0.03], [0.15, 0.1, 0.03], { col: '#3a3a30' })); return P;
      case 'boat': P.push(E([0, 0, 0.12], [0.7, 0.28, 0.24], { col: '#e0b020', tex: 'rust', spec: 0.5 }), B([0, 0, 0.3], [0.62, 0.22, 0.02], { col: '#5a4030', tex: 'wood' }), B([-0.2, 0, 0.5], [0.18, 0.16, 0.18], { col: '#d8d0c0', tex: 'noise' }), C([0.2, 0, 0.9], 0.02, 0.6, { col: '#5a4a3a' }), E([0.55, 0, 0.18], [0.12, 0.2, 0.05], { col: '#2a4a7a' }));
        return xform(P, Rz(v % 2 ? 0.4 : -0.4));
      case 'crates': P.push(B([-0.12, -0.1, 0.2], [0.22, 0.22, 0.2], { col: '#8a6a3a', tex: 'wood' }), B([0.18, 0.14, 0.18], [0.18, 0.18, 0.18], { col: '#7a5a30', tex: 'wood', yaw: 0.3 }), B([-0.1, -0.08, 0.55], [0.17, 0.17, 0.15], { col: '#8a6a3a', tex: 'wood', yaw: -0.2 })); return P;
      case 'net': for (let i = 0; i < 6; i++) P.push(E([Math.cos(i * 2.1) * 0.22, Math.sin(i * 2.1) * 0.2, 0.06 + (i % 2) * 0.05], [0.25, 0.18, 0.08], { col: i % 3 ? '#5a6a5a' : '#8a4a2a', tex: 'cloth', yaw: i })); return P;
      case 'anchor': P.push(Kp([0, 0, 0.08], [0, 0, 0.9], 0.05, { col: '#4a4440', tex: 'rust' }), Kp([-0.2, 0, 0.75], [0.2, 0, 0.75], 0.04, { col: '#4a4440', tex: 'rust' }), Kp([-0.35, 0, 0.25], [0, 0, 0.06], 0.05, { col: '#4a4440', tex: 'rust' }), Kp([0.35, 0, 0.25], [0, 0, 0.06], 0.05, { col: '#4a4440', tex: 'rust' })); return xform(P, Rz(0.8));
      case 'pew': P.push(B([0, 0, 0.3], [0.15, 0.55, 0.03], { col: '#4a2e1c', tex: 'wood' }), B([-0.15, 0, 0.55], [0.03, 0.55, 0.25], { col: '#4a2e1c', tex: 'wood' }), B([0, -0.53, 0.16], [0.15, 0.03, 0.16], { col: '#3a2414', tex: 'wood' }), B([0, 0.53, 0.16], [0.15, 0.03, 0.16], { col: '#3a2414', tex: 'wood' })); return P;
      case 'candles': P.push(C([0, 0, 0.3], 0.03, 0.3, { col: '#5a4a2a', spec: 0.8 }), C([0, 0, 0.62], 0.25, 0.02, { col: '#6a5a2a', spec: 0.8 }));
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; P.push(C([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.72], 0.025, 0.08, { col: '#e0d8c0' })); } return P;
      case 'coffin': P.push(B([0, 0, 0.18], [0.22, 0.55, 0.18], { col: '#3a2418', tex: 'wood' }), B([0, 0.1, 0.38], [0.02, 0.25, 0.01], { col: '#8a7a50', spec: 1 }), B([0, 0.2, 0.38], [0.12, 0.02, 0.01], { col: '#8a7a50', spec: 1 })); return xform(P, Rz(v % 2 ? 0.2 : -0.3));
      case 'pillar': P.push(B([0, 0, 0.1], [0.3, 0.3, 0.1], { col: '#4a4246', tex: 'stone' }), C([0, 0, 1.2], 0.2, 1.0, { col: '#524a4c', tex: 'stone' }), B([0, 0, 2.25], [0.3, 0.3, 0.07], { col: '#4a4246', tex: 'stone' })); return P;
      case 'tent': P.push(B([0, 0.25, 0.42], [0.55, 0.02, 0.5], { col: '#4a5a3a', tex: 'cloth', roll: -0.6 }), B([0, -0.25, 0.42], [0.55, 0.02, 0.5], { col: '#3e4c30', tex: 'cloth', roll: 0.6 })); return P;
      case 'crate': P.push(B([0, 0, 0.24], [0.26, 0.26, 0.24], { col: '#8a6a38', tex: 'wood' }), B([0.265, 0, 0.24], [0.01, 0.26, 0.03], { col: '#5a4020' }), B([0, 0.265, 0.24], [0.26, 0.01, 0.03], { col: '#5a4020' })); return P;
      case 'up': for (let i = 0; i < 4; i++) P.push(B([0.3 - i * 0.2, 0, 0.08 + i * 0.16], [0.1, 0.4, 0.08 + i * 0.16], { col: '#6a6254', tex: 'stone' })); P.push(B([-0.25, 0.45, 0.6], [0.35, 0.04, 0.6], { col: '#5a5246', tex: 'stone' })); return P;
      case 'down': P.push(B([0, 0.44, 0.08], [0.48, 0.05, 0.08], { col: '#5a5246', tex: 'stone' }), B([-0.44, 0, 0.08], [0.05, 0.48, 0.08], { col: '#5a5246', tex: 'stone' }), B([0, -0.44, 0.08], [0.48, 0.05, 0.08], { col: '#5a5246', tex: 'stone' }), B([0.44, 0, 0.04], [0.05, 0.48, 0.04], { col: '#5a5246', tex: 'stone' }));
        for (let i = 0; i < 4; i++) P.push(B([-0.25 + i * 0.16, 0, -0.04 - i * 0.12], [0.08, 0.38, 0.04], { col: i === 3 ? '#0a0a0a' : ['#4a443a', '#34302a', '#221f1a'][i], tex: 'stone' }));
        return P;
    }
    return P;
  }

  // ---------------------------------------------------------------- floors & walls (2D textures in world / face coordinates)
  function floorColor(zone, x, y) {
    const n = fbm(x * 3, y * 3), fine = noise(x * 24, y * 24);
    let c;
    if (zone === 'rambla') { // offset stone pavers + sand drifts
      const row = Math.floor(y * 2), u = x * 2 + (row % 2) * 0.5, fu = u - Math.floor(u), fv = y * 2 - row, id = hash3(Math.floor(u), row, 1);
      c = mix([122, 108, 88], [150, 136, 112], id);
      if (fu < 0.05 || fv < 0.06) c = [58, 50, 42];
      const sand = fbm(x * 0.7 + 9, y * 0.7);
      if (sand > 0.58) c = mix(c, [168, 146, 104], Math.min(1, (sand - 0.58) * 5) * (0.6 + fine * 0.4));
    } else if (zone === 'peatonal') { // patterned sidewalk tiles
      const u = Math.floor(x * 3), v = Math.floor(y * 3), fu = x * 3 - u, fv = y * 3 - v;
      c = (u + v) % 2 ? [112, 108, 104] : [128, 96, 78];
      if (Math.abs(fu - 0.5) + Math.abs(fv - 0.5) < 0.22) c = mix(c, [160, 150, 130], 0.35);
      if (fu < 0.04 || fv < 0.04) c = [50, 48, 46];
      if (fbm(x * 0.9, y * 0.9 + 4) > 0.62) c = mulc(c, 0.7);
    } else if (zone === 'puerto') { // wet planks and concrete
      const conc = fbm(x * 0.5 + 3, y * 0.5) > 0.52;
      if (conc) { c = mix([88, 88, 84], [110, 108, 100], fine); if (noise(x * 5, y * 5) > 0.7) c = mulc(c, 0.75); }
      else { const pv = Math.floor(y * 5), fv = y * 5 - pv; c = mix([92, 74, 52], [120, 96, 64], hash3(pv, Math.floor(x * 0.7 + hash3(pv, 0, 0) * 5), 2)); c = mulc(c, 0.85 + 0.25 * noise(x * 14, y * 2)); if (fv < 0.12) c = [30, 26, 22]; }
      if (fbm(x * 1.5 + 11, y * 1.5) > 0.64) c = mix(c, [26, 30, 34], 0.5); // puddles / oil
    } else if (zone === 'catedral') { // big worn slabs
      const u = Math.floor(x), v = Math.floor(y + (u % 2) * 0.5), fu = x - u, fv = y + (u % 2) * 0.5 - v;
      c = mix([70, 64, 66], [92, 86, 88], hash3(u, v, 3));
      c = mulc(c, 0.8 + 0.35 * n);
      if (fu < 0.03 || fv < 0.03) c = [32, 28, 30];
      if (Math.abs(Math.sin(x * 7 + y * 3 + noise(x * 2, y * 2) * 6)) < 0.03) c = mulc(c, 0.6); // cracks
    } else { // town: beach sand
      c = mix([132, 112, 80], [164, 142, 100], n);
      if (Math.sin(x * 4 + y * 2 + n * 6) > 0.8) c = mulc(c, 0.9);
    }
    return mulc(c, 0.9 + fine * 0.18);
  }
  function waterColor(x, y) { const n = fbm(x * 2, y * 4); return mix([14, 30, 40], [34, 62, 74], n > 0.6 ? 1 : n * 0.6); }

  const WALL_H = 66, LOW_H = 14;
  function wallColor(zone, u, v, variant, seed) { // u 0..1 along the segment, v 0..WALL_H px height
    const n = noise(u * 20 + seed * 3, v * 0.6), H = WALL_H;
    let c;
    if (zone === 'rambla') {
      c = mix([168, 154, 124], [186, 172, 140], n);
      if (v % 11 < 1) c = mulc(c, 0.75);
      if (v > 24 && v < 26) c = [120, 110, 90];
      const win = u > 0.25 && u < 0.75 && ((v > 30 && v < 50) || (v > 6 && v < 20 && variant === 2));
      if (win && variant) { c = variant === 3 ? mix([200, 140, 70], [240, 190, 110], n) : [18, 20, 24]; if (u < 0.3 || u > 0.7 || v < 32 || v > 48 && v < 50) c = [90, 80, 64]; }
    } else if (zone === 'peatonal') {
      const facade = [[150, 120, 90], [140, 110, 110], [120, 124, 116]][seed % 3];
      if (v < 28) { c = variant === 1 || variant === 3 ? (u > 0.08 && u < 0.92 && v > 3 ? (variant === 3 ? [90, 70, 40] : [20, 22, 26]) : [60, 56, 52]) : mulc([96, 96, 100], 0.8 + 0.2 * (Math.floor(v / 2) % 2)); }
      else if (v < 34) c = [[160, 40, 30], [40, 110, 60], [40, 60, 130], [190, 150, 40]][seed % 4];
      else { c = mulc(facade, 0.85 + 0.2 * n); if (u > 0.3 && u < 0.7 && v > 42 && v < 58) c = [24, 24, 28]; }
      if (variant === 2 && v < 26 && fbm(u * 4 + seed, v * 0.15) > 0.55) c = [[200, 60, 160], [60, 190, 200], [220, 200, 40]][seed % 3]; // graffiti
    } else if (zone === 'puerto') {
      c = mulc([104, 104, 100], 0.8 + 0.2 * Math.abs(Math.sin(u * 40)));
      const r = fbm(u * 6 + seed, v * 0.08);
      if (r > 0.55) c = mix(c, [130, 70, 30], (r - 0.55) * 2.5);
      if (variant === 1 && u > 0.15 && u < 0.85 && v < 44) c = mulc([70, 74, 80], 0.75 + 0.25 * (Math.floor(v / 3) % 2));
      if (v > H - 5) c = [60, 60, 58];
    } else if (zone === 'catedral') {
      const row = Math.floor(v / 8), bu = u * 3 + (row % 2) * 0.5;
      c = mulc(mix([82, 68, 64], [104, 90, 84], hash3(Math.floor(bu), row, seed)), 0.8 + 0.3 * n);
      if (v % 8 < 1 || bu - Math.floor(bu) < 0.04) c = [36, 30, 30];
      const au = Math.abs(u - 0.5);
      if (variant && v > 18 && v < 52 && au < 0.16 && (v < 44 || au * au * 900 < (52 - v) * 3.6)) c = variant === 3 ? mix([120, 20, 30], [60, 40, 140], noise(u * 30, v * 0.4)) : [16, 12, 14];
    } else { // town: wooden palisade
      const plank = Math.floor(u * 6), fu = u * 6 - plank;
      c = mulc([98, 74, 48], 0.75 + 0.35 * hash3(plank, seed, 5)); c = mulc(c, 0.85 + 0.2 * noise(plank * 7, v * 0.3));
      if (fu < 0.1) c = [36, 26, 18];
      if (v < 12) c = mix([120, 110, 80], [90, 84, 60], noise(u * 12, v * 0.5)); // sandbags
    }
    if (v < 6) c = mulc(c, 0.55 + v * 0.075); // ground contact shadow
    return mulc(c, 0.9 + 0.2 * noise(u * 60 + seed, v * 1.7));
  }
  // side 'L' = wall on the tile's upper-left edge (W→N), 'R' = upper-right edge (N→E). Canvas 26 × (h+14), tile N vertex at (side L: 24, R: 1), bottom.
  function wallSprite(zone, side, variant, seed, low) {
    const h = low ? LOW_H : (zone === 'town' ? 44 : WALL_H), w = 26, ch = h + 14;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = ch;
    const g = cv.getContext('2d'), img = g.createImageData(w, ch), D = img.data;
    const put = (x, y, c, a = 255) => { if (x < 0 || y < 0 || x >= w || y >= ch) return; const i = (y * w + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = a; };
    const bright = side === 'L' ? 1.0 : 0.74;
    for (let x = 0; x < 24; x++) {
      const base = side === 'L' ? Math.round(ch - 1 - x / 2) : Math.round(ch - 13 + x / 2); // edge line y at this column
      const u = side === 'L' ? x / 24 : x / 24, col = side === 'L' ? x : x + 1;
      for (let vy = 0; vy < h; vy++) put(col, base - vy, mulc(wallColor(zone, u, low ? vy + (WALL_H - LOW_H) * 0 : vy, variant, seed), bright));
      // cap: 2 px lighter top, thickness
      const cap = mulc(wallColor(zone, u, h - 1, 0, seed), 0.55);
      put(col, base - h, mulc(cap, 1.4)); put(col, base - h - 1, cap);
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  const R3 = { K, KZ, proj, noise, fbm, render, actorModel, actorScale, propModel, floorColor, waterColor, wallSprite, WALL_H, LOW_H, LOOKS, hash3 };
  root.R3 = R3;
  if (typeof module !== 'undefined') module.exports = R3;
})(typeof window !== 'undefined' ? window : globalThis);
