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

  // ---------------------------------------------------------------- pixel helpers
  const TW = 24, TH = 12, WH = 26, HUD_H = 50;
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const shade = (c, f) => '#' + hex(c).map(v => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')).join('');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
  const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
  function fillPoly(g, pts, col) { // crisp scanline fill
    g.fillStyle = col;
    const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y < y1; y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, y, b - a, 1); }
    }
  }
  // Axis-aligned box on the iso ground: centre (cx,cy) in screen px, half sizes sx,sy in tiles, height h px.
  function isoBox(g, cx, cy, sx, sy, h, top, left, right) {
    const P = (dx, dy, z) => [cx + (dx - dy) * TW / 2, cy + (dx + dy) * TH / 2 - z];
    fillPoly(g, [P(-sx, sy, 0), P(sx, sy, 0), P(sx, sy, h), P(-sx, sy, h)], left);
    fillPoly(g, [P(sx, sy, 0), P(sx, -sy, 0), P(sx, -sy, h), P(sx, sy, h)], right);
    fillPoly(g, [P(-sx, -sy, h), P(sx, -sy, h), P(sx, sy, h), P(-sx, sy, h)], top);
  }
  const px1 = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  // ---------------------------------------------------------------- tiles per zone
  const ZT = { // floor ramp [dark, mid, light], wall face, wall top, accent
    town: { fl: ['#5a4a35', '#7a6648', '#8e7a58'], wall: '#5c5048', top: '#3a322c', acc: '#8a3a20' },
    rambla: { fl: ['#4a4238', '#6a5e4c', '#7e7260'], wall: '#a89878', top: '#5a5040', acc: '#2a2420' },
    peatonal: { fl: ['#3c3c40', '#56565a', '#6a6a6c'], wall: '#7a6a5a', top: '#403830', acc: '#7a2a22' },
    puerto: { fl: ['#3a3024', '#54442e', '#665438'], wall: '#5a5a58', top: '#3a3834', acc: '#8a4a20' },
    catedral: { fl: ['#2c2a2c', '#403c40', '#524c50'], wall: '#4a3c38', top: '#2a2224', acc: '#6a1a1a' },
  };
  const tileCache = {};
  function tiles(zone) {
    if (tileCache[zone]) return tileCache[zone];
    const z = ZT[zone], out = { floor: [], wall: [], stub: [], water: [] };
    for (let v = 0; v < 4; v++) {
      const [c, g] = canvas(TW, TH);
      for (let j = 0; j < TH; j++) {
        const w = j < 6 ? (j + 1) * 2 : (12 - j) * 2;
        for (let i = 12 - w; i < 12 + w; i++) {
          const u = (i - 12) / 24 + j / 12, q = j / 12 - (i - 12) / 24; // 0..1 across the tile
          let k = 1;
          if (zone === 'rambla' || zone === 'town') { // cobbles / sand
            const cu = (u * 3) % 1, cq = (q * 3 + (Math.floor(u * 3) % 2) * 0.5) % 1;
            k = zone === 'town' ? (hash(i + v * 31, j) > 0.8 ? 2 : hash(i, j + v * 7) < 0.15 ? 0 : 1) : (cu < 0.12 || cq < 0.12 ? 0 : hash(Math.floor(u * 3) + v, Math.floor(q * 3)) > 0.6 ? 2 : 1);
          } else if (zone === 'peatonal') { // big square tiles
            k = (u * 2) % 1 < 0.06 || (q * 2) % 1 < 0.06 ? 0 : (Math.floor(u * 2) + Math.floor(q * 2)) % 2 ? 1 : 2;
          } else if (zone === 'puerto') { // planks along u
            k = (q * 4) % 1 < 0.14 ? 0 : hash(Math.floor(q * 4) + v * 5, 3) > 0.5 ? 2 : 1;
            if (hash(i, j + v) > 0.93) k = 0;
          } else { // slabs
            k = (u * 2) % 1 < 0.07 || (q * 2 + Math.floor(u * 2) * 0.5) % 1 < 0.07 ? 0 : 1;
            if (hash(i + v, j) > 0.9) k = 2;
          }
          if (hash(i * 3 + v, j * 5) > 0.97) k = Math.max(0, k - 1);
          px1(g, i, j, z.fl[k]);
        }
      }
      out.floor.push(c);
    }
    for (let v = 0; v < 3; v++) for (const h of [WH, 6]) {
      const [c, g] = canvas(TW, TH + WH);
      const face = (x0, x1, slope, base, dark) => {
        for (let x = x0; x < x1; x++) {
          const fx = x - x0, yb = Math.round(base + slope * fx), col = x0 === 0 ? fx : 11 - fx;
          for (let fy = 0; fy < h; fy++) {
            let c0 = z.wall;
            if (zone === 'rambla' || zone === 'peatonal') {
              if (fy % 7 === 0) c0 = shade(z.wall, 0.8);
              const win = fy >= 10 && fy <= 18 && (fx % 6 >= 2 && fx % 6 <= 4);
              if (h === WH && win) c0 = v === 1 && fx % 12 < 6 ? '#c89048' : '#1a1614';
              if (zone === 'peatonal' && h === WH && fy >= 3 && fy <= 7) c0 = fy === 3 ? shade(z.acc, 0.7) : '#2a2624'; // shutters
              if (zone === 'peatonal' && h === WH && fy === 8) c0 = [z.acc, '#2a5a3a', '#2a3a6a'][v];
            } else if (zone === 'puerto') {
              c0 = fx % 3 === 0 ? shade(z.wall, 0.75) : hash(fx + v * 9, fy) > 0.85 ? z.acc : z.wall;
            } else if (zone === 'catedral') {
              c0 = (fy % 4 === 0 || (fx + (fy >> 2) * 3) % 6 === 0) ? shade(z.wall, 0.7) : z.wall;
              if (h === WH && fx >= 4 && fx <= 7 && fy >= 8 && fy <= 19 && !(fy === 19 && (fx === 4 || fx === 7))) c0 = v === 0 ? '#5a1010' : '#141014';
            } else { // town: rocks and wooden palisade
              c0 = hash(fx + v * 13, fy) > 0.7 ? shade(z.wall, 1.2) : fy % 5 === 0 ? shade(z.wall, 0.8) : z.wall;
            }
            if (fy === h - 1) c0 = shade(c0, 1.25);
            px1(g, x, yb + WH - 1 - fy, shade(c0, dark));
          }
        }
      };
      face(0, 12, 0.5, 6, 1.0);
      face(12, 24, -0.5, 12, 0.72);
      for (let j = 0; j < TH; j++) { const w = j < 6 ? (j + 1) * 2 : (12 - j) * 2; px1(g, 12 - w, j + WH - h, z.top, w * 2); }
      (h === WH ? out.wall : out.stub).push(c);
    }
    for (let v = 0; v < 2; v++) { // water, 2 frames
      const [c, g] = canvas(TW, TH);
      for (let j = 0; j < TH; j++) {
        const w = j < 6 ? (j + 1) * 2 : (12 - j) * 2;
        for (let i = 12 - w; i < 12 + w; i++) px1(g, i, j, (i + j * 2 + v * 3) % 9 === 0 ? '#2a4a5a' : hash(i + v, j) > 0.9 ? '#1c3644' : '#142630');
      }
      out.water.push(c);
    }
    return (tileCache[zone] = out);
  }

  // ---------------------------------------------------------------- props (drawn into small canvases, ground centre at 20,30)
  const propCache = {};
  function prop(k, frame) {
    const key = k + frame;
    if (propCache[key]) return propCache[key];
    const [c, g] = canvas(40, 40), X = 20, Y = 30;
    const flame = (x, y, s) => { px1(g, x - s, y - 1, '#c84010', s * 2 + 1, 2); px1(g, x - s + 1 + frame % 2, y - 3, '#f08020', s * 2 - 1, 2); px1(g, x, y - 4 - frame % 2 - s, '#f8d050', 1, 2 + s); };
    switch (k) {
      case 'car': isoBox(g, X, Y, 0.42, 0.28, 7, '#6a3428', '#4a2418', '#3a1c14'); isoBox(g, X - 1, Y - 7, 0.24, 0.22, 5, '#5a2c22', '#1a1a20', '#141418'); px1(g, X - 9, Y - 2, '#1a1a1a', 3, 3); px1(g, X + 6, Y - 1, '#1a1a1a', 3, 3); break;
      case 'bench': isoBox(g, X, Y, 0.38, 0.1, 4, '#6a4a2a', '#4a3018', '#3a2410'); px1(g, X - 8, Y - 9, '#5a3c20', 12, 2); break;
      case 'lamp': px1(g, X, Y - 24, '#3a3a3a', 1, 24); px1(g, X - 2, Y - 26, '#2a2a2a', 5, 2); px1(g, X - 1, Y - 24, '#f8e0a0', 3, 2); px1(g, X - 1, Y, '#2a2a2a', 3, 1); break;
      case 'palm': px1(g, X, Y - 22, '#5a4028', 2, 22); for (const [dx, dy] of [[-7, 1], [-4, -1], [3, -1], [6, 1], [-1, -2]]) { px1(g, X + Math.min(0, dx), Y - 23 + dy, '#2e4a24', Math.abs(dx) + 1, 1); px1(g, X + dx, Y - 22 + dy, '#2e4a24', 1, 2); } break;
      case 'barrel_fire': isoBox(g, X, Y, 0.16, 0.16, 8, '#2a2220', '#4a3a30', '#3a2c24'); flame(X, Y - 10, 2); break;
      case 'bonfire': for (let i = -6; i <= 6; i += 3) px1(g, X + i, Y - 2 + Math.abs(i) / 3, '#4a3020', 3, 2); flame(X, Y - 3, 4); flame(X - 3, Y - 2, 2); flame(X + 3, Y - 2, 2); break;
      case 'statue': isoBox(g, X, Y, 0.3, 0.3, 8, '#8a8478', '#6a6458', '#524e44');
        px1(g, X - 6, Y - 14, '#7a746a', 11, 5); px1(g, X + 3, Y - 20, '#7a746a', 4, 7); px1(g, X + 5, Y - 21, '#8a847a', 3, 2); px1(g, X - 8, Y - 11, '#5a564e', 4, 2); break; // the Rambla sea lion
      case 'kiosk': isoBox(g, X, Y, 0.34, 0.34, 14, '#3a2e26', '#4a5a6a', '#38444e'); isoBox(g, X, Y - 14, 0.42, 0.42, 3, '#a83a2a', '#e8e0d0', '#c8c0b0'); px1(g, X - 6, Y - 9, '#1a1a1a', 4, 4); break;
      case 'dumpster': isoBox(g, X, Y, 0.36, 0.22, 9, '#2e4a2e', '#264026', '#1c301c'); px1(g, X - 7, Y - 10, '#3a2a1a', 3, 1); break;
      case 'boat': for (let i = -10; i <= 10; i++) { const d = Math.round(Math.abs(i) / 3); px1(g, X + i, Y - 7 + d, i % 4 === 0 ? '#c8a020' : '#e0b828', 1, 7 - d); } px1(g, X - 9, Y - 8, '#3a5a8a', 18, 1); px1(g, X + 1, Y - 18, '#6a5a4a', 1, 10); break; // yellow fishing boat
      case 'crates': isoBox(g, X - 2, Y, 0.2, 0.2, 7, '#8a6a3a', '#6a4e2a', '#54401e'); isoBox(g, X + 4, Y - 1, 0.17, 0.17, 13, '#8a6a3a', '#6a4e2a', '#54401e'); break;
      case 'net': for (let i = 0; i < 14; i++) px1(g, X - 8 + i, Y - 2 - Math.round(Math.sin(i) * 1.5), i % 2 ? '#6a7a6a' : '#4a5a4a', 2, 2); px1(g, X - 3, Y - 4, '#c84a2a', 2, 2); break;
      case 'anchor': px1(g, X, Y - 16, '#4a4440', 2, 14); px1(g, X - 4, Y - 14, '#4a4440', 10, 2); px1(g, X - 6, Y - 4, '#4a4440', 14, 2); px1(g, X - 6, Y - 6, '#4a4440', 2, 2); px1(g, X + 6, Y - 6, '#4a4440', 2, 2); break;
      case 'pew': isoBox(g, X, Y, 0.1, 0.42, 5, '#4a2e1c', '#3a2414', '#2a1a0e'); isoBox(g, X + 3, Y - 2, 0.04, 0.42, 10, '#4a2e1c', '#3a2414', '#2a1a0e'); break;
      case 'candles': for (const [dx, h] of [[-4, 6], [0, 9], [4, 5], [-1, 4]]) { px1(g, X + dx, Y - h, '#d8d0b8', 2, h); px1(g, X + dx, Y - h - 2 - (frame + dx) % 2, '#f8c040', 2, 2); } break;
      case 'coffin': isoBox(g, X, Y, 0.18, 0.42, 6, '#3a2418', '#2a1a10', '#22140c'); px1(g, X - 1, Y - 12, '#8a7a50', 3, 1); px1(g, X, Y - 13, '#8a7a50', 1, 3); break;
      case 'pillar': isoBox(g, X, Y, 0.26, 0.26, 28, '#4a4246', '#3c3438', '#2c2628'); break;
      case 'tent': fillPoly(g, [[X - 12, Y], [X + 2, Y - 16], [X + 4, Y + 2]], '#4a5a3a'); fillPoly(g, [[X + 2, Y - 16], [X + 12, Y - 2], [X + 4, Y + 2]], '#3a4a2c'); break;
      case 'up': case 'down': { // stone stairs
        isoBox(g, X, Y, 0.45, 0.45, 2, '#4a443c', '#3a342c', '#2a2620');
        for (let s = 0; s < 4; s++) k === 'down' ? isoBox(g, X + s * 2, Y + s - 2, 0.32 - s * 0.06, 0.32 - s * 0.06, 1, s === 3 ? '#050505' : shade('#3a342c', 0.8 - s * 0.18), '#141210', '#0c0a08')
          : isoBox(g, X - s * 3, Y - s * 1.5, 0.34 - s * 0.05, 0.12, 3 + s * 4, '#6a6254', '#4a443a', '#3a342c');
        break;
      }
      case 'crate': isoBox(g, X, Y, 0.24, 0.24, 9, '#7a5a30', '#5a4020', '#4a3418'); px1(g, X - 5, Y - 9, '#3a2810', 11, 1); break;
    }
    return (propCache[key] = c);
  }

  // ---------------------------------------------------------------- characters (16×24 canvas, feet at 8,22, facing right)
  const sprCache = {};
  const LOOKS = {
    hero: { skin: '#c8906a', hair: '#2a1a10', shirt: '#6a4a2a', pants: '#2a3a5a', shoes: '#1a1410' },
    walker: { skin: '#7a8a62', hair: '#2a2a1e', shirt: '#5a5a6a', pants: '#3a3428', shoes: '#1a1a14', z: 1 },
    runner: { skin: '#8a9a6a', hair: '#4a3020', shirt: '#8a2a2a', pants: '#2a2a3a', shoes: '#d8d8d8', z: 1 },
    bloater: { skin: '#6a7a50', hair: '#1a1a14', shirt: '#8a8468', pants: '#3a3a30', shoes: '#1a1a14', z: 1, wide: 3 },
    spitter: { skin: '#8aa050', hair: '#1a1a14', shirt: '#3a4a2a', pants: '#2a2a22', shoes: '#1a1a14', z: 1, spit: 1 },
    banero: { skin: '#7a8a6a', hair: '#1a1a14', shirt: '#d8b020', pants: '#c02a1a', shoes: '#7a8a6a', z: 1, boss: 1 },
    cuidacoches: { skin: '#7a8a62', hair: '#3a3a34', shirt: '#e06a10', pants: '#2a2a2a', shoes: '#1a1a14', z: 1, boss: 1, hat: '#2a2a2a' },
    capitan: { skin: '#6a7a62', hair: '#d8d8d0', shirt: '#1a2440', pants: '#1a1e30', shoes: '#0a0a0a', z: 1, boss: 1, hat: '#e8e8e0' },
    chola: { skin: '#c8906a', hair: '#b8b0a8', shirt: '#5a2a4a', pants: '#3a2a3a', shoes: '#1a1410' },
    tano: { skin: '#b87a5a', hair: '#1a1410', shirt: '#8a7a6a', pants: '#3a3a3a', shoes: '#1a1410', wide: 1, hat: '#3a4a3a' },
  };
  const WCOL = { stick: ['#6a4a28', 6], knife: ['#c8c8c8', 4], bat: ['#a87a48', 8], pipe: ['#7a7a7a', 8], facon: ['#d8d8d8', 6], machete: ['#b8b8b8', 8], axe: ['#a82a1a', 8], harpoon: ['#9a9aa0', 10], chainsaw: ['#d86a10', 8] };
  function human(look, back, frame, weapon) {
    const [c, g] = canvas(16, 24), o = LOOKS[look], wd = o.wide || 0, zz = o.z;
    const lift = frame === 1 ? 1 : 0;
    // legs
    px1(g, 6, 16, o.pants, 2, 5 - lift); px1(g, 9, 16, shade(o.pants, 0.8), 2, 5 - (frame === 2 ? 0 : 1 - lift));
    px1(g, 6, 21 - lift, o.shoes, 2, 1); px1(g, 9, 21 - (frame === 2 ? 0 : 1 - lift), o.shoes, 2, 1);
    // torso
    px1(g, 5 - wd, 9, o.shirt, 7 + wd * 2, 7); px1(g, 5 - wd, 9, shade(o.shirt, 1.25), 1, 7); px1(g, 11 + wd, 9, shade(o.shirt, 0.7), 1, 7);
    if (wd) px1(g, 6 - wd, 13, shade(o.skin, 0.9), 5 + wd * 2, 2); // belly
    if (zz) for (let i = 0; i < 4; i++) px1(g, 6 + ((i * 5 + look.length) % 5), 10 + ((i * 3 + look.length) % 5), '#5a0a0a');
    // head
    px1(g, 6, 3, o.skin, 5, 6); px1(g, 10, 3, shade(o.skin, 0.75), 1, 6);
    px1(g, 6, 2, o.hair, 5, back ? 5 : 2);
    if (o.hat) { px1(g, 5, 1, o.hat, 7, 2); px1(g, back ? 3 : 10, 2, o.hat, 3, 1); }
    if (!back) {
      px1(g, 8, 5, zz ? '#e8d048' : '#1a1010'); px1(g, 10, 5, zz ? '#e8d048' : '#1a1010');
      if (zz) px1(g, 8, 7, '#2a0a0a', 3, 1);
      if (o.spit) px1(g, 9, 8, '#a8d040', 2, 1);
    }
    // arms
    if (zz && !o.boss && frame !== 2) { px1(g, 11, 10, o.skin, 5, 2); px1(g, 11, 12, shade(o.skin, 0.8), 4, 1); }
    else if (frame === 2) { // attack: arm out, weapon swung
      px1(g, 11, 9, o.shirt, 3, 2); px1(g, 14, 9, o.skin, 2, 2);
      if (weapon) { const [wc, wl] = WCOL[weapon]; for (let i = 0; i < wl; i++) px1(g, 14 + Math.min(1, i >> 2), 8 - i, wc); }
      px1(g, 4 - wd, 10, o.skin, 1, 5);
    } else {
      px1(g, 4 - wd, 10, shade(o.shirt, 1.1), 1, 4); px1(g, 4 - wd, 14, o.skin, 1, 1);
      px1(g, 12 + wd, 10, shade(o.shirt, 0.7), 1, 4); px1(g, 12 + wd, 14, o.skin, 1, 1);
      if (weapon) { const [wc, wl] = WCOL[weapon]; px1(g, 13 + wd, 15 - wl + 2, wc, 1, wl - 1); }
    }
    return c;
  }
  function seal(frame, back, king) {
    const [c, g] = canvas(24, 18), body = king ? '#4a4a40' : '#5a5448', dk = shade(body, 0.7);
    for (let x = 2; x < 20; x++) { const h = Math.round(Math.sin((x - 2) / 18 * Math.PI) * 5) + 2; px1(g, x, 16 - h - (x > 14 ? 3 : 0) + (frame === 1 && x < 8 ? 1 : 0), x < 10 ? dk : body, 1, h + (x > 14 ? 3 : 0)); }
    px1(g, 16, 4, body, 5, 5); px1(g, 20, 6, shade(body, 1.2), 2, 2); // head + snout
    if (!back) px1(g, 18, 5, '#e8d048');
    for (let i = 0; i < 3; i++) px1(g, 8 + i * 2, 11, '#c8b8a0', 1, 3); // ribs showing
    px1(g, 12, 15, dk, 4, 2); px1(g, 3, 14, dk, 3, 2);
    px1(g, 19, 9, '#5a0a0a', 2, 1);
    if (frame === 2) { px1(g, 21, 7, '#2a0a0a', 2, 2); px1(g, 22, 9, '#d8d0c0', 1, 1); }
    return c;
  }
  // Sprite for an actor: returns [canvas, scale]. Cached by look/facing/frame/flash.
  function actorSprite(look, back, frame, flip, flash, weapon) {
    const key = [look, back, frame, flip, flash, weapon].join();
    if (sprCache[key]) return sprCache[key];
    let base = look === 'seal' || look === 'lobo' ? seal(frame, back, look === 'lobo') : human(look, back, frame, weapon);
    const sc = look === 'lobo' ? 2 : (LOOKS[look] && LOOKS[look].boss) ? 2 : 1;
    const [c, g] = canvas(base.width * sc, base.height * sc);
    if (flip) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(base, 0, 0, c.width, c.height);
    if (flash) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = flash; g.fillRect(0, 0, c.width, c.height); }
    return (sprCache[key] = c);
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

  // ---------------------------------------------------------------- state
  const view = document.getElementById('view');
  const vg = view.getContext('2d');
  const wc = document.createElement('canvas');
  const wctx = wc.getContext('2d', { willReadFrequently: true });
  let W = 0, H = 0;
  const px = Pixel.screen(view, 200, p => { W = p.w; H = p.h; wc.width = W; wc.height = H; wctx.imageSmoothingEnabled = false; });
  const saved0 = L.load(localStorage.getItem(KEY));
  let hero = saved0 || L.newHero(), started = false;
  let lv = null, depth = 0, mons = [], drops = [], corpses = [], shots = [], fires = [], floats = [], seen = null;
  const fx = Pixel.particles();
  const me = { x: 0, y: 0, path: [], target: null, act: null, face: 1, back: false, walkT: 0, atkT: 0, swing: 0, hurt: 0 };
  let cam = { x: 0, y: 0 }, paused = true, now = 0, toast = null, shake = 0, focus = null, bossBar = null;
  const save = () => { if (started) localStorage.setItem(KEY, L.save(hero)); };

  const iso = (x, y) => [(x - y) * TW / 2, (x + y) * TH / 2];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function say(msg, col = '#e8dcc0') { toast = { msg, col, t: 2.2 }; }
  function floatAt(x, y, str, col) { floats.push({ x, y, str, col, t: 1 }); }

  function enter(d) {
    depth = d;
    lv = d === 0 ? L.genTown() : L.genLevel(d, (Date.now() & 0xffff) + d);
    L.blockMap(lv);
    mons = lv.mons; bossBar = null; focus = null; drops = []; corpses = []; shots = []; fires = []; floats = [];
    seen = new Uint8Array(lv.W * lv.H);
    me.x = lv.start.x + 0.5; me.y = lv.start.y + 0.5; me.path = []; me.target = null; me.act = null;
    if (d > hero.deepest) hero.deepest = d;
    if (d === 0) seen.fill(1);
    [cam.x, cam.y] = camTarget();
    save();
    say(d === 0 ? T.zone.town : `${T.zone[lv.zone]} · ${T.level(d)}`, '#e0b848');
    Juice.sfx('whoosh');
  }
  function camTarget() { const [sx, sy] = iso(me.x, me.y); return [sx - W / 2, sy - (H - HUD_H) / 2 - 6]; }

  // ---------------------------------------------------------------- input
  let holdT = null, holdPos = null, downAt = 0;
  function screenToWorld(sx, sy) { const X = sx + cam.x, Y = sy + cam.y; return [(X / (TW / 2) + Y / (TH / 2)) / 2, (Y / (TH / 2) - X / (TW / 2)) / 2]; }
  function toCanvas(e) { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
  const HUD = () => {
    const y = H - HUD_H, mid = W / 2;
    return { alfajor: [mid - 47, y + 14, 22, 30], mate: [mid - 23, y + 14, 22, 30], molotov: [mid + 1, y + 14, 22, 30], bag: [mid + 25, y + 14, 22, 30], menu: [W - 22, 0, 22, 18] };
  };
  const inRect = (x, y, r) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
  view.addEventListener('pointerdown', e => {
    if (paused) return;
    const [x, y] = toCanvas(e);
    const hud = HUD();
    for (const k in hud) if (inRect(x, y, hud[k])) return button(k);
    if (y > H - HUD_H) return;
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
        const [sx, sy] = iso(m.x, m.y), big = m.boss ? 2 : 1, dx = x - (sx - cam.x), dy = y - (sy - cam.y - 9 * big);
        if (Math.abs(dx) < 9 * big && Math.abs(dy) < 14 * big && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = m; }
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
    fx.burst(sx - cam.x, sy - cam.y - 10, k === 'alfajor' ? ['#e84848', '#f8a0a0'] : ['#4870e8', '#a0c0f8'], 14, 30, -20);
    save();
  }

  // ---------------------------------------------------------------- combat
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  function hurtMonster(m, dmg, how) {
    if (m.hp <= 0) return;
    m.hp -= dmg; m.flash = 0.12; m.awake = true;
    const [sx, sy] = iso(m.x, m.y);
    fx.burst(sx - cam.x, sy - cam.y - 10, ['#8a0a0a', '#5a0404', '#b01818'], 8, 40, 60);
    if (how !== 'fire') Juice.sfx('hit', { pitch: 0.8 + Math.random() * 0.4, volume: 0.6 });
    if (m.hp <= 0) kill(m);
  }
  function kill(m) {
    corpses.push({ x: m.x, y: m.y, type: m.type, flip: Math.random() < 0.5, boss: m.boss });
    if (corpses.length > 90) corpses.shift();
    Juice.sfx('error', { pitch: 0.35, volume: 0.5 });
    const lvls = L.gainXp(hero, m.xp);
    if (lvls) { say(T.lvup(hero.lvl), '#e0b848'); Juice.sfx('win'); Juice.haptic('success'); const [sx, sy] = iso(me.x, me.y); fx.burst(sx - cam.x, sy - cam.y - 12, ['#e0b848', '#f8e8a0'], 30, 60, -10); }
    if (m.type === 'bloater') { // pops: hurts everything around
      const [sx, sy] = iso(m.x, m.y);
      fx.burst(sx - cam.x, sy - cam.y - 8, ['#6a7a30', '#8a9a40', '#4a0a0a'], 30, 70, 50); shake = 5; Juice.sfx('hit', { pitch: 0.5 });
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
    fx.burst(sx - cam.x, sy - cam.y - 10, ['#8a0a0a', '#b01818'], 6, 30, 60);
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
    const to = tgt ? { x: tgt.x, y: tgt.y } : { x: me.x + me.face * 2, y: me.y + (me.back ? -2 : 2) };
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
    if (Math.abs(dx) > 0.01) a.face = dx - dy > 0 ? 1 : -1;
    a.back = dx + dy < -0.05;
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
        me.face = (t.x - me.x) - (t.y - me.y) > 0 ? 1 : -1; me.back = (t.x - me.x) + (t.y - me.y) < 0;
        if (me.atkT <= 0) {
          me.atkT = s.atk; me.swing = 0.22;
          Juice.sfx('whoosh', { volume: 0.4, pitch: 1.6 });
          setTimeout(() => {
            if (t.hp <= 0 || dist(me, t) > reach + 0.4) return;
            if (Math.random() < 0.87) {
              const dmg = rnd(s.dmg[0], s.dmg[1]);
              hurtMonster(t, dmg);
              if (s.steal) hero.hp = Math.min(s.maxHp, hero.hp + dmg * s.steal / 100);
              shake = Math.max(shake, 1.5);
            } else { const [sx, sy] = iso(t.x, t.y); floatAt(sx, sy - 22, lang === 'es' ? 'FALLO' : 'MISS', '#a8a090'); }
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
      if (d.gold) { hero.gold += d.gold; const [sx, sy] = iso(d.x, d.y); floatAt(sx, sy - 14, T.pickup(d.gold), '#e0c050'); Juice.sfx('coin', { volume: 0.5 }); d.gone = 1; }
      else if (d.pot) { if (hero[d.pot] < L.BELT_MAX) { hero[d.pot]++; Juice.sfx('pop'); d.gone = 1; } }
      else if (d.item) {
        if (hero.inv.length >= L.INV_MAX) { if (!d.warned) { say(T.bagFull, '#c86048'); d.warned = 1; } }
        else { hero.inv.push(d.item); say(itemName(d.item), RAR[d.item.rar]); Juice.sfx(d.item.rar ? 'coin' : 'pop'); d.gone = 1; }
      }
      if (d.gone) save();
    }
    drops = drops.filter(d => !d.gone);
    // explore
    const r = s.light + 1, cx = Math.floor(me.x), cy = Math.floor(me.y);
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < lv.W && y < lv.H && (x - cx) ** 2 + (y - cy) ** 2 <= r * r) seen[y * lv.W + x] = 1;
    updateMonsters(dt);
    updateShots(dt);
    for (const f of fires) {
      f.t -= dt; f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.4; for (const m of mons) if (m.hp > 0 && dist(m, f) < 1.7) hurtMonster(m, Math.round(s.molotov * 0.35), 'fire'); }
      if (Math.random() < 0.6) { const [sx, sy] = iso(f.x + (Math.random() - 0.5) * 2.4, f.y + (Math.random() - 0.5) * 2.4); fx.burst(sx - cam.x, sy - cam.y, ['#f08020', '#f8d050', '#c84010'], 1, 12, -40); }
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
        m.face = (me.x - m.x) - (me.y - m.y) > 0 ? 1 : -1; m.back = (me.x - m.x) + (me.y - m.y) < 0;
        if (m.t <= 0) {
          m.t = m.cd; m.swing = 0.25;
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
        fx.burst(sx - cam.x, sy - cam.y, ['#f08020', '#f8d050', '#c84010', '#8a8a8a'], 30, 60, 30);
        Juice.sfx('hit', { pitch: 0.4 }); shake = 4;
      } else if (Math.hypot(me.x - p.x, me.y - p.y) < 0.8) hurtHero(p.dmg);
      else fx.burst(sx - cam.x, sy - cam.y, p.kind === 'spit' ? ['#a8d040', '#6a8a20'] : ['#9a9aa0'], 6, 20, 30);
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
      fx.burst(sx - cam.x, sy - cam.y - 6, ['#7a5a30', '#5a4020', '#3a2810'], 16, 50, 80);
      Juice.sfx('hit'); Juice.haptic('light');
      for (const l of L.crateLoot(L.rng((Math.random() * 1e9) | 0), depth)) drops.push(Object.assign({ x: o.x + 0.5 + (Math.random() - 0.5) * 0.6, y: o.y + 0.5 + (Math.random() - 0.5) * 0.6, t: 0 }, l));
    }
  }

  // ---------------------------------------------------------------- draw
  function draw() {
    const g = wctx, z = tiles(lv.zone), s = L.stats(hero);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const ox = Math.round(cam.x + (Math.random() - 0.5) * shake), oy = Math.round(cam.y + (Math.random() - 0.5) * shake);
    const pcx = Math.floor(me.x), pcy = Math.floor(me.y), pd = me.x + me.y, pdiff = me.x - me.y;
    // visible tile window
    const [wx0, wy0] = screenToWorld(-24, -40), [wx1, wy1] = screenToWorld(W + 24, H + 40), [wx2, wy2] = screenToWorld(W + 24, -40), [wx3, wy3] = screenToWorld(-24, H + 40);
    const xa = Math.max(0, Math.floor(Math.min(wx0, wx1, wx2, wx3))), xb = Math.min(lv.W - 1, Math.ceil(Math.max(wx0, wx1, wx2, wx3)));
    const ya = Math.max(0, Math.floor(Math.min(wy0, wy1, wy2, wy3))), yb = Math.min(lv.H - 1, Math.ceil(Math.max(wy0, wy1, wy2, wy3)));
    const list = [];
    const fr = (now * 3 | 0) % 2;
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      if (!seen[y * lv.W + x]) continue;
      const tt = lv.t[y * lv.W + x], sx = (x - y) * 12 - 12 - ox, sy = (x + y) * 6 - oy;
      if (tt === L.FLOOR) g.drawImage(z.floor[(hash(x, y) * 4) | 0], sx, sy);
      else if (tt === L.WATER) g.drawImage(z.water[(fr + x) % 2], sx, sy + 2);
      else {
        let edge = false;
        for (let j = -1; j <= 1 && !edge; j++) for (let i = -1; i <= 1; i++) if (lv.t[(y + j) * lv.W + x + i] === L.FLOOR) { edge = true; break; }
        if (!edge) continue;
        const dd = x + y + 1 - pd, cut = dd > 0 && dd < 7 && Math.abs(x - y - pdiff) < 3.2;
        list.push({ d: x + y + 1, img: (cut ? z.stub : z.wall)[(hash(y, x) * 3) | 0], x: sx, y: sy - WH });
      }
    }
    // floor decals: corpses and blood
    for (const c of corpses) {
      const [sx, sy] = iso(c.x, c.y), b = c.boss ? 2 : 1;
      if (!seen[Math.floor(c.y) * lv.W + Math.floor(c.x)]) continue;
      g.fillStyle = '#3a0404'; g.fillRect(Math.round(sx - ox - 6 * b), Math.round(sy - oy - 1), 12 * b, 3 * b);
      const look = LOOKS[c.type] || { shirt: '#5a5448', skin: '#5a5448', pants: '#3a3428' };
      g.fillStyle = shade(look.shirt, 0.6); g.fillRect(Math.round(sx - ox - 4 * b), Math.round(sy - oy - 3 * b), 7 * b, 3 * b);
      g.fillStyle = shade(look.skin, 0.6); g.fillRect(Math.round(sx - ox + (c.flip ? -7 : 3) * b), Math.round(sy - oy - 3 * b), 3 * b, 3 * b);
    }
    for (const f of fires) { const [sx, sy] = iso(f.x, f.y); for (let i = 0; i < 10; i++) { const a = i * 0.63 + now, r = 8 + (i % 3) * 4; g.fillStyle = i % 2 ? '#c84010' : '#f08020'; g.fillRect(Math.round(sx - ox + Math.cos(a) * r), Math.round(sy - oy + Math.sin(a) * r / 2 - 2 - (now * 9 + i) % 4), 2, 3); } }
    for (const p of lv.props) if (seen[p.y * lv.W + p.x]) { const [sx, sy] = iso(p.x + 0.5, p.y + 0.5); list.push({ d: p.x + p.y + 1, img: prop(p.k, fr), x: sx - 20 - ox, y: sy - 30 - oy }); }
    for (const o of lv.objs) if (seen[o.y * lv.W + o.x] || depth === 0) {
      const [sx, sy] = iso(o.x + 0.5, o.y + 0.5);
      if (o.k === 'npc') list.push({ d: o.x + o.y + 1, actor: o.who, x: sx - ox, y: sy - oy, face: -1, label: T[o.who] });
      else list.push({ d: o.k === 'crate' ? o.x + o.y + 1 : o.x + o.y + 0.2, img: prop(o.k, 0), x: sx - 20 - ox, y: sy - 30 - oy });
    }
    for (const d of drops) { const [sx, sy] = iso(d.x, d.y); list.push({ d: d.x + d.y, drop: d, x: sx - ox, y: sy - oy }); }
    for (const m of mons) if (m.hp > 0 && seen[Math.floor(m.y) * lv.W + Math.floor(m.x)]) {
      const [sx, sy] = iso(m.x, m.y), moving = m.path && m.path.length && !(m.swing > 0);
      list.push({ d: m.x + m.y, actor: m.type, x: sx - ox, y: sy - oy, face: m.face || 1, back: m.back, frame: m.swing > 0 ? 2 : moving ? ((m.anim * 4 | 0) % 2) : 0, flash: m.flash > 0 ? '#f8f8f8' : null, mon: m });
    }
    { const [sx, sy] = iso(me.x, me.y); list.push({ d: me.x + me.y, actor: 'hero', x: sx - ox, y: sy - oy, face: me.face, back: me.back, frame: me.swing > 0 ? 2 : me.walkT > 0 ? ((me.walkT * 6 | 0) % 2) : 0, flash: me.hurt > 0 ? '#c02020' : null, weapon: hero.eq.weapon && hero.eq.weapon.base }); }
    for (const p of shots) { const [sx, sy] = iso(p.x, p.y); list.push({ d: p.x + p.y, shot: p, x: sx - ox, y: sy - oy - p.z }); }
    list.sort((a, b) => a.d - b.d);
    for (const e of list) {
      if (e.img) g.drawImage(e.img, Math.round(e.x), Math.round(e.y));
      else if (e.actor) {
        const big = e.actor === 'lobo' || (LOOKS[e.actor] && LOOKS[e.actor].boss) ? 2 : 1;
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(Math.round(e.x - 5 * big), Math.round(e.y - 1), 10 * big, 2 * big); g.fillRect(Math.round(e.x - 3 * big), Math.round(e.y - 2), 6 * big, 4 * big);
        const spr = actorSprite(e.actor, !!e.back, e.frame || 0, e.face < 0, e.flash, e.weapon);
        g.drawImage(spr, Math.round(e.x - spr.width / 2), Math.round(e.y - spr.height + 2 * big));
      } else if (e.drop) {
        const d = e.drop, bob = Math.round(Math.sin(now * 4 + d.x * 7)), x = Math.round(e.x), y = Math.round(e.y) - 3 + bob;
        if (d.gold) icon(g, 'gold', x, y); else if (d.pot) icon(g, d.pot, x, y - 2);
        else { icon(g, 'item', x, y - 2); if (d.item.rar && (now * 2 | 0) % 2) px1(g, x + 2, y - 7, RAR[d.item.rar], 1, 1); }
      } else if (e.shot) {
        const p = e.shot, x = Math.round(e.x), y = Math.round(e.y) - 8;
        if (p.kind === 'molotov') { px1(g, x, y, '#3a7a4a', 2, 3); px1(g, x, y - 2, '#f08020', 2, 2); }
        else if (p.kind === 'spit') { px1(g, x - 1, y, '#a8d040', 3, 2); }
        else { px1(g, x - 3, y, '#9a9aa0', 6, 1); px1(g, x + 3, y - 1, '#d8d8d8', 1, 3); }
      }
    }
    // ---- lighting pass: torch around the hero + lamps/fires, banded and dithered like old CRT-era lighting
    const lights = [{ x: me.x, y: me.y, r: s.light + 0.5, c: [1, 0.9, 0.72], i: 1.15 }];
    for (const p of lv.props) { const lr = L.LIGHT_PROPS[p.k]; if (lr && seen[p.y * lv.W + p.x]) lights.push({ x: p.x + 0.5, y: p.y + 0.5, r: lr * (1 + Math.sin(now * 9 + p.x) * 0.04), c: p.k === 'lamp' ? [1, 0.92, 0.7] : [1, 0.62, 0.32], i: 1 }); }
    for (const f of fires) lights.push({ x: f.x, y: f.y, r: 3.5, c: [1, 0.6, 0.3], i: 1.1 });
    for (const p of shots) if (p.kind === 'molotov') lights.push({ x: p.x, y: p.y, r: 2, c: [1, 0.6, 0.3], i: 0.8 });
    const useL = lights.filter(l => { const [sx, sy] = iso(l.x, l.y); return sx - ox > -160 && sx - ox < W + 160 && sy - oy > -120 && sy - oy < H + 140; });
    const amb = depth === 0 ? 0.3 : 0.07;
    const img = g.getImageData(0, 0, W, H), D = img.data;
    const lx = useL.map(l => l.x), ly = useL.map(l => l.y), lr = useL.map(l => l.r), li = useL.map(l => l.i);
    for (let y = 0; y < H; y++) {
      const Y = (y + oy) / 6;
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        if (D[o] + D[o + 1] + D[o + 2] === 0) continue;
        const X = (x + ox) / 12, wx = (X + Y) / 2, wy = (Y - X) / 2;
        let b = amb, cr = 0, cg = 0, cb = 0, cw = 0;
        for (let k = 0; k < useL.length; k++) {
          const dx = wx - lx[k], dy = wy - ly[k], d2 = dx * dx + dy * dy, r = lr[k];
          if (d2 >= r * r) continue;
          const v = (1 - Math.sqrt(d2) / r) * li[k];
          b += v; const c = useL[k].c; cr += c[0] * v; cg += c[1] * v; cb += c[2] * v; cw += v;
        }
        let band = Math.floor(Math.min(1.15, b) * 6 + bay(x, y) * 0.999) / 6;
        if (band <= 0) { D[o] = D[o + 1] = D[o + 2] = 0; continue; }
        const tr = cw ? cr / cw : 0.8, tg = cw ? cg / cw : 0.82, tb = cw ? cb / cw : 0.95;
        D[o] = D[o] * band * tr; D[o + 1] = D[o + 1] * band * tg; D[o + 2] = D[o + 2] * band * (tb * 0.9 + 0.1);
      }
    }
    g.putImageData(img, 0, 0);
    vg.drawImage(wc, 0, 0);
    // unlit overlays: particles, floats, labels, HUD
    fx.draw(vg);
    for (const f of floats) { const w = Pixel.textWidth(f.str); Pixel.text(vg, f.str, Math.round(f.x - ox - w / 2), Math.round(f.y - oy - (1 - f.t) * 10), 1, f.col); }
    for (const e of list) if (e.label) { const w = Pixel.textWidth(e.label); Pixel.text(vg, e.label, Math.round(e.x - w / 2), Math.round(e.y - 30), 1, '#e0b848'); }
    drawHud(s);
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
    const g = vg, y0 = H - HUD_H;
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
    if (lv) draw(); else { vg.fillStyle = '#000'; vg.fillRect(0, 0, W, H); }
    requestAnimationFrame(frame);
  }
  enter(0); // the camp at night behind the title
  openTitle(!!saved0);
  requestAnimationFrame(frame);
  window.__mdm = { L, get hero() { return hero; }, get mons() { return mons; }, get me() { return me; }, get lv() { return lv; }, enter, get paused() { return paused; },
    tap: (x, y) => { const [sx, sy] = iso(x, y), r = view.getBoundingClientRect(); return [r.left + (sx - cam.x) / W * r.width, r.top + (sy - cam.y) / H * r.height]; } };
})();
