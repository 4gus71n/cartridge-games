'use strict';
const Relay = (() => {
  const W = 7, N = 63, START = 59;
  const near = p => [p-W, p+W, ...(p%W ? [p-1] : []), ...(p%W < W-1 ? [p+1] : [])]
    .filter(q => q >= 0 && q < N);

  // One flood field guides every patrol and checks connectivity during generation.
  function distances(s, from) {
    const d = Array(N).fill(Infinity), queue = [from];
    d[from] = 0;
    for (const p of queue) for (const q of near(p)) {
      if (d[q] === Infinity && !s.walls.includes(q)) {
        d[q] = d[p]+1;
        queue.push(q);
      }
    }
    return d;
  }

  function floor(s) {
    Object.assign(s, {pos:START, walls:[], items:{}, bots:[], rails:{}, online:false, phase:'play', power:0});
    const cells = Array.from({length:N}, (_,i) => i).filter(i => ![3,START,...near(START)].includes(i));
    for (let i=cells.length-1; i>0; i--) {
      s.seed = (Math.imul(1664525,s.seed)+1013904223) >>> 0;
      const j = s.seed % (i+1);
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    for (const p of cells) {
      s.walls.push(p);
      if (distances(s, START).filter(isFinite).length !== N-s.walls.length) s.walls.pop();
      if (s.walls.length === 9+s.level) break;
    }
    const free = cells.filter(p => !s.walls.includes(p));
    const take = (min,max) => free.splice(free.findIndex(p => p>=min && p<max),1)[0];
    s.items[take(14,42)] = 'relay';
    s.items[take(0,N)] = 'kit';
    s.items[take(0,N)] = 'cell';
    s.items[take(0,N)] = 'chip';
    for (let i=0; i<2+s.level; i++) {
      const boss = s.level === 6 && i === 0;
      const type = boss ? 'warden' : i%3 === 2 ? 'tank' : i%3 === 1 ? 'eye' : 'hound';
      const hp = (boss ? 14 : type === 'tank' ? 6 : 3) + Math.floor(s.level/2);
      s.bots.push({pos:take(0,35), type, power:boss ? 2 : i%2, hp, max:hp, aim:false});
    }
    for (let i=0; i<s.level+1; i++) s.rails[take(0,N)] = i%2;
    return s;
  }

  function start(seed) {
    return floor({seed, level:1, hp:16, max:16, damage:3, kits:1, cells:3, kills:0, turns:0, score:0});
  }

  const active = (s,b) => b.power === 2 || b.power === s.power;
  function sight(s,b) {
    const delta = s.pos-b.pos;
    const stride = delta%W === 0 ? W : Math.floor(s.pos/W) === Math.floor(b.pos/W) ? 1 : 0;
    if (!stride || Math.abs(delta)>4*stride) return false;
    for (let p=b.pos+stride*Math.sign(delta); p!==s.pos; p+=stride*Math.sign(delta)) {
      if (s.walls.includes(p) || s.bots.some(o => o.pos===p)) return false;
    }
    return true;
  }

  // Each accepted command mutates the serializable run and returns a feedback event.
  function act(s, command) {
    if (s.phase === 'upgrade') {
      if (command === 'blade') s.damage++;
      else if (command === 'armor') { s.max+=5; s.hp+=5; }
      else if (command === 'pack') { s.kits++; s.cells+=3; }
      else return;
      s.level++;
      s.hp = Math.min(s.max,s.hp+3);
      s.cells++;
      floor(s);
      return 'floor';
    }
    if (s.phase !== 'play') return;
    let event = 'step';
    if (command === 'flip' && s.cells) {
      s.cells--;
      s.power ^= 1;
      event = 'flip';
    } else if (command === 'heal' && s.kits && s.hp<s.max) {
      s.kits--;
      s.hp = Math.min(s.max,s.hp+9);
      event = 'heal';
    } else if (command === 'wait') event = 'wait';
    else {
      if (!near(s.pos).includes(command) || s.walls.includes(command)) return;
      const bot = s.bots.find(b => b.pos === command);
      if (bot) {
        bot.hp -= s.damage;
        event = 'hit';
        if (bot.hp<=0) {
          s.bots.splice(s.bots.indexOf(bot),1);
          s.kills++;
          s.score+=50;
          if (s.kills%2===0) s.cells++;
          event = 'kill';
        }
      } else {
        s.pos = command;
        const item = s.items[command];
        if (item) {
          event = item;
          delete s.items[command];
          if (item === 'relay') { s.online=true; s.score+=100; }
          if (item === 'kit') s.kits++;
          if (item === 'cell') s.cells+=2;
          if (item === 'chip') { s.score+=150; s.hp=Math.min(s.max,s.hp+3); }
        }
        if (s.rails[command] === s.power) { s.hp-=3; event='shock'; }
        if (command === 3 && s.online && !s.bots.some(b => b.type==='warden')) {
          s.turns++;
          s.score+=250;
          s.phase = s.level===6 ? 'won' : 'upgrade';
          return s.phase;
        }
      }
    }
    s.turns++;
    const d = distances(s,s.pos);
    for (const b of s.bots) {
      if (!active(s,b)) { b.aim=false; continue; }
      if (b.type==='eye' && sight(s,b) && d[b.pos]>1) {
        if (b.aim) s.hp-=3;
        b.aim = !b.aim;
        continue;
      }
      b.aim=false;
      if (d[b.pos]===1) s.hp -= b.type==='warden' ? 4 : b.type==='tank' ? 3 : 2;
      else if (d[b.pos]<=6 || b.type==='warden') {
        const next = near(b.pos).find(p => d[p]<d[b.pos] && !s.bots.some(o => o.pos===p));
        if (next !== undefined) b.pos=next;
      }
    }
    if (s.hp<=0) { s.hp=0; s.phase='lost'; return 'lost'; }
    return event;
  }
  return {start, act, near, distances, active, W, N};
})();
if (typeof module !== 'undefined') module.exports = Relay;
