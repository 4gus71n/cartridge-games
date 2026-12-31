// Salvador Goes Home — original SNES-inspired top-down pixel artwork and touch controls.
// Rules are in logic.js; shared Pixel/Juice kits supply the font, particles, sound and haptics.
(() => {
  'use strict';
  const L = Logic, C = Pixel.C, world = L.buildWorld(), T = L.TILE;
  const $ = id => document.getElementById(id);
  const cv = $('game'), stage = $('stage');
  const SAVE_KEY = 'salvador-goes-home.save.v1', LANG_KEY = 'salvador-goes-home.lang';
  const params = new URLSearchParams(location.search);
  const translations = {
    en: { title: 'Salvador Goes Home', school: 'SCHOOL', chests: 'CHESTS', guide: 'GUIDE ME', home: 'HOME!', homeText: 'Mum and Dad are here. Great matching, Salvador!', again: 'PLAY AGAIN', got: 'GOT IT!', delivered: 'A PERFECT MATCH!', wrong: 'FIND THE MATCHING PICTURE', gate: 'THE GATE IS OPEN!', car: 'TAP THE CAR TO GO HOME', walk: 'TAP A PLACE TO WALK', follow: 'FOLLOW HOMERO', soundOn: 'Sound on', soundOff: 'Sound off', restart: 'Start over', lang: 'Cambiar a español' },
    es: { title: 'Salvador vuelve a casa', school: 'ESCUELA', chests: 'COFRES', guide: 'GUÍAME', home: '¡A CASA!', homeText: 'Mamá y papá están aquí. ¡Buen trabajo, Salvador!', again: 'JUGAR OTRA VEZ', got: '¡LO TENGO!', delivered: '¡PAREJA PERFECTA!', wrong: 'BUSCA EL DIBUJO IGUAL', gate: '¡LA PUERTA ESTÁ ABIERTA!', car: 'TOCA EL COCHE PARA IR A CASA', walk: 'TOCA UN LUGAR PARA CAMINAR', follow: 'SIGUE A HOMERO', soundOn: 'Sonido activado', soundOff: 'Sonido silenciado', restart: 'Empezar de nuevo', lang: 'Switch to English' },
  };
  let lang = params.get('lang') || localStorage.getItem(LANG_KEY) || (navigator.language || 'en').slice(0, 2);
  if (!translations[lang]) lang = 'en';
  let t = translations[lang];
  let state = params.has('new') ? L.createState() : L.restore(world, localStorage.getItem(SAVE_KEY));
  let from = { ...state.player }, to = { ...state.player }, queue = [], activeTarget = null;
  let moving = false, moveAt = 0, facing = 1, lastInput = performance.now(), toastUntil = 0;
  let camera = { x: 0, y: 0 }, scene = null, view = { w: 180, h: 320, P: 4 };
  let cat = { x: (state.player.x + 1.7) * T, y: (state.player.y + 1) * T };
  let gateOpenedAt = state.gateOpen ? -10000 : 0, catExcitedUntil = 0, hintUntil = 0;
  let particles = Pixel.particles(), lastFrame = performance.now(), finishedShown = false;
  const STEP_MS = 155;
  const COLORS = {
    gold: { main: '#f8b800', light: '#fce0a8', dark: '#ac7c00' }, red: { main: '#f83800', light: '#fca044', dark: '#a81000' },
    orange: { main: '#e45c10', light: '#fca044', dark: '#a81000' }, sky: { main: '#3cbcfc', light: '#a4e4fc', dark: '#0058f8' },
    lilac: { main: '#9878f8', light: '#d8b8f8', dark: '#6844fc' }, green: { main: '#58d854', light: '#b8f8b8', dark: '#00a800' },
  };

  // ---------- tiny pixel drawing vocabulary ----------
  function rect(b, x, y, w, h, color) { b.fillStyle = color; b.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
  function ellipse(b, cx, cy, rx, ry, color) {
    b.fillStyle = color;
    for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / Math.max(1, ry * ry))));
      b.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  }
  function centredText(b, text, x, y, scale, color) { Pixel.text(b, text, Math.round(x - Pixel.textWidth(text, scale) / 2), Math.round(y), scale, color); }
  function colour(item) { return COLORS[item.color] || COLORS.gold; }
  function drawKey(b, x, y, item, scale = 1) {
    const col = colour(item), s = scale;
    ellipse(b, x - 3 * s, y - 6 * s, 5 * s, 5 * s, C.ink);
    ellipse(b, x - 3 * s, y - 6 * s, 3 * s, 3 * s, col.main);
    ellipse(b, x - 3 * s, y - 6 * s, 1.3 * s, 1.3 * s, C.ink);
    rect(b, x + 1 * s, y - 2 * s, 4 * s, 14 * s, C.ink);
    rect(b, x + 2 * s, y - 2 * s, 2 * s, 13 * s, col.light);
    rect(b, x + 4 * s, y + 5 * s, 5 * s, 3 * s, C.ink);
    rect(b, x + 4 * s, y + 5 * s, 4 * s, 1 * s, col.main);
    rect(b, x + 4 * s, y + 10 * s, 4 * s, 3 * s, C.ink);
    rect(b, x + 4 * s, y + 10 * s, 3 * s, 1 * s, col.main);
    rect(b, x - 5 * s, y - 9 * s, 2 * s, 2 * s, col.light);
  }
  function drawIcon(b, item, x, y, scale = 1, plaque = false) {
    if (!item) return;
    if (plaque) {
      rect(b, x - 9 * scale, y - 9 * scale, 18 * scale, 18 * scale, C.ink);
      rect(b, x - 8 * scale, y - 8 * scale, 16 * scale, 16 * scale, colour(item).light);
    }
    if (item.kind === 'key') drawKey(b, x, y + 1 * scale, item, scale * 0.75);
    else {
      const s = Math.max(1, Math.round(scale * 2));
      centredText(b, item.label, x + 1, y - 3 * scale + 1, s, C.ink);
      centredText(b, item.label, x, y - 3 * scale, s, colour(item).dark);
    }
  }
  function paw(b, x, y, color) {
    rect(b, x - 2, y - 1, 4, 3, color); rect(b, x - 4, y - 4, 2, 2, color); rect(b, x, y - 5, 2, 2, color); rect(b, x + 3, y - 3, 2, 2, color);
  }

  // ---------- the school, forest and props are baked once ----------
  function drawTree(b, x, y, variant) {
    const px = x * T + 8, py = y * T + 12;
    ellipse(b, px, py + 5, 9, 3, '#216338');
    rect(b, px - 3, py - 2, 6, 10, '#503000'); rect(b, px - 2, py - 2, 2, 9, '#ac7c00');
    ellipse(b, px, py - 8, 12, 10, '#005800');
    ellipse(b, px - 3, py - 11, 8, 7, variant ? '#00a800' : '#159b45');
    ellipse(b, px + 5, py - 6, 7, 7, '#008c42');
    ellipse(b, px - 6, py - 5, 6, 6, '#28b44d');
    rect(b, px - 7, py - 14, 4, 2, '#58d854'); rect(b, px - 9, py - 11, 2, 3, '#58d854');
    rect(b, px + 4, py - 1, 3, 2, '#005800');
    if (variant % 3 === 0) { rect(b, px - 6, py - 8, 2, 2, '#f8b800'); rect(b, px + 5, py - 10, 2, 2, '#f878f8'); }
  }
  function drawRock(b, x, y) {
    const px = x * T + 8, py = y * T + 10;
    ellipse(b, px, py + 3, 8, 3, '#216338');
    rect(b, px - 7, py - 3, 14, 7, '#46585b'); rect(b, px - 5, py - 6, 10, 4, '#7c9290');
    rect(b, px - 4, py - 6, 6, 2, '#b8f8f8'); rect(b, px + 3, py - 2, 4, 4, '#2c4045');
  }
  function drawSchool(b) {
    // Original little country school: warm bricks, a bell roof, blue windows and an open door.
    rect(b, 0, 0, 192, 96, '#773d38');
    for (let y = 0; y < 28; y += 4) for (let x = (y % 8 ? -8 : 0); x < 192; x += 16) {
      rect(b, x + 1, y + 1, 13, 2, '#a85442'); rect(b, x + 2, y + 1, 8, 1, '#d47756');
    }
    rect(b, 7, 27, 178, 64, '#fce0a8'); rect(b, 7, 27, 178, 4, '#fff0c0');
    for (let y = 40; y < 88; y += 12) for (let x = 10 + ((y / 12) % 2) * 8; x < 183; x += 24) rect(b, x, y, 13, 1, '#e5b879');
    // roof and bell
    rect(b, 81, 9, 30, 18, '#503000'); rect(b, 85, 4, 22, 18, '#a85442'); rect(b, 89, 0, 14, 6, '#d47756');
    rect(b, 92, 12, 8, 10, '#f8b800'); rect(b, 94, 20, 4, 3, '#503000');
    // windows
    for (const x of [20, 145]) {
      rect(b, x - 2, 42, 29, 27, '#503000'); rect(b, x, 44, 25, 22, '#0058f8'); rect(b, x + 2, 46, 21, 8, '#3cbcfc');
      rect(b, x + 11, 44, 3, 22, '#fce0a8'); rect(b, x, 54, 25, 3, '#fce0a8'); rect(b, x + 3, 46, 5, 2, '#a4e4fc');
    }
    // sign (the picture of a book reinforces the meaning even without reading)
    rect(b, 49, 29, 94, 17, '#503000'); rect(b, 52, 31, 88, 13, '#f8b800');
    centredText(b, t.school, 96, 34, 1, '#503000');
    rect(b, 78, 67, 36, 29, '#503000'); rect(b, 82, 70, 28, 26, '#1c1c1c');
    rect(b, 80, 66, 32, 4, '#ac7c00'); rect(b, 82, 70, 4, 25, '#6b3c22');
    rect(b, 105, 82, 3, 3, '#f8b800');
    // doorstep and two welcoming flower pots
    rect(b, 73, 94, 46, 5, '#ac7c00'); rect(b, 77, 94, 38, 2, '#fce0a8');
    for (const x of [61, 128]) { rect(b, x - 5, 82, 10, 10, '#e45c10'); ellipse(b, x, 80, 7, 5, '#00a800'); rect(b, x - 3, 77, 2, 3, '#f83800'); rect(b, x + 2, 78, 2, 3, '#f8b800'); }
  }
  function bakeWorld() {
    const c = document.createElement('canvas'); c.width = world.cols * T; c.height = world.rows * T;
    const b = c.getContext('2d'); b.imageSmoothingEnabled = false;
    for (let y = 0; y < world.rows; y++) for (let x = 0; x < world.cols; x++) {
      const tile = world.grid[y][x], X = x * T, Y = y * T;
      if (y < 6) continue;
      if (tile === ',') {
        rect(b, X, Y, T, T, '#c69758');
        for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
          const d = Pixel.dither(X + i, Y + j);
          if (d > 0.34) rect(b, X + i, Y + j, 1, 1, '#d9ae67');
          else if (d < -0.42) rect(b, X + i, Y + j, 1, 1, '#b7854d');
        }
        if ((x + y) % 5 === 0) { rect(b, X + 3, Y + 5, 3, 2, '#8f704b'); rect(b, X + 10, Y + 12, 2, 1, '#f0c87b'); }
      } else if (tile === '~') {
        rect(b, X, Y, T, T, '#167db2');
        for (let j = 2; j < T; j += 5) { rect(b, X + ((y + j) % 4), Y + j, 7, 1, '#3cbcfc'); rect(b, X + 9, Y + j + 2, 4, 1, '#a4e4fc'); }
      } else {
        rect(b, X, Y, T, T, tile === '#' ? '#28623c' : '#3e9e4d');
        for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
          const d = Pixel.dither(X + i * 2, Y + j * 3);
          if (d > 0.39) rect(b, X + i, Y + j, 1, 1, '#55b957');
          else if (d < -0.43) rect(b, X + i, Y + j, 1, 1, '#328744');
        }
        if (tile === '.' && (x * 13 + y * 7) % 17 === 0) {
          rect(b, X + 4, Y + 8, 2, 3, '#f8b800'); rect(b, X + 3, Y + 7, 4, 1, '#fce0a8'); rect(b, X + 5, Y + 11, 1, 3, '#005800');
        }
      }
      if (tile === 'T') drawTree(b, x, y, x * 3 + y);
      if (tile === 'R') drawRock(b, x, y);
    }
    // The car clearing is a warm, visible destination.
    rect(b, 32, 64 * T, 128, 7 * T, '#b7854d');
    for (let y = 64 * T; y < 71 * T; y += 7) for (let x = 35; x < 157; x += 17) rect(b, x, y, 8, 2, '#d9ae67');
    // Gate wall stones, leaving the two centre cells for the animated doors.
    for (let x = 0; x < world.cols; x++) {
      if (x === 5 || x === 6) continue;
      rect(b, x * T, 60 * T + 2, T, 13, '#586967'); rect(b, x * T + 1, 60 * T + 3, 14, 3, '#9aa3a0');
      rect(b, x * T + 2, 60 * T + 12, 12, 2, '#344846');
    }
    drawSchool(b);
    return c;
  }

  // ---------- characters and interactive props ----------
  function drawDino(b, x, y) {
    // A tiny original green dinosaur, deliberately readable on the black shirt.
    rect(b, x - 5, y - 1, 8, 4, '#58d854'); rect(b, x + 2, y - 5, 3, 6, '#58d854'); rect(b, x + 4, y - 6, 4, 3, '#58d854');
    rect(b, x + 7, y - 5, 1, 1, '#102b26'); rect(b, x - 8, y, 4, 2, '#58d854'); rect(b, x - 10, y - 1, 3, 1, '#58d854');
    rect(b, x - 3, y + 3, 2, 3, '#58d854'); rect(b, x + 2, y + 3, 2, 3, '#58d854');
    rect(b, x - 2, y - 3, 1, 2, '#b8f8b8'); rect(b, x, y - 4, 1, 2, '#b8f8b8'); rect(b, x + 2, y - 7, 1, 2, '#b8f8b8');
  }
  function drawKid(b, x, base, dir = 1, frame = 0, celebrate = false) {
    const bob = celebrate ? -Math.abs(Math.sin(performance.now() / 130)) * 3 : (frame ? -1 : 0);
    const y = base + bob;
    ellipse(b, x, base + 2, 10, 3, 'rgba(0,0,0,.30)');
    // sneakers and little denim shorts
    const step = frame ? 2 : -1;
    rect(b, x - 6 - step, y - 5, 5, 6, '#f2b48b'); rect(b, x + 1 + step, y - 5, 5, 6, '#f2b48b');
    rect(b, x - 8 - step, y - 1, 7, 3, '#1c1c1c'); rect(b, x + 1 + step, y - 1, 7, 3, '#1c1c1c');
    rect(b, x - 7, y - 11, 14, 7, '#0058f8'); rect(b, x - 6, y - 11, 12, 2, '#3cbcfc');
    rect(b, x - 1, y - 9, 2, 5, '#003ca8'); rect(b, x - 7, y - 5, 5, 2, '#a4e4fc'); rect(b, x + 2, y - 5, 5, 2, '#a4e4fc');
    // arms, black T-shirt and the dinosaur graphic
    const armY = celebrate ? y - 23 : y - 17;
    rect(b, x - 10, armY, 4, 10, '#f2b48b'); rect(b, x + 6, armY, 4, 10, '#f2b48b');
    if (celebrate) { rect(b, x - 12, armY - 3, 4, 5, '#f2b48b'); rect(b, x + 8, armY - 3, 4, 5, '#f2b48b'); }
    rect(b, x - 8, y - 21, 16, 12, '#1c1c1c'); rect(b, x - 6, y - 21, 12, 2, '#303030');
    rect(b, x - 8, y - 20, 2, 7, '#303030'); rect(b, x + 6, y - 20, 2, 7, '#000');
    drawDino(b, x, y - 15);
    // face, ears and a cloud of brown curls
    rect(b, x - 7, y - 31, 14, 12, '#f2b48b'); rect(b, x - 9, y - 27, 2, 5, '#f2b48b'); rect(b, x + 7, y - 27, 2, 5, '#f2b48b');
    ellipse(b, x - 5, y - 31, 5, 5, '#6b3c22'); ellipse(b, x + 1, y - 33, 6, 5, '#7d4726'); ellipse(b, x + 6, y - 30, 4, 5, '#503000');
    rect(b, x - 8, y - 29, 3, 5, '#6b3c22'); rect(b, x + 5, y - 29, 3, 5, '#6b3c22');
    rect(b, x - 5, y - 34, 3, 2, '#ac7c00'); rect(b, x + 1, y - 35, 3, 2, '#ac7c00'); rect(b, x + 5, y - 33, 2, 2, '#ac7c00');
    // bright eyes look in the walking direction; no scary or failing expressions
    const look = dir < 0 ? -1 : 1;
    rect(b, x - 4 + look, y - 25, 2, 2, '#1c1c1c'); rect(b, x + 3 + look, y - 25, 2, 2, '#1c1c1c');
    rect(b, x - 4 + look, y - 26, 1, 1, '#fff'); rect(b, x + 3 + look, y - 26, 1, 1, '#fff');
    rect(b, x - 2, y - 20, 5, 1, '#a85442'); rect(b, x - 1, y - 19, 3, 1, '#a85442');
  }
  function drawHomero(b, x, base, now, excited = false) {
    const walk = Math.sin(now / 130) > 0 ? 1 : 0, y = base - (excited ? Math.abs(Math.sin(now / 120)) * 3 : walk);
    ellipse(b, x, base + 2, 9, 2.5, 'rgba(0,0,0,.28)');
    // seal-point tail behind the cream body
    for (let i = 0; i < 8; i++) { const tx = x + 7 + i * 1.3, ty = y - 4 - Math.sin(i / 7 * Math.PI) * 8; ellipse(b, tx, ty, 2.2, 2.2, '#503000'); }
    ellipse(b, x, y - 5, 10, 7, '#e8d0a8'); ellipse(b, x - 3, y - 7, 6, 4, '#fce0a8');
    // dark paws and the little Siamese mask
    for (const dx of [-6, 4]) { ellipse(b, x + dx, y, 3, 3, '#6a4430'); rect(b, x + dx - 1, y + 1, 2, 1, '#fce0a8'); }
    // ears are stepped triangles
    rect(b, x - 9, y - 19, 5, 8, '#503000'); rect(b, x + 4, y - 19, 5, 8, '#503000');
    rect(b, x - 8, y - 18, 3, 5, '#b87368'); rect(b, x + 5, y - 18, 3, 5, '#b87368');
    ellipse(b, x, y - 12, 10, 9, '#e8d0a8'); ellipse(b, x, y - 11, 7, 6, '#6a4430');
    rect(b, x - 5, y - 15, 3, 2, '#3cbcfc'); rect(b, x + 2, y - 15, 3, 2, '#3cbcfc');
    rect(b, x - 4, y - 15, 1, 2, '#1c1c1c'); rect(b, x + 3, y - 15, 1, 2, '#1c1c1c');
    rect(b, x - 5, y - 16, 1, 1, '#fff'); rect(b, x + 2, y - 16, 1, 1, '#fff');
    rect(b, x - 1, y - 10, 3, 2, '#f87898'); rect(b, x - 3, y - 7, 2, 1, '#503000'); rect(b, x + 2, y - 7, 2, 1, '#503000');
    rect(b, x - 12, y - 10, 4, 1, '#fce0a8'); rect(b, x + 8, y - 10, 4, 1, '#fce0a8');
  }
  function drawChest(b, chest, now) {
    const item = L.itemById(chest.itemId), col = colour(item), open = state.delivered.includes(chest.id);
    const x = chest.x * T + 8, y = chest.y * T + 10;
    ellipse(b, x, y + 5, 11, 3, 'rgba(0,0,0,.25)');
    if (open) {
      rect(b, x - 10, y - 4, 20, 12, '#503000'); rect(b, x - 8, y - 3, 16, 9, '#1c1c1c');
      rect(b, x - 10, y - 12, 20, 5, col.dark); rect(b, x - 8, y - 13, 16, 3, col.main);
      rect(b, x - 7, y + 1, 14, 5, '#ac7c00'); rect(b, x - 2, y, 4, 4, col.light);
      if ((now / 180 | 0) % 2 === 0) { rect(b, x - 14, y - 14, 2, 2, col.light); rect(b, x + 13, y - 8, 2, 2, C.white); }
      return;
    }
    rect(b, x - 10, y - 5, 20, 13, '#503000'); rect(b, x - 8, y - 4, 16, 11, '#ac7c00');
    rect(b, x - 10, y - 10, 20, 7, col.dark); rect(b, x - 8, y - 10, 16, 4, col.main); rect(b, x - 6, y - 10, 10, 1, col.light);
    rect(b, x - 2, y - 4, 4, 6, col.light); rect(b, x - 1, y - 3, 2, 3, '#503000');
    rect(b, x - 8, y + 4, 16, 2, '#7d4726');
    // A high-contrast picture plaque is the actual instruction.
    rect(b, x - 6, y - 1, 12, 8, '#fce0a8');
    if (item.kind === 'key') drawKey(b, x - 1, y + 1, item, 0.38);
    else centredText(b, item.label, x, y, 1, col.dark);
  }
  function drawGate(b, now) {
    const open = state.gateOpen ? Math.min(1, (now - gateOpenedAt) / 850) : 0;
    const y = 60 * T;
    for (const x of [4 * T + 2, 7 * T + 2]) {
      rect(b, x, y - 8, 12, 25, '#344846'); rect(b, x + 2, y - 8, 8, 23, '#9aa3a0'); rect(b, x + 2, y - 8, 8, 3, '#d0d8c8');
      rect(b, x - 2, y - 12, 16, 4, '#586967'); rect(b, x, y - 13, 12, 2, '#b8c5b8');
    }
    const leftX = 5 * T - Math.round(open * 17), rightX = 6 * T + Math.round(open * 17);
    for (const [x, flip] of [[leftX, false], [rightX, true]]) {
      rect(b, x, y - 3, 16, 19, '#503000'); rect(b, x + 2, y - 2, 12, 17, '#ac7c00');
      for (let i = 3; i < 15; i += 5) rect(b, x + i, y - 1, 2, 15, '#d9ae67');
      rect(b, x + 1, y + 3, 14, 2, '#586967'); rect(b, x + 1, y + 11, 14, 2, '#586967');
      rect(b, flip ? x + 3 : x + 11, y + 6, 2, 3, '#f8b800');
    }
    if (!state.gateOpen) {
      rect(b, 5 * T + 11, y + 3, 10, 9, '#1c1c1c'); rect(b, 5 * T + 13, y + 5, 6, 6, '#f8b800'); rect(b, 5 * T + 15, y + 1, 2, 5, '#f8b800');
      centredText(b, `${state.delivered.length}/6`, 6 * T + 8, y - 23, 1, C.white);
    } else if (open >= 1) {
      centredText(b, Pixel.ICON.down, 6 * T + 8, y - 23 + ((now / 220 | 0) % 2) * 2, 2, C.cream);
    }
  }
  function drawParent(b, x, base, shirt, wave) {
    ellipse(b, x, base + 2, 8, 2, 'rgba(0,0,0,.25)'); rect(b, x - 5, base - 12, 10, 13, shirt);
    rect(b, x - 6, base - 22, 12, 11, '#f2b48b'); ellipse(b, x, base - 23, 7, 5, '#503000');
    rect(b, x - 3, base - 18, 2, 2, '#1c1c1c'); rect(b, x + 2, base - 18, 2, 2, '#1c1c1c');
    rect(b, x - 7, base - 10, 3, 9, '#f2b48b'); rect(b, x + 4, base - 10 - wave, 3, 9, '#f2b48b');
    rect(b, x - 5, base + 1, 4, 3, '#1c1c1c'); rect(b, x + 1, base + 1, 4, 3, '#1c1c1c');
  }
  function drawCar(b, now) {
    const x = world.car.x * T, y = world.car.y * T;
    ellipse(b, x + 32, y + 29, 34, 5, 'rgba(0,0,0,.3)');
    drawParent(b, x - 15, y + 24, '#f878f8', Math.sin(now / 250) > 0 ? 3 : 0);
    drawParent(b, x + 80, y + 24, '#3cbcfc', Math.sin(now / 250 + 2) > 0 ? 3 : 0);
    rect(b, x + 5, y + 8, 54, 20, '#503000'); rect(b, x + 8, y + 5, 48, 22, '#f83800');
    rect(b, x + 14, y, 36, 12, '#a81000'); rect(b, x + 17, y + 2, 30, 9, '#3cbcfc');
    rect(b, x + 31, y + 2, 3, 9, '#fce0a8'); rect(b, x + 19, y + 3, 9, 2, '#a4e4fc');
    rect(b, x + 9, y + 9, 46, 3, '#fca044'); rect(b, x + 11, y + 22, 42, 3, '#a81000');
    rect(b, x + 3, y + 13, 6, 7, '#f8b800'); rect(b, x + 55, y + 13, 6, 7, '#f8b800');
    for (const wx of [x + 13, x + 47]) { ellipse(b, wx, y + 27, 7, 5, '#1c1c1c'); ellipse(b, wx, y + 27, 3, 2, '#7c7c7c'); }
    if (state.gateOpen && (now / 240 | 0) % 2 === 0) { rect(b, x + 28, y - 8, 3, 3, '#fce0a8'); rect(b, x + 36, y - 12, 2, 2, '#fff'); }
  }

  // ---------- camera, state feedback and persistence ----------
  const px = Pixel.screen(cv, 180, p => { view = { w: p.w, h: p.h, P: p.P }; });
  const g = px.g;
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function playerPixels(now) {
    const f = moving ? clamp((now - moveAt) / STEP_MS, 0, 1) : 1;
    return { x: (from.x + (to.x - from.x) * f + 0.5) * T, y: (from.y + (to.y - from.y) * f + 1) * T - 1 };
  }
  function saveGame() { try { localStorage.setItem(SAVE_KEY, L.serialize(state)); } catch (_) { /* private browsing can decline storage */ } }
  function notify(text, now = performance.now(), ms = 2200) {
    $('toast').textContent = text; $('toast').hidden = false; toastUntil = now + ms; $('live').textContent = text;
  }
  function burstAt(x, y, colors, n = 18) { particles.burst(x, y, colors, n, 45, 35); }
  function screenPoint(x, y) {
    const r = cv.getBoundingClientRect();
    return { x: r.left + (x - camera.x) / view.w * r.width, y: r.top + (y - camera.y) / view.h * r.height };
  }
  function updateUI() {
    $('count').textContent = `${state.delivered.length}/6`;
    for (const item of world.items) {
      const slot = $(`slot-${item.id}`), held = state.inventory.includes(item.id), done = state.delivered.includes(L.chestForItem(item.id).id);
      slot.className = `slot ${item.color}${held ? ' held' : ''}${done ? ' done' : ''}`;
      slot.setAttribute('aria-label', `${item.kind} ${item.label || item.color}${done ? ' delivered' : held ? ' carried' : ''}`);
    }
    $('guide').disabled = state.finished;
  }
  function iconMarkup(item) { return item.kind === 'key' ? '<span class="keyShape minikey" aria-hidden="true"></span>' : item.label; }
  for (const item of world.items) {
    const slot = document.createElement('button'); slot.id = `slot-${item.id}`; slot.className = `slot ${item.color}`; slot.dataset.kind = item.kind;
    slot.innerHTML = iconMarkup(item); slot.addEventListener('click', () => {
      const target = state.inventory.includes(item.id) ? { type: 'chest', id: L.chestForItem(item.id).id } : { type: 'item', id: item.id };
      goTo(target);
    });
    $('satchel').appendChild(slot);
  }
  function applyLanguage(next) {
    lang = translations[next] ? next : 'en'; t = translations[lang]; localStorage.setItem(LANG_KEY, lang); scene = null;
    document.documentElement.lang = lang; document.title = t.title;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
    $('lang').textContent = lang === 'en' ? 'ES' : 'EN'; $('lang').setAttribute('aria-label', t.lang);
    $('mute').setAttribute('aria-label', Juice.muted ? t.soundOff : t.soundOn); $('restart').setAttribute('aria-label', t.restart);
    $('toast').hidden = true; toastUntil = 0;
  }
  function finishGame(now) {
    const result = L.finish(state); if (!result.ok) { if (result.reason === 'gate-closed') notify(t.wrong, now); return; }
    queue = []; activeTarget = null; moving = false; saveGame(); updateUI();
    $('finish').hidden = false; finishedShown = true; drawFinishArt();
    Juice.sfx('win'); Juice.haptic('success');
    const p = screenPoint(playerPixels(now).x, playerPixels(now).y - 20);
    Juice.burst(p.x, p.y, { color: ['#f8b800', '#fce0a8', '#58d854', '#3cbcfc', '#f878f8'], count: 42, speed: 240 });
  }
  function pickup(item, now) {
    const result = L.collect(state, item.id); if (!result.ok) return;
    const x = (item.x + 0.5) * T, y = (item.y + 0.5) * T;
    burstAt(x, y, [colour(item).main, colour(item).light, C.white], 20);
    const p = screenPoint(x, y); Juice.burst(p.x, p.y, { color: [colour(item).main, colour(item).light], count: 12, speed: 130, size: 3 });
    Juice.sfx('pop', { pitch: item.kind === 'key' ? 1.35 : 1.1 }); Juice.haptic('light');
    catExcitedUntil = now + 1400; notify(t.got, now, 1100); updateUI(); saveGame();
  }
  function deliver(chest, now) {
    const result = L.deliver(state, chest.id);
    if (!result.ok) {
      if (result.reason === 'missing') { notify(t.wrong, now); hintUntil = now + 3500; catExcitedUntil = now + 2500; Juice.sfx('meow', { volume: 0.55 }); }
      return;
    }
    const item = result.item, x = (chest.x + 0.5) * T, y = (chest.y + 0.5) * T;
    burstAt(x, y, [colour(item).main, colour(item).light, C.cream, C.white], 28);
    const p = screenPoint(x, y); Juice.burst(p.x, p.y, { color: [colour(item).main, '#fce0a8', '#fff'], count: 22, speed: 190, size: 4 });
    Juice.sfx('coin'); Juice.haptic('success'); catExcitedUntil = now + 2000;
    if (result.gateOpened) { gateOpenedAt = now; notify(t.gate, now, 3600); Juice.sfx('win'); }
    else notify(t.delivered, now, 1400);
    updateUI(); saveGame();
  }
  function handleArrival(now) {
    // Walking over a find is enough to pick it up; walking beside a matching chest delivers it automatically.
    for (const item of world.items) if (state.player.x === item.x && state.player.y === item.y && !state.collected.includes(item.id)) pickup(item, now);
    for (const chest of world.chests) if (!state.delivered.includes(chest.id) && L.nearChest(state.player.x, state.player.y, chest) && state.inventory.includes(chest.itemId)) deliver(chest, now);
    if (activeTarget) {
      if (activeTarget.type === 'item' && state.collected.includes(activeTarget.id)) activeTarget = null;
      else if (activeTarget.type === 'chest') {
        const chest = L.chestById(activeTarget.id);
        if (state.delivered.includes(activeTarget.id)) activeTarget = null;
        else if (chest && L.nearChest(state.player.x, state.player.y, chest)) { deliver(chest, now); activeTarget = null; }
      } else if (activeTarget.type === 'car' && L.nearCar(state.player.x, state.player.y, world.car)) { activeTarget = null; finishGame(now); }
    }
    saveGame(); updateUI();
  }
  function startNext(now) {
    if (state.finished || moving) return;
    if (!queue.length) { handleArrival(now); return; }
    from = { ...state.player }; to = queue.shift(); moveAt = now; moving = true;
    if (to.x !== from.x) facing = to.x > from.x ? 1 : -1;
    Juice.sfx('tap', { pitch: queue.length % 2 ? 1.05 : 1.2, volume: 0.09 });
  }
  function cancelWalk(now) {
    if (!moving) return;
    state.player = { ...to }; from = { ...to }; moving = false; queue = []; handleArrival(now);
  }
  function goTo(target) {
    const now = performance.now(); lastInput = now; if (state.finished) return;
    cancelWalk(now);
    const route = L.interactionPath(world, state, target);
    if (route === null) {
      if (target.type === 'car' && !state.gateOpen) notify(t.wrong, now);
      else notify(t.follow, now, 1300);
      Juice.sfx('meow', { volume: 0.35 }); return;
    }
    activeTarget = target; queue = route.slice(); catExcitedUntil = now + 1700;
    Juice.sfx('tap', { volume: 0.25 }); Juice.haptic('light');
    if (!queue.length) handleArrival(now); else startNext(now);
  }
  function guide() {
    if (state.finished) return;
    const goal = L.nextGoal(state); hintUntil = performance.now() + 4000; catExcitedUntil = performance.now() + 2200;
    notify(t.follow, performance.now(), 1400); Juice.sfx('meow', { volume: 0.5 }); goTo(goal);
  }
  function resetGame() {
    state = L.createState(); from = { ...state.player }; to = { ...state.player }; queue = []; activeTarget = null; moving = false;
    camera = { x: 0, y: 0 }; cat = { x: (state.player.x + 1.7) * T, y: (state.player.y + 1) * T }; gateOpenedAt = 0; finishedShown = false;
    $('finish').hidden = true; saveGame(); updateUI(); notify(t.walk, performance.now(), 3200); Juice.sfx('whoosh');
  }

  // ---------- input: direct taps, big forgiving object targets, or Homero's guide ----------
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (state.finished) return;
    const r = cv.getBoundingClientRect(), now = performance.now(); lastInput = now;
    const wx = (e.clientX - r.left) / r.width * view.w + camera.x, wy = (e.clientY - r.top) / r.height * view.h + camera.y;
    const tx = wx / T, ty = wy / T, target = L.hitTest(world, state, tx, ty);
    if (target) { goTo(target); return; }
    cancelWalk(now);
    const x = Math.floor(tx), y = Math.floor(ty);
    if (!L.walkable(world, state, x, y)) { notify(t.walk, now, 1200); Juice.sfx('tap', { volume: 0.2 }); return; }
    const route = L.path(world, state, state.player, (a, b) => a === x && b === y);
    if (route === null) { notify(t.walk, now, 1200); return; }
    activeTarget = null; queue = route.slice(); catExcitedUntil = now + 500;
    Juice.sfx('tap', { volume: 0.2 }); if (!queue.length) handleArrival(now); else startNext(now);
  });
  $('guide').addEventListener('click', guide);
  $('again').addEventListener('click', resetGame);
  $('restart').addEventListener('click', resetGame);
  $('lang').addEventListener('click', () => { applyLanguage(lang === 'en' ? 'es' : 'en'); Juice.sfx('tap'); });
  function syncMute() { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; $('mute').setAttribute('aria-label', Juice.muted ? t.soundOff : t.soundOn); }
  $('mute').addEventListener('click', () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); });
  addEventListener('pagehide', saveGame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });

  // ---------- draw frame ----------
  function goalPixels() {
    const goal = L.nextGoal(state), object = L.goalObject(world, goal);
    if (!object) return null;
    if (goal.type === 'car') return { x: (object.x + object.w / 2) * T, y: (object.y + object.h / 2) * T };
    return { x: (object.x + 0.5) * T, y: (object.y + 0.5) * T };
  }
  function drawTargetMarker(b, now) {
    if (state.finished) return;
    const goal = goalPixels(); if (!goal) return;
    const pulse = (now / 220 | 0) % 2, x = Math.round(goal.x), y = Math.round(goal.y - 22 - pulse * 2);
    // Four corners and a bouncing arrow identify the next match without words.
    rect(b, x - 12, goal.y - 13, 5, 1, C.cream); rect(b, x - 12, goal.y - 13, 1, 5, C.cream);
    rect(b, x + 8, goal.y - 13, 5, 1, C.cream); rect(b, x + 12, goal.y - 13, 1, 5, C.cream);
    Pixel.text(b, Pixel.ICON.down, x - 3, y - 9, 1, C.white);
  }
  function drawCatBubble(b, now) {
    if (now - lastInput > 6500 && now > hintUntil && now > catExcitedUntil) return;
    const goal = L.nextGoal(state), object = L.goalObject(world, goal); if (!object) return;
    const x = Math.round(cat.x + 13), y = Math.round(cat.y - 33);
    rect(b, x - 12, y - 10, 25, 20, '#503000'); rect(b, x - 11, y - 9, 23, 18, '#fff0c0');
    rect(b, x - 5, y + 8, 4, 4, '#fff0c0');
    if (goal.type === 'car') { Pixel.text(b, Pixel.ICON.home, x - 4, y - 4, 1, '#503000'); }
    else drawIcon(b, goal.type === 'item' ? L.itemById(goal.id) : L.itemById(L.chestById(goal.id).itemId), x, y, 0.65, false);
  }
  function drawPawTrail(b, now) {
    if (!queue.length || state.finished) return;
    const trail = [to, ...queue];
    for (let i = 0; i < Math.min(trail.length, 18); i += 3) {
      const step = trail[i]; paw(b, (step.x + 0.5) * T, (step.y + 0.65) * T, i % 2 ? '#fce0a8' : '#fff0c0');
    }
  }
  function updateCamera(now, dt) {
    const p = playerPixels(now), maxY = Math.max(0, world.rows * T - view.h);
    const desired = clamp(p.y - view.h * 0.52, 0, maxY);
    camera.y += (desired - camera.y) * Math.min(1, dt * 7);
    camera.x = clamp((world.cols * T - view.w) / 2, 0, Math.max(0, world.cols * T - view.w));
    const goal = goalPixels();
    if (goal) {
      const dx = goal.x - p.x, dy = goal.y - p.y, d = Math.hypot(dx, dy) || 1;
      const ahead = now < catExcitedUntil ? Math.min(42, d * 0.3) : 18;
      const tx = p.x + dx / d * ahead + 10, ty = p.y + dy / d * ahead + 7;
      cat.x += (tx - cat.x) * Math.min(1, dt * 4.5); cat.y += (ty - cat.y) * Math.min(1, dt * 4.5);
    }
  }
  function drawFinishArt() {
    const b = $('finishArt').getContext('2d'); b.imageSmoothingEnabled = false; b.clearRect(0, 0, 80, 50);
    rect(b, 0, 0, 80, 50, '#3e9e4d'); rect(b, 0, 38, 80, 12, '#c69758');
    for (const [x, y, col] of [[9, 8, '#f8b800'], [67, 12, '#3cbcfc'], [20, 25, '#f878f8'], [58, 29, '#fce0a8']]) { rect(b, x, y, 3, 3, col); rect(b, x + 1, y - 2, 1, 7, col); }
    drawKid(b, 35, 43, 1, 0, true); drawHomero(b, 59, 44, performance.now(), true);
    Pixel.text(b, Pixel.ICON.heart, 39, 3, 2, '#f878f8');
  }
  function draw(now) {
    if (!scene) scene = bakeWorld();
    g.fillStyle = '#102b26'; g.fillRect(0, 0, view.w, view.h);
    g.save(); g.translate(-Math.round(camera.x), -Math.round(camera.y));
    g.drawImage(scene, 0, 0);
    drawPawTrail(g, now);
    for (const chest of world.chests) drawChest(g, chest, now);
    for (const item of world.items) if (!state.collected.includes(item.id)) {
      const bob = Math.round(Math.sin(now / 240 + item.y) * 2), x = (item.x + 0.5) * T, y = (item.y + 0.5) * T + bob;
      ellipse(g, x, item.y * T + 14, 9, 3, 'rgba(0,0,0,.22)');
      if ((now / 200 | 0) % 2 === 0) { rect(g, x - 12, y - 10, 2, 2, C.white); rect(g, x + 10, y - 3, 2, 2, colour(item).light); }
      drawIcon(g, item, x, y, 1, true);
    }
    drawGate(g, now); drawCar(g, now);
    const p = playerPixels(now), walkFrame = moving ? (now / 110 | 0) % 2 : 0;
    // Homero is always visible near Salvador and turns toward the next picture match.
    drawHomero(g, Math.round(cat.x), Math.round(cat.y), now, now < catExcitedUntil);
    drawKid(g, Math.round(p.x), Math.round(p.y), facing, walkFrame, state.finished);
    drawTargetMarker(g, now); drawCatBubble(g, now);
    particles.draw(g); g.restore();
    // A small edge arrow keeps the next goal discoverable even when it is above/below the camera.
    const goal = goalPixels();
    if (goal && !state.finished) {
      const sx = goal.x - camera.x, sy = goal.y - camera.y;
      if (sy < 8 || sy > view.h - 8) {
        const ex = clamp(sx, 12, view.w - 12), ey = sy < 8 ? 9 : view.h - 10;
        Pixel.text(g, sy < 8 ? Pixel.ICON.up : Pixel.ICON.down, Math.round(ex - 3), Math.round(ey - 4), 1, C.cream);
      }
    }
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    if (moving && now - moveAt >= STEP_MS) {
      state.player = { ...to }; from = { ...to }; moving = false; handleArrival(now);
      if (!state.finished && queue.length) startNext(now);
    }
    updateCamera(now, dt); particles.step(dt);
    if (toastUntil && now > toastUntil) { $('toast').hidden = true; toastUntil = 0; }
    draw(now); requestAnimationFrame(frame);
  }

  // Read-only diagnostics make the real-tap playthrough deterministic without cheating the rules.
  window.__salvador = () => ({
    state: { ...JSON.parse(L.serialize(state)), inventory: [...state.inventory], gateOpen: state.gateOpen }, goal: L.nextGoal(state), moving, queued: queue.length, camera: { ...camera }, view: { ...view },
    targetPoint(target) {
      const object = L.goalObject(world, target); if (!object) return null;
      const x = target.type === 'car' ? (object.x + object.w / 2) * T : (object.x + 0.5) * T;
      const y = target.type === 'car' ? (object.y + object.h / 2) * T : (object.y + 0.5) * T;
      return screenPoint(x, y);
    },
  });
  applyLanguage(lang); syncMute(); updateUI();
  if (state.finished) { $('finish').hidden = false; finishedShown = true; drawFinishArt(); }
  else notify(t.walk, performance.now(), 3500);
  if (window.Cartridge) { if (window.Cartridge.ready) window.Cartridge.ready(); if (window.Cartridge.orientation) window.Cartridge.orientation('portrait'); }
  requestAnimationFrame(frame);
})();
