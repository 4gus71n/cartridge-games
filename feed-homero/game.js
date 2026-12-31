// Feed Homero: drag (or tap) the food Homero the Siamese cat is thinking of into his mouth.
// Rules live in logic.js; look and feel in here: 16-bit console style (200-px-wide canvas, smooth hue-shifted
// shading in 15-bit colour, soft coloured outlines, layered daytime scene). No words on screen, no fail state.
(() => {
  const { C, RAMPS } = Pixel;
  const cv = document.getElementById('cv');
  const FED_KEY = 'feed-homero.fed'; // unique per game: every cartridge shares one origin
  // ?fed=N jumps to a stage (smoke tests, poster capture).
  let fed = Logic.resumeFed(+new URLSearchParams(location.search).get('fed') || +localStorage.getItem(FED_KEY) || 0);

  const mute = document.getElementById('mute');
  const syncMute = () => { mute.textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  mute.onclick = () => { stopPurr(); Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  // ---------- layout (pixel units) ----------
  let L = {}, cat = null;
  const px = Pixel.screen(cv, 200, p => {
    const { w, h } = p;
    const R = Math.round(Math.min(w * 0.3, h * 0.16));
    L = { s: w / 138, w, h, R, mx: w >> 1, my: Math.round(h * 0.53), ground: Math.round(h * 0.76),
      foodY: Math.round(h * 0.87), bx: Math.round(w * 0.6), by: Math.round(h * 0.17),
      br: Math.round(Math.min(w * 0.2, h * 0.09)) };
    L.mouthY = L.my + Math.round(R * 0.12);
    cat = null; // rebuild the cat sprites at the new size
  });
  const g = px.g;

  // ---------- pixel drawing helpers ----------
  // 16-bit shading: 8 tones per colour, shadows hue-shift toward violet, highlights toward warm yellow,
  // quantised to 15-bit colour (5 bits per channel) like the console's palette.
  function tones(hex) {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g2 = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2, d = mx - mn;
    const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let hue = !d ? 0 : mx === r ? ((g2 - b) / d) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4;
    hue = (hue * 60 + 360) % 360;
    const toward = (h, t, k) => { const dd = ((t - h + 540) % 360) - 180; return (h + dd * k + 360) % 360; };
    const out = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7, k = t < 0.6 ? (0.6 - t) / 0.6 : (t - 0.6) / 0.4;
      const L2 = t < 0.6 ? 0.13 + (l - 0.13) * (t / 0.6) : l + (0.94 - l) * ((t - 0.6) / 0.4);
      const H = t < 0.6 ? toward(hue, 255, k * 0.25) : toward(hue, 55, k * 0.3);
      const S2 = Math.min(1, sat * (t < 0.6 ? 1 + k * 0.15 : 1 - k * 0.35));
      const c = (1 - Math.abs(2 * L2 - 1)) * S2, X = c * (1 - Math.abs(((H / 60) % 2) - 1)), m = L2 - c / 2;
      const [a, bb, cc] = H < 60 ? [c, X, 0] : H < 120 ? [X, c, 0] : H < 180 ? [0, c, X] : H < 240 ? [0, X, c] : H < 300 ? [X, 0, c] : [c, 0, X];
      const q = v => Math.round(Math.max(0, Math.min(1, v + m)) * 31) * 255 / 31 | 0;
      out.push('#' + [a, bb, cc].map(v => q(v).toString(16).padStart(2, '0')).join(''));
    }
    return out;
  }
  const tone = (ramp, v) => ramp[Math.max(1, Math.min(7, Math.round(v * 7)))];
  const mix = (a, b, k) => { // blend two #rrggbb colours, 15-bit quantised
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(sh => { const v = ((A >> sh) & 255) * (1 - k) + ((B >> sh) & 255) * k; return (Math.round(v / 255 * 31) * 255 / 31 | 0).toString(16).padStart(2, '0'); }).join('');
  };
  const RAMP = { red: tones('#e83828'), yellow: tones('#f8c818'), blue: tones('#3080f0'), green: tones('#38c040'),
    orange: tones('#f07010'), purple: tones('#9050e0'), cookie: tones('#d89850'), gray: tones('#8890a0') };

  function ellipse(cx, cy, rx, ry, color) {
    g.fillStyle = color;
    rx = Math.max(0.5, rx); ry = Math.max(0.5, ry);
    for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      g.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  }

  const STAR = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.46 : 1.04;
    STAR.push([Math.cos(a) * r, Math.sin(a) * r + 0.08]);
  }
  const TRI = [[0, -0.95], [1.02, 0.85], [-1.02, 0.85]];
  function inPoly(p, x, y) {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  // Is the normalised point (x, y in -1..1) inside the shape?
  function inside(shape, x, y) {
    switch (shape) {
      case 'circle': return x * x + y * y <= 0.92;
      case 'square': return x ** 4 + y ** 4 <= 0.62;
      case 'triangle': return inPoly(TRI, x, y);
      case 'star': return inPoly(STAR, x, y);
      case 'heart': { const X = x * 1.2, Y = -y * 1.2 + 0.3, q = X * X + Y * Y - 1; return q * q * q - X * X * Y * Y * Y <= 0; }
    }
    return false;
  }

  // Food (or picture) sprite, cached: dithered shading, dark outline, shine, chips on cookies.
  const spriteCache = new Map();
  function foodSprite(shape, color, r) {
    const key = shape + color + r;
    if (spriteCache.has(key)) return spriteCache.get(key);
    const n = 2 * r + 1, c = document.createElement('canvas');
    c.width = c.height = n;
    const s = c.getContext('2d'), ramp = RAMP[color];
    const at = (x, y) => x >= 0 && y >= 0 && x < n && y < n && inside(shape, (x - r) / r, (y - r) / r);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!at(x, y)) continue;
      const nx = (x - r) / r, ny = (y - r) / r;
      let col;
      if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) col = ramp[0];
      else {
        // smooth jelly shading + a bevel: lit rim on the top-left edges, shaded rim on the bottom-right
        let v = 0.92 - 0.42 * Math.hypot(nx + 0.38, ny + 0.42); // radial light from the top-left
        const tl = !at(x - 2, y) || !at(x, y - 2), br = !at(x + 2, y) || !at(x, y + 2);
        if (tl) v += 0.22; else if (br) v -= 0.2;
        if (!tl && !br && (!at(x + 3, y + 1) || !at(x + 1, y + 3))) v += 0.08; // reflected light
        col = tone(ramp, v);
        if (color === 'cookie' && (((x * 73 + 17) ^ (y * 151 + 5)) % 31 === 0) && at(x + 2, y + 2)) {
          s.fillStyle = '#583018'; s.fillRect(x, y, 2, 2); s.fillStyle = '#80482c'; s.fillRect(x, y, 1, 1); continue;
        }
      }
      s.fillStyle = col; s.fillRect(x, y, 1, 1);
    }
    // soft specular highlight
    const hx = Math.round(r * 0.58), hy = Math.round(r * 0.5), hs = Math.max(2, Math.round(r * 0.16));
    for (let y = -hs; y <= hs; y++) for (let x = -hs; x <= hs; x++) {
      const d = Math.hypot(x, y * 1.3) / hs;
      if (d <= 1 && at(hx + x, hy + y) && at(hx + x - 1, hy + y) && at(hx + x, hy + y - 1)) {
        s.fillStyle = d < 0.5 ? '#ffffff' : ramp[7]; s.fillRect(hx + x, hy + y, 1, 1);
      }
    }
    spriteCache.set(key, c);
    return c;
  }
  function drawSprite(img, x, y, scale = 1) {
    const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
    g.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }

  // ---------- Homero: a seated seal-point Siamese with a small head, long body and dark points ----------
  const FUR = tones('#ead4ae'), MASK = tones('#684a3a'), EAR = tones('#b97b80');
  const PINK = tones('#f080a8'), IRIS = tones('#3890f8');
  const mon = { bob: 0, sx: 1, sy: 1, sway: 0, mouth: 0.05, mouthTo: 0.05, face: 'normal', blink: 0, nextBlink: 2,
    look: [0, 0], dance: 0, bleh: 0, chew: 0, pet: 0, petTo: 0, lean: 0, leanTo: 0 };

  // One cached pixel sprite for the torso and one for the head. Both use the same local coordinates,
  // so they squash together around the paws while the head can independently lean into a pat.
  function catSprite(R, part) {
    const pad = Math.round(R * 0.45), n = 2 * (R + pad) + 1, c = document.createElement('canvas');
    c.width = c.height = n;
    const s = c.getContext('2d'), o = R + pad;
    const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
    const ear = side => [[side * 0.68, -0.48], [side * 0.54, -1.28], [side * 0.14, -0.73]];
    const innerEar = side => [[side * 0.58, -0.6], [side * 0.52, -1.08], [side * 0.27, -0.75]];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const nx = (x - o) / R, ny = (y - o) / R;
      let v = 0.98 - 0.32 * Math.hypot(nx + 0.3, ny + 0.25);
      if ((x * 7 + y * 3) % 23 === 0 || (x * 3 + y * 13) % 29 === 0) v -= 0.055; // short fur flecks
      if (part === 'head') {
        const side = nx < 0 ? -1 : 1, inEar = inPoly(ear(side), nx, ny);
        const face = ell(nx, ny, 0, -0.3, 0.68, 0.62) || ell(nx, ny, -0.27, -0.08, 0.38, 0.35) ||
          ell(nx, ny, 0.27, -0.08, 0.38, 0.35) || ell(nx, ny, 0, 0.02, 0.34, 0.26);
        if (!face && !inEar) continue;
        if (inEar) {
          const inner = inPoly(innerEar(side), nx, ny);
          s.fillStyle = tone(inner ? EAR : MASK, v + (inner ? 0.1 : -0.15));
        } else {
          // Seal-point mask: chocolate over the eyes, nose and chin, fading to cream cheeks.
          const d = (nx / 0.58) ** 2 + ((ny + 0.26) / 0.61) ** 2;
          const k = Math.max(0, Math.min(1, (1.12 - d) * 1.65));
          const vi = Math.max(1, Math.min(7, Math.round(v * 7))), mi = Math.max(1, Math.min(3, vi - 2));
          s.fillStyle = k >= 1 ? MASK[mi] : k <= 0 ? FUR[vi] : mix(FUR[vi], MASK[mi], k);
        }
      } else {
        // A narrow chest, rounded seated haunches, two straight forelegs and four distinct paws.
        const torso = ell(nx, ny, 0, 0.52, 0.55, 0.76);
        const haunch = ell(nx, ny, -0.43, 0.87, 0.42, 0.4) || ell(nx, ny, 0.43, 0.87, 0.42, 0.4);
        const leg = ell(nx, ny, -0.23, 0.72, 0.18, 0.55) || ell(nx, ny, 0.23, 0.72, 0.18, 0.55);
        const frontPaw = ell(nx, ny, -0.25, 1.18, 0.19, 0.15) || ell(nx, ny, 0.25, 1.18, 0.19, 0.15);
        const backPaw = ell(nx, ny, -0.62, 1.1, 0.17, 0.14) || ell(nx, ny, 0.62, 1.1, 0.17, 0.14);
        const darkLeg = ny > 0.94 && (ell(nx, ny, -0.23, 1, 0.15, 0.22) || ell(nx, ny, 0.23, 1, 0.15, 0.22));
        const point = frontPaw || backPaw || darkLeg;
        if (!torso && !haunch && !leg && !frontPaw && !backPaw) continue;
        if (Math.abs(nx) < 0.34 && ny < 0.52) v += 0.12; // pale bib
        if (ny > 0.45 && Math.abs(Math.abs(nx) - 0.23) < 0.12) v += 0.07; // front-leg highlights
        if (ny > 0.65 && Math.abs(nx) > 0.35) v -= 0.08; // shaded haunches
        s.fillStyle = tone(point ? MASK : FUR, v - (point ? 0.15 : 0));
      }
      s.fillRect(x, y, 1, 1);
    }
    // Soft chocolate outline around each silhouette.
    const img = s.getImageData(0, 0, n, n).data, filled = (x, y) => x >= 0 && y >= 0 && x < n && y < n && img[(y * n + x) * 4 + 3] > 0;
    s.fillStyle = MASK[0];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (filled(x, y) && (!filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1))) s.fillRect(x, y, 1, 1);
    }
    if (part === 'body') {
      // Tiny toe creases make the dark feet read as paws rather than shoes.
      for (const side of [-1, 1]) for (const toe of [-1, 1]) {
        s.fillRect(Math.round(o + side * R * 0.25 + toe * R * 0.055), Math.round(o + R * 1.16), 1, Math.max(1, Math.round(R * 0.06)));
      }
    }
    return { c, o };
  }

  function drawTail(cx, cy, now) {
    const { R } = L, quick = mon.dance > 0 || mon.pet > 0.2;
    const swish = Math.sin(now / (quick ? 170 : 680)) * (0.25 + mon.pet * 0.45);
    // A long tapered tail curls around the seated body and lifts its tip while he is petted.
    const points = [];
    for (let i = 0; i <= 34; i++) {
      const t = i / 34, u = 1 - t;
      const tipX = 0.88 + swish * 0.35, tipY = 0.36 - mon.pet * 0.15 + Math.abs(swish) * 0.08;
      const x = cx + R * (u * u * 0.42 + 2 * u * t * 1.15 + t * t * tipX);
      const y = cy + R * (u * u * 0.78 + 2 * u * t * 1.45 + t * t * tipY);
      points.push([x, y, R * (0.13 - t * 0.045), t]);
    }
    // Paint the full outline first, then the full inner fur: no accordion stripes at segment joins.
    for (const [x, y, rr] of points) ellipse(x, y, rr + 1, rr + 1, MASK[0]);
    for (const [x, y, rr, t] of points) ellipse(x - 0.5, y - 0.5, rr, rr, MASK[t > 0.7 ? 4 : 3]);
  }

  function drawCatPart(part, cx, baseY, sx, sy, lean = 0) {
    const w = Math.round(part.c.width * sx), h = Math.round(part.c.height * sy);
    g.drawImage(part.c, Math.round(cx + lean - part.o * sx), Math.round(baseY - (part.o + L.R * 1.3) * sy), w, h);
  }

  function drawEye(ex, ey, er, side) {
    if (mon.face === 'happy' || mon.pet > 0.45) { arc(ex, ey + 2 * L.s, er * 0.85, FUR[6], true); return; }
    if (mon.face === 'bleh') { cross(ex, ey, er * 0.7, side); return; }
    const ry = er * 0.78;
    if (mon.blink > 0) {
      arc(ex, ey + 1, er * 0.8, FUR[5], false);
      return;
    }
    ellipse(ex, ey, er + 1, ry + 1, MASK[0]);
    ellipse(ex, ey, er, ry, '#d8ecf8');
    const [lx, ly] = mon.look, m = Math.hypot(lx - ex, ly - ey) || 1, ir = Math.max(3, Math.round(er * 0.78));
    const pxx = ex + ((lx - ex) / m) * Math.max(1, er - ir) * 0.65;
    const pyy = ey + ((ly - ey) / m) * Math.max(1, ry - ir * 0.7) * 0.5;
    ellipse(pxx, pyy, ir, ir * 0.92, IRIS[1]);
    ellipse(pxx, pyy + 1, ir - 1, ir * 0.82, IRIS[4]);
    ellipse(pxx, pyy + ir * 0.32, ir * 0.65, ir * 0.38, IRIS[6]);
    ellipse(pxx, pyy, Math.max(1, ir * 0.27), ir * 0.78, '#101828');
    ellipse(pxx - ir * 0.42, pyy - ir * 0.4, ir * 0.24, ir * 0.24, '#ffffff');
    g.fillStyle = '#ffffff'; g.fillRect(Math.round(pxx + ir * 0.35), Math.round(pyy + ir * 0.25), 1, 1);
    // A dark upper lid turns the round highlight into a feline almond shape.
    g.fillStyle = MASK[0];
    for (let x = -er; x <= er; x++) {
      const yy = Math.round(Math.sqrt(Math.max(0, 1 - (x * x) / (er * er))) * ry);
      g.fillRect(Math.round(ex + x), Math.round(ey - yy), 1, 1);
    }
  }

  function drawCat(now) {
    const { R, mx, my } = L;
    if (!cat) cat = { body: catSprite(R, 'body'), head: catSprite(R, 'head') };
    const cx = mx + mon.sway + mon.lean * 0.25, cy = my + mon.bob;
    const hx = cx + mon.lean * 0.75, hy = cy + mon.pet * R * 0.025;
    ellipse(mx + mon.lean * 0.15, my + R * 1.31, R * 0.88, 3 * L.s, '#2c6020');
    drawTail(cx, cy, now);
    drawCatPart(cat.body, cx, cy + R * 1.3, mon.sx, mon.sy);
    drawCatPart(cat.head, cx, cy + R * 1.3, mon.sx, mon.sy, mon.lean * 0.75);

    const ey = hy - R * 0.4 * mon.sy, er = Math.round(R * 0.19);
    for (const side of [-1, 1]) drawEye(hx + side * R * 0.29 * mon.sx, ey, er, side);

    // Two softer whisker pads, a tiny rose nose and a small mouth (not a giant circular maw).
    const my2 = hy + R * 0.12 * mon.sy;
    ellipse(hx - R * 0.1 * mon.sx, hy + R * 0.035 * mon.sy, R * 0.17, R * 0.12, MASK[4]);
    ellipse(hx + R * 0.1 * mon.sx, hy + R * 0.035 * mon.sy, R * 0.17, R * 0.12, MASK[4]);
    for (const side of [-1, 1]) for (const k of [-1, 0, 1]) {
      for (let i = 0; i < R * 0.48; i++) {
        g.fillStyle = i > R * 0.36 ? FUR[4] : '#fff8e8';
        g.fillRect(Math.round(hx + side * (R * 0.18 + i) * mon.sx), Math.round(hy + R * 0.035 * mon.sy + k * 2.5 * L.s + (i * k) / 7), 1, 1);
      }
    }
    const ny = hy - R * 0.065 * mon.sy, nw = Math.max(2, Math.round(R * 0.07));
    for (let i = 0; i <= nw; i++) {
      g.fillStyle = i ? PINK[3] : PINK[5];
      g.fillRect(Math.round(hx - nw + i), Math.round(ny + i), (nw - i) * 2 + 1, 1);
    }
    drawMouth(hx, my2, now);
  }

  function arc(cx, cy, r, color, up) { // curved happy eyelid or cat mouth
    g.fillStyle = color;
    for (let x = -Math.round(r); x <= Math.round(r); x++) {
      const y = Math.round(Math.sqrt(Math.max(0, r * r - x * x)) * 0.55);
      g.fillRect(Math.round(cx + x), Math.round(cy - (up ? y : -y)), 1, 2);
    }
  }
  function cross(cx, cy, r, side) { // > < squint
    g.fillStyle = FUR[6];
    for (let i = -Math.round(r); i <= Math.round(r); i++) {
      const x = Math.round(cx + side * (Math.abs(i) - r * 0.5));
      g.fillRect(x, Math.round(cy + i), 2, 1);
    }
  }

  function drawMouth(cx, cy, now) {
    const { R } = L, w = R * 0.3;
    if (mon.face === 'bleh') { // wavy frown + tongue out
      g.fillStyle = '#58252c';
      for (let x = -Math.round(w); x <= Math.round(w); x++) g.fillRect(Math.round(cx + x), Math.round(cy + Math.sin(x * 0.8 + now / 60) * 1.2), 1, 2);
      ellipse(cx + Math.sin(now / 70) * 2, cy + 5 * L.s, R * 0.12, R * 0.14, PINK[4]);
      g.fillStyle = '#a8006c'; g.fillRect(Math.round(cx + Math.sin(now / 70) * 2), Math.round(cy + 2), 1, Math.round(R * 0.16));
      return;
    }
    const open = mon.mouth;
    if (open < 0.12) { // the little "w" of a relaxed cat
      arc(cx - w * 0.3, cy - 3, w * 0.3, MASK[0], false); arc(cx + w * 0.3, cy - 3, w * 0.3, MASK[0], false); return;
    }
    const ry = Math.max(2, R * 0.27 * open);
    ellipse(cx, cy, w + 1, ry + 1, MASK[0]);
    ellipse(cx, cy, w, ry, '#58252c');
    ellipse(cx, cy + ry * 0.55, w * 0.62, ry * 0.42, PINK[3]);
    ellipse(cx, cy + ry * 0.5, w * 0.45, ry * 0.25, PINK[5]);
    if (open > 0.55) {
      g.fillStyle = '#fff8e8';
      const tw = Math.max(1, Math.round(R * 0.045)), th = Math.max(1, Math.round(ry * 0.25));
      g.fillRect(Math.round(cx - w * 0.5), Math.round(cy - ry + 1), tw, th);
      g.fillRect(Math.round(cx + w * 0.5 - tw), Math.round(cy - ry + 1), tw, th);
    }
  }

  // ---------- thought bubble (trail rises from the top of his head) ----------
  function drawBubble(now) {
    const { bx, br, mx, my, R } = L, by = L.by + Math.round(Math.sin(now / 500) * 1.5);
    const puffs = [[0, 0, 1], [-0.75, 0.15, 0.62], [0.75, 0.15, 0.62], [-0.4, -0.55, 0.55], [0.4, -0.55, 0.55], [0, 0.55, 0.6]];
    for (const pass of [0, 1, 2]) for (const [ox, oy, k] of puffs) { // outline, shaded body, lit top
      const ex = pass === 0 ? 1 : 0, dy = pass === 2 ? -br * k * 0.12 : 0, sk = pass === 2 ? 0.86 : 1;
      ellipse(bx + ox * br, by + oy * br + dy, br * k * sk + ex, br * k * 0.85 * sk + ex, ['#6878a8', '#c8d8f0', '#ffffff'][pass]);
    }
    // trail of little bubbles down to the cat's ears
    const hx = mx + R * 0.1, hy = my - R * 1.35;
    for (const [k, rr] of [[0.3, 2], [0.6, 3]]) {
      const tx = hx + (bx - hx) * k, ty = hy + (by + br - hy) * (k + 0.06);
      ellipse(tx, ty, rr * L.s + 1, rr * L.s + 1, '#6878a8'); ellipse(tx, ty, rr * L.s, rr * L.s, '#ffffff');
    }
    if (!round) return;
    const pulse = 1 + Math.sin(now / 260) * 0.05;
    const pic = foodSprite(round.want.shape, round.want.color, Math.round(br * 0.7));
    drawSprite(pic, bx, by + 1, pulse);
  }

  // ---------- background: banded gradient sky, drifting clouds, two hill layers, grass, gingham blanket ----------
  const SKY = ['#2858d0', '#3068d8', '#3878e0', '#4888e8', '#5898f0', '#68a8f0', '#80b8f8', '#98c8f8', '#b0d8f8', '#c8e8f8'];
  let skyCache = null, landCache = null, cacheKey = '';
  function layer(draw) { const c = document.createElement('canvas'); c.width = L.w; c.height = L.h; draw(c.getContext('2d')); return c; }
  function buildScene() {
    const { w, h, ground } = L, horizon = Math.round(h * 0.6);
    skyCache = layer(c => { // horizontal colour bands, like a scanline gradient
      for (let y = 0; y < horizon; y++) { c.fillStyle = SKY[Math.min(SKY.length - 1, Math.floor((y / horizon) * SKY.length))]; c.fillRect(0, y, w, 1); }
      c.fillStyle = SKY[SKY.length - 1]; c.fillRect(0, horizon, w, h - horizon);
    });
    landCache = layer(c => {
      const hill = (base, amp, f, ph, cols) => {
        for (let x = 0; x < w; x++) {
          const top = Math.round(base - amp * (0.6 * Math.sin(x * f + ph) + 0.4 * Math.sin(x * f * 2.3 + ph * 1.7)));
          for (let y = top; y < ground; y++) { c.fillStyle = y - top < 2 ? cols[2] : y - top < 5 ? cols[1] : cols[0]; c.fillRect(x, y, 1, 1); }
        }
      };
      hill(h * 0.52, h * 0.04, 0.035, 1.2, ['#5890b8', '#70a8c8', '#90c0d8']); // far, hazy
      hill(h * 0.6, h * 0.035, 0.05, 4.0, ['#2c8838', '#40a040', '#68c050']);  // near
      for (let y = Math.round(h * 0.64); y < ground; y++) { c.fillStyle = y % 6 < 3 ? '#48a838' : '#50b040'; c.fillRect(0, y, w, 1); } // mown grass
      for (let i = 0; i < 40; i++) { // flowers
        const fx2 = (i * 53) % w, fy = Math.round(h * 0.65 + ((i * 37) % 100) / 100 * (ground - h * 0.66));
        c.fillStyle = ['#f8f8f8', '#f8e050', '#f8a0c0'][i % 3]; c.fillRect(fx2, fy, 1, 1);
      }
      // gingham blanket: cream and soft blue, darker where the stripes cross, folded hem at the bottom
      const sq = Math.max(6, Math.round(8 * L.s));
      for (let y = ground; y < h; y++) for (let x = 0; x < w; x++) {
        const a = ((x / sq) | 0) & 1, b2 = (((y - ground) / sq) | 0) & 1;
        c.fillStyle = y < ground + 2 ? '#fff8e8' : a && b2 ? '#90b0e0' : a || b2 ? '#c0d4f0' : '#fff8e8';
        if (y > h * 0.955) c.fillStyle = a ? '#6888c0' : '#d8d0c0';
        c.fillRect(x, y, 1, 1);
      }
      c.fillStyle = '#6878a8'; c.fillRect(0, ground - 1, w, 1);
    });
  }
  const clouds = [[0.15, 0.3, 1], [0.7, 0.42, 0.7], [0.45, 0.05, 0.85], [0.95, 0.24, 0.6]];
  function background(now) {
    const key = L.w + 'x' + L.h;
    if (key !== cacheKey) { cacheKey = key; buildScene(); }
    g.drawImage(skyCache, 0, 0);
    for (const [cx0, cy0, k] of clouds) { // slow parallax drift
      const r = L.h * 0.035 * k, x = ((cx0 * L.w + now / 1000 * 3 * k * L.s) % (L.w + r * 6)) - r * 3, y = cy0 * L.h * 0.6 + r;
      for (const pass of [0, 1]) for (const [ox, oy, kk] of [[0, 0, 1], [-1.3, 0.35, 0.7], [1.3, 0.35, 0.75], [0.6, -0.4, 0.75]])
        ellipse(x + ox * r, y + oy * r - (pass ? r * 0.12 : 0), r * kk * (pass ? 0.9 : 1), r * kk * 0.8 * (pass ? 0.85 : 1), pass ? '#ffffff' : '#c8d8f0');
    }
    g.drawImage(landCache, 0, 0);
  }

  // ---------- progress: five stars, a party when they're full ----------
  let stars5 = 0;
  function drawProgress() {
    for (let i = 0; i < 5; i++) drawSprite(foodSprite('star', i < stars5 ? 'yellow' : 'gray', Math.round(5 * L.s)), Math.round((8 + i * 13) * L.s), Math.round(10 * L.s));
  }

  // ---------- round, foods, input ----------
  let round = null, foods = [], busy = false, idleSince = performance.now();
  const foodR = () => Math.round(Math.min((L.w / foods.length) * 0.42, L.h * 0.055, 17 * L.s));
  const home = f => [Math.round((L.w / foods.length) * (f.slot + 0.5)), L.foodY];

  function newRound() {
    round = Logic.makeRound(fed, Math.random, round && round.want);
    foods = round.foods.map((f, slot) => ({ ...f, slot, x: 0, y: 0, mode: 'home', scale: 0, anim: null, born: performance.now() + slot * 90 }));
    foods.forEach(f => { [f.x, f.y] = home(f); });
    busy = false; idleSince = performance.now();
    mon.face = 'normal'; mon.mouthTo = 0.05;
    setTimeout(() => Juice.sfx('pop', { pitch: 1.3, volume: 0.6 }), 120);
  }

  function animate(f, to, dur, ease, done) { f.anim = { from: [f.x, f.y], to, t: 0, dur, ease, done }; }

  const toPx = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / px.P, (e.clientY - r.top) / px.P]; };
  let drag = null, pet = null, purr = null, purrContext = null;

  // A quiet two-tone rumble, amplitude-modulated like a purr. It exists only while a finger is on Homero.
  function startPurr() {
    if (purr || Juice.muted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    purrContext = purrContext || new AC();
    const ac = purrContext, t = ac.currentTime;
    if (ac.state === 'suspended') ac.resume();
    const out = ac.createGain(), tremolo = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.035, t + 0.09);
    tremolo.gain.value = 0.68;
    lfo.frequency.value = 23;
    depth.gain.value = 0.28;
    lfo.connect(depth); depth.connect(tremolo.gain);
    const low = ac.createOscillator(), high = ac.createOscillator(), highGain = ac.createGain();
    low.type = 'triangle'; low.frequency.value = 82;
    high.type = 'sine'; high.frequency.value = 164; highGain.gain.value = 0.25;
    low.connect(tremolo); high.connect(highGain); highGain.connect(tremolo);
    tremolo.connect(out); out.connect(ac.destination);
    low.start(t); high.start(t); lfo.start(t);
    purr = { out, nodes: [low, high, lfo] };
  }

  function stopPurr() {
    if (!purr) return;
    const current = purr, t = purrContext.currentTime;
    purr = null;
    current.out.gain.cancelScheduledValues(t);
    current.out.gain.setValueAtTime(Math.max(0.0001, current.out.gain.value), t);
    current.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    for (const node of current.nodes) node.stop(t + 0.14);
  }

  function endPet() {
    if (!pet) return;
    pet = null;
    mon.petTo = 0; mon.leanTo = 0;
    stopPurr();
  }

  const catHit = (x, y) => {
    const head = ((x - L.mx) / (L.R * 0.95)) ** 2 + ((y - (L.my - L.R * 0.25)) / (L.R * 1.1)) ** 2 < 1;
    const torso = ((x - L.mx) / (L.R * 0.85)) ** 2 + ((y - (L.my + L.R * 0.62)) / (L.R * 0.78)) ** 2 < 1;
    return y < L.ground && (head || torso);
  };

  cv.addEventListener('pointerdown', e => {
    if (busy || drag || pet) return;
    const [x, y] = toPx(e);
    if (y < L.ground - foodR() * 2.2) {
      if (catHit(x, y)) {
        cv.setPointerCapture(e.pointerId);
        pet = { id: e.pointerId, x, y, distance: 0 };
        mon.petTo = 1; mon.leanTo = Math.max(-4 * L.s, Math.min(4 * L.s, (x - L.mx) * 0.08));
        mon.blink = 0.28; mon.sx = 1.04; mon.sy = 0.96;
        Juice.sfx('meow', { pitch: 1.15 + Math.random() * 0.15, volume: 0.32 });
        startPurr(); Juice.haptic('light');
        hearts.push({ x, y: y - L.R * 0.25, t: 0 });
        idleSince = performance.now();
      }
      return;
    }
    // whole column under a food is its hit area: huge targets for little fingers
    const f = foods.find(o => o.mode === 'home' && Math.abs(o.x - x) <= L.w / foods.length / 2);
    if (!f) return;
    cv.setPointerCapture(e.pointerId);
    drag = { f, id: e.pointerId, x0: x, y0: y, dx: f.x - x, dy: f.y - y, moved: 0 };
    f.mode = 'drag';
    Juice.sfx('pop'); Juice.haptic('light');
    idleSince = performance.now();
  });
  cv.addEventListener('pointermove', e => {
    if (pet && e.pointerId === pet.id) {
      const [x, y] = toPx(e);
      if (catHit(x, y)) {
        startPurr();
        pet.distance += Math.hypot(x - pet.x, y - pet.y);
        mon.leanTo = Math.max(-4 * L.s, Math.min(4 * L.s, (x - L.mx) * 0.08));
        if (pet.distance > L.R * 0.45) {
          pet.distance = 0;
          hearts.push({ x, y: y - L.R * 0.2, t: 0 });
          mon.sx = 1.035; mon.sy = 0.965;
        }
      } else {
        mon.leanTo = 0;
        stopPurr();
      }
      pet.x = x; pet.y = y;
      idleSince = performance.now();
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = toPx(e);
    drag.moved = Math.max(drag.moved, Math.hypot(x - drag.x0, y - drag.y0));
    drag.f.x = x + drag.dx * 0.5; drag.f.y = y + drag.dy * 0.5 - 6 * L.s; // lift it above the finger
  });
  const release = e => {
    if (pet && e.pointerId === pet.id) { endPet(); return; }
    if (!drag || e.pointerId !== drag.id) return;
    const { f, moved } = drag;
    drag = null;
    const nearMouth = Math.hypot(f.x - L.mx, f.y - L.mouthY) < L.R * 1.25;
    const tap = moved * px.P < 14;
    if (tap || nearMouth) offer(f);
    else goHome(f);
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', e => {
    if (pet && e.pointerId === pet.id) endPet();
    if (drag && e.pointerId === drag.id) { const f = drag.f; drag = null; goHome(f); }
  });

  function goHome(f) {
    f.mode = 'back';
    animate(f, home(f), 420, Juice.ease.outBack, () => { f.mode = 'home'; Juice.sfx('tap', { pitch: 0.7 }); });
  }

  // Bring the food to the mouth, then eat it or spit it back.
  function offer(f) {
    endPet();
    busy = true;
    f.mode = 'fly';
    mon.mouthTo = 1;
    animate(f, [L.mx, L.mouthY], 260, Juice.ease.outQuad, () => (Logic.matches(f, round.want, round.stage) ? eat(f) : bleh(f)));
  }

  function eat(f) {
    f.mode = 'eaten';
    const crumbs = RAMP[f.color];
    Juice.haptic('success');
    let chomps = 0;
    const chomp = () => {
      mon.mouthTo = chomps % 2 ? 0.9 : 0.05;
      if (chomps % 2 === 0) {
        Juice.sfx('hit', { pitch: 1.7 + chomps * 0.1, volume: 0.7 });
        fx.burst(L.mx, L.mouthY, [crumbs[3], crumbs[5], crumbs[6]], 10, 40 * L.s, 60 * L.s);
        mon.sx = 1.08; mon.sy = 0.93;
      }
      if (++chomps < 6) setTimeout(chomp, 130);
      else dance();
    };
    chomp();
  }

  function dance() {
    fed++;
    localStorage.setItem(FED_KEY, fed);
    stars5++;
    const party = stars5 >= 5;
    mon.face = 'happy'; mon.mouthTo = 0.7; mon.dance = party ? 2.6 : 1.4;
    Juice.sfx('meow', { pitch: 1.1 }); setTimeout(() => Juice.sfx('win'), 380);
    for (let i = 0; i < (party ? 10 : 4); i++) hearts.push({ x: L.mx + (Math.random() - 0.5) * L.R * 2, y: L.my - L.R * 0.5, t: -i * 0.12 });
    if (party) {
      setTimeout(() => Juice.sfx('coin'), 350);
      setTimeout(() => Juice.sfx('win', { pitch: 1.25 }), 700);
      const confetti = [C.red, C.gold, C.sky, C.lime, C.pink, C.lilac, C.white];
      for (let i = 0; i < 6; i++) setTimeout(() => fx.burst(L.w * Math.random(), L.h * 0.15 + Math.random() * L.h * 0.3, confetti, 30, 80 * L.s, 50 * L.s), i * 180);
      Juice.haptic('heavy');
    }
    setTimeout(() => {
      if (party) stars5 = 0;
      foods.forEach(o => { if (o.mode === 'home') { o.mode = 'leave'; animate(o, [o.x, L.h + 30], 300, Juice.ease.outQuad); } });
      setTimeout(newRound, 320);
    }, mon.dance * 1000);
  }

  function bleh(f) {
    mon.face = 'bleh'; mon.bleh = 0.9; mon.mouthTo = 0.25;
    Juice.sfx('meow', { pitch: 0.7, volume: 0.8 });
    Juice.haptic('light');
    fx.burst(L.mx, L.mouthY + 4 * L.s, [C.lime, C.mint], 8, 30 * L.s, 30 * L.s);
    f.mode = 'back';
    animate(f, home(f), 560, Juice.ease.outBack, () => {
      f.mode = 'home'; Juice.sfx('tap', { pitch: 0.6 });
      setTimeout(() => { mon.face = 'normal'; busy = false; idleSince = performance.now(); }, 250);
    });
  }

  // ---------- loop ----------
  const fx = Pixel.particles();
  const hearts = [];
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // cat motion: soft squash, a contented lean, and a tail that moves faster during pats
    mon.mouth += (mon.mouthTo - mon.mouth) * Math.min(1, dt * 18);
    mon.sx += (1 - mon.sx) * Math.min(1, dt * 10); mon.sy += (1 - mon.sy) * Math.min(1, dt * 10);
    mon.pet += (mon.petTo - mon.pet) * Math.min(1, dt * (mon.petTo > mon.pet ? 10 : 4));
    mon.lean += (mon.leanTo - mon.lean) * Math.min(1, dt * 12);
    if (mon.dance > 0) {
      mon.dance -= dt;
      mon.sway = Math.round(Math.sin(now / 120) * 4 * L.s);
      mon.bob = -Math.round(Math.abs(Math.sin(now / 120)) * 5 * L.s);
      if (mon.dance <= 0) { mon.sway = 0; mon.face = 'normal'; }
    } else if (mon.bleh > 0) {
      mon.bleh -= dt;
      mon.sway = Math.round(Math.sin(now / 45) * 2 * L.s * Math.min(1, mon.bleh * 2));
      mon.bob = 0;
    } else {
      mon.sway = 0;
      mon.bob = Math.round(Math.sin(now / 700) * 1.2 * L.s);
    }
    if ((mon.nextBlink -= dt) <= 0) { mon.blink = 0.12; mon.nextBlink = 2 + Math.random() * 3; }
    mon.blink = Math.max(0, mon.blink - dt);
    // open wide when a food comes near; eyes follow the held food, a patting finger, or the thought bubble
    const held = drag && drag.f;
    if (pet) {
      mon.mouthTo = 0.04;
      mon.look = [pet.x, pet.y];
    } else if (held && !busy) {
      const d = Math.hypot(held.x - L.mx, held.y - L.mouthY);
      mon.mouthTo = d < L.R * 2.2 ? 1 : 0.45;
      mon.look = [held.x, held.y];
    } else if (!busy) {
      mon.mouthTo = 0.05;
      mon.look = (now / 2500 | 0) % 2 ? [L.bx, L.by] : [L.mx, L.foodY];
    } else if (foods.some(o => o.mode === 'fly' || o.mode === 'back')) {
      const o = foods.find(o => o.mode === 'fly' || o.mode === 'back');
      mon.look = [o.x, o.y];
    }
    // food animations
    for (const f of foods) {
      f.scale = Math.min(1, Math.max(0, (now - f.born) / 220));
      if (f.anim) {
        const a = f.anim; a.t += dt * 1000;
        const k = a.ease(Math.min(1, a.t / a.dur));
        f.x = a.from[0] + (a.to[0] - a.from[0]) * k; f.y = a.from[1] + (a.to[1] - a.from[1]) * k;
        if (a.t >= a.dur) { f.anim = null; if (a.done) a.done(); }
      } else if (f.mode === 'home') [f.x, f.y] = home(f);
    }
    fx.step(dt);
    for (const h of hearts) h.t += dt;
    while (hearts.length && hearts[0].t > 1.4) hearts.shift();

    // draw
    background(now);
    drawBubble(now);
    drawCat(now);
    const r = foodR(), idle = !busy && !drag && now - idleSince > 6000;
    for (const f of foods) {
      if (f.mode === 'eaten' || f === held) continue;
      let y = f.y, scale = Juice.ease.outBack(f.scale);
      if (f.mode === 'home' && f.scale > 0.6) {
        ellipse(f.x, L.foodY + r - 1, r * 0.8, 2 * L.s, '#7890b8'); // shadow on the blanket
        // gentle hint after a quiet spell: the right food hops
        if (idle && Logic.matches(f, round.want, round.stage)) y -= Math.round(Math.abs(Math.sin(now / 160)) * 6 * L.s);
      }
      if (f.mode === 'fly') scale *= 0.85;
      drawSprite(foodSprite(f.shape, f.color, r), f.x, y, scale);
    }
    if (held) drawSprite(foodSprite(held.shape, held.color, r), held.x, held.y, 1.15);
    fx.draw(g);
    for (const h of hearts) if (h.t > 0) drawSprite(foodSprite('heart', 'red', Math.round(4 * L.s)), Math.round(h.x + Math.sin(h.t * 6) * 3 * L.s), Math.round(h.y - h.t * 40 * L.s), h.t < 1 ? 1 : 1.4 - h.t * 0.4);
    drawProgress();
    requestAnimationFrame(frame);
  }

  newRound();
  requestAnimationFrame(frame);
})();
