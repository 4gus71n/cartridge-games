// Salvador Goes Home — scene composition, touch controls and feedback. Artwork is painted in art.js.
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
  let moving = false, moveAt = 0, lastInput = performance.now(), toastUntil = 0;
  let camera = { x: 0, y: 0 }, scene = null, view = { w: 180, h: 320, P: 4 };
  let cat = { x: (state.player.x + 1.7) * T, y: (state.player.y + 1) * T };
  let gateOpenedAt = state.gateOpen ? -10000 : 0, catExcitedUntil = 0, hintUntil = 0;
  let particles = Pixel.particles(), lastFrame = performance.now(), finishedShown = false;
  const STEP_MS = 155;
  const colour = item => { const r = Art.ITEM[item.color]; return { dark: r[1], main: r[2], light: r[3] }; };

  // ---------- interactive props and characters ----------
  const { R: rect, shadow } = Art, GATE_BASE = (L.GATE_Y + 1) * T;
  let catDir = 'down', catMoving = false, kidDir = 'down';
  const blit = (b, img, x, base) => b.drawImage(img, Math.round(x - img.width / 2), Math.round(base - img.height + 1));
  function sparkle(b, x, y, phase) {
    if (phase < 1) rect(b, x, y, 1, 1, '#fff');
    else if (phase < 2) { rect(b, x - 1, y, 3, 1, '#fff'); rect(b, x, y - 1, 1, 3, '#fff'); }
    else if (phase < 3) { rect(b, x - 3, y, 7, 1, '#fff8c8'); rect(b, x, y - 3, 1, 7, '#fff8c8'); rect(b, x - 1, y - 1, 3, 3, '#fff'); }
  }
  function drawKid(b, x, base, now) {
    shadow(b, x, base, 9, 3);
    if (state.finished) blit(b, scene.kid.cheer[(now / 220 | 0) % 2], x, base - Math.abs(Math.sin(now / 160)) * 4);
    else blit(b, scene.kid[kidDir][moving ? (now / 110 | 0) % 4 : 0], x, base);
  }
  function drawHomero(b, x, base, now) {
    shadow(b, x, base, 8, 2);
    blit(b, scene.cat[catDir][catMoving ? (now / 110 | 0) % 4 : 0], x, base - (!catMoving && now < catExcitedUntil ? Math.abs(Math.sin(now / 110)) * 4 : 0));
  }
  function drawChest(b, chest, now) {
    const open = state.delivered.includes(chest.id), x = chest.x * T + 8, base = chest.y * T + 15;
    shadow(b, x + 1, base, 14, 3); blit(b, (open ? scene.opened : scene.chests)[chest.itemId], x, base);
    if (open) sparkle(b, x - 8 + ((now / 900 | 0) * 7) % 17, base - 20, now / 150 % 6);
  }
  function drawItem(b, item, now) {
    const x = (item.x + 0.5) * T, base = item.y * T + 14;
    shadow(b, x, base, 8, 2); blit(b, scene.items[item.id], x, base - 4 + Math.round(Math.sin(now / 260 + item.y) * 2));
    sparkle(b, x - 11, base - 20, now / 140 % 9); sparkle(b, x + 11, base - 9, (now / 140 + 4) % 9);
  }
  function drawGate(b, now) {
    const open = state.gateOpen ? clamp((now - gateOpenedAt) / 850, 0, 1) : 0, w = Math.round(18 * (1 - open * 0.7)), d = scene.door;
    b.drawImage(d, 80, GATE_BASE - 31, w, 32);
    b.save(); b.translate(112, 0); b.scale(-1, 1); b.drawImage(d, 0, GATE_BASE - 31, w, 32); b.restore();
    for (const x of [73, 119]) blit(b, scene.pillar, x, GATE_BASE + 1);
    if (!state.gateOpen) { const label = `${state.delivered.length}/6`, tw = Pixel.textWidth(label, 1); windowBox(b, 96 - tw / 2 - 5, GATE_BASE - 53, tw + 10, 15); Pixel.text(b, label, Math.round(96 - tw / 2), GATE_BASE - 49, 1, '#fff'); }
  }
  function drawCar(b, now) {
    const x = (world.car.x + world.car.w / 2) * T, base = (world.car.y + world.car.h) * T - 1, wave = state.gateOpen ? 'cheer' : 'down';
    for (const [who, dx, k] of [['mum', -45, 0], ['dad', 45, 1]]) { shadow(b, x + dx, base - 4, 9, 3); blit(b, scene[who][wave][state.gateOpen ? ((now / 260 | 0) + k) % 2 : 0], x + dx, base - 4); }
    shadow(b, x + 2, base, 37, 5); blit(b, scene.car, x, base + 1);
    if (state.gateOpen) { sparkle(b, x - 24, base - 30, now / 140 % 6); sparkle(b, x + 26, base - 22, (now / 140 + 3) % 6); }
  }
  // Small in-world window matching the HUD frames.
  function windowBox(b, x, y, w, h) {
    x = Math.round(x); y = Math.round(y);
    rect(b, x + 1, y, w - 2, h, '#1a1238'); rect(b, x, y + 1, w, h - 2, '#1a1238');
    rect(b, x + 1, y + 1, w - 2, h - 2, '#f0cf8a'); rect(b, x + 2, y + 2, w - 4, h - 4, '#2a3f94'); rect(b, x + 2, y + 2, w - 4, 3, '#4668c4');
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
  for (const item of world.items) {
    const slot = document.createElement('button'); slot.id = `slot-${item.id}`; slot.className = `slot ${item.color}`; slot.dataset.kind = item.kind;
    slot.innerHTML = '<canvas width="26" height="26" aria-hidden="true"></canvas>'; slot.addEventListener('click', () => {
      const target = state.inventory.includes(item.id) ? { type: 'chest', id: L.chestForItem(item.id).id } : { type: 'item', id: item.id };
      goTo(target);
    });
    $('satchel').appendChild(slot);
  }
  // Satchel pictures and Homero's face are the same sprites used in the world.
  function paintHud() {
    scene = Art.build(world, t.school);
    for (const item of world.items) { const b = $(`slot-${item.id}`).firstChild.getContext('2d'), img = scene.items[item.id]; b.clearRect(0, 0, 26, 26); b.drawImage(img, (26 - img.width) >> 1, (26 - img.height) >> 1); }
    const b = $('guideCat').getContext('2d'); b.clearRect(0, 0, 18, 15); b.drawImage(scene.cat.down[0], -5, -1);
  }
  function applyLanguage(next) {
    lang = translations[next] ? next : 'en'; t = translations[lang]; localStorage.setItem(LANG_KEY, lang); paintHud();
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
    kidDir = to.x > from.x ? 'right' : to.x < from.x ? 'left' : to.y > from.y ? 'down' : 'up';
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
    const goal = goalPixels(); if (!goal || state.finished) return;
    const type = L.nextGoal(state).type, x = Math.round(goal.x), y = Math.round(goal.y - (type === 'car' ? 50 : type === 'chest' ? 36 : 32) + Math.sin(now / 160) * 2);
    // A bouncing golden pointer: no reading needed.
    for (const [o, c] of [[1, Art.INK], [0, '#ffd94f']]) { rect(b, x - 2 - o, y - 5 - o, 5 + o * 2, 6 + o, c); for (let i = 0; i < 5; i++) rect(b, x - 5 + i - o, y + 1 + i, 11 - i * 2 + o * 2, 1 + o, c); }
    rect(b, x - 2, y - 5, 2, 6, '#fff6c0');
  }
  function drawCatBubble(b, now) {
    if (state.finished || (now - lastInput > 6500 && now > hintUntil && now > catExcitedUntil)) return;
    const goal = L.nextGoal(state); if (!L.goalObject(world, goal)) return;
    // Bubble goes on the side away from Salvador so it never covers him.
    const side = playerPixels(now).x >= cat.x ? -1 : 1;
    const x = clamp(Math.round(cat.x + side * 20), 22, 170), y = Math.round(cat.y - 34), tx = x - side * 8;
    windowBox(b, x - 16, y - 16, 32, 32); rect(b, tx - 2, y + 15, 5, 2, '#f0cf8a'); rect(b, tx - 1, y + 17, 3, 1, '#f0cf8a');
    const img = goal.type === 'car' ? null : scene.items[goal.type === 'item' ? goal.id : L.chestById(goal.id).itemId];
    if (img) b.drawImage(img, x - (img.width >> 1), y - (img.height >> 1)); else b.drawImage(scene.car, x - 13, y - 8, 26, 15);
  }
  function drawTrail(b, now) {
    if (!queue.length || state.finished) return;
    const trail = [to, ...queue];
    for (let i = 1; i < Math.min(trail.length, 18); i += 2) { const px = trail[i].x * T + 8, py = trail[i].y * T + 9, big = ((now / 120 | 0) + 18 - i) % 6 < 2 ? 1 : 0; rect(b, px - 2 - big, py - big, 4 + big * 2, 3 + big, '#a8743c'); rect(b, px - 2 - big, py - 1 - big, 4 + big * 2, 3 + big, '#fffbe0'); }
  }
  function updateCamera(now, dt) {
    const p = playerPixels(now), maxY = Math.max(0, world.rows * T - view.h);
    const desired = clamp(p.y - view.h * 0.52, 0, maxY);
    camera.y += (desired - camera.y) * Math.min(1, dt * 7);
    camera.x = clamp((world.cols * T - view.w) / 2, 0, Math.max(0, world.cols * T - view.w));
    const goal = goalPixels();
    if (goal) {
      const dx = goal.x - p.x, dy = goal.y - p.y, d = Math.hypot(dx, dy) || 1;
      // Homero trots ahead on open ground; near a goal he waits beside Salvador so nothing is covered.
      const near = d < 60, ahead = near ? 0 : Math.min(34, d * 0.3), side = p.x > 96 ? -20 : 20;
      const tx = p.x + dx / d * ahead + (near ? (Math.abs(dx) > 6 ? -Math.sign(dx) * 20 : side) : side * 0.6), ty = p.y + dy / d * ahead + (near ? 2 : 0);
      const mx = clamp(tx, 40, 152) - cat.x, my = ty - cat.y, far = Math.hypot(mx, my), stepBy = Math.min(far, dt * Math.max(40, far * 4.5));
      catMoving = far > 2;
      if (catMoving) { cat.x += mx / far * stepBy; cat.y += my / far * stepBy; catDir = Math.abs(mx) > Math.abs(my) * 1.2 ? (mx > 0 ? 'right' : 'left') : my > 0 ? 'down' : 'up'; } else catDir = 'down';
    }
  }
  function drawFinishArt() {
    const b = $('finishArt').getContext('2d'); b.imageSmoothingEnabled = false;
    b.drawImage(scene.ground, 26, 1062, 132, 74, 0, 0, 132, 74);
    for (const [img, x, y] of [[scene.car, 66, 50], [scene.mum.cheer[0], 17, 58], [scene.dad.cheer[1], 115, 58], [scene.kid.cheer[0], 58, 70], [scene.cat.down[0], 82, 71]]) { shadow(b, x, y, img.width / 2.6, 3); blit(b, img, x, y); }
  }
  function draw(now) {
    g.fillStyle = '#123f3a'; g.fillRect(0, 0, view.w, view.h);
    g.save(); g.translate(-Math.round(camera.x), -Math.round(camera.y));
    const top = camera.y - 20, bottom = camera.y + view.h + 64;
    g.drawImage(scene.ground, 0, 0);
    for (let i = 0; i < 7; i++) if (now / 700 % 7 > i - 1) sparkle(g, 20 + (i * 17) % 30, 392 + (i * 23) % 40, (now / 170 + i * 3) % 12); // pond glints
    drawTrail(g, now);
    // Everything that stands up is drawn back to front, so characters pass behind trees and chests.
    const p = playerPixels(now), things = scene.props.filter(o => o.base > top && o.base < bottom).map(o => [o.base, () => g.drawImage(o.img, o.x, o.y)]);
    for (const chest of world.chests) things.push([chest.y * T + 15, () => drawChest(g, chest, now)]);
    for (const item of world.items) if (!state.collected.includes(item.id)) things.push([item.y * T + 14, () => drawItem(g, item, now)]);
    things.push([GATE_BASE - 2, () => drawGate(g, now)], [(world.car.y + world.car.h) * T - 1, () => drawCar(g, now)]);
    things.push([cat.y, () => drawHomero(g, cat.x, cat.y, now)], [p.y + 0.5, () => drawKid(g, p.x, p.y, now)]);
    things.sort((a, b) => a[0] - b[0]).forEach(o => o[1]());
    for (let i = 0; i < 9; i++) { const s = now / 1000 + i * 9, x = 96 + Math.sin(s * 0.5) * 50 + Math.sin(s * 1.7) * 8, y = 150 + i * 118 + Math.cos(s * 0.7) * 22; g.drawImage(scene.flies[i % 3][(now / 130 + i | 0) % 2], Math.round(x), Math.round(y)); }
    g.globalAlpha = 0.13; // slow cloud shadows
    for (let i = 0; i < 6; i++) g.drawImage(scene.cloud, Math.round((now / 110 + i * 131) % 330 - 125), i * 205 + 60);
    g.globalAlpha = 1;
    drawTargetMarker(g, now); drawCatBubble(g, now); particles.draw(g); g.restore();
    // A small edge arrow keeps the next goal discoverable even when it is above/below the camera.
    const goal = goalPixels();
    if (goal && !state.finished) {
      const sx = goal.x - camera.x, sy = goal.y - camera.y;
      if (sy < 8 || sy > view.h - 8) { const ex = Math.round(clamp(sx, 14, view.w - 14)), ey = sy < 8 ? 10 : view.h - 12; windowBox(g, ex - 8, ey - 8, 16, 16); Pixel.text(g, sy < 8 ? Pixel.ICON.up : Pixel.ICON.down, ex - 3, ey - 3, 1, '#ffe27a'); }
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
