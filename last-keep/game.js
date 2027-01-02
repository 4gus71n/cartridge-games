// Last Keep renderer + input + juice. The keep sits at the bottom inside an oval railway; zombies walk down to the wall,
// dragons fly over it. The guns ride a train around the keep and auto-fire; hold/drag to focus fire, the arrow button
// reverses the train. Rules and numbers: logic.js.
(() => {
  const T = {
    en: { title: 'Last Keep', wave: 'Wave', coins: 'Gold', oil: 'Oil', build: 'Build', back: 'Back', next: 'Next wave',
      play: 'Defend', again: 'Again', fallen: 'The keep has fallen',
      howto: 'Zombies and dragons march on your keep. Your gun train circles it: hold to aim, tap the arrow to reverse. Spend gold between waves.',
      held: 'Wave %d held!', shop: 'Build', gold: 'Gold: %d', lv: 'LV %d', max: 'MAX', full: 'FULL',
      best: 'Best: wave %d · %d pts', overText: 'Wave %d · %d pts · %d kills', newBest: 'New best!',
      tipAim: 'Hold to aim', tipTrain: 'Arrow: reverse the train', tipWave: 'Wave %d', boss: 'Dragon lord!', waveBanner: 'Wave %d', wallDown: 'Wall down!',
      items: { rate: 'Fire rate', dmg: 'Damage', range: 'Range', tower: 'New wagon', pierce: 'Piercing', flak: 'Flak',
        oil: 'Oil barrel', wall: 'Thick wall', repair: 'Fix wall', mend: 'Mend keep' },
      desc: { rate: 'Guns shoot faster', dmg: 'More damage per shot', range: 'Guns reach farther', tower: 'Add a gun wagon to the train',
        pierce: 'Shots pierce +1 enemy', flak: 'More damage vs dragons', oil: 'Burn the wall line 4 s', wall: 'Wall gets more HP',
        repair: 'Restore the wall', mend: 'Heal the keep' } },
    es: { title: 'La Última Torre', wave: 'Oleada', coins: 'Oro', oil: 'Aceite', build: 'Mejorar', back: 'Volver', next: 'Siguiente',
      play: 'Defender', again: 'Otra vez', fallen: 'La torre ha caído',
      howto: 'Zombis y dragones marchan hacia tu torre. Tu tren armado la rodea: mantén para apuntar, toca la flecha para invertir. Gasta oro entre oleadas.',
      held: '¡Oleada %d resistida!', shop: 'Mejorar', gold: 'Oro: %d', lv: 'NV %d', max: 'MÁX', full: 'LLENO',
      best: 'Récord: oleada %d · %d pts', overText: 'Oleada %d · %d pts · %d bajas', newBest: '¡Nuevo récord!',
      tipAim: 'Mantén para apuntar', tipTrain: 'Flecha: invierte el tren', tipWave: 'Oleada %d', boss: '¡Señor dragón!', waveBanner: 'Oleada %d', wallDown: '¡Cayó el muro!',
      items: { rate: 'Cadencia', dmg: 'Daño', range: 'Alcance', tower: 'Nuevo vagón', pierce: 'Perforante', flak: 'Antiaéreo',
        oil: 'Barril', wall: 'Muralla', repair: 'Reparar', mend: 'Restaurar' },
      desc: { rate: 'Disparan más rápido', dmg: 'Más daño por disparo', range: 'Llegan más lejos', tower: 'Suma un vagón con arma',
        pierce: 'Las balas atraviesan +1', flak: 'Más daño a dragones', oil: 'Quema el muro 4 s', wall: 'Más vida al muro',
        repair: 'Repara el muro', mend: 'Cura la torre' } },
  };
  const qs = new URLSearchParams(location.search);
  const lang = qs.get('lang') || (navigator.language || 'en').slice(0, 2);
  const t = T[lang] || T.en;
  const fmt = (str, ...a) => a.reduce((r, v) => r.replace('%d', v), str);
  document.documentElement.lang = T[lang] ? lang : 'en';
  document.title = t.title;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id), C = Pixel.C, R = Pixel.RAMPS;
  const KEY = 'last-keep.best', SPEED = Math.max(1, +qs.get('speed') || 1);
  const cv = $('c'), fx = Pixel.particles();
  let best = { wave: 0, score: 0 };
  try { best = { ...best, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* fresh */ }

  let px, s, bg, decal, mode = 'menu';
  const tracers = [], flashes = [], casings = [], floats = [];
  let banner = null, aimUntil = 0, pointer = null, lastGun = 0, lastCoin = 0, lastHurt = 0, hpShown = 100;

  // ---------- sprites (string art, DESIGN.md) ----------
  const ZOMBIE = [
    ['..GGG..', '.GRGRG.', '.GGGGG.', '..ggg..', 'GbbbbbG', 'GbBbbbG', '.bbbbb.', '.nn.nn.', '.kk..n.', '.....k.'],
    ['..GGG..', '.GRGRG.', '.GGGGG.', '..ggg..', 'GbbbbbG', 'GbbbBbG', '.bbbbb.', '.nn.nn.', '.n..kk.', '.k.....'],
  ];
  const SKEL = [
    ['..WWW..', '.WkWkW.', '..WWW..', '...S...', 'W.SSS.W', '.WSSSW.', '...S...', '..S.S..', '.W...S.'],
    ['..WWW..', '.WkWkW.', '..WWW..', '...S...', 'W.SSS.W', '.WSSSW.', '...S...', '..S.S..', '.S...W.'],
  ];
  const BRUTE = [
    ['...PPPPP...', '..PPRPRPP..', '..PPwwwPP..', '...ppppp...', 'PPMMMMMMMPP', 'PPMMYMMMMPP', 'PP.MMMMM.PP', 'pp.MMMMM.pp',
      '...nn.nn...', '...nn.nn...', '..kkk..nn..', '.......kkk.'],
    ['...PPPPP...', '..PPRPRPP..', '..PPwwwPP..', '...ppppp...', 'PPMMMMMMMPP', 'PPMMMMYMMPP', 'PP.MMMMM.PP', 'pp.MMMMM.pp',
      '...nn.nn...', '...nn.nn...', '..nn..kkk..', '.kkk.......'],
  ];
  const DRAGON = [
    ['.......t.......', '.......r.......', 'd......r......d', 'dd....rrr....dd', 'ddd..rrrrr..ddd', 'dddddrrlrrddddd',
      '.dddrrrlrrrddd.', '..d..rrlrr..d..', '......rrr......', '.....yrrry.....', '......ooo......'],
    ['.......t.......', '.......r.......', '.......r.......', '......rrr......', '.....rrrrr.....', '..ddrrrlrrrdd..',
      '.ddddrrlrrdddd.', 'dddddrrlrrddddd', 'dd...yrrry...dd', 'd.....rrr.....d', '......ooo......'],
  ];
  const SKIN = {
    zombie: { G: C.lime, g: C.green, R: C.red, b: C.tan, B: C.brown, n: C.navy, k: C.ink },
    runner: { W: C.white, S: C.silver, k: C.ink },
    brute: { P: C.lilac, p: C.purple, R: C.gold, w: C.white, M: C.maroon, Y: C.gold, n: C.brown, k: C.ink },
    dragon: { t: C.maroon, r: C.red, l: C.peach, d: C.maroon, y: C.gold, o: C.orange },
    boss: { t: '#200058', r: C.purple, l: C.lilac, d: '#a8006c', y: C.gold, o: C.pink },
  };
  const ART = { zombie: ZOMBIE, runner: SKEL, brute: BRUTE, dragon: DRAGON, boss: DRAGON };
  const GORE = { zombie: [C.lime, C.green, C.forest], runner: [C.white, C.silver], brute: [C.lilac, C.purple, C.maroon],
    dragon: [C.red, C.orange, C.gold], boss: [C.pink, C.purple, C.gold, C.white] };
  const WHITE = Object.fromEntries('GgRbBnkWSPpwMYtrldyo'.split('').map(k => [k, C.white]));

  function sprite(g, rows, x, y, colors, k = 1, flip = false) {
    const w = rows[0].length, h = rows.length, ox = Math.round(x - (w * k) / 2), oy = Math.round(y - (h * k) / 2);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const c = rows[j][flip ? w - 1 - i : i];
      if (c !== '.') { g.fillStyle = colors[c]; g.fillRect(ox + i * k, oy + j * k, k, k); }
    }
  }
  const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  function line(g, x0, y0, x1, y1, c) { // Bresenham, integer pixels
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy; g.fillStyle = c;
    for (let n = 0; n < 400; n++) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---------- baked background: night meadow, treeline, graves, dirt road to the gate ----------
  function bake(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const b = c.getContext('2d'), k = Logic.track(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = hash(x >> 3, y >> 3) * 0.5 + hash(x >> 1, y >> 1) * 0.3 + Pixel.dither(x, y) * 0.35;
      const road = Math.abs(x - W / 2 + Math.sin(y / 23) * 5) < 6 + Math.sin(y / 9);
      let col = n > 0.62 ? '#004800' : n > 0.12 ? '#003800' : '#002800';
      if (hash(x, y) > 0.985) col = C.green; // tufts
      if (road) col = n > 0.55 ? '#5c3c10' : n > 0.15 ? '#3c2808' : '#2c1800';
      b.fillStyle = col; b.fillRect(x, y, 1, 1);
    }
    for (let i = 0; i < 14; i++) { // graves
      const gx = 6 + Math.floor(hash(i, 3) * (W - 12)), gy = 18 + Math.floor(hash(i, 5) * (H * 0.5));
      if (Math.abs(gx - W / 2) < 11 || gy > k.cy - k.b - 26) continue;
      rect(b, gx - 2, gy + 4, 6, 1, '#001c00');
      if (i % 3) { rect(b, gx - 1, gy - 1, 4, 5, C.gray); rect(b, gx - 1, gy - 1, 4, 1, C.silver); rect(b, gx, gy + 1, 2, 1, C.ink); }
      else { rect(b, gx, gy - 2, 1, 6, C.silver); rect(b, gx - 1, gy, 3, 1, C.silver); }
    }
    // oval railway: gravel bed, sleepers, two rails
    const ov = (th, d) => [k.cx + (k.a + d) * Math.cos(th), k.cy + (k.b + d) * Math.sin(th)];
    for (let th = 0; th < 6.2832; th += 0.01) for (let d = -4; d <= 4; d++) { const [x, y] = ov(th, d); rect(b, x, y, 1, 1, Pixel.dither(x | 0, y | 0) > 0 ? '#383838' : '#2c2c2c'); }
    for (let th = 0; th < 6.2832; th += 0.11) for (let d = -3; d <= 3; d++) { const [x, y] = ov(th, d); rect(b, x, y, 1, 1, C.brown); }
    for (let th = 0; th < 6.2832; th += 0.008) for (const d of [-2, 2]) { const [x, y] = ov(th, d); rect(b, x, y, 1, 1, d < 0 ? C.silver : C.gray); }
    for (let x = 0; x < W; x++) { // dark forest edge at the top
      const h = 8 + Math.floor(hash(x >> 1, 9) * 4) + ((x % 7 === 3) ? 4 : 0);
      for (let y = 0; y < h; y++) { b.fillStyle = y < h - 3 ? '#000' : (Pixel.dither(x, y) > 0 ? '#001c00' : '#000'); b.fillRect(x, y, 1, 1); }
    }
    return c;
  }

  // ---------- wall and keep ----------
  function drawWall(g) {
    const { wallY } = Logic.layout(s), frac = s.wall / Logic.stats(s).wallMax;
    for (let seg = 0; seg * 8 < s.W; seg++) {
      const x = seg * 8, broken = s.wall <= 0 || hash(seg, 77) > frac + 0.08;
      if (broken) { // rubble
        for (let i = 0; i < 8; i++) rect(g, x + i, wallY + 4 + (hash(x + i, 1) * 3 | 0), 1, 3, hash(x + i, 2) > 0.5 ? C.gray : '#383838');
        continue;
      }
      rect(g, x, wallY, 8, 8, C.ink);
      rect(g, x, wallY + 1, 8, 6, C.gray);
      rect(g, x, wallY + 1, 8, 1, C.silver);
      for (let r = 0; r < 2; r++) { rect(g, x, wallY + 3 + r * 3, 8, 1, '#383838'); rect(g, x + (r ? 2 : 6), wallY + 1 + r * 3, 1, 2, '#383838'); }
      rect(g, x + 1, wallY - 2, 3, 3, C.gray); rect(g, x + 1, wallY - 2, 3, 1, C.silver); // merlon
      if (frac < 0.5 && hash(seg, 9) < 0.6) rect(g, x + 3, wallY + 2, 1, 3, C.ink); // cracks
    }
    rect(g, 0, wallY + 8, s.W, 1, '#001c00');
  }

  // The keep: a compact stone block inside the railway, two corner towers, a gate, banners.
  function drawKeep(g, now) {
    const { keepY, track: k } = Logic.layout(s), x0 = Math.round(k.cx - 20), x1 = Math.round(k.cx + 20), y1 = Math.round(k.cy + 11);
    rect(g, x0 - 1, keepY - 1, x1 - x0 + 2, y1 - keepY + 2, C.ink);
    for (let y = keepY; y < y1; y++) for (let x = x0; x < x1; x++) { // brick body
      const row = ((y - keepY) / 4) | 0, mortar = (y - keepY) % 4 === 3 || (x + row * 3) % 8 === 0;
      g.fillStyle = mortar ? '#383838' : Pixel.dither(x, y) > 0.35 ? C.silver : C.gray;
      g.fillRect(x, y, 1, 1);
    }
    rect(g, x0, keepY, x1 - x0, 1, C.white);
    for (let x = x0; x < x1 - 2; x += 6) { rect(g, x, keepY - 3, 4, 3, C.gray); rect(g, x, keepY - 3, 4, 1, C.white); }
    for (const tx of [x0 + 3, x1 - 4]) { // corner towers with flags
      rect(g, tx - 4, keepY - 7, 9, 10, C.ink); rect(g, tx - 3, keepY - 6, 7, 8, C.silver); rect(g, tx - 3, keepY - 6, 7, 1, C.white);
      rect(g, tx, keepY - 3, 1, 3, C.ink);
      const wave = ((now / 200) | 0) % 2;
      rect(g, tx, keepY - 10, 1, 4, C.ink); rect(g, tx + 1, keepY - 10, 3, 2, C.red); rect(g, tx + 1, keepY - 8, 2 + wave, 1, C.maroon);
    }
    const gx = Math.round(k.cx); // gate
    rect(g, gx - 5, y1 - 10, 10, 10, C.ink); rect(g, gx - 4, y1 - 9, 8, 9, C.brown);
    for (let i = -3; i <= 3; i += 2) rect(g, gx + i, y1 - 9, 1, 9, '#2c1800');
    for (const bx of [gx - 12, gx + 12]) { rect(g, bx - 2, keepY + 4, 5, 8, C.maroon); rect(g, bx - 1, keepY + 4, 3, 7, C.red); rect(g, bx, keepY + 6, 1, 2, C.gold); }
    const f = s.hp / s.hpMax; // damage: cracks, then fires on the battlements
    if (f < 0.7) for (let i = 0; i < 4; i++) { const cx = x0 + 4 + hash(i, 4) * 32; line(g, cx, keepY + 2, cx + 2, keepY + 8, C.ink); }
    if (f < 0.4) for (let i = 0; i < 3; i++) {
      const x = Math.round(x0 + 4 + hash(i, 8) * 30), fl = (now / 90 + i) % 3 | 0;
      rect(g, x, keepY - 2 - fl, 2, 2 + fl, C.orange); rect(g, x, keepY - 1, 2, 1, C.gold);
      if (Math.random() < 0.03) fx.burst(x, keepY - 4, ['#383838', C.gray], 1, 6, -20);
    }
  }

  // The train: locomotive + one flatbed per gun, coupled along the oval. Drawn far-to-near so front cars overlap.
  function drawTrain(g, now) {
    const cars = [{ th: s.train.th, loco: true }, ...s.guns.map((_, i) => ({ th: Logic.wagonAngle(s, i), i }))]
      .map(c => ({ ...c, ...Logic.onTrack(s, c.th) }));
    for (let j = 1; j < cars.length; j++) line(g, cars[j - 1].x, cars[j - 1].y, cars[j].x, cars[j].y, C.ink); // couplings
    for (const c of [...cars].sort((a, b) => a.y - b.y)) {
      const x = Math.round(c.x), y = Math.round(c.y);
      rect(g, x - 4, y + 4, 9, 1, 'rgba(0,0,0,0.45)');
      if (c.loco) {
        rect(g, x - 4, y - 4, 9, 8, C.ink); rect(g, x - 3, y - 3, 7, 6, C.red); rect(g, x - 3, y - 3, 7, 1, C.peach);
        rect(g, x - 2, y - 2, 3, 3, '#580000'); rect(g, x - 1, y - 1, 1, 1, C.gold); // cab window glow
        rect(g, x + 2, y - 6, 2, 3, C.ink); rect(g, x + 2, y - 6, 2, 1, C.gray); // chimney
        rect(g, x - 4, y + 3, 2, 1, C.gold); rect(g, x + 3, y + 3, 2, 1, C.gold); // lamps
      } else {
        rect(g, x - 4, y - 3, 9, 7, C.ink); rect(g, x - 3, y - 2, 7, 5, C.brown); rect(g, x - 3, y - 2, 7, 1, C.tan);
        rect(g, x - 3, y + 2, 1, 1, C.gray); rect(g, x + 3, y + 2, 1, 1, C.gray); // wheels
        drawGun(g, c.i, now);
      }
    }
  }

  // Machine gun on a swivel: dark base + barrel pointing where it last fired.
  function drawGun(g, i, now) {
    const p = Logic.gunPos(s, i), a = s.guns[i].ang, kick = now - (s.guns[i].shotAt || 0) < 50 ? 1 : 0;
    const bx = p.x + Math.cos(a) * (7 - kick), by = p.y + Math.sin(a) * (7 - kick);
    line(g, p.x, p.y + 1, bx, by + 1, C.ink); line(g, p.x + 1, p.y, bx + 1, by, C.ink);
    line(g, p.x, p.y, bx, by, C.gray);
    rect(g, bx, by, 1, 1, C.silver);
    rect(g, p.x - 2, p.y - 2, 5, 4, C.ink); rect(g, p.x - 1, p.y - 1, 3, 2, '#383838');
    rect(g, p.x - 1, p.y - 1, 3, 1, C.gray); rect(g, p.x + 1, p.y, 1, 1, C.gold); // ammo belt
  }

  function drawEnemy(g, e, now) {
    const art = ART[e.type], frame = (((now / (e.fly ? 180 : 220)) + e.id) | 0) % 2, k = e.type === 'boss' ? 2 : 1;
    const flip = !e.fly && e.atk && (((now / 140) + e.id) | 0) % 2 === 0;
    const colors = e.flash > 0 ? WHITE : SKIN[e.type];
    const bob = e.atk && !e.fly ? ((now / 120 + e.id) | 0) % 2 : 0;
    if (e.fly) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(Math.round(e.x - 4 * k), Math.round(e.y + 10 * k), 8 * k, 2); }
    else rect(g, e.x - 2, e.y + e.r + 1, 5, 1, 'rgba(0,0,0,0.4)');
    sprite(g, art[frame], e.x, e.y + bob, colors, k, flip);
    if (e.type !== 'zombie' && e.type !== 'runner' && e.hp < e.hpMax) { // health pip bar
      const w = e.type === 'boss' ? 28 : 10, y = Math.round(e.y - (art[0].length > 11 ? 8 : 7) * k);
      rect(g, e.x - w / 2, y, w, 2, C.ink); rect(g, e.x - w / 2, y, Math.max(1, Math.round(w * e.hp / e.hpMax)), 2, e.type === 'boss' ? C.pink : C.lime);
    }
  }

  function drawFire(g, now) {
    if (s.fire <= 0) return;
    const { wallY } = Logic.layout(s);
    for (let x = 0; x < s.W; x += 2) {
      const h = 3 + ((hash(x, (now / 80) | 0) * 7) | 0) * (s.fire > 0.6 ? 1 : s.fire / 0.6);
      rect(g, x, wallY - 2 - h, 2, h, C.red);
      rect(g, x, wallY - 2 - (h * 0.6 | 0), 2, h * 0.6 | 0, C.orange);
      rect(g, x, wallY - 3, 2, 2, C.gold);
    }
  }

  // ---------- frame ----------
  function draw(now, dt) {
    const g = px.g;
    g.drawImage(bg, 0, 0); g.drawImage(decal, 0, 0);
    drawWall(g);
    drawKeep(g, now);
    drawTrain(g, now);
    if (mode === 'play' && Math.random() < 0.12) { const l = Logic.onTrack(s, s.train.th); fx.burst(l.x + 3, l.y - 7, ['#7c7c7c', '#bcbcbc'], 1, 6, -18); } // chimney smoke
    const sorted = [...s.enemies].sort((a, b) => (a.fly - b.fly) || (a.y - b.y));
    for (const e of sorted) drawEnemy(g, e, now);
    drawFire(g, now);
    for (let i = tracers.length - 1; i >= 0; i--) {
      const tr = tracers[i]; tr.life -= dt;
      if (tr.life <= 0) { tracers.splice(i, 1); continue; }
      line(g, tr.x0, tr.y0, tr.x1, tr.y1, tr.life > 0.03 ? C.cream : C.gold);
      rect(g, tr.x1 - 1, tr.y1 - 1, 2, 2, C.white);
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]; f.life -= dt;
      if (f.life <= 0) { flashes.splice(i, 1); continue; }
      rect(g, f.x - 1, f.y - 1, 3, 3, C.gold); rect(g, f.x, f.y, 1, 1, C.white);
      rect(g, f.x + Math.round(f.dx * 3), f.y + Math.round(f.dy * 3), 1, 1, C.cream);
    }
    for (let i = casings.length - 1; i >= 0; i--) {
      const c = casings[i]; c.life -= dt; c.vy += 160 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.life <= 0) { casings.splice(i, 1); continue; }
      rect(g, c.x, c.y, 1, 1, c.life > 0.2 ? C.gold : C.tan);
    }
    fx.step(dt); fx.draw(g);
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.life -= dt; f.y -= 14 * dt;
      if (f.life <= 0) { floats.splice(i, 1); continue; }
      const w = Pixel.textWidth(f.text, f.size);
      Pixel.text(g, f.text, Math.round(f.x - w / 2) + 1, Math.round(f.y) + 1, f.size, C.black);
      Pixel.text(g, f.text, Math.round(f.x - w / 2), Math.round(f.y), f.size, f.color);
    }
    const aim = s.aim;
    if (pointer && mode === 'play') { // range rings while aiming
      const rg = Logic.stats(s).range;
      for (let i = 0; i < s.guns.length; i++) {
        const p = Logic.gunPos(s, i);
        for (let a = Math.PI; a < Math.PI * 2; a += 4 / rg) { const x = p.x + Math.cos(a) * rg, y = p.y + Math.sin(a) * rg; if (y > 0) rect(g, x, y, 1, 1, 'rgba(252,252,252,0.35)'); }
      }
    }
    if (aim && mode === 'play') { // crosshair
      const c = ((now / 120) | 0) % 2 ? C.white : C.red, ax = Math.round(aim.x), ay = Math.round(aim.y);
      for (const [dx, dy] of [[-5, 0], [3, 0], [0, -5], [0, 3]]) rect(g, ax + dx, ay + dy, dx ? 3 : 1, dy ? 3 : 1, c);
      rect(g, ax, ay, 1, 1, C.red);
    }
    if (banner && now < banner.until) {
      const on = banner.blink ? ((now / 200) | 0) % 2 === 0 : true;
      if (on) {
        const k = Pixel.textWidth(banner.text, 2) <= s.W - 4 ? 2 : 1; // long Spanish lines drop to scale 1
        const w = Pixel.textWidth(banner.text, k), x = Math.round((s.W - w) / 2), y = Math.round(s.H * 0.3);
        rect(g, 0, y - 4, s.W, banner.sub ? 30 : 22, 'rgba(0,0,0,0.6)');
        Pixel.text(g, banner.text, x + 1, y + 1, k, C.black);
        Pixel.text(g, banner.text, x, y, k, banner.color);
        if (banner.sub) { const w2 = Pixel.textWidth(banner.sub, 1); Pixel.text(g, banner.sub, Math.round((s.W - w2) / 2), y + 18, 1, C.white); }
      }
    }
  }

  // ---------- events from the sim → juice ----------
  function events(now) {
    for (const e of s.fx) {
      if (e.k === 'shot') {
        tracers.push({ x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1, life: 0.05 });
        const dx = (e.x1 - e.x0), dy = (e.y1 - e.y0), d = Math.hypot(dx, dy) || 1;
        flashes.push({ x: Math.round(e.x0), y: Math.round(e.y0), dx: dx / d, dy: dy / d, life: 0.045 });
        s.guns[e.gun].shotAt = now;
        const gp = Logic.gunPos(s, e.gun), side = dx > 0 ? -1 : 1;
        if (casings.length < 80) casings.push({ x: gp.x, y: gp.y, vx: side * (15 + Math.random() * 15), vy: -25 - Math.random() * 20, life: 0.4 });
        if (now - lastGun > 55) { lastGun = now; Juice.sfx('hit', { pitch: 2.2 + Math.random() * 0.5, volume: 0.09 }); }
      } else if (e.k === 'hit') {
        fx.burst(e.x, e.y, GORE[e.type], 3, 30, 60);
      } else if (e.k === 'kill') {
        const big = e.type === 'boss' ? 4 : e.type === 'brute' || e.type === 'dragon' ? 2 : 1;
        fx.burst(e.x, e.y, GORE[e.type], 10 * big, 40 + 15 * big, 50);
        if (big > 1) floats.push({ x: e.x, y: e.y - 6, text: '+' + e.coins, size: big >= 4 ? 2 : 1, color: C.gold, life: 0.8 });
        else fx.burst(e.x, e.y - 3, [C.gold, C.cream], 2, 18, -30); // coin glint
        splat(e.x, e.y + (e.fly ? 10 : 2), e.type === 'runner' ? '#383838' : '#580000', 2 + big * 2);
        if (now - lastCoin > 90) { lastCoin = now; Juice.sfx('coin', { volume: 0.25, pitch: 0.9 + Math.random() * 0.3 }); }
        if (big > 1) { Juice.sfx('pop', { pitch: 0.6, volume: 0.4 }); Juice.haptic(big >= 4 ? 'heavy' : 'medium'); Juice.shake(cv, big >= 4 ? 10 : 3); }
        if (e.type === 'boss') { fx.burst(e.x, e.y, [C.gold, C.white, C.orange], 60, 90, 40); Juice.sfx('win'); }
        Juice.punch($('coins'), 1.15, 160);
      } else if (e.k === 'bash' || e.k === 'claw') {
        fx.burst(e.x, e.y, e.k === 'bash' ? [C.gray, C.silver] : [C.silver, C.red], 2, 20, 60);
      } else if (e.k === 'breath') {
        fx.burst(e.x, e.y, [C.gold, C.orange, C.red], 5, 22, 140);
      } else if (e.k === 'wallDown') {
        const { wallY } = Logic.layout(s);
        for (let x = 4; x < s.W; x += 12) fx.burst(x, wallY + 3, [C.gray, C.silver, '#383838'], 6, 40, 90);
        Juice.sfx('hit', { pitch: 0.5 }); Juice.haptic('heavy'); Juice.shake(cv, 9, 400);
        setBanner(t.wallDown, C.red, 1400, true);
      } else if (e.k === 'reverse') {
        const l = Logic.onTrack(s, s.train.th);
        fx.burst(l.x, l.y, [C.white, C.silver, C.gray], 14, 30, -20); // steam
        Juice.sfx('whoosh', { pitch: 1.4, volume: 0.6 }); Juice.sfx('key', { pitch: 0.5, volume: 0.8 }); Juice.haptic('medium');
        syncDir(); Juice.punch($('dir'), 1.15, 160);
      } else if (e.k === 'oil') {
        for (let x = 4; x < s.W; x += 8) fx.burst(x, e.y - 3, [C.gold, C.orange, C.red], 5, 40, -30);
        Juice.sfx('whoosh', { pitch: 0.6, volume: 1 }); Juice.sfx('hit', { pitch: 0.7 }); Juice.haptic('heavy'); Juice.shake(cv, 7);
      } else if (e.k === 'wave') {
        const d = decal.getContext('2d'); // old gore fades each wave
        d.globalCompositeOperation = 'destination-out'; d.fillStyle = 'rgba(0,0,0,0.5)'; d.fillRect(0, 0, decal.width, decal.height);
        d.globalCompositeOperation = 'source-over';
        setBanner(fmt(t.waveBanner, e.wave), C.gold, 1600, false, e.boss ? t.boss : '');
        Juice.sfx('whoosh'); [0, 120, 240].forEach((d, i) => setTimeout(() => Juice.sfx('beep', { pitch: 0.5 + i * 0.12, volume: 0.3 }), d));
      } else if (e.k === 'boss') {
        setBanner(t.boss, C.pink, 1800, true); Juice.sfx('error', { pitch: 0.5, volume: 1 }); Juice.haptic('heavy'); Juice.shake(cv, 6, 500);
      } else if (e.k === 'clear') {
        Juice.sfx('win'); Juice.haptic('success');
        setTimeout(() => openShop(true), 700);
        setBanner(fmt(t.held, e.wave), C.lime, 700, false, '+' + e.bonus);
      } else if (e.k === 'over') gameOver();
    }
    s.fx.length = 0;
    if (hpShown - s.hp >= 3 && now - lastHurt > 250) { // keep took a hit
      lastHurt = now; hpShown = s.hp;
      Juice.shake(cv, 4); Juice.haptic('light'); Juice.sfx('hit', { pitch: 0.8, volume: 0.35 });
    }
    if (s.hp > hpShown) hpShown = s.hp;
  }
  function splat(x, y, col, n) {
    const d = decal.getContext('2d');
    for (let i = 0; i < n; i++) { d.fillStyle = col; d.fillRect(Math.round(x + (Math.random() - 0.5) * 6), Math.round(y + (Math.random() - 0.5) * 3), 1, 1); }
  }
  function setBanner(text, color, ms, blink, sub = '') {
    banner = { text: text.toUpperCase(), color, until: performance.now() + ms, blink, sub: sub.toUpperCase() };
  }

  // ---------- HUD ----------
  let hudKey = '';
  function hud() {
    const st = Logic.stats(s), key = [s.wave, s.coins, s.hp | 0, s.wall | 0, s.oil, s.phase, mode, s.t < 6, s.t < 12].join();
    if (key === hudKey) return; hudKey = key;
    $('wave').textContent = s.wave; $('coins').textContent = s.coins; $('oilN').textContent = s.oil;
    $('hpBar').style.width = (100 * s.hp / s.hpMax) + '%';
    $('wallBar').style.width = (100 * s.wall / st.wallMax) + '%';
    $('oil').disabled = !(s.oil > 0 && s.phase === 'wave');
    $('tip').textContent = s.t < 6 ? t.tipAim : t.tipTrain; $('tip').hidden = !(mode === 'play' && s.wave === 1 && s.phase === 'wave' && s.t < 12);
  }

  // ---------- shop ----------
  let shopBetween = false;
  function openShop(between) {
    if (mode !== 'play' || s.phase === 'over') return;
    shopBetween = between; mode = 'shop';
    $('shopTitle').textContent = between ? fmt(t.held, s.wave) : t.shop;
    $('next').hidden = !between; $('back').hidden = between;
    renderShop(); $('shop').hidden = false; pointer = null; s.aim = null;
    Juice.sfx('pop');
  }
  function renderShop() {
    $('shopCoins').textContent = fmt(t.gold, s.coins);
    const grid = $('grid'); grid.textContent = '';
    for (const id of Logic.SHOP) {
      const c = Logic.cost(s, id), u = Logic.UPG[id], b = document.createElement('button');
      const maxed = !isFinite(c), lv = Logic.level(s, id);
      b.className = 'btn ghost item' + (maxed ? ' maxed' : '');
      b.disabled = !(c <= s.coins);
      const lvText = id === 'repair' || id === 'mend' ? (maxed ? t.full : '') : id === 'oil' ? '×' + lv : maxed ? t.max : fmt(t.lv, lv);
      b.innerHTML = `<span>${t.items[id]}</span><span class="desc">${t.desc[id]}</span><span class="meta"><span class="cost">${maxed ? '' : '$' + c}</span><span class="lv">${lvText}</span></span>`;
      b.onclick = () => {
        if (!Logic.buy(s, id)) { Juice.sfx('error'); Juice.haptic('error'); return; }
        Juice.sfx('coin'); Juice.haptic('light');
        renderShop(); hud();
        const nb = grid.children[Logic.SHOP.indexOf(id)]; if (nb) Juice.punch(nb, 1.08, 160);
      };
      grid.appendChild(b);
    }
  }
  function closeShop() {
    $('shop').hidden = true; mode = 'play'; last = performance.now();
    if (shopBetween) Logic.startWave(s);
    Juice.sfx('tap');
  }
  $('next').onclick = closeShop; $('back').onclick = closeShop;
  $('build').onclick = () => (mode === 'play' ? openShop(s.phase === 'shop') : null);
  const syncDir = () => { $('dir').textContent = s.train.dir > 0 ? Pixel.ICON.right : Pixel.ICON.left; };
  $('dir').onclick = () => { if (mode === 'play') Logic.reverse(s); };
  $('oil').onclick = () => { if (mode === 'play' && !Logic.useOil(s)) Juice.sfx('error'); };

  // ---------- flow ----------
  function newGame() {
    s = Logic.newGame(px.w, px.h);
    bg = bake(px.w, px.h);
    decal = document.createElement('canvas'); decal.width = px.w; decal.height = px.h;
    tracers.length = flashes.length = casings.length = floats.length = 0;
    hpShown = s.hp; banner = null; hudKey = '';
    syncDir();
  }
  function start() {
    newGame(); mode = 'play';
    $('menu').hidden = true; $('over').hidden = true;
    Logic.startWave(s); last = performance.now();
    Juice.sfx('tap');
  }
  function gameOver() {
    mode = 'over'; s.aim = null;
    const rec = s.wave > best.wave || (s.wave === best.wave && s.score > best.score);
    if (rec) { best = { wave: s.wave, score: s.score }; localStorage.setItem(KEY, JSON.stringify(best)); }
    const { keepY } = Logic.layout(s);
    for (let i = 0; i < 8; i++) fx.burst(Math.random() * s.W, keepY + Math.random() * 20, [C.orange, C.gold, C.red, C.gray], 12, 60, -10);
    Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 12, 600);
    setTimeout(() => {
      $('overText').textContent = fmt(t.overText, s.wave, s.score, s.kills);
      $('overBest').textContent = rec ? t.newBest : fmt(t.best, best.wave, best.score);
      $('over').hidden = false;
    }, 1100);
  }
  $('play').onclick = start; $('again').onclick = start;
  $('menuBest').textContent = best.wave ? fmt(t.best, best.wave, best.score) : '';

  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  // ---------- input: hold / drag to focus fire; a tap keeps the aim for 0.6 s ----------
  const world = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * px.w, y: (e.clientY - r.top) / r.height * px.h }; };
  cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; pointer = world(e); cv.setPointerCapture?.(e.pointerId); Juice.haptic('light'); });
  cv.addEventListener('pointermove', e => { if (pointer) pointer = world(e); });
  const up = () => { if (pointer) { aimUntil = performance.now() + 600; pointer = null; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // ---------- boot + loop ----------
  px = Pixel.screen(cv, 104, p => {
    px = p;
    if (!s || mode === 'menu') { newGame(); return; }
    s.W = p.w; s.H = p.h; bg = bake(p.w, p.h);
    const d = document.createElement('canvas'); d.width = p.w; d.height = p.h; decal = d;
  });
  if (!s) newGame();
  // Menu backdrop: a frozen mid-wave scene so the first screen isn't empty.
  Logic.startWave(s); for (let i = 0; i < 60 * 9; i++) Logic.step(s, 1 / 60); s.fx.length = 0;

  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (mode === 'play') {
      s.aim = pointer ? { ...pointer } : now < aimUntil ? s.aim : null;
      acc += dt * SPEED;
      while (acc >= 1 / 60) { Logic.step(s, 1 / 60); acc -= 1 / 60; events(now); if (mode !== 'play') break; }
    } else acc = 0;
    draw(now, mode === 'play' || mode === 'over' || mode === 'menu' ? dt : 0);
    hud();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
