// Last Keep rules: pure simulation (no DOM) so tests/logic.test.js and the headless bots run it in node.
// World units = art pixels of the low-res canvas: W across (~104), H down. Enemies walk from the top to the wall; behind
// the wall a straight railway carries the gun train, which bounces between the two ends of the wall. Barracks built into
// the wall send soldiers out to brawl; catapults beside the keep lob burning stones at clusters. Each step() appends
// render events to s.fx (game.js drains them for juice).
(function (root) {
  'use strict';

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const KEEP_HP = 100, MAX_GUNS = 6;
  const CAR = 9;             // px between train cars
  const TRAIN_SPEED = 14;    // px/s along the wall
  const TROOP_CAP = 4;       // soldiers alive per barracks
  const SPLASH = 11;         // catapult stone blast radius

  // armor = share of gunfire damage an enemy shrugs off (soldiers, stones and fire ignore armor).
  const ENEMY = {
    zombie: { hp: 10, speed: 7, dps: 4, r: 3, coins: 2, fly: false, armor: 0 },
    runner: { hp: 6, speed: 13, dps: 3, r: 2, coins: 2, fly: false, armor: 0 },
    knight: { hp: 26, speed: 6, dps: 6, r: 3, coins: 4, fly: false, armor: 0.65 },
    brute: { hp: 45, speed: 3.5, dps: 12, r: 4, coins: 6, fly: false, armor: 0.3 },
    dragon: { hp: 32, speed: 11, dps: 5, r: 5, coins: 10, fly: true, armor: 0 },
    boss: { hp: 170, speed: 6, dps: 10, r: 10, coins: 60, fly: true, armor: 0.25 },
  };
  const hpScale = w => Math.pow(1.18, w - 1) * Math.pow(1.0035, (w - 1) * (w - 1)); // gentle start, steep late
  const speedScale = w => 1 + Math.min(0.6, 0.05 * (w - 1)); // late hordes walk faster

  // Soldier tiers (armor → hp, blades → damage per second). Index = upgrade level.
  const TROOP = { hp: [40, 65, 100, 150, 220], dps: [7, 11, 17, 26, 38], speed: 13, r: 2 };

  // Shop. cost = base * grow^level; repair/mend/oil are consumables with their own cost.
  const UPG = {
    rate: { base: 15, grow: 1.55, max: 12 },
    dmg: { base: 20, grow: 1.6, max: 12 },
    range: { base: 18, grow: 1.7, max: 5 },
    tower: { base: 50, grow: 1.9, max: MAX_GUNS - 1 },
    pierce: { base: 100, grow: 2.4, max: 3 },
    flak: { base: 35, grow: 1.6, max: 6 },
    barracks: { base: 50, grow: 1.9, max: 4 },
    drill: { base: 40, grow: 1.6, max: 5, needs: 'barracks' },
    armor: { base: 50, grow: 1.8, max: 4, needs: 'barracks' },
    blades: { base: 50, grow: 1.8, max: 4, needs: 'barracks' },
    catapult: { base: 60, grow: 1.9, max: 4 },
    reload: { base: 40, grow: 1.6, max: 5, needs: 'catapult' },
    stone: { base: 45, grow: 1.6, max: 5, needs: 'catapult' },
    fire: { base: 40, grow: 1.6, max: 5, needs: 'catapult' },
    wall: { base: 30, grow: 1.55, max: 8 },
    oil: { base: 30, grow: 1, max: 9 },
    repair: { base: 0, grow: 1, max: 1 },
    mend: { base: 0, grow: 1, max: 1 },
  };
  const TABS = {
    train: ['rate', 'dmg', 'range', 'tower', 'pierce', 'flak'],
    troops: ['barracks', 'drill', 'armor', 'blades'],
    siege: ['catapult', 'reload', 'stone', 'fire'],
    wall: ['wall', 'repair', 'mend', 'oil'],
  };
  const SHOP = Object.values(TABS).flat();

  // Soldier blades and stones grow with the square root of enemy HP (veterans), so they stay useful but lag behind.
  const vet = s => Math.sqrt(hpScale(Math.max(1, s.wave)));
  const stats = s => ({
    rate: 4 * (1 + 0.22 * s.up.rate),               // shots per second per gun
    dmg: 3 * (1 + 0.4 * s.up.dmg),
    range: (56 + 10 * s.up.range) * fieldPace(s), // px: scales with the field so tall phones play the same
    pierce: s.up.pierce,                           // extra enemies a bullet passes through
    flak: 1 + 0.6 * s.up.flak,                     // damage multiplier vs flyers
    wallMax: 60 + 35 * s.up.wall,
    guns: 1 + s.up.tower,
    spawn: 5 / (1 + 0.3 * s.up.drill),             // s between soldiers per barracks
    troopHp: Math.round(TROOP.hp[s.up.armor] * (1 + 0.06 * Math.max(0, s.wave - 1))), troopDps: TROOP.dps[s.up.blades] * vet(s),
    reload: 4.5 / (1 + 0.25 * s.up.reload),
    stoneDmg: 26 * (1 + 0.5 * s.up.stone) * vet(s),
    burnDps: 5 * (1 + 0.5 * s.up.fire) * vet(s), burnTime: 2 + 0.5 * s.up.fire,
  });

  // Rows from the bottom: keep (with catapult pads beside it), railway, wall. Barracks slots sit in the wall,
  // catapult slots left and right of the keep; both fill in build order.
  const layout = s => { const wallY = s.H - 58; return { wallY, trackY: wallY + 13, keepY: s.H - 30, catY: s.H - 19 }; };
  // Tall phones have a longer field: walking, gun range and soldiers scale with it, so every phone plays the same.
  const fieldPace = s => Math.max(0.8, Math.min(1.4, layout(s).wallY / 100));
  const BARRACKS_X = [0.375, 0.625, 0.125, 0.875];
  const CAT_X = [0.2, 0.8, 0.08, 0.92];
  const barracksPos = (s, i) => ({ x: Math.round(BARRACKS_X[i] * s.W), y: layout(s).wallY });
  const catPos = (s, i) => ({ x: Math.round(CAT_X[i] * s.W), y: layout(s).catY });
  // The train: car 0 (the locomotive) is the left end at train.x, wagon i (gun i) is car i + 1.
  const trainEnds = s => ({ lo: 6, hi: s.W - 6 - (s.guns.length) * CAR });
  const gunPos = (s, i) => ({ x: Math.round(s.train.x + (i + 1) * CAR), y: layout(s).trackY - 2 });

  function newGame(W, H, seed = Date.now()) {
    const s = { W, H, seed, rng: rng(seed), wave: 0, phase: 'shop', t: 0, coins: 30, score: 0, kills: 0,
      hp: KEEP_HP, hpMax: KEEP_HP, wall: 60, oil: 1, fire: 0, aim: null, enemies: [], queue: [], fx: [], nextId: 1,
      troops: [], stones: [], patches: [], barracks: [], cats: [],
      up: { rate: 0, dmg: 0, range: 0, tower: 0, pierce: 0, flak: 0, wall: 0,
        barracks: 0, drill: 0, armor: 0, blades: 0, catapult: 0, reload: 0, stone: 0, fire: 0 } };
    s.guns = [{ cd: 0, ang: -Math.PI / 2 }];
    s.train = { x: W / 2 - CAR, dir: 1 };
    return s;
  }

  // Spawn list for wave w: [{type, at (s), x (0..1)}], sorted by time. Enemies come in bursts, each burst spread
  // across the whole width (stratified x), so the player can't park the guns on one lane.
  function waveSpec(w, r = rng(w * 7919)) {
    const pool = [], add = (type, n) => { for (let i = 0; i < n; i++) pool.push(type); };
    add('zombie', 12 + 6 * w);
    if (w >= 2) add('runner', Math.floor((w - 1) * 2.6));
    if (w >= 4) add('brute', Math.floor((w - 2) * 0.8));
    if (w >= 6) add('knight', Math.floor((w - 4) * 1.6));
    if (w >= 3) add('dragon', Math.floor((w - 1) * 0.6));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const bursts = 3 + Math.floor(w / 4), gap = (14 + w * 1.2) / bursts, list = [];
    for (let b = 0; b < bursts; b++) {
      const group = pool.filter((_, i) => i % bursts === b);
      group.forEach((type, k) => list.push({ type, at: b * gap + r() * 2.2, x: 0.06 + 0.88 * (k + r()) / group.length }));
    }
    if (w % 5 === 0) list.push({ type: 'boss', at: gap * Math.floor(bursts / 2), x: 0.5 });
    return list.sort((a, b) => a.at - b.at);
  }

  function startWave(s) {
    if (s.phase === 'over') return;
    s.wave++; s.phase = 'wave'; s.t = 0;
    s.queue = waveSpec(s.wave, rng(s.seed + s.wave * 7919));
    const st = stats(s);
    for (const t of s.troops) t.hp = t.hpMax = st.troopHp; // soldiers rest between waves
    s.fx.push({ k: 'wave', wave: s.wave, boss: s.wave % 5 === 0 });
  }

  function spawn(s, q) {
    const d = ENEMY[q.type], hp = Math.round(d.hp * hpScale(s.wave));
    s.enemies.push({ id: s.nextId++, type: q.type, x: q.x * s.W, y: d.fly ? -8 : -4, x0: q.x * s.W, hp, hpMax: hp,
      r: d.r, fly: d.fly, t: s.rng() * 10, flash: 0, atk: false, foe: 0 });
    if (q.type === 'boss') s.fx.push({ k: 'boss' });
  }

  const locked = (s, id) => !!UPG[id].needs && s.up[UPG[id].needs] < 1;
  // Cost of the next level (Infinity when maxed or pointless).
  function cost(s, id) {
    const u = UPG[id];
    if (id === 'repair') { const miss = stats(s).wallMax - s.wall; return miss < 1 ? Infinity : Math.max(5, Math.ceil(miss / 5)); }
    if (id === 'mend') return s.hp >= s.hpMax ? Infinity : 25 + 5 * s.wave;
    if (id === 'oil') return s.oil >= u.max ? Infinity : u.base + 5 * s.wave;
    const lv = s.up[id];
    return lv >= u.max ? Infinity : Math.round(u.base * Math.pow(u.grow, lv));
  }
  const level = (s, id) => (id in s.up ? s.up[id] : id === 'oil' ? s.oil : 0);

  function buy(s, id) {
    const c = cost(s, id);
    if (!(c <= s.coins) || s.phase === 'over' || locked(s, id)) return false;
    s.coins -= c;
    if (id === 'repair') s.wall = stats(s).wallMax;
    else if (id === 'mend') s.hp = Math.min(s.hpMax, s.hp + 25);
    else if (id === 'oil') s.oil++;
    else {
      s.up[id]++;
      if (id === 'wall') s.wall += 35;
      if (id === 'tower') { s.guns.push({ cd: 0, ang: -Math.PI / 2 }); s.train.x = Math.min(s.train.x, trainEnds(s).hi); }
      if (id === 'barracks') s.barracks.push({ cd: 1 });
      if (id === 'catapult') s.cats.push({ cd: 1, shotAt: -9 });
      if (id === 'armor') { const hp = stats(s).troopHp; for (const t of s.troops) { t.hp += hp - t.hpMax; t.hpMax = hp; } }
    }
    return true;
  }

  // Fire barrels: the whole wall line burns for 4 s (walkers only, dragons fly over it).
  function useOil(s) {
    if (s.oil < 1 || s.phase !== 'wave') return false;
    s.oil--; s.fire = 4;
    s.fx.push({ k: 'oil', y: layout(s).wallY });
    return true;
  }

  // src: 'gun' (armor and flak apply, hit fx), 'stone' (hit fx), 'melee' / 'burn' (continuous, quiet).
  function damage(s, e, amount, src = 'gun') {
    if (e.hp <= 0) return;
    if (src === 'gun') amount *= (1 - ENEMY[e.type].armor) * (e.fly ? stats(s).flak : 1);
    e.hp -= amount;
    if (src === 'gun' || src === 'stone') e.flash = 0.06;
    if (e.hp <= 0) {
      const c = ENEMY[e.type].coins;
      s.coins += c; s.score += c * 10; s.kills++;
      s.fx.push({ k: 'kill', x: e.x, y: e.y, type: e.type, coins: c });
    } else if (src === 'gun') s.fx.push({ k: 'hit', x: e.x, y: e.y, type: e.type, armor: ENEMY[e.type].armor > 0.5 });
  }

  // Which enemy a gun shoots at: the one nearest the player's aim point, else the one closest to the keep.
  function pickTarget(s, g, range) {
    let best = null, bestV = Infinity;
    for (const e of s.enemies) {
      if (e.hp <= 0 || e.y < 0) continue;
      const d = Math.hypot(e.x - g.x, e.y - g.y);
      if (d > range) continue;
      const v = s.aim ? Math.hypot(e.x - s.aim.x, e.y - s.aim.y) : -e.y - (e.type === 'boss' ? 20 : 0);
      if (s.aim && v > 18) continue;
      if (v < bestV) { bestV = v; best = e; }
    }
    return best;
  }

  // Hitscan along the ray: hits the first 1 + pierce enemies the line passes through.
  function shoot(s, i, g, tx, ty, st) {
    const a = Math.atan2(ty - g.y, tx - g.x) + (s.rng() - 0.5) * 0.06, dx = Math.cos(a), dy = Math.sin(a);
    s.guns[i].ang = a;
    const hits = [];
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x - g.x, ey = e.y - g.y, along = ex * dx + ey * dy;
      if (along < 0 || along > st.range) continue;
      if (Math.abs(ex * dy - ey * dx) <= e.r + 1) hits.push([along, e]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    const n = Math.min(hits.length, 1 + st.pierce), end = n ? hits[n - 1][0] : st.range;
    for (let k = 0; k < n; k++) damage(s, hits[k][1], st.dmg);
    s.fx.push({ k: 'shot', gun: i, x0: g.x + dx * 5, y0: g.y + dy * 5, x1: g.x + dx * end, y1: g.y + dy * end });
  }

  // The train rolls along the wall and reverses by itself at either end.
  function moveTrain(s, dt) {
    const { lo, hi } = trainEnds(s), tr = s.train;
    tr.x += tr.dir * TRAIN_SPEED * dt;
    if (tr.x > hi) { tr.x = Math.max(lo, 2 * hi - tr.x); tr.dir = -1; s.fx.push({ k: 'bounce', end: 'right' }); }
    else if (tr.x < lo) { tr.x = Math.min(hi, 2 * lo - tr.x); tr.dir = 1; s.fx.push({ k: 'bounce', end: 'left' }); }
  }

  // Walkers: fight a soldier that blocks them, else walk to the wall and chew it, else go for the keep.
  function walk(s, e, d, dt, L, troopById) {
    let foe = e.foe && troopById.get(e.foe);
    if (foe && Math.hypot(foe.x - e.x, foe.y - e.y) > e.r + 5) foe = null;
    if (!foe) for (const t of s.troops) if (Math.hypot(t.x - e.x, t.y - e.y) <= e.r + 3) { foe = t; break; }
    e.foe = foe ? foe.id : 0;
    if (foe) { e.atk = true; foe.hp -= d.dps * 1.5 * dt; return; } // bites hurt soldiers more than stone
    const stop = s.wall > 0 ? L.wallY - e.r : L.keepY - 2;
    if (e.y < stop) { e.y = Math.min(stop, e.y + d.speed * speedScale(s.wave) * fieldPace(s) * dt); e.x = e.x0 + Math.sin(e.t * 3) * 0.8; e.atk = false; return; }
    e.atk = true;
    if (s.wall > 0) {
      s.wall -= d.dps * dt;
      if (s.wall <= 0) { s.wall = 0; s.fx.push({ k: 'wallDown' }); }
    } else s.hp -= d.dps * dt;
    if (s.rng() < dt * 1.5) s.fx.push({ k: s.wall > 0 ? 'bash' : 'claw', x: e.x, y: e.y + e.r });
  }

  // Soldiers: march out of their barracks, pick the nearest walker and brawl; idle in front of the wall otherwise.
  function troops(s, dt, st, L) {
    s.barracks.forEach((b, i) => {
      if (s.troops.filter(t => t.home === i).length >= TROOP_CAP) return;
      if ((b.cd -= dt) > 0) return;
      b.cd = st.spawn;
      const p = barracksPos(s, i);
      s.troops.push({ id: s.nextId++, home: i, x: p.x, y: p.y - 1, hp: st.troopHp, hpMax: st.troopHp, tgt: 0, t: 0, swing: 0 });
      s.fx.push({ k: 'troop', x: p.x, y: p.y - 1, home: i });
    });
    const byId = new Map(s.enemies.map(e => [e.id, e]));
    for (const t of s.troops) {
      t.t += dt;
      let e = byId.get(t.tgt);
      if (!e || e.hp <= 0) {
        e = null; let bd = 60;
        // hold the line: only walkers that reached the last stretch before the wall
        for (const c of s.enemies) if (!c.fly && c.hp > 0 && c.y > L.wallY - 48 * fieldPace(s)) { const d = Math.hypot(c.x - t.x, c.y - t.y); if (d < bd) { bd = d; e = c; } }
        t.tgt = e ? e.id : 0;
      }
      // surround the target: each soldier takes its own side
      const p = barracksPos(s, t.home), side = (t.id * 2.4) % 6.283;
      const gx = e ? e.x + Math.cos(side) * (e.r + 2) : p.x + Math.cos(side) * 8, gy = e ? e.y + Math.sin(side) * (e.r + 2) * 0.6 : L.wallY - 10 + Math.sin(side) * 3;
      const dx = gx - t.x, dy = gy - t.y, dist = Math.hypot(dx, dy), v = TROOP.speed * fieldPace(s) * dt;
      t.fight = !!e && Math.hypot(e.x - t.x, e.y - t.y) <= e.r + 3.5;
      if (dist > 0.5 && !(t.fight && dist < 1.5)) { t.x += dx / dist * Math.min(v, dist); t.y += dy / dist * Math.min(v, dist); }
      t.y = Math.max(2, Math.min(s.wall > 0 ? L.wallY - 3 : L.keepY - 3, t.y));
      if (t.fight) {
        damage(s, e, st.troopDps * dt, 'melee');
        t.swing += dt;
        if (t.swing > 0.35) { t.swing = 0; s.fx.push({ k: 'clash', x: (t.x + e.x) / 2, y: (t.y + e.y) / 2, type: e.type }); }
      }
    }
    for (const t of s.troops) if (t.hp <= 0) s.fx.push({ k: 'troopDie', x: t.x, y: t.y });
    s.troops = s.troops.filter(t => t.hp > 0);
  }

  // Catapults: aim at the densest clump of walkers (leading them), lob a stone that bursts and leaves a fire patch.
  function siege(s, dt, st, L) {
    const walkers = s.enemies.filter(e => !e.fly && e.hp > 0 && e.y > 2);
    s.cats.forEach((c, i) => {
      if ((c.cd -= dt) > 0) return;
      if (!walkers.length) { c.cd = 0.3; return; }
      const from = catPos(s, i);
      let best = null, bestN = -1;
      for (const e of walkers) {
        let n = 0; for (const o of walkers) if (Math.hypot(o.x - e.x, o.y - e.y) < SPLASH) n++;
        if (n > bestN || (n === bestN && e.y > best.y)) { bestN = n; best = e; }
      }
      const T = 1 + Math.hypot(best.x - from.x, best.y - from.y) / 120;
      const stop = s.wall > 0 ? L.wallY - best.r : L.keepY - 2;
      const ty = best.atk ? best.y : Math.min(stop, best.y + ENEMY[best.type].speed * speedScale(s.wave) * fieldPace(s) * T);
      s.stones.push({ x0: from.x, y0: from.y - 14, x1: best.x, y1: ty, t: 0, T, h: 18 + (from.y - ty) * 0.35 });
      c.cd = st.reload; c.shotAt = s.t;
      s.fx.push({ k: 'launch', cat: i, x: from.x, y: from.y });
    });
    for (const b of s.stones) {
      if ((b.t += dt) < b.T) continue;
      for (const e of s.enemies) {
        if (e.fly) continue;
        const d = Math.hypot(e.x - b.x1, e.y - b.y1);
        if (d < SPLASH + e.r) damage(s, e, st.stoneDmg * (d < 4 ? 1 : 0.6), 'stone');
      }
      s.patches.push({ x: b.x1, y: b.y1, r: 7, t: st.burnTime, dps: st.burnDps });
      s.fx.push({ k: 'impact', x: b.x1, y: b.y1 });
    }
    s.stones = s.stones.filter(b => b.t < b.T);
    for (const p of s.patches) {
      p.t -= dt;
      for (const e of s.enemies) if (!e.fly && Math.hypot(e.x - p.x, e.y - p.y) < p.r + e.r) damage(s, e, p.dps * dt, 'burn');
    }
    s.patches = s.patches.filter(p => p.t > 0);
  }

  function step(s, dt) {
    if (s.phase !== 'wave') return;
    s.t += dt;
    while (s.queue.length && s.queue[0].at <= s.t) spawn(s, s.queue.shift());
    const st = stats(s), L = layout(s), troopById = new Map(s.troops.map(t => [t.id, t]));
    moveTrain(s, dt);
    if (s.fire > 0) s.fire = Math.max(0, s.fire - dt);

    for (const e of s.enemies) {
      const d = ENEMY[e.type];
      e.t += dt; e.flash = Math.max(0, e.flash - dt);
      if (e.fly) {
        const hover = L.keepY - 14 - (e.type === 'boss' ? 8 : 0);
        if (e.y < hover) { e.y += d.speed * speedScale(s.wave) * fieldPace(s) * dt; e.x = Math.max(8, Math.min(s.W - 8, e.x0 + Math.sin(e.t * 1.3) * 10)); e.atk = false; }
        else { // swoop over the keep, breathing fire
          e.y = hover + Math.sin(e.t * 2) * 3; e.x = s.W / 2 + Math.sin(e.t * 0.9 + e.id) * s.W * 0.36; e.atk = true;
          s.hp -= d.dps * dt;
          if (s.rng() < dt * 6) s.fx.push({ k: 'breath', x: e.x, y: e.y + e.r });
        }
      } else {
        walk(s, e, d, dt, L, troopById);
        if (s.fire > 0 && e.y > L.wallY - 16) damage(s, e, 10 * hpScale(s.wave) * dt, 'burn');
      }
    }
    troops(s, dt, st, L);
    siege(s, dt, st, L);

    for (let i = 0; i < s.guns.length; i++) {
      const gun = s.guns[i], g = gunPos(s, i);
      gun.cd -= dt;
      if (gun.cd > 0) continue;
      const tgt = pickTarget(s, g, st.range);
      if (tgt) shoot(s, i, g, tgt.x, tgt.y, st);
      else if (s.aim && Math.hypot(s.aim.x - g.x, s.aim.y - g.y) <= st.range && s.aim.y < g.y - 4) shoot(s, i, g, s.aim.x, s.aim.y, st);
      else continue;
      gun.cd += 1 / st.rate;
      if (gun.cd < 0) gun.cd = 0;
    }

    s.enemies = s.enemies.filter(e => e.hp > 0);
    if (s.hp <= 0) { s.hp = 0; s.phase = 'over'; s.fx.push({ k: 'over' }); return; }
    if (!s.queue.length && !s.enemies.length) {
      const bonus = 10 + 3 * s.wave;
      s.coins += bonus; s.score += bonus * 10; s.phase = 'shop';
      s.stones.length = 0; s.patches.length = 0;
      s.fx.push({ k: 'clear', wave: s.wave, bonus });
    }
  }

  const Logic = { rng, ENEMY, TROOP, UPG, TABS, SHOP, KEEP_HP, MAX_GUNS, CAR, TRAIN_SPEED, TROOP_CAP, SPLASH, hpScale, speedScale,
    stats, layout, barracksPos, catPos, trainEnds, gunPos, newGame, waveSpec, startWave, locked, cost, level, buy, useOil, step };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
