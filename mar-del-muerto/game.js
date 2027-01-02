// Mar del Muerto renderer + UI: isometric pixel city, torch lighting, tap-to-walk/attack, panels.
// Rules and numbers live in logic.js (MDM); this file draws, animates and routes taps.
(() => {
  'use strict';
  const L = MDM;
  const lang = (new URLSearchParams(location.search).get('lang') || navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
  const KEY = 'mar-del-muerto.save';

  // ---------------------------------------------------------------- text
  const T = {
    en: {
      sub: 'Mar del Plata, summer 2027',
      story: 'On New Year\'s night the dead came out of the sea. A few of us hold the beach. Fight through the Rambla, the streets, the port and the cathedral, and find what calls them.',
      cont: 'Continue', newG: 'New game', howto: 'Tap to walk. Tap a zombie to fight it. Hold to keep walking.',
      zone: { town: 'Survivors\' camp', rambla: 'La Rambla', peatonal: 'San Martín Walk', puerto: 'The Port', catedral: 'The Cathedral' },
      lvl: 'LV', level: n => `Level ${n}`, gold: 'pesos', bagFull: 'Your bag is full', noAp: 'Not enough stamina', noPot: n => `No ${n} left`,
      m: { walker: 'Walker', runner: 'Runner', bloater: 'Bloater', spitter: 'Spitter', seal: 'Zombie sea lion',
        banero: 'El Bañero', cuidacoches: 'El Cuidacoches', capitan: 'El Capitán', lobo: 'El Lobo, sea lion king' },
      pot: { alfajor: 'alfajor', mate: 'mate' }, potD: { alfajor: 'Alfajor: restores half your life', mate: 'Mate: restores stamina' },
      w: { stick: 'Stick', knife: 'Kitchen knife', bat: 'Baseball bat', pipe: 'Lead pipe', facon: 'Facón', machete: 'Machete', axe: 'Fire axe', harpoon: 'Harpoon', chainsaw: 'Chainsaw',
        hoodie: 'Hoodie', jacket: 'Rain jacket', leather: 'Leather jacket', wetsuit: 'Wetsuit', vest: 'Kevlar vest', riot: 'Riot armor',
        cap: 'Cap', moto: 'Moto helmet', hard: 'Hard hat', riothelm: 'Riot helmet' },
      pre: { dmg: 'Sharp', speed: 'Swift', armor: 'Plated' }, suf: { hp: 'of the Sea Lion', ap: 'of Mate', steal: 'of the Leech', light: 'of the Lighthouse' },
      aff: { dmg: v => `+${v}% damage`, speed: v => `+${v}% attack speed`, armor: v => `+${v} armor`, hp: v => `+${v} life`, ap: v => `+${v} stamina`, steal: v => `${v}% life steal`, light: v => `+${v} light radius` },
      slot: { weapon: 'Weapon', body: 'Body', head: 'Head' }, dmg: 'Damage', armor: 'Armor', life: 'Life', stam: 'Stamina', value: 'Value',
      equip: 'Equip', drop: 'Toss', sell: 'Sell', buy: 'Buy', close: 'Close', bag: 'Bag', empty: 'empty', worn: 'equipped',
      chola: 'Doña Chola', cholaHi: '"Sit down, nene. Let me see that bite." (life and stamina restored)', tano: 'Tano', tanoHi: '"I buy anything that cuts. I sell what I find."',
      heal: 'Rest by the fire', shop: 'For sale', sellT: 'Tap an item in your bag to sell it',
      down: 'Go into the city', downN: 'Take the stairs down', up: 'Back to camp', way: 'Where to?', wayD: 'Pick an area you have reached',
      dead: 'They got you', deadT: 'You wake up by the camp fire. You lost half your pesos.', again: 'Get up',
      won: 'The sea goes quiet', wonT: 'El Lobo is dead. The dead stop coming out of the water. Mar del Plata is yours again.', keep: 'Keep playing',
      lvup: n => `LEVEL ${n}!`, bossDown: 'The boss is down!', menu: 'Menu', sound: 'Sound', quit: 'Save and quit', resume: 'Resume', stats: 'Stats',
      xp: 'XP', deepest: 'Deepest', pickup: n => `+${n} pesos`,
    },
    es: {
      sub: 'Mar del Plata, verano 2027',
      story: 'La noche de Año Nuevo los muertos salieron del mar. Unos pocos resistimos en la playa. Abrite paso por la Rambla, las calles, el puerto y la catedral, y encontrá lo que los llama.',
      cont: 'Continuar', newG: 'Nueva partida', howto: 'Tocá para caminar. Tocá un zombi para pelear. Mantené para seguir caminando.',
      zone: { town: 'Campamento', rambla: 'La Rambla', peatonal: 'Peatonal San Martín', puerto: 'El Puerto', catedral: 'La Catedral' },
      lvl: 'NV', level: n => `Nivel ${n}`, gold: 'pesos', bagFull: 'El bolso está lleno', noAp: 'Te falta aguante', noPot: n => `No te quedan ${n}s`,
      m: { walker: 'Caminante', runner: 'Corredor', bloater: 'Hinchado', spitter: 'Escupidor', seal: 'Lobo marino zombi',
        banero: 'El Bañero ahogado', cuidacoches: 'El Cuidacoches', capitan: 'El Capitán', lobo: 'El Lobo, rey marino' },
      pot: { alfajor: 'alfajor', mate: 'mate' }, potD: { alfajor: 'Alfajor: recupera media vida', mate: 'Mate: recupera el aguante' },
      w: { stick: 'Palo', knife: 'Cuchillo', bat: 'Bate', pipe: 'Caño', facon: 'Facón', machete: 'Machete', axe: 'Hacha', harpoon: 'Arpón', chainsaw: 'Motosierra',
        hoodie: 'Buzo', jacket: 'Campera de lluvia', leather: 'Campera de cuero', wetsuit: 'Traje de neoprene', vest: 'Chaleco antibalas', riot: 'Armadura antidisturbios',
        cap: 'Gorra', moto: 'Casco de moto', hard: 'Casco de obra', riothelm: 'Casco antidisturbios' },
      pre: { dmg: ['filoso', 'filosa'], speed: ['veloz', 'veloz'], armor: ['blindado', 'blindada'] }, suf: { hp: 'del Lobo Marino', ap: 'del Mate', steal: 'de la Sanguijuela', light: 'del Faro' },
      aff: { dmg: v => `+${v}% de daño`, speed: v => `+${v}% vel. de ataque`, armor: v => `+${v} de armadura`, hp: v => `+${v} de vida`, ap: v => `+${v} de aguante`, steal: v => `${v}% de robo de vida`, light: v => `+${v} de luz` },
      slot: { weapon: 'Arma', body: 'Cuerpo', head: 'Cabeza' }, dmg: 'Daño', armor: 'Armadura', life: 'Vida', stam: 'Aguante', value: 'Valor',
      equip: 'Equipar', drop: 'Tirar', sell: 'Vender', buy: 'Comprar', close: 'Cerrar', bag: 'Bolso', empty: 'vacío', worn: 'equipado',
      chola: 'Doña Chola', cholaHi: '"Sentate, nene. A ver esa mordida." (vida y aguante al máximo)', tano: 'Tano', tanoHi: '"Compro todo lo que corte. Vendo lo que encuentro."',
      heal: 'Descansar junto al fuego', shop: 'A la venta', sellT: 'Tocá algo de tu bolso para venderlo',
      down: 'Entrar a la ciudad', downN: 'Bajar la escalera', up: 'Volver al campamento', way: '¿Adónde?', wayD: 'Elegí una zona a la que ya llegaste',
      dead: 'Te agarraron', deadT: 'Te despertás junto al fogón. Perdiste la mitad de tus pesos.', again: 'Levantarse',
      won: 'El mar se calma', wonT: 'El Lobo está muerto. Los muertos dejan de salir del agua. Mar del Plata vuelve a ser tuya.', keep: 'Seguir jugando',
      lvup: n => `¡NIVEL ${n}!`, bossDown: '¡Cayó el jefe!', menu: 'Menú', sound: 'Sonido', quit: 'Guardar y salir', resume: 'Seguir', stats: 'Datos',
      xp: 'EXP', deepest: 'Más lejos', pickup: n => `+${n} pesos`,
    },
  }[lang];
  document.documentElement.lang = lang;

  function itemName(it) {
    const keys = Object.keys(it.aff), pre = keys.find(k => L.AFFIX[k].pre), suf = keys.find(k => !L.AFFIX[k].pre), base = T.w[it.base];
    if (lang === 'en') return [pre && T.pre[pre], base, suf && T.suf[suf]].filter(Boolean).join(' ');
    const fem = (it.slot === 'weapon' ? L.WEAPONS : L.ARMORS)[it.base].f;
    return [base, pre && T.pre[pre][fem], suf && T.suf[suf]].filter(Boolean).join(' ');
  }
  const RAR = ['#d8d0c0', '#7890ff', '#e0b848'];

  // ---------------------------------------------------------------- helpers
  const TW = 48, TH = 24, HUD_H = 50; // world px per tile; HUD height in overlay px (overlay = half resolution)
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
  const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
  const px1 = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const dirOf = (dx, dy) => ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;

  // pre-rendered sprites (R3 ray tracer), cached
  const sprC = new Map(); let genBudget = 0;
  function actorImg(look, dir, anim, frame, weapon) {
    const key = `${look}|${dir}|${anim}|${frame}|${weapon || ''}`;
    let c = sprC.get(key); if (c) return c;
    if (genBudget <= 0 && anim !== 'idle' && anim !== 'dead') { const f = sprC.get(`${look}|${dir}|idle|0|${weapon || ''}`); if (f) return f; }
    genBudget--;
    const sc = R3.actorScale(look);
    c = R3.render(R3.actorModel(look, dir, anim, frame, weapon), Math.ceil(72 * sc), Math.ceil(100 * sc), Math.round(36 * sc), Math.round(88 * sc));
    c.ax = Math.round(36 * sc); c.ay = Math.round(88 * sc);
    sprC.set(key, c); return c;
  }
  const propC = new Map();
  function propImg(k, v = 0) {
    const key = k + v; let c = propC.get(key); if (c) return c;
    c = R3.render(R3.propModel(k, v), 104, 136, 52, 110); propC.set(key, c); return c;
  }
  const wallC = new Map();
  function wallImg(zone, side, variant, seed, low) {
    const key = [zone, side, variant, seed, low].join(); let c = wallC.get(key); if (c) return c;
    c = R3.wallSprite(zone, side, variant, seed, low); wallC.set(key, c); return c;
  }

  // ---------------------------------------------------------------- icons (string art)
  const ICONS = {
    alfajor: ['...######...', '.##########.', '#cccccccccc#', '#cccccccccc#', '############', '.##########.', '...######...'],
    mate: ['....ss....', '....ss....', '..mmmmmm..', '.mmyyyymm.', 'mmmmmmmmmm', 'mmmmmmmmmm', 'mmmmmmmmmm', '.mmmmmmmm.', '..mmmmmm..'],
    molotov: ['...ff...', '..fyf...', '...w....', '...gg...', '..gggg..', '.gggggg.', '.gggggg.', '.gggggg.', '..gggg..'],
    bag: ['...bbbb...', '..b....b..', '.bbbbbbbb.', 'bbbBBBBbbb', 'bbbBBBBbbb', 'bbbbbbbbbb', 'bbbbbbbbbb', '.bbbbbbbb.'],
    gold: ['..yy..', '.yYYy.', 'yYYYYy', '.yyyy.'],
    item: ['....w.', '...w..', '..w...', '.hw...', 'h.....'],
  };
  const ICOL = { '#': '#6a3a1a', c: '#f0e8d8', s: '#a8a8a8', m: '#7a5a2a', y: '#4a8a2a', f: '#f08020', w: '#d8d8d8', g: '#3a7a4a', b: '#7a5a3a', B: '#5a3e24', Y: '#f8d860', h: '#6a4a28' };
  const icon = (g, k, x, y) => Pixel.sprite(g, ICONS[k], x, y, ICOL);
  const iconC = {};
  function iconImg(k) { if (iconC[k]) return iconC[k]; const c = document.createElement('canvas'); c.width = 14; c.height = 12; Pixel.sprite(c.getContext('2d'), ICONS[k], 7, 6, ICOL); return (iconC[k] = c); }

  // ---------------------------------------------------------------- state
  const view = document.getElementById('view'), vg = view.getContext('2d');
  const wc = document.createElement('canvas'), wctx = wc.getContext('2d');
  const ovc = document.createElement('canvas'), og = ovc.getContext('2d');
  const mc = document.createElement('canvas'), mg = mc.getContext('2d');
  let W = 0, H = 0, OW = 0, OH = 0, MW = 0, MH = 0, maskImg = null;
  Pixel.screen(view, 420, p => {
    W = p.w; H = p.h; wc.width = W; wc.height = H;
    OW = Math.ceil(W / 2); OH = Math.ceil(H / 2); ovc.width = OW; ovc.height = OH; og.imageSmoothingEnabled = false;
    MW = Math.ceil(W / 4) + 1; MH = Math.ceil(H / 4) + 1; mc.width = MW; mc.height = MH; maskImg = mg.createImageData(MW, MH);
  });
  const saved0 = L.load(localStorage.getItem(KEY));
  let hero = saved0 || L.newHero(), started = false;
  let lv = null, depth = 0, mons = [], drops = [], corpses = [], shots = [], fires = [], floats = [];
  let floorC = null, fOX = 0, segs = [], sconces = [];
  const fx = Pixel.particles();
  const me = { x: 0, y: 0, path: [], target: null, act: null, dir: 1, walkT: 0, atkT: 0, swing: 0, hurt: 0 };
  let cam = { x: 0, y: 0 }, paused = true, now = 0, toast = null, shake = 0, focus = null, bossBar = null;
  const save = () => { if (started) localStorage.setItem(KEY, L.save(hero)); };

  const iso = (x, y) => [(x - y) * TW / 2, (x + y) * TH / 2];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function say(msg, col = '#e8dcc0') { toast = { msg, col, t: 2.2 }; }
  function floatAt(x, y, str, col) { floats.push({ x, y, str, col, t: 1 }); }

  // Level art: the whole floor is painted once into one big canvas; walls become thin edge segments.
  function buildLevelArt() {
    const Wt = lv.W, Ht = lv.H, isWall = (x, y) => x < 0 || y < 0 || x >= Wt || y >= Ht || lv.t[y * Wt + x] === L.WALL;
    fOX = Ht * 24 + 24;
    floorC = document.createElement('canvas'); floorC.width = (Wt + Ht) * 24 + 48; floorC.height = (Wt + Ht) * 12 + 24;
    const fg = floorC.getContext('2d'), cw = floorC.width, img = fg.createImageData(cw, floorC.height), D = img.data;
    segs = []; sconces = [];
    for (let y = 0; y < Ht; y++) for (let x = 0; x < Wt; x++) {
      const t = lv.t[y * Wt + x]; if (t === L.WALL) continue;
      const cx = (x - y) * 24, ty = (x + y) * 12, nW = isWall(x - 1, y), nN = isWall(x, y - 1), nE = isWall(x + 1, y), nS = isWall(x, y + 1);
      for (let j = 0; j < 24; j++) {
        const hw = j < 12 ? (j + 1) * 2 : (24 - j) * 2;
        for (let i = -hw; i < hw; i++) {
          const sx = i + 0.5, sy = j + 0.5, fx0 = (sx / 24 + sy / 12) / 2, fy0 = (sy / 12 - sx / 24) / 2;
          let c = t === L.WATER ? R3.waterColor(x + fx0, y + fy0) : R3.floorColor(lv.zone, x + fx0, y + fy0);
          if (t !== L.WATER) {
            let d = 1; if (nW) d = Math.min(d, fx0); if (nN) d = Math.min(d, fy0); if (nE) d = Math.min(d, 1 - fx0); if (nS) d = Math.min(d, 1 - fy0);
            if (d < 0.4) { const f = 0.45 + 0.55 * d / 0.4; c = [c[0] * f, c[1] * f, c[2] * f]; }
          }
          const o = ((ty + j) * cw + cx + i + fOX) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
        }
      }
      const seed = (R3.hash3(Math.floor(x / 3), Math.floor(y / 3), 9) * 8) | 0;
      const add = (side, low, dx, dy, d) => {
        const h = R3.hash3(x, y, side === 'L' ? 1 : 2), variant = low ? 0 : h < 0.4 ? 0 : h < 0.7 ? 1 : h < 0.85 ? 2 : 3, im = wallImg(lv.zone, side, variant, seed, low);
        segs.push({ x: cx + dx, y: ty + dy - im.height, d, img: im, low });
        if (variant === 3 && lv.zone !== 'town' && lv.zone !== 'puerto') sconces.push(side === 'L' ? { x: x + 0.15, y: y + 0.5 } : { x: x + 0.5, y: y + 0.15 });
      };
      if (nW) add('L', false, -24, 13, x + y - 0.5);
      if (nN) add('R', false, -1, 13, x + y - 0.5);
      if (nE) add('L', true, 0, 25, x + y + 1);
      if (nS) add('R', true, -25, 25, x + y + 1);
    }
    fg.putImageData(img, 0, 0);
  }
  function splat(wx, wy, size) { // blood soaks into the floor canvas
    const g = floorC.getContext('2d'), [sx, sy] = iso(wx, wy);
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * 6.28, r = Math.random() * size * 10;
      g.fillStyle = i % 2 ? 'rgba(70,4,4,.75)' : 'rgba(40,2,2,.8)';
      g.beginPath(); g.ellipse(sx + fOX + Math.cos(a) * r, sy + Math.sin(a) * r / 2, size * (3 + Math.random() * 5), size * (1.5 + Math.random() * 2.5), 0, 0, 7); g.fill();
    }
  }

  function enter(d) {
    depth = d;
    lv = d === 0 ? L.genTown() : L.genLevel(d, (Date.now() & 0xffff) + d);
    L.blockMap(lv);
    mons = lv.mons; bossBar = null; focus = null; drops = []; corpses = []; shots = []; fires = []; floats = [];
    buildLevelArt();
    me.x = lv.start.x + 0.5; me.y = lv.start.y + 0.5; me.path = []; me.target = null; me.act = null;
    if (d > hero.deepest) hero.deepest = d;
    [cam.x, cam.y] = camTarget();
    save();
    say(d === 0 ? T.zone.town : `${T.zone[lv.zone]} · ${T.level(d)}`, '#e0b848');
    Juice.sfx('whoosh');
  }
  function camTarget() { const [sx, sy] = iso(me.x, me.y); return [sx - W / 2, sy - (H - HUD_H * 2) / 2 + 10]; }


  // ---------------------------------------------------------------- input
  let holdT = null, holdPos = null, downAt = 0;
  function screenToWorld(sx, sy) { const X = sx + cam.x, Y = sy + cam.y; return [(X / (TW / 2) + Y / (TH / 2)) / 2, (Y / (TH / 2) - X / (TW / 2)) / 2]; }
  function toCanvas(e) { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
  const HUD = () => {
    const y = OH - HUD_H, mid = OW / 2;
    return { alfajor: [mid - 47, y + 14, 22, 30], mate: [mid - 23, y + 14, 22, 30], molotov: [mid + 1, y + 14, 22, 30], bag: [mid + 25, y + 14, 22, 30], menu: [OW - 22, 0, 22, 18] };
  };
  const inRect = (x, y, r) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
  view.addEventListener('pointerdown', e => {
    if (paused) return;
    const [x, y] = toCanvas(e);
    const hud = HUD();
    for (const k in hud) if (inRect(x / 2, y / 2, hud[k])) return button(k);
    if (y / 2 > OH - HUD_H) return;
    downAt = now; holdPos = [x, y];
    tapWorld(x, y, true);
    clearInterval(holdT);
    holdT = setInterval(() => { if (now - downAt > 0.3 && holdPos && !me.target) tapWorld(holdPos[0], holdPos[1], false); }, 200);
  });
  view.addEventListener('pointermove', e => { if (holdPos) holdPos = toCanvas(e); });
  const release = () => { clearInterval(holdT); holdPos = null; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);

  function tapWorld(x, y, fresh) {
    // monsters first (screen-space box around the sprite), then objects, then ground
    if (fresh) {
      let best = null, bd = 1e9;
      for (const m of mons) {
        if (m.hp <= 0) continue;
        const [sx, sy] = iso(m.x, m.y), big = R3.actorScale(m.type), dx = x - (sx - cam.x), dy = y - (sy - cam.y - 24 * big);
        if (Math.abs(dx) < 20 * big && Math.abs(dy) < 30 * big && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = m; }
      }
      if (best) { me.target = best; me.act = null; focus = best; repath(Math.floor(best.x), Math.floor(best.y)); return; }
    }
    const [wx, wy] = screenToWorld(x, y), tx = Math.floor(wx), ty = Math.floor(wy);
    me.target = null;
    if (fresh) {
      const o = lv.objs.find(o => Math.abs(o.x + 0.5 - wx) < 0.9 && Math.abs(o.y + 0.5 - wy) < 0.9 && (o.k !== 'crate' || o.hp > 0));
      if (o) { me.act = o; repath(o.x, o.y); return; }
    }
    me.act = null;
    repath(tx, ty);
  }
  function repath(tx, ty) {
    const p = L.findPath(lv, Math.floor(me.x), Math.floor(me.y), tx, ty, 2500);
    if (p) me.path = p;
  }
  function button(k) {
    Juice.sfx('tap');
    if (k === 'bag') return openBag();
    if (k === 'menu') return openMenu();
    if (k === 'molotov') return throwMolotov();
    const s = L.stats(hero);
    if (hero[k] <= 0) return say(T.noPot(T.pot[k]), '#c86048');
    hero[k]--;
    if (k === 'alfajor') hero.hp = Math.min(s.maxHp, hero.hp + Math.round(s.maxHp * 0.5));
    else hero.ap = Math.min(s.maxAp, hero.ap + Math.round(s.maxAp * 0.6));
    Juice.sfx('pop'); Juice.haptic('light');
    const [sx, sy] = iso(me.x, me.y);
    fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2 - 10, k === 'alfajor' ? ['#e84848', '#f8a0a0'] : ['#4870e8', '#a0c0f8'], 14, 30, -20);
    save();
  }

  // ---------------------------------------------------------------- combat
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  function hurtMonster(m, dmg, how) {
    if (m.hp <= 0) return;
    m.hp -= dmg; m.flash = 0.12; m.awake = true;
    if (Math.random() < 0.3) splat(m.x + (Math.random() - 0.5) * 0.6, m.y + (Math.random() - 0.5) * 0.6, 0.5);
    const [sx, sy] = iso(m.x, m.y);
    fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2 - 10, ['#8a0a0a', '#5a0404', '#b01818'], 8, 40, 60);
    if (how !== 'fire') Juice.sfx('hit', { pitch: 0.8 + Math.random() * 0.4, volume: 0.6 });
    if (m.hp <= 0) kill(m);
  }
  function kill(m) {
    corpses.push({ x: m.x, y: m.y, type: m.type, dir: m.dir || 0 }); splat(m.x, m.y, m.boss ? 2.2 : 1.2);
    if (corpses.length > 90) corpses.shift();
    Juice.sfx('error', { pitch: 0.35, volume: 0.5 });
    const lvls = L.gainXp(hero, m.xp);
    if (lvls) { say(T.lvup(hero.lvl), '#e0b848'); Juice.sfx('win'); Juice.haptic('success'); const [sx, sy] = iso(me.x, me.y); fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2 - 12, ['#e0b848', '#f8e8a0'], 30, 60, -10); }
    if (m.type === 'bloater') { // pops: hurts everything around
      const [sx, sy] = iso(m.x, m.y);
      fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2 - 8, ['#6a7a30', '#8a9a40', '#4a0a0a'], 30, 70, 50); shake = 5; Juice.sfx('hit', { pitch: 0.5 });
      if (dist(m, me) < 1.9) hurtHero(L.MONS.bloater.boom + depth * 2);
      for (const o of mons) if (o !== m && o.hp > 0 && dist(o, m) < 1.9) hurtMonster(o, 10 + depth * 3, 'fire');
    }
    for (const l of L.loot(L.rng((Math.random() * 1e9) | 0), depth, m.boss)) drops.push(Object.assign({ x: m.x + (Math.random() - 0.5) * 0.8, y: m.y + (Math.random() - 0.5) * 0.8, t: 0 }, l));
    if (m.boss) {
      if (!hero.bosses.includes(m.type)) hero.bosses.push(m.type);
      say(T.bossDown, '#e0b848'); Juice.sfx('win'); shake = 8;
      if (m.type === 'lobo') { hero.won = true; save(); setTimeout(() => panel(`<h2>${T.won}</h2><p>${T.wonT}</p><button class="btn" data-a="close">${T.keep}</button>`), 1500); }
    }
    if (focus === m) focus = null;
    if (me.target === m) me.target = null;
    save();
  }
  function hurtHero(dmg) {
    const s = L.stats(hero), d = L.reduce(dmg, s.armor);
    hero.hp -= d; me.hurt = 0.15; shake = Math.max(shake, 3);
    Juice.haptic('medium'); Juice.sfx('hit', { pitch: 0.6, volume: 0.7 });
    const [sx, sy] = iso(me.x, me.y);
    fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2 - 10, ['#8a0a0a', '#b01818'], 6, 30, 60);
    if (hero.hp <= 0) dieHero();
  }
  function dieHero() {
    hero.hp = 0; paused = true;
    Juice.sfx('lose'); Juice.haptic('error');
    L.die(hero); save();
    setTimeout(() => panel(`<h2 class="bad">${T.dead}</h2><p>${T.deadT}</p><button class="btn" data-a="revive">${T.again}</button>`), 700);
  }
  function throwMolotov() {
    if (depth === 0) return;
    if (hero.ap < 8) return say(T.noAp, '#6888e8');
    let tgt = null, bd = 7;
    for (const m of mons) if (m.hp > 0 && dist(m, me) < bd && visible(me, m)) { bd = dist(m, me); tgt = m; }
    const to = tgt ? { x: tgt.x, y: tgt.y } : { x: me.x + Math.cos(me.dir * Math.PI / 4) * 3, y: me.y + Math.sin(me.dir * Math.PI / 4) * 3 };
    hero.ap -= 8;
    shots.push({ kind: 'molotov', x: me.x, y: me.y, fx: me.x, fy: me.y, tx: to.x, ty: to.y, t: 0, dur: 0.5 });
    Juice.sfx('whoosh');
  }
  function visible(a, b) { // grid line of sight
    let x0 = Math.floor(a.x), y0 = Math.floor(a.y); const x1 = Math.floor(b.x), y1 = Math.floor(b.y);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 60; n++) {
      if (x0 === x1 && y0 === y1) return true;
      if (lv.t[y0 * lv.W + x0] === L.WALL) return false;
      const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return false;
  }

  // movement with wall sliding on the byte grid
  function moveToward(a, tx, ty, speed, dt) {
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d < 0.001) return true;
    const step = Math.min(d, speed * dt), nx = a.x + dx / d * step, ny = a.y + dy / d * step;
    const free = (x, y) => !lv.block[Math.floor(y) * lv.W + Math.floor(x)];
    if (free(nx, ny)) { a.x = nx; a.y = ny; } else if (free(nx, a.y)) a.x = nx; else if (free(a.x, ny)) a.y = ny;
    a.dir = dirOf(dx, dy);
    return step >= d - 0.001;
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    const s = L.stats(hero);
    hero.ap = Math.min(s.maxAp, hero.ap + dt * 0.35);
    hero.hp = Math.min(s.maxHp, hero.hp + dt * (depth === 0 ? 2 : 0.15));
    me.atkT -= dt; me.swing -= dt; me.hurt -= dt;
    // target: chase then swing
    const t = me.target;
    if (t && t.hp > 0) {
      const reach = 1.05 + t.r * 0.35;
      if (dist(me, t) <= reach) {
        me.path = [];
        me.dir = dirOf(t.x - me.x, t.y - me.y);
        if (me.atkT <= 0) {
          me.atkT = s.atk; me.swing = 0.3;
          Juice.sfx('whoosh', { volume: 0.4, pitch: 1.6 });
          setTimeout(() => {
            if (t.hp <= 0 || dist(me, t) > reach + 0.4) return;
            if (Math.random() < 0.87) {
              const dmg = rnd(s.dmg[0], s.dmg[1]);
              hurtMonster(t, dmg);
              if (s.steal) hero.hp = Math.min(s.maxHp, hero.hp + dmg * s.steal / 100);
              shake = Math.max(shake, 1.5);
            } else { const [sx, sy] = iso(t.x, t.y); floatAt(sx, sy - 56, lang === 'es' ? 'FALLO' : 'MISS', '#a8a090'); }
          }, 110);
        }
      } else if (!me.path.length || (me.repathT = (me.repathT || 0) - dt) < 0) { me.repathT = 0.35; repath(Math.floor(t.x), Math.floor(t.y)); }
    } else if (t) me.target = null;
    // walk the path
    if (me.path.length) {
      const [nx, ny] = me.path[0];
      if (moveToward(me, nx + 0.5, ny + 0.5, 3.3, dt)) me.path.shift();
      me.walkT += dt;
    } else me.walkT = 0;
    // arrived at an object?
    if (me.act && !me.path.length) {
      const o = me.act;
      if (Math.max(Math.abs(Math.floor(me.x) - o.x), Math.abs(Math.floor(me.y) - o.y)) <= 1) { me.act = null; useObj(o); }
    }
    // pick up what we walk over
    for (const d of drops) {
      d.t += dt;
      if (d.t < 0.4 || Math.hypot(d.x - me.x, d.y - me.y) > 0.7) continue;
      if (d.gold) { hero.gold += d.gold; const [sx, sy] = iso(d.x, d.y); floatAt(sx, sy - 30, T.pickup(d.gold), '#e0c050'); Juice.sfx('coin', { volume: 0.5 }); d.gone = 1; }
      else if (d.pot) { if (hero[d.pot] < L.BELT_MAX) { hero[d.pot]++; Juice.sfx('pop'); d.gone = 1; } }
      else if (d.item) {
        if (hero.inv.length >= L.INV_MAX) { if (!d.warned) { say(T.bagFull, '#c86048'); d.warned = 1; } }
        else { hero.inv.push(d.item); say(itemName(d.item), RAR[d.item.rar]); Juice.sfx(d.item.rar ? 'coin' : 'pop'); d.gone = 1; }
      }
      if (d.gone) save();
    }
    drops = drops.filter(d => !d.gone);
    updateMonsters(dt);
    updateShots(dt);
    for (const f of fires) {
      f.t -= dt; f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.4; for (const m of mons) if (m.hp > 0 && dist(m, f) < 1.7) hurtMonster(m, Math.round(s.molotov * 0.35), 'fire'); }
      if (Math.random() < 0.6) { const [sx, sy] = iso(f.x + (Math.random() - 0.5) * 2.4, f.y + (Math.random() - 0.5) * 2.4); fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2, ['#f08020', '#f8d050', '#c84010'], 1, 12, -40); }
    }
    fires = fires.filter(f => f.t > 0);
    for (const f of floats) f.t -= dt * 0.8;
    floats = floats.filter(f => f.t > 0);
    if (toast && (toast.t -= dt) <= 0) toast = null;
    fx.step(dt);
    const [tx, ty] = camTarget(); cam.x += (tx - cam.x) * Math.min(1, dt * 8); cam.y += (ty - cam.y) * Math.min(1, dt * 8);
    shake = Math.max(0, shake - dt * 20);
  }
  function updateMonsters(dt) {
    let groan = false;
    for (const m of mons) {
      if (m.hp <= 0) continue;
      m.t -= dt; m.flash = (m.flash || 0) - dt; m.anim = (m.anim || 0) + dt;
      const d = dist(m, me), b = L.MONS[m.type];
      if (!m.awake) { if (d < 6.5 && visible(m, me)) { m.awake = true; groan = true; } else continue; }
      if (m.boss) { bossBar = m; if ((m.summonT -= dt) <= 0 && mons.filter(o => o.hp > 0).length < 40) { m.summonT = 11; for (let i = 0; i < 2; i++) { const o = L.makeMonster(b.summon, depth, m.x + (i ? 1 : -1) * 0.8, m.y + 0.6, lv.nextId++); if (!lv.block[Math.floor(o.y) * lv.W + Math.floor(o.x)]) { o.awake = true; mons.push(o); } } Juice.sfx('error', { pitch: 0.3 }); } }
      const reach = 0.9 + m.r * 0.3;
      const ranged = (b.ranged || b.spit) && d < 5.5 && d > 1.8 && visible(m, me);
      if (d <= reach || (ranged && m.t <= 0 && (b.ranged || Math.random() < 0.02))) {
        m.dir = dirOf(me.x - m.x, me.y - m.y);
        if (m.t <= 0) {
          m.t = m.cd; m.swing = 0.35;
          if (d <= reach) setTimeout(() => { if (m.hp > 0 && dist(m, me) <= reach + 0.5 && hero.hp > 0 && Math.random() < 0.8) hurtHero(rnd(m.dmg[0], m.dmg[1])); }, 150);
          else { shots.push({ kind: m.type === 'spitter' ? 'spit' : 'harpoon', x: m.x, y: m.y, fx: m.x, fy: m.y, tx: me.x, ty: me.y, t: 0, dur: d / 6, dmg: rnd(m.dmg[0], m.dmg[1]) }); Juice.sfx('whoosh', { pitch: 0.6, volume: 0.5 }); }
        }
        if (b.ranged && d > reach) continue;
        if (d <= reach) continue;
      }
      m.swing = (m.swing || 0) - dt;
      if ((m.pathT = (m.pathT || Math.random() * 0.5) - dt) <= 0) { m.pathT = 0.5 + Math.random() * 0.3; m.path = L.findPath(lv, Math.floor(m.x), Math.floor(m.y), Math.floor(me.x), Math.floor(me.y), 700) || []; }
      if (m.path && m.path.length) {
        const [nx, ny] = m.path[0];
        const goal = m.path.length === 1 ? [me.x, me.y] : [nx + 0.5, ny + 0.5];
        if (moveToward(m, goal[0], goal[1], m.speed, dt) && m.path.length > 1) m.path.shift();
      }
      for (const o of mons) if (o !== m && o.hp > 0) { const dd = dist(o, m); if (dd < 0.55 && dd > 0.001) { m.x += (m.x - o.x) / dd * 0.02; m.y += (m.y - o.y) / dd * 0.02; } }
      if (d < 0.6) { m.x += (m.x - me.x) / (d || 1) * 0.03; m.y += (m.y - me.y) / (d || 1) * 0.03; }
    }
    if (groan) Juice.sfx('error', { pitch: 0.3 + Math.random() * 0.15, volume: 0.45 });
    if (bossBar && bossBar.hp <= 0) bossBar = null;
  }
  function updateShots(dt) {
    for (const p of shots) {
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      p.x = p.fx + (p.tx - p.fx) * k; p.y = p.fy + (p.ty - p.fy) * k; p.z = Math.sin(k * Math.PI) * (p.kind === 'molotov' ? 18 : 6);
      if (k < 1) continue;
      p.done = 1;
      const [sx, sy] = iso(p.x, p.y);
      if (p.kind === 'molotov') {
        fires.push({ x: p.x, y: p.y, t: 3, tick: 0 });
        fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2, ['#f08020', '#f8d050', '#c84010', '#8a8a8a'], 30, 60, 30);
        Juice.sfx('hit', { pitch: 0.4 }); shake = 4;
      } else if (Math.hypot(me.x - p.x, me.y - p.y) < 0.8) hurtHero(p.dmg);
      else fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2, p.kind === 'spit' ? ['#a8d040', '#6a8a20'] : ['#9a9aa0'], 6, 20, 30);
    }
    shots = shots.filter(p => !p.done);
  }
  function useObj(o) {
    if (o.k === 'down') { if (depth === 0) { if (hero.deepest > 1) return openWay(); return enter(1); } return enter(depth + 1); }
    if (o.k === 'up') return enter(0);
    if (o.k === 'npc') return o.who === 'chola' ? openChola() : openTano();
    if (o.k === 'crate' && o.hp > 0) {
      o.hp = 0; L.blockMap(lv); lv.block[o.y * lv.W + o.x] = 0;
      lv.objs = lv.objs.filter(x => x !== o);
      const [sx, sy] = iso(o.x + 0.5, o.y + 0.5);
      fx.burst((sx - cam.x) / 2, (sy - cam.y) / 2 - 6, ['#7a5a30', '#5a4020', '#3a2810'], 16, 50, 80);
      Juice.sfx('hit'); Juice.haptic('light');
      for (const l of L.crateLoot(L.rng((Math.random() * 1e9) | 0), depth)) drops.push(Object.assign({ x: o.x + 0.5 + (Math.random() - 0.5) * 0.6, y: o.y + 0.5 + (Math.random() - 0.5) * 0.6, t: 0 }, l));
    }
  }

  // ---------------------------------------------------------------- draw
  function flame(g, x, y, s) {
    for (let i = 0; i < 6; i++) {
      const t = now * 9 + i * 1.7, fx0 = x + Math.sin(t) * s * 0.3 + (i - 2.5) * s * 0.22, h = s * (1.3 + Math.sin(t * 1.3) * 0.45);
      g.fillStyle = ['#f8e070', '#f09028', '#c8401a'][i % 3]; g.globalAlpha = 0.85;
      g.beginPath(); g.ellipse(fx0, y - h / 2, s * 0.28, h / 2, 0, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  function glow(g, x, y, r, col) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalCompositeOperation = 'source-over';
  }
  const EMIT = { barrel_fire: [[0, 0, 0.55, 7]], bonfire: [[0, 0, 0.15, 12]], candles: [0, 1, 2, 3, 4].map(i => [Math.cos(i / 5 * 6.283) * 0.2, Math.sin(i / 5 * 6.283) * 0.2, 0.82, 2.2]), lamp: [[0.24, 0, 1.78, -1]] };
  function draw() {
    genBudget = 4;
    const g = wctx, s = L.stats(hero);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const ox = Math.round(cam.x + (Math.random() - 0.5) * shake), oy = Math.round(cam.y + (Math.random() - 0.5) * shake);
    g.drawImage(floorC, -ox - fOX, -oy);
    const list = [], pd = me.x + me.y, [psx, psy] = iso(me.x, me.y);
    const onScreen = (x, y, pad = 120) => x > -pad && x < W + pad && y > -pad && y < H + pad * 1.6;
    for (const sg of segs) {
      const x = sg.x - ox, y = sg.y - oy;
      if (x < -30 || x > W + 4 || y < -90 || y > H + 4) continue;
      const base = sg.y + sg.img.height;
      const a = !sg.low && sg.d > pd && Math.abs(sg.x + 12 - psx) < 44 && base > psy - 4 && base < psy + 96 ? 0.3 : 1;
      list.push({ d: sg.d, img: sg.img, x, y, a });
    }
    for (const p of lv.props) { const [sx, sy] = iso(p.x + 0.5, p.y + 0.5); if (onScreen(sx - ox, sy - oy)) list.push({ d: p.x + p.y + 1, img: propImg(p.k, (p.x * 7 + p.y) % 4), x: sx - 52 - ox, y: sy - 110 - oy, p }); }
    for (const o of lv.objs) {
      const [sx, sy] = iso(o.x + 0.5, o.y + 0.5); if (!onScreen(sx - ox, sy - oy)) continue;
      if (o.k === 'npc') list.push({ d: o.x + o.y + 1, actor: o.who, dir: o.who === 'chola' ? 3 : 1, anim: 'idle', frame: 0, x: sx - ox, y: sy - oy, label: T[o.who] });
      else list.push({ d: o.k === 'down' ? o.x + o.y - 0.4 : o.x + o.y + 1, img: propImg(o.k, 0), x: sx - 52 - ox, y: sy - 110 - oy });
    }
    for (const c of corpses) { const [sx, sy] = iso(c.x, c.y); if (onScreen(sx - ox, sy - oy)) list.push({ d: c.x + c.y - 0.45, actor: c.type, dir: c.dir, anim: 'dead', frame: 0, x: sx - ox, y: sy - oy, noShadow: 1 }); }
    for (const d of drops) { const [sx, sy] = iso(d.x, d.y); list.push({ d: d.x + d.y, drop: d, x: sx - ox, y: sy - oy }); }
    for (const m of mons) if (m.hp > 0) {
      const [sx, sy] = iso(m.x, m.y); if (!onScreen(sx - ox, sy - oy)) continue;
      const moving = m.path && m.path.length && !(m.swing > 0);
      list.push({ d: m.x + m.y, actor: m.type, x: sx - ox, y: sy - oy, dir: m.dir || 0, anim: m.swing > 0 ? 'atk' : moving ? 'walk' : 'idle',
        frame: m.swing > 0 ? Math.min(3, (1 - m.swing / 0.35) * 4 | 0) : moving ? ((m.anim * m.speed * 5 | 0) % 8) : 0, flash: m.flash > 0 });
    }
    list.push({ d: me.x + me.y, actor: 'hero', x: psx - ox, y: psy - oy, dir: me.dir, anim: me.swing > 0 ? 'atk' : me.walkT > 0 ? 'walk' : 'idle',
      frame: me.swing > 0 ? Math.min(3, (1 - me.swing / 0.3) * 4 | 0) : me.walkT > 0 ? ((me.walkT * 13 | 0) % 8) : 0, flash: me.hurt > 0, weapon: hero.eq.weapon && hero.eq.weapon.base });
    for (const p of shots) { const [sx, sy] = iso(p.x, p.y); list.push({ d: p.x + p.y, shot: p, x: sx - ox, y: sy - oy - p.z * 2 }); }
    list.sort((a, b) => a.d - b.d);
    for (const e of list) {
      if (e.img) { g.globalAlpha = e.a || 1; g.drawImage(e.img, e.x, e.y); g.globalAlpha = 1; }
      else if (e.actor) {
        const sc = R3.actorScale(e.actor);
        if (!e.noShadow) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(e.x, e.y, 13 * sc, 6 * sc, 0, 0, 7); g.fill(); }
        const im = actorImg(e.actor, e.dir, e.anim, e.frame, e.weapon);
        g.drawImage(im, e.x - im.ax, e.y - im.ay);
        if (e.flash) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55; g.drawImage(im, e.x - im.ax, e.y - im.ay); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      } else if (e.drop) {
        const d = e.drop, bob = Math.round(Math.sin(now * 4 + d.x * 7) * 2), k = d.gold ? 'gold' : d.pot || 'item';
        g.drawImage(iconImg(k), e.x - 14, e.y - 22 + bob, 28, 24);
        if (d.item && d.item.rar) { g.fillStyle = RAR[d.item.rar]; g.globalAlpha = 0.5 + Math.sin(now * 6) * 0.3; g.fillRect(e.x - 1, e.y - 30 + bob, 3, 3); g.globalAlpha = 1; }
      } else if (e.shot) {
        const p = e.shot, x = e.x, y = e.y - 16;
        if (p.kind === 'molotov') { g.fillStyle = '#3a7a4a'; g.fillRect(x - 2, y - 3, 5, 8); g.fillStyle = '#f08020'; g.fillRect(x - 1, y - 7, 3, 4); }
        else if (p.kind === 'spit') { g.fillStyle = '#a8d040'; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, 7); g.fill(); }
        else { g.strokeStyle = '#b0b0b8'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 10, y + 2); g.lineTo(x + 10, y - 2); g.stroke(); }
      }
    }
    // ---- lights → low-res mask, multiplied over the frame (smooth torch falloff)
    const lights = [{ x: me.x, y: me.y, r: s.light + 1, c: [1, 0.86, 0.66], i: 1.35 + Math.sin(now * 11) * 0.03 }];
    for (const p of lv.props) { const lr = L.LIGHT_PROPS[p.k]; if (lr) lights.push({ x: p.x + 0.5, y: p.y + 0.5, r: lr * (1 + Math.sin(now * 9 + p.x) * 0.05), c: p.k === 'lamp' ? [1, 0.9, 0.65] : [1, 0.55, 0.25], i: 1.1 }); }
    for (const sc of sconces) lights.push({ x: sc.x, y: sc.y, r: 2.6, c: lv.zone === 'catedral' ? [0.9, 0.35, 0.45] : [1, 0.7, 0.4], i: 0.7 });
    for (const f of fires) lights.push({ x: f.x, y: f.y, r: 3.6, c: [1, 0.55, 0.25], i: 1.2 });
    for (const p of shots) if (p.kind === 'molotov') lights.push({ x: p.x, y: p.y, r: 2.2, c: [1, 0.6, 0.3], i: 0.9 });
    const act = lights.filter(l => { const [sx, sy] = iso(l.x, l.y); return sx - ox > -l.r * 26 - 40 && sx - ox < W + l.r * 26 + 40 && sy - oy > -l.r * 13 - 40 && sy - oy < H + l.r * 13 + 120; });
    const amb = depth === 0 ? [0.26, 0.28, 0.4] : [0.05, 0.045, 0.06], Dm = maskImg.data;
    for (let my = 0; my < MH; my++) for (let mx = 0; mx < MW; mx++) {
      const X = (mx * 4 + ox) / 24, Y = (my * 4 + oy) / 12, wx = (X + Y) / 2, wy = (Y - X) / 2;
      let r = amb[0], gg = amb[1], b = amb[2];
      for (const l of act) {
        const dx = wx - l.x, dy = wy - l.y, d2 = dx * dx + dy * dy; if (d2 >= l.r * l.r) continue;
        const v = Math.pow(1 - Math.sqrt(d2) / l.r, 1.25) * l.i; r += l.c[0] * v; gg += l.c[1] * v; b += l.c[2] * v;
      }
      const o = (my * MW + mx) * 4; Dm[o] = Math.min(255, r * 255); Dm[o + 1] = Math.min(255, gg * 255); Dm[o + 2] = Math.min(255, b * 255); Dm[o + 3] = 255;
    }
    mg.putImageData(maskImg, 0, 0);
    vg.globalCompositeOperation = 'source-over'; vg.drawImage(wc, 0, 0);
    vg.imageSmoothingEnabled = true; vg.globalCompositeOperation = 'multiply'; vg.drawImage(mc, 0, 0, MW * 4, MH * 4); vg.globalCompositeOperation = 'source-over';
    // emissive bits on top of the darkness
    for (const e of list) if (e.p && EMIT[e.p.k]) for (const [ex, ey, ez, sz] of EMIT[e.p.k]) {
      const [sx, sy] = iso(e.p.x + 0.5, e.p.y + 0.5), [dx, dy] = R3.proj(ex, ey, ez), X = sx - ox + dx, Y = sy - oy + dy;
      if (sz < 0) glow(vg, X, Y, 26, 'rgba(255,220,150,.55)'); else { glow(vg, X, Y - sz, sz * 3, 'rgba(255,140,50,.35)'); flame(vg, X, Y, sz); }
    }
    for (const f of fires) { const [sx, sy] = iso(f.x, f.y); glow(vg, sx - ox, sy - oy - 8, 60, 'rgba(255,120,40,.35)'); for (let i = 0; i < 5; i++) { const a = i * 1.26 + now * 0.7, r = 16 + (i % 2) * 12; flame(vg, sx - ox + Math.cos(a) * r, sy - oy + Math.sin(a) * r / 2, 6 + (i % 3) * 2); } }
    for (const p of shots) if (p.kind === 'molotov') { const [sx, sy] = iso(p.x, p.y); flame(vg, sx - ox, sy - oy - p.z * 2 - 22, 3); }
    // overlay (half resolution): particles, floats, labels, HUD
    og.clearRect(0, 0, OW, OH);
    fx.draw(og);
    for (const f of floats) { const w = Pixel.textWidth(f.str); Pixel.text(og, f.str, Math.round((f.x - ox) / 2 - w / 2), Math.round((f.y - oy) / 2 - (1 - f.t) * 10), 1, f.col); }
    for (const e of list) if (e.label) { const w = Pixel.textWidth(e.label); Pixel.text(og, e.label, Math.round(e.x / 2 - w / 2), Math.round(e.y / 2 - 34), 1, '#e0b848'); }
    drawHud(s);
    vg.imageSmoothingEnabled = false; vg.drawImage(ovc, 0, 0, OW * 2, OH * 2);
  }

  function orb(g, cx, cy, R, frac, ramp) {
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = x * x + y * y; if (d > R * R) continue;
      const filled = (R - y) / (2 * R) <= frac;
      let c;
      if (filled) { const v = -0.5 * x / R - 0.5 * y / R + 0.5 + bay(x + 50, y + 50) * 0.35; c = ramp[v < 0.25 ? 0 : v < 0.55 ? 1 : v < 0.85 ? 2 : 3]; }
      else c = bay(x + 50, y + 50) > 0.8 ? '#1a1612' : '#0c0a08';
      if (d > (R - 1) * (R - 1)) c = '#6a5a44';
      px1(g, cx + x, cy + y, c);
    }
    px1(g, cx - (R >> 1), cy - (R >> 1) - 1, '#f8f0e0', 2, 1); px1(g, cx - (R >> 1) - 1, cy - (R >> 1), '#f8f0e0', 1, 2);
  }
  function drawHud(s) {
    const g = og, W = OW, H = OH, y0 = H - HUD_H;
    // stone panel
    for (let y = y0; y < H; y++) for (let x = 0; x < W; x += 1) { const h2 = hash(x >> 1, y >> 1); px1(g, x, y, y === y0 ? '#8a7a60' : h2 > 0.85 ? '#3a3228' : h2 < 0.1 ? '#1a1612' : '#2a241c'); }
    // xp bar
    const xf = hero.xp / L.xpNext(hero.lvl); px1(g, 40, y0 + 4, '#0c0a08', W - 80, 4); px1(g, 40, y0 + 4, '#c8a848', Math.round((W - 80) * xf), 4);
    Pixel.text(g, `${T.lvl}${hero.lvl}`, 40, y0 - 9, 1, '#c8a848');
    const gtxt = `${hero.gold}$`; Pixel.text(g, gtxt, W - 40 - Pixel.textWidth(gtxt), y0 - 9, 1, '#e0c050');
    orb(g, 19, H - 22, 17, Math.max(0, hero.hp / s.maxHp), ['#3a0404', '#7a0a0a', '#b81818', '#e84a3a']);
    orb(g, W - 20, H - 22, 17, Math.max(0, hero.ap / s.maxAp), ['#04083a', '#0a1a7a', '#1838b8', '#4a78e8']);
    const hud = HUD();
    for (const k of ['alfajor', 'mate', 'molotov', 'bag']) {
      const [x, y, w, h] = hud[k];
      px1(g, x, y, '#4a4034', w, h); px1(g, x + 1, y + 1, '#120e0a', w - 2, h - 2);
      icon(g, k, x + w / 2, y + 11);
      const n = k === 'molotov' ? (depth ? '8' : '-') : k === 'bag' ? `${hero.inv.length}` : `${hero[k]}`;
      Pixel.text(g, n, x + Math.round((w - Pixel.textWidth(n)) / 2), y + h - 9, 1, k === 'molotov' ? (hero.ap >= 8 ? '#6888e8' : '#3a3a48') : '#d8ccb0');
    }
    // top: zone name, menu
    const zn = depth === 0 ? T.zone.town : `${T.zone[lv.zone]} ${depth}`;
    Pixel.text(g, zn, 3, 3, 1, '#a89878');
    const [mx, my] = HUD().menu; Pixel.text(g, Pixel.ICON.menu, mx + 6, my + 3, 1, '#a89878');
    // enemy name + life (Diablo-style top bar)
    const m = focus && focus.hp > 0 ? focus : bossBar;
    if (m && m.hp > 0) {
      const name = T.m[m.type], w = Math.min(W - 20, Math.max(80, Pixel.textWidth(name) + 8));
      px1(g, (W - w) >> 1, 14, '#000', w, 14); px1(g, (W - w) >> 1, 14, '#5a0a0a', Math.round(w * m.hp / m.max), 14);
      Pixel.text(g, name, (W - Pixel.textWidth(name)) >> 1, 18, 1, m.boss ? '#e0b848' : '#e8dcc0');
    }
    if (toast) {
      const lines = [''];
      for (const wd of toast.msg.split(' ')) { const tryL = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + wd : wd; if (Pixel.textWidth(tryL) > W - 8 && lines[lines.length - 1]) lines.push(wd); else lines[lines.length - 1] = tryL; }
      lines.forEach((ln, i) => Pixel.text(g, ln, (W - Pixel.textWidth(ln)) >> 1, y0 - 24 - (lines.length - i) * 9, 1, toast.col));
    }
  }


  // ---------------------------------------------------------------- panels (DOM)
  const pnl = document.getElementById('panel'), box = document.getElementById('box');
  function panel(html) { box.innerHTML = html; pnl.hidden = false; paused = true; release(); }
  function closePanel() { pnl.hidden = true; paused = false; last = performance.now(); }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function itemStats(it) {
    const rows = [it.dmg ? `${T.dmg} ${it.dmg[0]}-${it.dmg[1]}` : `${T.armor} ${it.ar}`];
    for (const k in it.aff) rows.push(`<span class="aff">${T.aff[k](it.aff[k])}</span>`);
    return rows.join('<br>');
  }
  let bagMode = 'bag';
  function openBag(mode = 'bag') {
    bagMode = mode;
    const s = L.stats(hero);
    const eq = ['weapon', 'body', 'head'].map(k => { const it = hero.eq[k]; return `<div class="slot"><small>${T.slot[k]}</small>${it ? `<b style="color:${RAR[it.rar]}">${esc(itemName(it))}</b><span>${itemStats(it)}</span>` : `<i>${T.empty}</i>`}</div>`; }).join('');
    const inv = hero.inv.map((it, i) => `<button class="it" data-a="item" data-i="${i}"><b style="color:${RAR[it.rar]}">${esc(itemName(it))}</b><span>${it.dmg ? `${T.dmg} ${it.dmg[0]}-${it.dmg[1]}` : `${T.armor} ${it.ar}`}${mode === 'sell' ? ` · ${it.value}$` : ''}</span></button>`).join('') || `<p class="muted">${T.empty}</p>`;
    panel(`<h2>${mode === 'sell' ? T.tano : T.bag}</h2>
      ${mode === 'sell' ? `<p class="muted">${T.sellT}</p>` : `<div class="stats">${T.dmg} ${s.dmg[0]}-${s.dmg[1]} · ${T.armor} ${s.armor} · ${T.life} ${Math.ceil(hero.hp)}/${s.maxHp} · ${T.stam} ${Math.floor(hero.ap)}/${s.maxAp}<br>${T.xp} ${hero.xp}/${L.xpNext(hero.lvl)} · ${hero.gold} ${T.gold}</div><div class="eq">${eq}</div>`}
      <div class="inv">${inv}</div><div class="row"><span class="muted">${hero.inv.length}/${L.INV_MAX}</span><button class="btn" data-a="close">${T.close}</button></div>`);
  }
  function openItem(i) {
    const it = hero.inv[i], cur = hero.eq[it.slot];
    panel(`<h2 style="color:${RAR[it.rar]}">${esc(itemName(it))}</h2><p class="muted">${T.slot[it.slot]}</p><p>${itemStats(it)}</p>
      ${cur ? `<p class="muted">${T.worn}: ${esc(itemName(cur))}<br>${itemStats(cur)}</p>` : ''}
      <div class="row">${bagMode === 'sell' ? `<button class="btn" data-a="sell" data-i="${i}">${T.sell} ${it.value}$</button>` : `<button class="btn" data-a="equip" data-i="${i}">${T.equip}</button><button class="btn ghost" data-a="drop" data-i="${i}">${T.drop}</button>`}
      <button class="btn ghost" data-a="back">${T.close}</button></div>`);
  }
  function openChola() {
    const s = L.stats(hero); hero.hp = s.maxHp; hero.ap = s.maxAp; save();
    Juice.sfx('win');
    panel(`<h2>${T.chola}</h2><p>${T.cholaHi}</p>
      <div class="inv">${['alfajor', 'mate'].map(k => `<button class="it" data-a="pot" data-k="${k}"><b>${T.potD[k]}</b><span>${L.PRICE[k]}$ · ${hero[k]}/${L.BELT_MAX}</span></button>`).join('')}</div>
      <div class="row"><span class="gold">${hero.gold}$</span><button class="btn" data-a="close">${T.close}</button></div>`);
  }
  let stock = [], stockAt = -1;
  function openTano() {
    if (stockAt !== hero.deepest + hero.lvl * 100) { stockAt = hero.deepest + hero.lvl * 100; const r = L.rng((Math.random() * 1e9) | 0); stock = Array.from({ length: 5 }, (_, i) => L.makeItem(r, Math.max(1, hero.deepest), { slot: ['weapon', 'body', 'weapon', 'head', 'weapon'][i], rarity: i > 2 ? 1 : 0 })); }
    panel(`<h2>${T.tano}</h2><p>${T.tanoHi}</p><p class="muted">${T.shop}</p>
      <div class="inv">${stock.map((it, i) => `<button class="it" data-a="buy" data-i="${i}" ${hero.gold < L.buyPrice(it) ? 'disabled' : ''}><b style="color:${RAR[it.rar]}">${esc(itemName(it))}</b><span>${itemStats(it).replace(/<br>/g, ' · ')} · ${L.buyPrice(it)}$</span></button>`).join('')}</div>
      <div class="row"><span class="gold">${hero.gold}$</span><button class="btn ghost" data-a="sellmode">${T.sell}</button><button class="btn" data-a="close">${T.close}</button></div>`);
  }
  function openWay() {
    const btns = []; for (let d = 1; d <= Math.min(L.MAX_DEPTH, hero.deepest); d++) btns.push(`<button class="btn ${d === hero.deepest ? '' : 'ghost'} lvb" data-a="go" data-d="${d}">${d}</button>`);
    panel(`<h2>${T.way}</h2><p class="muted">${T.wayD}</p><div class="zones">${L.ZONES.map((zn, i) => `<div><small>${T.zone[zn]}</small><div class="lvrow">${btns.slice(i * 3, i * 3 + 3).join('')}</div></div>`).join('')}</div><button class="btn ghost" data-a="close">${T.close}</button>`);
  }
  function openMenu() {
    panel(`<h2>${T.menu}</h2><p class="muted">${T.deepest}: ${hero.deepest} · ${T.lvl} ${hero.lvl}</p>
      <button class="btn" data-a="close">${T.resume}</button><button class="btn ghost" data-a="mute">${T.sound}: ${Juice.muted ? 'OFF' : 'ON'}</button><button class="btn ghost" data-a="quit">${T.quit}</button>`);
  }
  function openTitle(canCont) {
    panel(`<h1>MAR DEL<br>MUERTO</h1><p class="muted">${T.sub}</p><p>${T.story}</p>
      ${canCont ? `<button class="btn" data-a="cont">${T.cont} · ${T.lvl}${hero.lvl}</button>` : ''}<button class="btn ${canCont ? 'ghost' : ''}" data-a="new">${T.newG}</button>`);
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, i = +b.dataset.i;
    Juice.sfx('tap');
    if (a === 'close') closePanel();
    else if (a === 'new') { hero = L.newHero(); started = true; closePanel(); enter(0); say(T.howto, '#e8dcc0'); toast.t = 6; }
    else if (a === 'cont') { started = true; closePanel(); }
    else if (a === 'revive') { closePanel(); enter(0); }
    else if (a === 'item') openItem(i);
    else if (a === 'back') openBag(bagMode);
    else if (a === 'equip') { L.equip(hero, i); Juice.sfx('coin'); save(); openBag(); }
    else if (a === 'drop') { hero.inv.splice(i, 1); save(); openBag(); }
    else if (a === 'sell') { const [it] = hero.inv.splice(i, 1); hero.gold += it.value; Juice.sfx('coin'); save(); openBag('sell'); }
    else if (a === 'sellmode') openBag('sell');
    else if (a === 'buy') { const it = stock[i], p = L.buyPrice(it); if (hero.gold >= p && hero.inv.length < L.INV_MAX) { hero.gold -= p; hero.inv.push(it); stock.splice(i, 1); Juice.sfx('coin'); save(); openTano(); } else say(T.bagFull); }
    else if (a === 'pot') { const k = b.dataset.k; if (hero.gold >= L.PRICE[k] && hero[k] < L.BELT_MAX) { hero.gold -= L.PRICE[k]; hero[k]++; Juice.sfx('coin'); save(); openChola(); } else Juice.sfx('error'); }
    else if (a === 'go') { closePanel(); enter(+b.dataset.d); }
    else if (a === 'mute') { Juice.setMuted(!Juice.muted); openMenu(); }
    else if (a === 'quit') { save(); openTitle(true); }
  });


  // ---------------------------------------------------------------- loop
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!paused && lv) { now += dt; update(dt); }
    if (lv) draw();
    requestAnimationFrame(frame);
  }
  enter(0); // the camp at night behind the title
  openTitle(!!saved0);
  requestAnimationFrame(frame);
  window.__mdm = { L, get hero() { return hero; }, get mons() { return mons; }, get me() { return me; }, get lv() { return lv; }, enter, get paused() { return paused; },
    tap: (x, y) => { const [sx, sy] = iso(x, y), r = view.getBoundingClientRect(); return [r.left + (sx - cam.x) / W * r.width, r.top + (sy - cam.y) / H * r.height]; } };
})();
