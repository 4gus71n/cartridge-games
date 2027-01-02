// Last Keep renderer + input + juice. The keep sits at the bottom; zombies walk down to the wall, dragons fly over it.
// The guns ride a train on a straight railway behind the wall (it bounces between the ends by itself) and auto-fire;
// hold/drag to focus fire. Barracks in the wall send soldiers out to brawl, catapults beside the keep lob burning
// stones. Rules and numbers: logic.js.
(() => {
  const T = {
    en: { title: 'Last Keep', wave: 'Wave', coins: 'Gold', oil: 'Oil', build: 'Build', back: 'Back', next: 'Next wave',
      play: 'Defend', again: 'Again', fallen: 'The keep has fallen',
      howto: 'Zombies and dragons march on your keep. Your gun train patrols the wall: hold to aim. Spend gold on guns, barracks and catapults.',
      held: 'Wave %d held!', shop: 'Build', gold: 'Gold: %d', lv: 'LV %d', max: 'MAX', full: 'FULL',
      best: 'Best: wave %d · %d pts', overText: 'Wave %d · %d pts · %d kills', newBest: 'New best!',
      tipAim: 'Hold to aim', tipBuild: 'Build: barracks & catapults', tipWave: 'Wave %d', boss: 'Dragon lord!', waveBanner: 'Wave %d', wallDown: 'Wall down!',
      tabs: { train: 'Train', troops: 'Barracks', siege: 'Catapults', wall: 'Wall' },
      needs: { barracks: 'Build a barracks first', catapult: 'Build a catapult first' },
      items: { rate: 'Fire rate', dmg: 'Damage', range: 'Range', tower: 'New wagon', pierce: 'Piercing', flak: 'Flak',
        barracks: 'Barracks', drill: 'Drill', armor: 'Armor', blades: 'Blades',
        catapult: 'Catapult', reload: 'Reload', stone: 'Heavy stone', fire: 'Pitch',
        oil: 'Oil barrel', wall: 'Thick wall', repair: 'Fix wall', mend: 'Mend keep' },
      desc: { rate: 'Guns shoot faster', dmg: 'More damage per shot', range: 'Guns reach farther', tower: 'Add a gun wagon to the train',
        pierce: 'Shots pierce +1 enemy', flak: 'More damage vs dragons',
        barracks: 'Sends soldiers to fight', drill: 'Soldiers come out faster', armor: 'Tougher soldiers, new armor', blades: 'Soldiers hit harder',
        catapult: 'Lobs fire stones at crowds', reload: 'Catapults throw sooner', stone: 'Bigger blast damage', fire: 'Ground fire burns longer',
        oil: 'Burn the wall line 4 s', wall: 'Wall gets more HP', repair: 'Restore the wall', mend: 'Heal the keep' } },
    es: { title: 'La Última Torre', wave: 'Oleada', coins: 'Oro', oil: 'Aceite', build: 'Mejorar', back: 'Volver', next: 'Siguiente',
      play: 'Defender', again: 'Otra vez', fallen: 'La torre ha caído',
      howto: 'Zombis y dragones marchan hacia tu torre. Tu tren armado patrulla el muro: mantén para apuntar. Gasta oro en armas, cuarteles y catapultas.',
      held: '¡Oleada %d resistida!', shop: 'Mejorar', gold: 'Oro: %d', lv: 'NV %d', max: 'MÁX', full: 'LLENO',
      best: 'Récord: oleada %d · %d pts', overText: 'Oleada %d · %d pts · %d bajas', newBest: '¡Nuevo récord!',
      tipAim: 'Mantén para apuntar', tipBuild: 'Mejorar: cuarteles y catapultas', tipWave: 'Oleada %d', boss: '¡Señor dragón!', waveBanner: 'Oleada %d', wallDown: '¡Cayó el muro!',
      tabs: { train: 'Tren', troops: 'Cuartel', siege: 'Catapultas', wall: 'Muralla' },
      needs: { barracks: 'Primero un cuartel', catapult: 'Primero una catapulta' },
      items: { rate: 'Cadencia', dmg: 'Daño', range: 'Alcance', tower: 'Nuevo vagón', pierce: 'Perforante', flak: 'Antiaéreo',
        barracks: 'Cuartel', drill: 'Instrucción', armor: 'Armadura', blades: 'Espadas',
        catapult: 'Catapulta', reload: 'Recarga', stone: 'Piedra', fire: 'Brea',
        oil: 'Barril', wall: 'Muralla', repair: 'Reparar', mend: 'Restaurar' },
      desc: { rate: 'Disparan más rápido', dmg: 'Más daño por disparo', range: 'Llegan más lejos', tower: 'Suma un vagón con arma',
        pierce: 'Las balas atraviesan +1', flak: 'Más daño a dragones',
        barracks: 'Envía soldados a pelear', drill: 'Salen soldados más rápido', armor: 'Soldados duros, nueva armadura', blades: 'Soldados pegan más',
        catapult: 'Lanza piedras de fuego', reload: 'Disparan más seguido', stone: 'Más daño de explosión', fire: 'El fuego dura más',
        oil: 'Quema el muro 4 s', wall: 'Más vida al muro', repair: 'Repara el muro', mend: 'Cura la torre' } },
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
  const tracers = [], flashes = [], casings = [], floats = [], rings = [];
  let banner = null, aimUntil = 0, pointer = null, lastGun = 0, lastClash = 0, lastCoin = 0, lastHurt = 0, hpShown = 100;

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
  const KNIGHT = [
    ['..SSS..', '.SkRkS.', '.SSSSS.', '..ggg..', 'DSSSSSG', 'DdSsSSG', 'DSSSSS.', '.nn.nn.', '.kk..n.', '.....k.'],
    ['..SSS..', '.SkRkS.', '.SSSSS.', '..ggg..', 'DSSSSSG', 'DdSSsSG', 'DSSSSS.', '.nn.nn.', '.n..kk.', '.k.....'],
  ];
  // Soldiers: helmet + body in the armor tier colour (A light, a dark), blade in the blades tier colour (w), skin f.
  const SOLDIER = [
    ['..AA...', '.AAAA..', '.fkfk.w', '.AAAA.w', 'aAAAAfw', '.AaAA..', '.n..n..', '.k..k..'],
    ['..AA...', '.AAAA..', '.fkfk.w', '.AAAA.w', 'aAAAAfw', '.AaAA..', '..nn...', '..kk...'],
    ['..AA..w', '.AAAAw.', '.fkfkw.', '.AAAf..', 'aAAAA..', '.AaAA..', '.n..n..', '.k..k..'], // swing
    ['..AA...', '.AAAA..', '.fkfk..', '.AAAA..', 'aAAAAff', '.AaAAww', '.n..nww', '.k..k..'],
  ];
  // tiers: cloth blue, iron, bronze, gold, royal
  const ARMOR = [[C.sky, C.blue], [C.white, C.gray], [C.peach, C.orange], [C.gold, C.tan], [C.rose, C.purple]];
  const BLADE = [C.tan, C.silver, C.ice, C.gold, C.orange];
  const SKIN = {
    zombie: { G: C.lime, g: C.green, R: C.red, b: C.tan, B: C.brown, n: C.navy, k: C.ink },
    runner: { W: C.white, S: C.silver, k: C.ink },
    knight: { S: C.silver, s: C.gray, k: C.ink, R: C.red, g: C.green, G: C.lime, D: C.navy, d: C.blue, n: C.navy },
    brute: { P: C.lilac, p: C.purple, R: C.gold, w: C.white, M: C.maroon, Y: C.gold, n: C.brown, k: C.ink },
    dragon: { t: C.maroon, r: C.red, l: C.peach, d: C.maroon, y: C.gold, o: C.orange },
    boss: { t: '#200058', r: C.purple, l: C.lilac, d: '#a8006c', y: C.gold, o: C.pink },
  };
  const ART = { zombie: ZOMBIE, runner: SKEL, knight: KNIGHT, brute: BRUTE, dragon: DRAGON, boss: DRAGON };
  const GORE = { zombie: [C.lime, C.green, C.forest], runner: [C.white, C.silver], knight: [C.silver, C.lime, C.gray], brute: [C.lilac, C.purple, C.maroon],
    dragon: [C.red, C.orange, C.gold], boss: [C.pink, C.purple, C.gold, C.white] };
  const WHITE = Object.fromEntries('GgRbBnkWSsDdPpwMYtrldyo'.split('').map(k => [k, C.white]));

  function sprite(g, rows, x, y, colors, k = 1, flip = false) {
    const w = rows[0].length, h = rows.length, ox = Math.round(x - (w * k) / 2), oy = Math.round(y - (h * k) / 2);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const c = rows[j][flip ? w - 1 - i : i];
      if (c !== '.') { g.fillStyle = colors[c]; g.fillRect(ox + i * k, oy + j * k, k, k); }
    }
  }
  const now = () => performance.now();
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
    const b = c.getContext('2d'), L = Logic.layout({ W, H });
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
      if (Math.abs(gx - W / 2) < 11 || gy > L.wallY - 14) continue;
      rect(b, gx - 2, gy + 4, 6, 1, '#001c00');
      if (i % 3) { rect(b, gx - 1, gy - 1, 4, 5, C.gray); rect(b, gx - 1, gy - 1, 4, 1, C.silver); rect(b, gx, gy + 1, 2, 1, C.ink); }
      else { rect(b, gx, gy - 2, 1, 6, C.silver); rect(b, gx - 1, gy, 3, 1, C.silver); }
    }
    // courtyard behind the wall: packed earth
    for (let y = L.wallY + 8; y < H; y++) for (let x = 0; x < W; x++) {
      const n = hash(x >> 2, y >> 2) * 0.6 + Pixel.dither(x, y) * 0.4;
      b.fillStyle = n > 0.6 ? '#3c2808' : n > 0.2 ? '#2c1800' : '#201000'; b.fillRect(x, y, 1, 1);
    }
    // straight railway along the wall: gravel bed, sleepers, two rails, buffer stops at both ends
    const ty = L.trackY;
    for (let y = ty - 4; y <= ty + 4; y++) for (let x = 0; x < W; x++) rect(b, x, y, 1, 1, Pixel.dither(x, y) > 0 ? '#383838' : '#2c2c2c');
    for (let x = 2; x < W; x += 4) rect(b, x, ty - 3, 2, 7, C.brown);
    for (let x = 0; x < W; x++) { rect(b, x, ty - 2, 1, 1, C.silver); rect(b, x, ty + 2, 1, 1, C.gray); }
    for (const x of [1, W - 3]) { rect(b, x, ty - 4, 2, 9, C.ink); rect(b, x, ty - 3, 2, 2, C.red); }
    // catapult pads (dirt circles) so the empty slots read as "build here"
    for (let i = 0; i < 4; i++) {
      const p = Logic.catPos({ W, H }, i);
      for (let dy = -4; dy <= 3; dy++) for (let dx = -7; dx <= 7; dx++) if ((dx * dx) / 49 + (dy * dy) / 16 <= 1) rect(b, p.x + dx, p.y + dy, 1, 1, Pixel.dither(p.x + dx, p.y + dy) > 0.3 ? '#503000' : '#3c2808');
    }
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
    s.barracks.forEach((b, i) => drawBarracks(g, i, b));
  }

  // Barracks: a squat gatehouse in the wall, door facing the field, banner in the soldiers' armor colour.
  function drawBarracks(g, i, b) {
    const p = Logic.barracksPos(s, i), x = p.x - 6, y = p.y - 6, [al, ad] = ARMOR[s.up.armor], open = now() - (b.openAt || -1e9) < 350;
    rect(g, x - 1, y - 1, 14, 16, C.ink);
    for (let yy = y; yy < y + 14; yy++) for (let xx = x; xx < x + 12; xx++) {
      const mortar = (yy - y) % 4 === 3 || (xx + (((yy - y) / 4) | 0) * 3) % 6 === 0;
      g.fillStyle = mortar ? '#383838' : Pixel.dither(xx, yy) > 0.4 ? C.silver : C.gray; g.fillRect(xx, yy, 1, 1);
    }
    rect(g, x, y, 12, 1, C.white);
    for (let k = 0; k < 12; k += 4) { rect(g, x + k, y - 3, 3, 3, C.gray); rect(g, x + k, y - 3, 3, 1, C.white); } // crenels
    rect(g, x + 3, y + 5, 6, 9, C.ink); // door arch
    rect(g, x + 4, y + 4, 4, 1, C.ink);
    if (open) { rect(g, x + 4, y + 6, 4, 8, '#f8d878'); rect(g, x + 4, y + 6, 4, 1, C.gold); }
    else { rect(g, x + 4, y + 6, 4, 8, C.brown); rect(g, x + 5, y + 6, 1, 8, '#2c1800'); rect(g, x + 7, y + 9, 1, 1, C.gold); }
    rect(g, x + 10, y - 8, 1, 6, C.ink); rect(g, x + 7, y - 8, 3, 3, al); rect(g, x + 7, y - 5, 2, 1, ad); // pennant
  }

  // The keep: a compact stone block inside the railway, two corner towers, a gate, banners.
  function drawKeep(g, now) {
    const { keepY } = Logic.layout(s), k = { cx: s.W / 2 }, x0 = Math.round(k.cx - 20), x1 = Math.round(k.cx + 20), y1 = s.H - 4;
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

  // The train: locomotive at the left end + one flatbed per gun, on the straight railway behind the wall.
  function drawTrain(g) {
    const y = Logic.layout(s).trackY, x0 = Math.round(s.train.x), n = s.guns.length, face = s.train.dir;
    line(g, x0, y + 1, x0 + n * Logic.CAR, y + 1, C.ink); // couplings
    rect(g, x0 - 4, y + 4, n * Logic.CAR + 9, 1, 'rgba(0,0,0,0.45)');
    // locomotive
    rect(g, x0 - 4, y - 4, 9, 8, C.ink); rect(g, x0 - 3, y - 3, 7, 6, C.red); rect(g, x0 - 3, y - 3, 7, 1, C.peach);
    const cab = face > 0 ? x0 - 3 : x0 + 1;
    rect(g, cab, y - 2, 3, 3, '#580000'); rect(g, cab + 1, y - 1, 1, 1, C.gold); // cab window glow
    rect(g, x0 + (face > 0 ? 2 : -3), y - 6, 2, 3, C.ink); rect(g, x0 + (face > 0 ? 2 : -3), y - 6, 2, 1, C.gray); // chimney
    rect(g, x0 + (face > 0 ? 4 : -5), y + 1, 1, 2, C.gold); // head lamp on the leading side
    const spin = ((s.t * 8) | 0) % 2;
    for (const wx of [-3, 2]) rect(g, x0 + wx + spin, y + 3, 2, 1, C.gray);
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 1) * Logic.CAR;
      rect(g, x - 4, y - 3, 9, 7, C.ink); rect(g, x - 3, y - 2, 7, 5, C.brown); rect(g, x - 3, y - 2, 7, 1, C.tan);
      rect(g, x - 3 + spin, y + 3, 1, 1, C.gray); rect(g, x + 2 + spin, y + 3, 1, 1, C.gray); // wheels
      drawGun(g, i, now());
    }
  }

  // Catapult: wooden frame with wheels; the arm snaps up when it throws and winds back down while reloading.
  function drawCatapult(g, i, c) {
    const p = Logic.catPos(s, i), since = s.t - c.shotAt, rl = Logic.stats(s).reload;
    const up = since < 0.12 ? since / 0.12 : since < 0.4 ? 1 : Math.max(0, 1 - (since - 0.4) / Math.max(0.3, rl * 0.6 - 0.4));
    const a = Math.PI - 0.35 - up * 1.9, px = p.x, py = p.y - 6; // arm: rest = lying back to the left, thrown = up and over
    rect(g, px - 8, p.y + 4, 17, 1, 'rgba(0,0,0,0.5)');
    rect(g, px - 7, p.y - 1, 15, 4, C.ink); rect(g, px - 6, p.y, 13, 2, C.tan); rect(g, px - 6, p.y, 13, 1, C.cream); // sled
    for (const wx of [-5, 5]) { rect(g, px + wx - 2, p.y + 1, 4, 4, C.ink); rect(g, px + wx - 1, p.y + 2, 2, 2, C.brown); rect(g, px + wx - 1, p.y + 2, 1, 1, C.tan); }
    for (const ux of [-3, 3]) { rect(g, px + ux - 1, py - 1, 3, 8, C.ink); rect(g, px + ux, py, 1, 6, C.tan); } // uprights
    rect(g, px - 3, py - 1, 7, 2, C.ink); rect(g, px - 2, py - 1, 5, 1, C.brown); // axle
    const ex = px + Math.cos(a) * 11, ey = py + Math.sin(a) * 11;
    line(g, px, py + 1, ex, ey + 1, C.ink); line(g, px, py, ex, ey, C.tan); line(g, px + 1, py, ex + 1, ey, C.brown);
    rect(g, ex - 2, ey - 2, 5, 3, C.ink); rect(g, ex - 1, ey - 1, 3, 1, C.brown); // cup
    if (up === 0) { // loaded stone (burning once you bought pitch)
      rect(g, ex - 1, ey - 3, 3, 3, C.gray); rect(g, ex - 1, ey - 3, 2, 1, C.silver);
      if (s.up.fire) { const f = ((now() / 90) | 0) % 2; rect(g, ex, ey - 4 - f, 1, 1 + f, C.orange); rect(g, ex - 1 + f, ey - 4, 1, 1, C.gold); }
    }
    rect(g, px, py, 1, 1, C.gold);
  }

  // A soldier: tier colours from the shop, walk cycle, a two-frame swing while brawling, tiny HP bar when hurt.
  function drawTroop(g, t) {
    const [al, ad] = ARMOR[s.up.armor], colors = { A: al, a: ad, w: BLADE[s.up.blades], f: C.peach, k: C.ink, n: '#383838' };
    const tk = now() / 1000 + t.id * 0.37, frame = t.fight ? 2 + ((tk / 0.18) | 0) % 2 : ((tk / 0.2) | 0) % 2;
    rect(g, t.x - 2, t.y + 4, 5, 1, 'rgba(0,0,0,0.4)');
    sprite(g, SOLDIER[frame], t.x, t.y, colors, 1, (t.id & 1) === 1);
    if (t.hp < t.hpMax) { rect(g, t.x - 3, t.y - 6, 6, 1, C.ink); rect(g, t.x - 3, t.y - 6, Math.max(1, Math.round(6 * t.hp / t.hpMax)), 1, C.sky); }
  }

  // Stones in flight: shadow on the ground, the fireball up on its arc, sparks trailing behind.
  function drawStones(g) {
    for (const b of s.stones) {
      const p = Math.min(1, b.t / b.T), gx = b.x0 + (b.x1 - b.x0) * p, gy = b.y0 + (b.y1 - b.y0) * p, hgt = b.h * 4 * p * (1 - p);
      const sh = 1 + Math.round(2 * p); rect(g, gx - sh, gy, sh * 2 + 1, 1, 'rgba(0,0,0,0.5)');
      const x = Math.round(gx), y = Math.round(gy - hgt), r = hgt > b.h * 0.6 ? 2 : 1;
      rect(g, x - r - 1, y - r, r * 2 + 3, r * 2 + 1, C.red); rect(g, x - r, y - r - 1, r * 2 + 1, r * 2 + 3, C.red);
      rect(g, x - r, y - r, r * 2 + 1, r * 2 + 1, C.orange); rect(g, x - 1, y - 1, 2, 2, C.gold); rect(g, x - 1, y - 1, 1, 1, C.cream);
      if (Math.random() < 0.7) fx.burst(x, y, [C.orange, C.red, C.gold, '#383838'], 1, 10, -25);
    }
  }
  function drawPatches(g, t) {
    for (const p of s.patches) {
      const k = Math.min(1, p.t / 0.6);
      for (let i = 0; i < 9; i++) {
        const a = hash(i, p.x | 0) * 6.283, d = hash(i, p.y | 0) * p.r, x = Math.round(p.x + Math.cos(a) * d), y = Math.round(p.y + Math.sin(a) * d * 0.55);
        const h = Math.round((2 + ((hash(i, (t / 70) | 0) * 4) | 0)) * k);
        if (h <= 0) continue;
        rect(g, x, y - h, 2, h, C.red); rect(g, x, y - Math.ceil(h * 0.6), 2, Math.ceil(h * 0.6), C.orange); rect(g, x, y - 1, 2, 1, C.gold);
      }
    }
  }
  function drawRings(g, dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life -= dt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      const rad = r.max * (1 - r.life / r.t), c = r.life > r.t * 0.5 ? C.cream : C.orange;
      for (let a = 0; a < 6.283; a += 1.2 / Math.max(2, rad)) rect(g, r.x + Math.cos(a) * rad, r.y + Math.sin(a) * rad * 0.55, 1, 1, c);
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
    if (e.type !== 'zombie' && e.type !== 'runner' && e.hp < e.hpMax) { // health pip bar (knights, ogres, dragons)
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
    s.cats.forEach((c, i) => drawCatapult(g, i, c));
    drawTrain(g);
    if (mode === 'play' && Math.random() < 0.12) { const y = Logic.layout(s).trackY; fx.burst(s.train.x + (s.train.dir > 0 ? 3 : -2), y - 7, ['#7c7c7c', '#bcbcbc'], 1, 6, -18); } // chimney smoke
    drawPatches(g, now);
    const bodies = [...s.enemies.filter(e => !e.fly).map(e => ({ y: e.y, e })), ...s.troops.map(t => ({ y: t.y, t }))].sort((a, b) => a.y - b.y);
    for (const b of bodies) b.e ? drawEnemy(g, b.e, now) : drawTroop(g, b.t);
    for (const e of s.enemies) if (e.fly) drawEnemy(g, e, now);
    drawFire(g, now);
    drawStones(g);
    drawRings(g, dt);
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
      } else if (e.k === 'bounce') { // the train hits a buffer stop and backs up: steam + clank
        const y = Logic.layout(s).trackY, x = e.end === 'left' ? 3 : s.W - 3;
        fx.burst(x, y - 2, [C.white, C.silver, C.gray], 8, 24, -20); fx.burst(x, y, [C.gold, C.cream], 3, 30, 60);
        Juice.sfx('key', { pitch: 0.45, volume: 0.6 });
      } else if (e.k === 'troop') { // a soldier marches out of the barracks
        const b = s.barracks[e.home]; if (b) b.openAt = now;
        fx.burst(e.x, e.y + 2, ['#5c3c10', C.tan], 5, 18, 30);
        Juice.sfx('tap', { pitch: 0.7, volume: 0.5 });
      } else if (e.k === 'clash') { // blade on claw
        fx.burst(e.x, e.y, [C.white, C.cream, ...GORE[e.type]], 4, 35, 60);
        if (now - lastClash > 70) { lastClash = now; Juice.sfx('key', { pitch: 1.6 + Math.random() * 0.6, volume: 0.35 }); }
      } else if (e.k === 'troopDie') {
        const [al, ad] = ARMOR[s.up.armor];
        fx.burst(e.x, e.y, [al, ad, C.red, '#580000'], 14, 40, 70);
        splat(e.x, e.y + 3, '#580000', 4);
        Juice.sfx('hit', { pitch: 1.3, volume: 0.3 }); Juice.haptic('light');
      } else if (e.k === 'launch') { // catapult arm snaps
        fx.burst(e.x, e.y - 9, [C.orange, C.gold], 6, 25, -10); fx.burst(e.x, e.y + 2, ['#5c3c10', C.tan], 4, 20, 20);
        Juice.sfx('whoosh', { pitch: 0.8, volume: 0.7 }); Juice.sfx('key', { pitch: 0.35, volume: 0.6 });
      } else if (e.k === 'impact') { // fireball lands: blast ring, fire, dirt, scorch, shake
        fx.burst(e.x, e.y, [C.gold, C.orange, C.red, C.cream], 26, 70, 40);
        fx.burst(e.x, e.y, ['#5c3c10', '#383838', C.tan], 10, 45, 90);
        rings.push({ x: e.x, y: e.y, max: Logic.SPLASH, t: 0.28, life: 0.28 });
        splat(e.x, e.y, '#1c1c1c', 14); splat(e.x, e.y, '#2c1800', 10);
        Juice.sfx('hit', { pitch: 0.55, volume: 0.9 }); Juice.sfx('whoosh', { pitch: 0.5, volume: 0.6 });
        Juice.haptic('medium'); Juice.shake(cv, 4, 180);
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
    $('tip').textContent = s.t < 6 ? t.tipAim : t.tipBuild; $('tip').hidden = !(mode === 'play' && s.wave <= 2 && s.phase === 'wave' && s.t < (s.wave === 1 ? 6 : 5) && !(s.wave === 2 && s.up.barracks + s.up.catapult));
    if (s.wave === 2) $('tip').textContent = t.tipBuild;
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
  let tab = 'train';
  function renderShop() {
    $('shopCoins').textContent = fmt(t.gold, s.coins);
    const tabs = $('tabs'); tabs.textContent = '';
    for (const [k, ids] of Object.entries(Logic.TABS)) { // tab label + how many things in it you can afford
      const b = document.createElement('button'), n = ids.filter(id => !Logic.locked(s, id) && Logic.cost(s, id) <= s.coins).length;
      b.className = 'btn tab' + (k === tab ? '' : ' ghost'); b.dataset.tab = k;
      b.innerHTML = `${t.tabs[k]}${n ? ` <b>${n}</b>` : ''}`;
      b.onclick = () => { if (tab !== k) { tab = k; Juice.sfx('tap'); renderShop(); } };
      tabs.appendChild(b);
    }
    const grid = $('grid'); grid.textContent = '';
    for (const id of Logic.TABS[tab]) {
      const c = Logic.cost(s, id), b = document.createElement('button'), lock = Logic.locked(s, id);
      const maxed = !isFinite(c), lv = Logic.level(s, id);
      b.className = 'btn ghost item' + (maxed ? ' maxed' : ''); b.dataset.id = id;
      b.disabled = lock || !(c <= s.coins);
      const lvText = id === 'repair' || id === 'mend' ? (maxed ? t.full : '') : id === 'oil' ? '×' + lv : maxed ? t.max : fmt(t.lv, lv);
      const desc = lock ? t.needs[Logic.UPG[id].needs] : t.desc[id];
      b.innerHTML = `<span>${t.items[id]}</span><span class="desc">${desc}</span><span class="meta"><span class="cost">${maxed || lock ? '' : '$' + c}</span><span class="lv">${lock ? '' : lvText}</span></span>`;
      b.onclick = () => {
        if (!Logic.buy(s, id)) { Juice.sfx('error'); Juice.haptic('error'); return; }
        Juice.sfx('coin'); Juice.haptic('light');
        renderShop(); hud();
        const nb = grid.querySelector(`[data-id="${id}"]`); if (nb) Juice.punch(nb, 1.08, 160);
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
  $('oil').onclick = () => { if (mode === 'play' && !Logic.useOil(s)) Juice.sfx('error'); };

  // ---------- flow ----------
  function newGame() {
    s = Logic.newGame(px.w, px.h);
    bg = bake(px.w, px.h);
    decal = document.createElement('canvas'); decal.width = px.w; decal.height = px.h;
    tracers.length = flashes.length = casings.length = floats.length = rings.length = 0;
    hpShown = s.hp; banner = null; hudKey = ''; tab = 'train';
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
