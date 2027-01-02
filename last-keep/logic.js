// Last Keep rules: pure simulation (no DOM) so tests/logic.test.js and the headless bot run it in node.
// World units = art pixels of the low-res canvas: W across (~104), H down; enemies walk from the top to the wall,
// the keep sits at the bottom inside an oval railway. The guns ride a train that circles the keep (the player can
// reverse it). Each step() appends render events to s.fx (game.js drains them for juice).
(function (root) {
  'use strict';

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const KEEP_HP = 100, MAX_GUNS = 8;
  const GAP = 0.36;          // angle between wagons on the oval (rad)
  const TRAIN_SPEED = 0.75;  // rad/s: a lap takes ~8 s

  const ENEMY = {
    zombie: { hp: 10, speed: 7, dps: 4, r: 3, coins: 2, fly: false },
    runner: { hp: 6, speed: 13, dps: 3, r: 2, coins: 2, fly: false },
    brute: { hp: 45, speed: 3.5, dps: 12, r: 4, coins: 6, fly: false },
    dragon: { hp: 32, speed: 11, dps: 5, r: 5, coins: 10, fly: true },
    boss: { hp: 220, speed: 6, dps: 10, r: 10, coins: 60, fly: true },
  };
  const hpScale = w => Math.pow(1.24, w - 1);

  // Shop. cost = base * grow^level; repair/mend/oil are consumables with their own cost.
  const UPG = {
    rate: { base: 15, grow: 1.42, max: 15 },
    dmg: { base: 20, grow: 1.45, max: 15 },
    range: { base: 18, grow: 1.6, max: 6 },
    tower: { base: 45, grow: 1.75, max: MAX_GUNS - 1 },
    pierce: { base: 90, grow: 2.3, max: 3 },
    flak: { base: 35, grow: 1.6, max: 6 },
    wall: { base: 30, grow: 1.55, max: 8 },
    oil: { base: 30, grow: 1, max: 9 },
    repair: { base: 0, grow: 1, max: 1 },
    mend: { base: 0, grow: 1, max: 1 },
  };
  const SHOP = ['rate', 'dmg', 'range', 'tower', 'pierce', 'flak', 'oil', 'wall', 'repair', 'mend'];

  const stats = s => ({
    rate: 4 * (1 + 0.22 * s.up.rate),              // shots per second per gun
    dmg: 3 * (1 + 0.4 * s.up.dmg),
    range: 58 + 11 * s.up.range,
    pierce: s.up.pierce,                           // extra enemies a bullet passes through
    flak: 1 + 0.6 * s.up.flak,                     // damage multiplier vs flyers
    wallMax: 60 + 35 * s.up.wall,
    guns: 1 + s.up.tower,
  });
  // The oval track around the keep, and the wall above it.
  const track = (W, H) => ({ cx: W / 2, cy: H - 31, a: W / 2 - 9, b: 25 });
  const layout = s => { const k = track(s.W, s.H); return { wallY: k.cy - k.b - 20, keepY: k.cy - 14, track: k }; };
  // Wagon i trails the locomotive by (i + 1) gaps; the gun sits on the wagon's roof.
  const wagonAngle = (s, i) => s.train.th - (i + 1) * GAP;
  const onTrack = (s, th) => { const k = track(s.W, s.H); return { x: k.cx + k.a * Math.cos(th), y: k.cy + k.b * Math.sin(th) }; };
  const gunPos = (s, i) => { const p = onTrack(s, wagonAngle(s, i)); return { x: Math.round(p.x), y: Math.round(p.y) - 2 }; };

  function newGame(W, H, seed = Date.now()) {
    const s = { W, H, seed, rng: rng(seed), wave: 0, phase: 'shop', t: 0, coins: 30, score: 0, kills: 0,
      hp: KEEP_HP, hpMax: KEEP_HP, wall: 60, oil: 1, fire: 0, aim: null, enemies: [], queue: [], fx: [], nextId: 1,
      up: { rate: 0, dmg: 0, range: 0, tower: 0, pierce: 0, flak: 0, wall: 0 } };
    s.guns = [{ cd: 0, ang: -Math.PI / 2 }];
    s.train = { th: -Math.PI / 2 + GAP / 2, dir: 1 };
    return s;
  }

  // Spawn list for wave w: [{type, at (s), x (0..1)}], sorted by time.
  function waveSpec(w, r = rng(w * 7919)) {
    const list = [], dur = 14 + w * 1.5, add = (type, n, from = 0) => {
      for (let i = 0; i < n; i++) list.push({ type, at: from + (dur - from) * (i + r() * 0.8) / Math.max(1, n), x: 0.08 + r() * 0.84 });
    };
    add('zombie', 10 + 5 * w);
    if (w >= 2) add('runner', Math.floor((w - 1) * 2.2), 2);
    if (w >= 4) add('brute', Math.floor((w - 2) * 0.7), 4);
    if (w >= 3) add('dragon', Math.floor((w - 1) * 0.6), 5);
    if (w % 5 === 0) list.push({ type: 'boss', at: dur * 0.5, x: 0.5 });
    return list.sort((a, b) => a.at - b.at);
  }

  function startWave(s) {
    if (s.phase === 'over') return;
    s.wave++; s.phase = 'wave'; s.t = 0;
    s.queue = waveSpec(s.wave, rng(s.seed + s.wave * 7919));
    s.fx.push({ k: 'wave', wave: s.wave, boss: s.wave % 5 === 0 });
  }

  function spawn(s, q) {
    const d = ENEMY[q.type], hp = Math.round(d.hp * hpScale(s.wave));
    s.enemies.push({ id: s.nextId++, type: q.type, x: q.x * s.W, y: d.fly ? -8 : -4, x0: q.x * s.W, hp, hpMax: hp,
      r: d.r, fly: d.fly, t: s.rng() * 10, flash: 0, atk: false });
    if (q.type === 'boss') s.fx.push({ k: 'boss' });
  }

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
    if (!(c <= s.coins) || s.phase === 'over') return false;
    s.coins -= c;
    if (id === 'repair') s.wall = stats(s).wallMax;
    else if (id === 'mend') s.hp = Math.min(s.hpMax, s.hp + 25);
    else if (id === 'oil') s.oil++;
    else {
      s.up[id]++;
      if (id === 'wall') s.wall += 35;
      if (id === 'tower') s.guns.push({ cd: 0, ang: -Math.PI / 2 });
    }
    return true;
  }

  // The one train control: flip its direction.
  function reverse(s) {
    if (s.phase === 'over') return false;
    s.train.dir = -s.train.dir;
    s.fx.push({ k: 'reverse', dir: s.train.dir });
    return true;
  }

  // Fire barrels: the whole wall line burns for 4 s (zombies only, dragons fly over it).
  function useOil(s) {
    if (s.oil < 1 || s.phase !== 'wave') return false;
    s.oil--; s.fire = 4;
    s.fx.push({ k: 'oil', y: layout(s).wallY });
    return true;
  }

  function damage(s, e, amount) {
    if (e.hp <= 0) return;
    e.hp -= e.fly ? amount * stats(s).flak : amount;
    e.flash = 0.06;
    if (e.hp <= 0) {
      const c = ENEMY[e.type].coins;
      s.coins += c; s.score += c * 10; s.kills++;
      s.fx.push({ k: 'kill', x: e.x, y: e.y, type: e.type, coins: c });
    } else s.fx.push({ k: 'hit', x: e.x, y: e.y, type: e.type });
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

  function step(s, dt) {
    if (s.phase !== 'wave') return;
    s.t += dt;
    while (s.queue.length && s.queue[0].at <= s.t) spawn(s, s.queue.shift());
    const st = stats(s), L = layout(s);
    s.train.th += s.train.dir * TRAIN_SPEED * dt;
    if (s.fire > 0) s.fire = Math.max(0, s.fire - dt);

    for (const e of s.enemies) {
      const d = ENEMY[e.type];
      e.t += dt; e.flash = Math.max(0, e.flash - dt);
      if (e.fly) {
        const hover = L.keepY - 14 - (e.type === 'boss' ? 8 : 0);
        if (e.y < hover) { e.y += d.speed * dt; e.x = Math.max(8, Math.min(s.W - 8, e.x0 + Math.sin(e.t * 1.3) * 10)); e.atk = false; }
        else { // swoop over the keep, breathing fire
          e.y = hover + Math.sin(e.t * 2) * 3; e.x = s.W / 2 + Math.sin(e.t * 0.9 + e.id) * s.W * 0.36; e.atk = true;
          s.hp -= d.dps * dt;
          if (s.rng() < dt * 6) s.fx.push({ k: 'breath', x: e.x, y: e.y + e.r });
        }
      } else {
        const stop = s.wall > 0 ? L.wallY - e.r : L.keepY - 2;
        if (e.y < stop) { e.y = Math.min(stop, e.y + d.speed * dt); e.x = e.x0 + Math.sin(e.t * 3) * 0.8; e.atk = false; }
        else {
          e.atk = true;
          if (s.wall > 0) {
            s.wall -= d.dps * dt;
            if (s.wall <= 0) { s.wall = 0; s.fx.push({ k: 'wallDown' }); }
          } else s.hp -= d.dps * dt;
          if (s.rng() < dt * 1.5) s.fx.push({ k: s.wall > 0 ? 'bash' : 'claw', x: e.x, y: e.y + e.r });
        }
        if (s.fire > 0 && e.y > L.wallY - 16) damage(s, e, 10 * hpScale(s.wave) * dt);
      }
    }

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
      s.fx.push({ k: 'clear', wave: s.wave, bonus });
    }
  }

  const Logic = { rng, ENEMY, UPG, SHOP, KEEP_HP, MAX_GUNS, GAP, TRAIN_SPEED, hpScale, stats, track, layout, onTrack,
    wagonAngle, gunPos, newGame, waveSpec, startWave, cost, level, buy, reverse, useOil, step };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
