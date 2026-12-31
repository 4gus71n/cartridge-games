// Salvador Goes Home — pure level rules. No DOM, audio, timers, or network.
// Tiles are 16 art pixels. The same rules drive the canvas and the node test gate.
(function (root) {
  'use strict';
  const TILE = 16;
  const COLS = 12;
  const ROWS = 72;
  const START = { x: 5, y: 7 };
  const GATE_Y = 60;
  const CAR = { id: 'car', x: 4, y: 65, w: 4, h: 2 };
  const ITEMS = [
    { id: 'number-1', kind: 'number', label: '1', color: 'gold', x: 3, y: 13 },
    { id: 'letter-a', kind: 'letter', label: 'A', color: 'red', x: 8, y: 20 },
    { id: 'key-sun', kind: 'key', label: '', color: 'orange', x: 3, y: 28 },
    { id: 'number-2', kind: 'number', label: '2', color: 'sky', x: 8, y: 36 },
    { id: 'letter-b', kind: 'letter', label: 'B', color: 'lilac', x: 3, y: 44 },
    { id: 'key-leaf', kind: 'key', label: '', color: 'green', x: 8, y: 52 },
  ];
  const CHESTS = ITEMS.map((item, i) => ({
    id: `chest-${item.id}`, itemId: item.id, x: i % 2 ? 3 : 7, y: item.y + 2,
  }));
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const itemById = id => ITEMS.find(item => item.id === id);
  const chestById = id => CHESTS.find(chest => chest.id === id);
  const chestForItem = id => CHESTS.find(chest => chest.itemId === id);
  const keyOf = (x, y) => `${x},${y}`;

  function pathCenter(y) {
    if (y < 11) return 5;
    if (y < 18) return 5 + Math.round(Math.sin((y - 11) * 0.55));
    if (y < 26) return 6 + Math.round(Math.sin((y - 18) * 0.48) * 2);
    if (y < 35) return 5 + Math.round(Math.sin((y - 26) * 0.45) * 2);
    if (y < 44) return 6 + Math.round(Math.sin((y - 35) * 0.5) * 2);
    if (y < 53) return 5 + Math.round(Math.sin((y - 44) * 0.48) * 2);
    return 5 + Math.round(Math.sin((y - 53) * 0.4));
  }

  // A hand-authored route with deterministic decorative clearings. The centre trail is always open.
  function buildWorld() {
    const grid = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => {
      if (x === 0 || x === COLS - 1 || y === ROWS - 1 || y < 5) return '#';
      if (y === 5) return x === 5 || x === 6 ? '.' : '#';
      if (y === GATE_Y) return x === 5 || x === 6 ? 'G' : '#';
      return '.';
    }));
    for (let y = 6; y < GATE_Y; y++) {
      const centre = pathCenter(y);
      for (let x = Math.max(1, centre - 1); x <= Math.min(COLS - 2, centre + 1); x++) grid[y][x] = ',';
      // Tree walls frame the route, but never close a clearing or the trail.
      for (const x of [1, 10]) if (y % 5 !== 0 || (y + x) % 3 !== 0) grid[y][x] = 'T';
      for (const x of [2, 9]) {
        const nearTrail = Math.abs(x - centre) <= 2;
        if (!nearTrail && (y * 7 + x * 11) % 9 < 4) grid[y][x] = 'T';
      }
    }
    // A small pond and a rocky island make the forest feel like a place, not a corridor.
    for (let y = 23; y <= 26; y++) for (let x = 1; x <= 3; x++) {
      if (Math.abs(x - pathCenter(y)) > 2) grid[y][x] = '~';
    }
    for (const [x, y] of [[9, 16], [2, 33], [9, 42], [2, 50], [9, 56]]) {
      if (Math.abs(x - pathCenter(y)) > 2) grid[y][x] = 'R';
    }
    // Clear every gameplay footprint and its interaction ring.
    for (const object of [...ITEMS, ...CHESTS]) {
      for (let y = object.y - 1; y <= object.y + 1; y++) for (let x = object.x - 1; x <= object.x + 1; x++) {
        if (y > 5 && y < GATE_Y && x > 0 && x < COLS - 1 && grid[y][x] !== ',') grid[y][x] = '.';
      }
    }
    for (let y = CAR.y - 1; y <= CAR.y + CAR.h; y++) for (let x = CAR.x - 1; x <= CAR.x + CAR.w; x++) {
      if (y > GATE_Y && y < ROWS - 1 && x > 0 && x < COLS - 1) grid[y][x] = ',';
    }
    return { cols: COLS, rows: ROWS, tile: TILE, grid, items: ITEMS, chests: CHESTS, car: CAR, gateY: GATE_Y };
  }

  function createState() {
    return { player: { ...START }, collected: [], delivered: [], inventory: [], gateOpen: false, finished: false };
  }

  function chestAt(world, x, y) { return world.chests.find(chest => chest.x === x && chest.y === y); }
  function carContains(car, x, y) { return x >= car.x && x < car.x + car.w && y >= car.y && y < car.y + car.h; }
  function nearChest(x, y, chest) { return Math.abs(x - chest.x) + Math.abs(y - chest.y) === 1; }
  function nearCar(x, y, car = CAR) {
    return (x >= car.x - 1 && x <= car.x + car.w && y >= car.y - 1 && y <= car.y + car.h) && !carContains(car, x, y);
  }

  function walkable(world, state, x, y) {
    if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) return false;
    const tile = world.grid[y][x];
    if (tile === '#' || tile === 'T' || tile === 'R' || tile === '~') return false;
    if (tile === 'G' && !state.gateOpen) return false;
    if (chestAt(world, x, y)) return false;
    if (carContains(world.car, x, y)) return false;
    return true;
  }

  // Breadth-first search is tiny (864 cells), deterministic, and works entirely offline.
  function path(world, state, from, goal) {
    if (goal(from.x, from.y)) return [];
    if (!walkable(world, state, from.x, from.y)) return null;
    const queue = [{ x: from.x, y: from.y }];
    const previous = new Map([[keyOf(from.x, from.y), null]]);
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      for (const [dx, dy] of DIRS) {
        const x = current.x + dx, y = current.y + dy, key = keyOf(x, y);
        if (previous.has(key) || !walkable(world, state, x, y)) continue;
        const next = { x, y };
        previous.set(key, current);
        if (goal(x, y)) {
          const result = [];
          for (let step = next; step && keyOf(step.x, step.y) !== keyOf(from.x, from.y); step = previous.get(keyOf(step.x, step.y))) result.unshift(step);
          return result;
        }
        queue.push(next);
      }
    }
    return null;
  }

  function interactionPath(world, state, target) {
    if (!target) return null;
    if (target.type === 'item') {
      const item = itemById(target.id);
      if (!item || state.collected.includes(item.id)) return null;
      return path(world, state, state.player, (x, y) => x === item.x && y === item.y);
    }
    if (target.type === 'chest') {
      const chest = chestById(target.id);
      if (!chest || state.delivered.includes(chest.id)) return null;
      return path(world, state, state.player, (x, y) => nearChest(x, y, chest));
    }
    if (target.type === 'car') {
      if (!state.gateOpen) return null;
      return path(world, state, state.player, (x, y) => nearCar(x, y, world.car));
    }
    return null;
  }

  function hitTest(world, state, tx, ty) {
    // Forgiving child-sized targets: the artwork is small, the tap area is not.
    for (const chest of world.chests) {
      if (!state.delivered.includes(chest.id) && Math.abs(tx - (chest.x + 0.5)) <= 1.15 && Math.abs(ty - (chest.y + 0.5)) <= 1.2) {
        return { type: 'chest', id: chest.id };
      }
    }
    for (const item of world.items) {
      if (!state.collected.includes(item.id) && Math.hypot(tx - (item.x + 0.5), ty - (item.y + 0.5)) <= 1.35) {
        return { type: 'item', id: item.id };
      }
    }
    if (tx >= world.car.x - 0.8 && tx <= world.car.x + world.car.w + 0.8 && ty >= world.car.y - 1 && ty <= world.car.y + world.car.h + 1) {
      return { type: 'car', id: 'car' };
    }
    return null;
  }

  function collect(state, itemId) {
    const item = itemById(itemId);
    if (!item || state.finished || state.collected.includes(itemId)) return { ok: false, reason: 'unavailable' };
    if (state.player.x !== item.x || state.player.y !== item.y) return { ok: false, reason: 'too-far' };
    state.collected.push(itemId);
    state.inventory.push(itemId);
    return { ok: true, item };
  }

  function deliver(state, chestId) {
    const chest = chestById(chestId);
    if (!chest || state.finished || state.delivered.includes(chestId)) return { ok: false, reason: 'unavailable' };
    if (!nearChest(state.player.x, state.player.y, chest)) return { ok: false, reason: 'too-far' };
    if (!state.inventory.includes(chest.itemId)) return { ok: false, reason: 'missing', chest };
    state.inventory.splice(state.inventory.indexOf(chest.itemId), 1);
    state.delivered.push(chestId);
    state.gateOpen = state.delivered.length === CHESTS.length;
    return { ok: true, chest, item: itemById(chest.itemId), gateOpened: state.gateOpen };
  }

  function finish(state) {
    if (state.finished) return { ok: false, reason: 'unavailable' };
    if (!state.gateOpen) return { ok: false, reason: 'gate-closed' };
    if (!nearCar(state.player.x, state.player.y)) return { ok: false, reason: 'too-far' };
    state.finished = true;
    return { ok: true };
  }

  function nextGoal(state) {
    // Finish one carried match before suggesting another pickup; this keeps the visual instruction unambiguous.
    const held = state.inventory[0];
    if (held) return { type: 'chest', id: chestForItem(held).id };
    const item = ITEMS.find(candidate => !state.collected.includes(candidate.id));
    if (item) return { type: 'item', id: item.id };
    const chest = CHESTS.find(candidate => !state.delivered.includes(candidate.id));
    if (chest) return { type: 'chest', id: chest.id };
    return { type: 'car', id: 'car' };
  }

  function goalObject(world, target) {
    if (!target) return null;
    if (target.type === 'item') return itemById(target.id);
    if (target.type === 'chest') return chestById(target.id);
    return world.car;
  }

  function serialize(state) {
    return JSON.stringify({ version: 1, player: state.player, collected: state.collected, delivered: state.delivered, finished: state.finished });
  }

  function restore(world, text) {
    const clean = createState();
    try {
      const saved = typeof text === 'string' ? JSON.parse(text) : text;
      if (!saved || saved.version !== 1) return clean;
      clean.collected = Array.isArray(saved.collected) ? [...new Set(saved.collected.filter(id => itemById(id)))] : [];
      clean.delivered = Array.isArray(saved.delivered) ? [...new Set(saved.delivered.filter(id => {
        const chest = chestById(id);
        return chest && clean.collected.includes(chest.itemId);
      }))] : [];
      clean.inventory = clean.collected.filter(id => !clean.delivered.includes(chestForItem(id).id));
      clean.gateOpen = clean.delivered.length === CHESTS.length;
      const p = saved.player;
      if (p && Number.isInteger(p.x) && Number.isInteger(p.y) && walkable(world, clean, p.x, p.y)) clean.player = { x: p.x, y: p.y };
      clean.finished = Boolean(saved.finished && clean.gateOpen && nearCar(clean.player.x, clean.player.y));
      return clean;
    } catch (_) { return clean; }
  }

  const Logic = { TILE, COLS, ROWS, START, GATE_Y, CAR, ITEMS, CHESTS, DIRS, buildWorld, createState,
    itemById, chestById, chestForItem, walkable, path, interactionPath, hitTest, nearChest, nearCar,
    collect, deliver, finish, nextGoal, goalObject, serialize, restore, pathCenter };
  if (typeof module !== 'undefined') module.exports = Logic; else root.Logic = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
