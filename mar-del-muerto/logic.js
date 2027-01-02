// Mar del Muerto rules: maps, monsters, items, combat math, hero progress, save. No DOM (node-tested).
(function (root) {
  'use strict';
  const FLOOR = 0, WALL = 1, WATER = 2;
  const MAX_DEPTH = 12;

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = (a0, b0) => a0 + Math.floor(f() * (b0 - a0 + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    return f;
  }

  // ---- zones: 3 levels each, the last level of each has a boss.
  const ZONES = ['rambla', 'peatonal', 'puerto', 'catedral'];
  const zoneOf = depth => depth <= 0 ? 'town' : ZONES[Math.min(3, Math.floor((depth - 1) / 3))];
  const PROPS = {
    rambla: ['car', 'bench', 'lamp', 'palm', 'barrel_fire', 'statue'],
    peatonal: ['kiosk', 'dumpster', 'lamp', 'car', 'barrel_fire', 'bench'],
    puerto: ['boat', 'crates', 'net', 'barrel_fire', 'anchor', 'lamp'],
    catedral: ['pew', 'candles', 'coffin', 'pillar', 'candles', 'pew'],
    town: [],
  };
  const LIGHT_PROPS = { lamp: 3.2, barrel_fire: 3.6, candles: 2.8, bonfire: 5.5 };

  // ---- monsters. speed in tiles/s, cd = seconds between attacks, range in tiles (>1.5 = ranged spit).
  const MONS = {
    walker: { hp: 14, dmg: [2, 4], speed: 0.9, cd: 1.4, xp: 8, from: 1, r: 1.1 },
    runner: { hp: 9, dmg: [2, 3], speed: 2.5, cd: 0.9, xp: 9, from: 2, r: 1.1 },
    bloater: { hp: 30, dmg: [4, 7], speed: 0.65, cd: 1.6, xp: 18, from: 4, r: 1.2, boom: 9 },
    spitter: { hp: 13, dmg: [3, 6], speed: 1.0, cd: 2.2, xp: 14, from: 5, r: 5, ranged: true },
    seal: { hp: 40, dmg: [5, 9], speed: 1.7, cd: 1.5, xp: 26, from: 7, r: 1.3 },
    // bosses, one per zone
    banero: { hp: 120, dmg: [5, 9], speed: 1.2, cd: 1.3, xp: 220, boss: 3, r: 1.4, summon: 'walker' },
    cuidacoches: { hp: 240, dmg: [8, 13], speed: 1.35, cd: 1.2, xp: 450, boss: 6, r: 1.4, summon: 'runner' },
    capitan: { hp: 400, dmg: [10, 16], speed: 1.2, cd: 1.3, xp: 800, boss: 9, r: 1.4, summon: 'seal', spit: true },
    lobo: { hp: 700, dmg: [13, 21], speed: 1.5, cd: 1.4, xp: 1500, boss: 12, r: 1.8, summon: 'seal', spit: true },
  };
  const BOSS_AT = { 3: 'banero', 6: 'cuidacoches', 9: 'capitan', 12: 'lobo' };

  function makeMonster(type, depth, x, y, id) {
    const b = MONS[type], k = depth - 1;
    const hp = Math.round(b.hp * (1 + 0.32 * k));
    return { id, type, x, y, hp, max: hp, dmg: b.dmg.map(v => Math.round(v * (1 + 0.22 * k))), speed: b.speed,
      cd: b.cd, xp: Math.round(b.xp * (1 + 0.25 * k)), r: b.r, boss: !!b.boss, t: 0, awake: false, summonT: 6 };
  }
  function monsterTypesFor(depth) { return Object.keys(MONS).filter(k => !MONS[k].boss && MONS[k].from <= depth); }

  // ---- maps
  function carve(m, x, y) { if (x > 0 && y > 0 && x < m.W - 1 && y < m.H - 1) m.t[y * m.W + x] = FLOOR; }
  function genLevel(depth, seed) {
    const r = rng(seed * 7919 + depth * 104729);
    const W = 44, H = 44, zone = zoneOf(depth);
    const m = { W, H, t: new Uint8Array(W * H).fill(WALL), props: [], objs: [], mons: [], depth, zone, seed };
    const rooms = [];
    for (let i = 0; i < 400 && rooms.length < 10; i++) {
      const w = r.int(5, 10), h = r.int(5, 10), x = r.int(2, W - w - 2), y = r.int(2, H - h - 2);
      if (rooms.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) continue;
      rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
    }
    for (const o of rooms) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) carve(m, x, y);
    const street = (a, b) => { // L-shaped 2-wide street
      let x = a.cx, y = a.cy;
      const hFirst = r() < 0.5;
      const stepX = () => { while (x !== b.cx) { carve(m, x, y); carve(m, x, y + 1); x += Math.sign(b.cx - x); } };
      const stepY = () => { while (y !== b.cy) { carve(m, x, y); carve(m, x + 1, y); y += Math.sign(b.cy - y); } };
      if (hFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
      carve(m, x, y);
    };
    const d2 = (a, b) => (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2;
    for (let i = 1; i < rooms.length; i++) street(rooms[i], rooms.slice(0, i).reduce((p, q) => d2(q, rooms[i]) < d2(p, rooms[i]) ? q : p));
    for (let i = 0; i < 2; i++) street(r.pick(rooms), r.pick(rooms));
    if (zone === 'puerto') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (m.t[i] === WALL && (Math.sin(x * 0.45 + seed) + Math.cos(y * 0.38 + depth) > 0.6)) m.t[i] = WATER;
    }
    const start = rooms[0], dist = bfs(m, start.cx, start.cy);
    const end = rooms.reduce((p, q) => dist[q.cy * W + q.cx] > dist[p.cy * W + p.cx] ? q : p);
    m.start = { x: start.cx, y: start.cy };
    m.objs.push({ k: 'up', x: start.cx, y: start.cy - 1 });
    if (depth < MAX_DEPTH) m.objs.push({ k: 'down', x: end.cx, y: end.cy });
    const used = new Set(m.objs.map(o => o.y * W + o.x));
    const near = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (used.has((y + j) * W + x + i)) return true; return false; };
    const interior = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (m.t[(y + j) * W + x + i] !== FLOOR) return false; return true; };
    let id = 1;
    for (const o of rooms) {
      const spots = [];
      for (let y = o.y + 1; y < o.y + o.h - 1; y++) for (let x = o.x + 1; x < o.x + o.w - 1; x++) spots.push([x, y]);
      const place = (n, fn) => { for (let k = 0; k < n * 4 && n > 0; k++) { const [x, y] = r.pick(spots); if (interior(x, y) && !near(x, y)) { used.add(y * W + x); fn(x, y); n--; } } };
      if (o !== start) {
        place(Math.floor(o.w * o.h / 14), (x, y) => m.props.push({ x, y, k: r.pick(PROPS[zone]) }));
        place(r.int(0, 2), (x, y) => m.objs.push({ k: 'crate', x, y, hp: 1 }));
        const types = monsterTypesFor(depth), n = r.int(1, 3) + Math.floor(depth / 3);
        for (let k = 0; k < n; k++) { const [x, y] = r.pick(spots); m.mons.push(makeMonster(r.pick(types), depth, x + 0.5, y + 0.5, id++)); }
      }
    }
    if (BOSS_AT[depth]) m.mons.push(makeMonster(BOSS_AT[depth], depth, end.cx + 0.5, end.cy + 1.5, id++));
    m.nextId = id;
    m.block = null;
    return m;
  }

  // Survivors' camp on the beach under the old tower: fixed map. # wall, . floor, ~ water, B bonfire.
  const TOWN = [
    '############################',
    '############################',
    '####........###.....########',
    '###..........#.......#######',
    '##.................C..######',
    '##....................######',
    '#######.........B......#####',
    '#######...............######',
    '######...T.............#####',
    '######..................####',
    '#####....................###',
    '#####.........D...........##',
    '####~~~~...........~~~~~~~~#',
    '###~~~~~~~~~~~~~~~~~~~~~~~~#',
    '############################',
  ];
  function genTown() {
    const H = TOWN.length, W = TOWN[0].length;
    const m = { W, H, t: new Uint8Array(W * H), props: [], objs: [], mons: [], depth: 0, zone: 'town' };
    TOWN.forEach((row, y) => [...row].forEach((c, x) => {
      m.t[y * W + x] = c === '#' ? WALL : c === '~' ? WATER : FLOOR;
      if (c === 'B') m.props.push({ x, y, k: 'bonfire' });
      if (c === 'C') m.objs.push({ k: 'npc', who: 'chola', x, y });
      if (c === 'T') m.objs.push({ k: 'npc', who: 'tano', x, y });
      if (c === 'D') m.objs.push({ k: 'down', x, y });
    }));
    m.props.push({ x: 11, y: 7, k: 'barrel_fire' }, { x: 17, y: 5, k: 'lamp' }, { x: 7, y: 9, k: 'tent' }, { x: 21, y: 9, k: 'tent' }, { x: 11, y: 4, k: 'car' }, { x: 19, y: 10, k: 'boat' });
    m.start = { x: 14, y: 9 };
    m.nextId = 1;
    return m;
  }

  // ---- walking
  function solid(m, x, y) {
    if (x < 0 || y < 0 || x >= m.W || y >= m.H || m.t[y * m.W + x] !== FLOOR) return true;
    return m.props.some(p => p.x === x && p.y === y) || m.objs.some(o => (o.k === 'crate' || o.k === 'npc') && o.x === x && o.y === y);
  }
  function blockMap(m) { // cache of solid() as a byte grid; rebuild when crates break
    const b = new Uint8Array(m.W * m.H);
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) b[y * m.W + x] = m.t[y * m.W + x] !== FLOOR ? 1 : 0;
    for (const p of m.props) b[p.y * m.W + p.x] = 1;
    for (const o of m.objs) if (o.k === 'crate' || o.k === 'npc') b[o.y * m.W + o.x] = 1;
    m.block = b;
    return b;
  }
  function bfs(m, sx, sy) {
    const b = m.block || blockMap(m);
    const d = new Int32Array(m.W * m.H).fill(-1), q = [sy * m.W + sx];
    d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % m.W, y = (i / m.W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * m.W + x + dx;
        if (x + dx < 0 || y + dy < 0 || x + dx >= m.W || y + dy >= m.H || b[j] || d[j] >= 0) continue;
        d[j] = d[i] + 1; q.push(j);
      }
    }
    return d;
  }
  // A* on 8 directions without corner cutting. If the goal is solid, stops next to it. Returns [[x,y]...] excluding start, or null.
  function findPath(m, sx, sy, tx, ty, limit = 3000) {
    const W = m.W, b = m.block || blockMap(m);
    const goalSolid = tx < 0 || ty < 0 || tx >= W || ty >= m.H || b[ty * W + tx];
    const done = (x, y) => goalSolid ? Math.max(Math.abs(x - tx), Math.abs(y - ty)) <= 1 : x === tx && y === ty;
    if (done(sx, sy)) return [];
    const g = new Float32Array(W * m.H).fill(Infinity), from = new Int32Array(W * m.H).fill(-1), closed = new Uint8Array(W * m.H);
    const h = (x, y) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
    const open = [[h(sx, sy), sy * W + sx]];
    g[sy * W + sx] = 0;
    for (let n = 0; open.length && n < limit; n++) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, i] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (closed[i]) continue;
      closed[i] = 1;
      const x = i % W, y = (i / W) | 0;
      if (done(x, y)) {
        const path = []; for (let c = i; c !== sy * W + sx; c = from[c]) path.push([c % W, (c / W) | 0]);
        return path.reverse();
      }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy, j = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= m.H || b[j] || closed[j]) continue;
        if (dx && dy && (b[y * W + nx] || b[ny * W + x])) continue;
        const ng = g[i] + (dx && dy ? 1.41 : 1);
        if (ng < g[j]) { g[j] = ng; from[j] = i; open.push([ng + h(nx, ny), j]); }
      }
    }
    return null;
  }

  // ---- items
  const WEAPONS = {
    stick: { dmg: [2, 4], spd: 1.0, from: 0, f: 0 }, knife: { dmg: [2, 5], spd: 0.8, from: 1, f: 0 },
    bat: { dmg: [4, 7], spd: 1.05, from: 1, f: 0 }, pipe: { dmg: [5, 9], spd: 1.1, from: 3, f: 0 },
    facon: { dmg: [5, 10], spd: 0.85, from: 4, f: 0 }, machete: { dmg: [7, 12], spd: 1.0, from: 5, f: 0 },
    axe: { dmg: [9, 16], spd: 1.25, from: 7, f: 1 }, harpoon: { dmg: [10, 17], spd: 1.1, from: 8, f: 0 },
    chainsaw: { dmg: [14, 22], spd: 0.9, from: 10, f: 1 },
  };
  const ARMORS = {
    hoodie: { ar: 3, from: 0, f: 0, slot: 'body' }, jacket: { ar: 6, from: 2, f: 1, slot: 'body' },
    leather: { ar: 10, from: 4, f: 1, slot: 'body' }, wetsuit: { ar: 13, from: 6, f: 0, slot: 'body' },
    vest: { ar: 18, from: 8, f: 0, slot: 'body' }, riot: { ar: 24, from: 10, f: 1, slot: 'body' },
    cap: { ar: 1, from: 0, f: 1, slot: 'head' }, moto: { ar: 4, from: 3, f: 0, slot: 'head' },
    hard: { ar: 6, from: 6, f: 0, slot: 'head' }, riothelm: { ar: 9, from: 9, f: 0, slot: 'head' },
  };
  // affix: [min, max] at depth 1, grows with depth. pre = shown before the name (EN).
  const AFFIX = {
    dmg: { v: [10, 25], per: 4, pre: true, on: 'w' }, speed: { v: [8, 15], per: 1, pre: true, on: 'w', cap: 30 },
    armor: { v: [2, 5], per: 1.2, pre: true, on: 'a' }, hp: { v: [5, 12], per: 2.5, on: 'wa' },
    ap: { v: [4, 8], per: 1.5, on: 'wa' }, steal: { v: [2, 4], per: 0.4, on: 'w', cap: 12 }, light: { v: [1, 1], per: 0.1, on: 'wa', cap: 3 },
  };
  function makeItem(r, depth, opts = {}) {
    const isW = opts.slot ? opts.slot === 'weapon' : r() < 0.5;
    const table = isW ? WEAPONS : ARMORS;
    const keys = Object.keys(table).filter(k => table[k].from <= Math.max(0, depth) && (!opts.slot || isW || table[k].slot === opts.slot));
    const top = keys.slice(-3), base = opts.base || r.pick(r() < 0.6 ? top : keys);
    const b = table[base];
    let rar = opts.rarity;
    if (rar == null) { const x = r() - (opts.luck || 0); rar = x < 0.06 ? 2 : x < 0.3 ? 1 : 0; }
    const it = { base, slot: isW ? 'weapon' : b.slot, rar, aff: {} };
    if (isW) it.dmg = b.dmg.map(v => v + Math.floor(Math.max(0, depth - b.from) / 2)); else it.ar = b.ar + Math.floor(Math.max(0, depth - b.from) / 2);
    const pool = Object.keys(AFFIX).filter(k => AFFIX[k].on.includes(isW ? 'w' : 'a'));
    const n = rar === 0 ? 0 : rar === 1 ? r.int(1, 2) : r.int(3, 4);
    for (let i = 0; i < n && pool.length; i++) {
      const k = pool.splice(Math.floor(r() * pool.length), 1)[0], a = AFFIX[k], d = Math.max(0, depth - 1);
      let v = Math.round(r.int(a.v[0], a.v[1]) + a.per * d);
      if (a.cap) v = Math.min(a.cap, v);
      it.aff[k] = Math.max(1, v);
    }
    it.value = itemValue(it);
    return it;
  }
  function itemValue(it) {
    const base = it.dmg ? (it.dmg[0] + it.dmg[1]) * 3 : it.ar * 4;
    return Math.round((base + Object.values(it.aff).reduce((s, v) => s + v, 0) * 2) * [1, 2.5, 5][it.rar]);
  }

  // ---- hero
  const xpNext = lvl => Math.round(60 * Math.pow(lvl, 1.7));
  function newHero() {
    return { lvl: 1, xp: 0, gold: 40, hp: 60, ap: 24, alfajor: 3, mate: 2, inv: [], deepest: 0, bosses: [], won: false,
      eq: { weapon: { base: 'stick', slot: 'weapon', rar: 0, dmg: [2, 4], aff: {}, value: 18 }, body: { base: 'hoodie', slot: 'body', rar: 0, ar: 3, aff: {}, value: 12 }, head: null } };
  }
  function stats(h) {
    const eq = Object.values(h.eq).filter(Boolean), sum = k => eq.reduce((s, it) => s + (it.aff[k] || 0), 0);
    const w = h.eq.weapon, wb = w ? WEAPONS[w.base] : { spd: 0.9 };
    const mult = 1 + sum('dmg') / 100 + (h.lvl - 1) * 0.04;
    const dmg = (w ? w.dmg : [1, 3]).map(v => Math.max(1, Math.round((v + (h.lvl - 1) * 0.5) * mult)));
    return {
      dmg, armor: eq.reduce((s, it) => s + (it.ar || 0), 0) + sum('armor'),
      maxHp: 60 + (h.lvl - 1) * 9 + sum('hp'), maxAp: 24 + (h.lvl - 1) * 4 + sum('ap'),
      atk: 0.75 * wb.spd * (1 - sum('speed') / 100), steal: sum('steal'), light: 6 + sum('light'),
      molotov: 8 + h.lvl * 2.5,
    };
  }
  const reduce = (dmg, armor) => Math.max(1, Math.round(dmg * 30 / (30 + armor)));
  function gainXp(h, xp) { // returns number of levels gained; full heal on level-up
    let n = 0;
    h.xp += xp;
    while (h.lvl < 30 && h.xp >= xpNext(h.lvl)) { h.xp -= xpNext(h.lvl); h.lvl++; n++; }
    if (n) { const s = stats(h); h.hp = s.maxHp; h.ap = s.maxAp; }
    return n;
  }
  function equip(h, idx) {
    const it = h.inv[idx]; if (!it) return false;
    const old = h.eq[it.slot];
    h.eq[it.slot] = it; h.inv.splice(idx, 1);
    if (old) h.inv.push(old);
    const s = stats(h); h.hp = Math.min(h.hp, s.maxHp); h.ap = Math.min(h.ap, s.maxAp);
    return true;
  }
  const INV_MAX = 16, BELT_MAX = 9;
  const PRICE = { alfajor: 25, mate: 20 };
  const buyPrice = it => it.value * 3;
  function loot(r, depth, boss) { // what a kill / crate drops
    const out = [];
    if (boss) { for (let i = 0; i < 3; i++) out.push({ item: makeItem(r, depth + 1, { luck: 0.5 }) }); out.push({ gold: r.int(depth * 30, depth * 50) }); return out; }
    if (r() < 0.4) out.push({ gold: r.int(depth * 3, depth * 9) });
    if (r() < 0.12) out.push({ pot: r() < 0.6 ? 'alfajor' : 'mate' });
    if (r() < 0.09) out.push({ item: makeItem(r, depth) });
    return out;
  }
  function crateLoot(r, depth) {
    const out = [{ gold: r.int(depth * 5, depth * 12) }];
    if (r() < 0.35) out.push({ pot: r() < 0.5 ? 'alfajor' : 'mate' });
    if (r() < 0.3) out.push({ item: makeItem(r, depth) });
    return out;
  }
  function die(h) { h.gold = Math.floor(h.gold / 2); const s = stats(h); h.hp = s.maxHp; h.ap = s.maxAp; }
  const save = h => JSON.stringify({ v: 1, h });
  function load(str) {
    try { const o = JSON.parse(str); if (!o || o.v !== 1 || !o.h || !o.h.eq) return null; return Object.assign(newHero(), o.h); } catch (e) { return null; }
  }

  const L = { FLOOR, WALL, WATER, MAX_DEPTH, ZONES, MONS, BOSS_AT, WEAPONS, ARMORS, AFFIX, PRICE, INV_MAX, BELT_MAX, LIGHT_PROPS,
    rng, zoneOf, makeMonster, monsterTypesFor, genLevel, genTown, solid, blockMap, bfs, findPath, makeItem, itemValue, buyPrice,
    xpNext, newHero, stats, reduce, gainXp, equip, loot, crateLoot, die, save, load };
  root.MDM = L;
  if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
