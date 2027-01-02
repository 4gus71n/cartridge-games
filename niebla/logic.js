// Niebla: pure rules (map, collision, story, enemies, combat). No DOM, tested in node.
(function (root) {
  const CELL = 4;                    // metres per map cell
  const W = 44, H = 24;              // map size in cells
  const EW = [2, 7, 12, 17, 21];     // east-west streets (rows)
  const NS = [2, 9, 15, 21, 27, 33]; // north-south streets (cols)

  // Cell codes: ~ water, # building, . street, P Plaza Matriz, I Plaza Independencia, C cathedral,
  // M Mercado del Puerto (walkable, roofed), D pier, W old city wall, G Ciudadela gate, S Palacio Salvo.
  function buildMap() {
    const g = [];
    for (let z = 0; z < H; z++) g.push(new Array(W).fill('#'));
    const set = (x0, x1, z0, z1, c) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) g[z][x] = c; };
    for (const r of EW) set(2, 41, r, r, '.');
    for (const c of NS) set(c, c, 2, 21, '.');
    set(34, 41, 3, 20, 'I');
    set(42, 43, 11, 14, 'S');
    set(22, 26, 8, 11, 'P');
    set(16, 20, 8, 11, 'C');
    set(3, 8, 3, 6, 'M');
    set(0, W - 1, 0, 1, '~'); set(0, 1, 0, H - 1, '~'); set(0, W - 1, 22, H - 1, '~');
    set(12, 14, 0, 1, 'D');
    set(33, 33, 9, 15, 'W'); g[12][33] = 'G';
    return g;
  }
  const MAP = buildMap();
  const cellAt = (x, z) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    return cx < 0 || cz < 0 || cx >= W || cz >= H ? '#' : MAP[cz][cx];
  };
  const SOLID = new Set(['#', '~', 'C', 'W', 'S']);
  const CAM_SOLID = new Set(['#', 'C', 'W', 'S']);
  const isSolid = (x, z) => SOLID.has(cellAt(x, z));
  const c2w = (cx, cz) => [cx * CELL + CELL / 2, cz * CELL + CELL / 2];

  // Round obstacles (fountain, statue, columns, benches, car). [x, z, radius]
  const PROPS = [];
  const addProp = (x, z, r) => PROPS.push([x, z, r]);
  addProp(24.5 * CELL, 10 * CELL, 2.2);            // Plaza Matriz fountain
  addProp(38 * CELL, 12 * CELL, 2.6);              // Artigas monument
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) addProp((4 + i * 2) * CELL, (4 + j * 2) * CELL, 0.35); // market columns
  addProp(5.5 * CELL, 4.9 * CELL, 1.3);            // market grill
  addProp(36.2 * CELL, 15.3 * CELL, 1.6);          // crashed car
  for (const [x, z] of [[88.5, 33.5], [107.5, 33.5], [88.5, 46.5], [107.5, 46.5], [98, 33], [98, 47], [140, 20], [156, 20], [164, 30], [140, 76], [156, 78], [164, 66], [148, 36], [148, 64]]) addProp(x, z, 0.4); // trees

  function collide(x, z, r) {
    for (let k = 0; k < 2; k++) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        const solid = i < 0 || j < 0 || i >= W || j >= H || SOLID.has(MAP[j][i]);
        if (!solid) continue;
        const nx = Math.max(i * CELL, Math.min(x, (i + 1) * CELL)), nz = Math.max(j * CELL, Math.min(z, (j + 1) * CELL));
        const dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
        if (d < r) {
          if (d > 1e-6) { x = nx + dx / d * r; z = nz + dz / d * r; }
          else { x += 0.01; } // centre inside a wall: nudge out next pass
        }
      }
      for (const [px, pz, pr] of PROPS) {
        const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz), m = pr + r;
        if (d < m && d > 1e-6) { x = px + dx / d * m; z = pz + dz / d * m; }
      }
    }
    return [x, z];
  }

  // Move with sub-steps so a fast step can't tunnel through a 4 m cell.
  function move(x, z, dx, dz, r) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < n; i++) [x, z] = collide(x + dx / n, z + dz / n, r);
    return [x, z];
  }

  // Distance the camera can back away from (x,z) along (dx,dz) before hitting a building.
  function camReach(x, z, dx, dz, max) {
    for (let t = 0.2; t <= max; t += 0.2) if (CAM_SOLID.has(cellAt(x + dx * t, z + dz * t))) return Math.max(0.6, t - 0.5);
    return max;
  }

  // ---- story
  const START = { x: 39.5 * CELL, z: 14 * CELL, yaw: -Math.PI / 2 }; // forward = (sin yaw, cos yaw): 0 = +z (south), -PI/2 = -x (west)
  // Things you can examine or take. flag = set when used; need = only active when that flag is set.
  const SPOTS = [
    { id: 'car', x: 36.2 * CELL, z: 15.3 * CELL - 2, r: 2.4, text: 'car' },
    { id: 'pipe', x: 33.5 * CELL, z: 12.5 * CELL + 1.2, r: 1.6, flag: 'pipe', item: true },
    { id: 'drawing', x: 33.5 * CELL - 1.3, z: 12.5 * CELL - 1.2, r: 1.6, flag: 'drawing', item: true },
    { id: 'radio', x: 29.5 * CELL, z: 12.5 * CELL + 1.4, r: 1.6, flag: 'radio', item: true },
    { id: 'tonic1', x: 21.5 * CELL - 1.2, z: 17.5 * CELL, r: 1.4, flag: 'tonic1', item: true, heal: true },
    { id: 'fountain', x: 24.5 * CELL, z: 10 * CELL - 2.6, r: 1.8, flag: 'poem' },
    { id: 'door', x: 21 * CELL + 0.6, z: 10 * CELL, r: 2.2, flag: 'open' },
    { id: 'key', x: 5.5 * CELL, z: 4.9 * CELL + 1.6, r: 1.8, flag: 'key', item: true },
    { id: 'tonic2', x: 7.5 * CELL, z: 3.4 * CELL, r: 1.4, flag: 'tonic2', item: true, heal: true },
    { id: 'tonic3', x: 15.5 * CELL + 1.2, z: 3 * CELL, r: 1.4, flag: 'tonic3', item: true, heal: true, need: 'open' },
    { id: 'pier', x: 13.5 * CELL, z: 0.7 * CELL, r: 2.6, flag: 'end', need: 'open' },
  ];

  function objective(f) {
    if (f.end) return 'obj_end';
    if (f.open) return 'obj_pier';
    if (f.key) return 'obj_back';
    if (f.poem) return 'obj_market';
    if (f.drawing) return 'obj_church';
    return 'obj_gate';
  }

  // What examining a spot does: { text key, set flag?, heal?, otherworld? }. Pure on flags.
  function useSpot(spot, f) {
    if (spot.need && !f[spot.need]) return null;
    if (spot.id === 'door') {
      if (f.open) return { text: 'door_gone' };
      if (!f.key) return { text: f.poem ? 'door_locked2' : 'door_locked' };
      return { text: 'door_open', set: 'open', otherworld: true };
    }
    if (spot.id === 'fountain') return { text: f.poem ? 'poem_again' : 'poem', set: 'poem' };
    if (spot.id === 'pier') return { text: 'ending', set: 'end' };
    if (spot.flag && f[spot.flag]) return null; // already taken
    if (spot.heal) return { text: 'tonic', set: spot.flag, heal: 4 };
    if (spot.flag) return { text: spot.id, set: spot.flag };
    return { text: spot.text };
  }

  function nearestSpot(x, z, f) {
    let best = null, bd = 1e9;
    for (const s of SPOTS) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < s.r && d < bd && useSpot(s, f)) { best = s; bd = d; }
    }
    return best;
  }

  // ---- enemies ("los ahogados": the drowned, who walk up out of the river)
  const FOG_SPAWNS = [[30, 12], [27, 14], [24, 7], [18, 12], [12, 12], [9, 9], [6, 7], [4, 2], [7, 5], [9, 17], [15, 19], [27, 18]];
  const DARK_SPAWNS = [[19, 7], [12, 7], [9, 5], [14, 2], [20, 2], [7, 2], [15, 9], [10, 12], [3, 12], [21, 4]];
  function spawnEnemies(otherworld) {
    const list = otherworld ? DARK_SPAWNS : FOG_SPAWNS;
    return list.map(([cx, cz], i) => {
      const [x, z] = c2w(cx, cz);
      return { id: (otherworld ? 'd' : 'f') + i, x, z, yaw: 0, hp: otherworld ? 4 : 3, state: 'idle', t: 0, cd: 0, hurt: 0,
        speed: otherworld ? 2.5 : 1.7, wob: i * 1.7 };
    });
  }

  const HEAR = 11, SEE = 16, REACH = 1.25, HIT = 1;
  // Advance one enemy by dt. Returns damage dealt to the player this step (0 or HIT).
  function stepEnemy(e, p, dt, lightOn) {
    if (e.state === 'dead') return 0;
    e.cd = Math.max(0, e.cd - dt);
    e.hurt = Math.max(0, e.hurt - dt);
    e.wob += dt;
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
    const sense = lightOn ? SEE : HEAR;
    if (e.state === 'idle' && d < sense) e.state = 'chase';
    if (e.state === 'chase' && d > sense * 1.8) e.state = 'idle';
    if (e.hurt > 0) return 0;               // staggered
    if (e.state === 'chase') {
      e.yaw = Math.atan2(dx, dz);
      if (d > REACH * 0.8) {
        const s = e.speed * dt * (0.75 + 0.25 * Math.sin(e.wob * 5)); // lurching gait
        [e.x, e.z] = move(e.x, e.z, dx / d * s, dz / d * s, 0.35);
      }
      if (d < REACH && e.cd === 0) { e.cd = 1.3; return HIT; }
    }
    return 0;
  }

  // Swing from p (facing yaw). Hits every living enemy in a 75-degree arc within range.
  function swing(p, enemies, armed) {
    const hits = [];
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
      if (d > (armed ? 2.0 : 1.4)) continue;
      let a = Math.atan2(dx, dz) - p.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > 1.3) continue;
      e.hp -= armed ? 1 : 0.34;
      e.hurt = 0.55; e.state = 'chase';
      [e.x, e.z] = move(e.x, e.z, dx / (d || 1) * 0.7, dz / (d || 1) * 0.7, 0.35);
      if (e.hp <= 0.01) { e.state = 'dead'; e.hp = 0; }
      hits.push(e);
    }
    return hits;
  }

  // Radio static strength 0..1 from the nearest living enemy.
  function staticLevel(p, enemies) {
    let s = 0;
    for (const e of enemies) if (e.state !== 'dead') s = Math.max(s, 1 - Math.hypot(e.x - p.x, e.z - p.z) / 18);
    return Math.max(0, s);
  }

  // Street name plates: [text, x, z, face] where face is the wall normal (0 +z, 1 -x, 2 -z, 3 +x).
  const STREETS = {
    2: 'Rambla 25 de Agosto', 7: '25 de Mayo', 12: 'Sarandí', 17: 'Buenos Aires', 21: 'Rambla Sur',
  };
  const AVENUES = { 2: 'Maciel', 9: 'Pérez Castellano', 15: 'Colón', 21: 'Ituzaingó', 27: 'J. C. Gómez', 33: 'Bacacay' };

  const MAX_HP = 10;
  function newGame() {
    return { x: START.x, z: START.z, yaw: START.yaw, hp: MAX_HP, flags: {}, kills: 0, time: 0, dead: [] };
  }

  const Logic = { CELL, W, H, EW, NS, MAP, PROPS, SPOTS, START, MAX_HP, STREETS, AVENUES, cellAt, isSolid, collide, move,
    camReach, objective, useSpot, nearestSpot, spawnEnemies, stepEnemy, swing, staticLevel, newGame, c2w, SOLID };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
