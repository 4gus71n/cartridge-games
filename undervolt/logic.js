'use strict';
const Under = (() => {
  const W=27, H=36, N=W*H;
  const x=p=>p%W, y=p=>Math.floor(p/W);
  const gap=(p,q)=>Math.abs(x(p)-x(q))+Math.abs(y(p)-y(q));
  const around=p=>[p-W,p+1,p+W,p-1].filter(q=>q>=0 && q<N && gap(p,q)===1);
  const botAt=(s,p)=>s.bots.find(b=>b.p===p);
  const attack=s=>s.weapon+(s.role==='blade'?1:0)+s.skills.edge+2;
  const armor=s=>s.suit+s.skills.shell;
  const charge=s=>7-s.skills.coil;
  const price={med:5,grenade:7,weapon:13,suit:15};
  function rand(s,n) {
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return Math.floor(s.seed/4294967296*n);
  }

  // Breadth-first routes through known terrain only; pursuit uses the same field without memory.
  function field(s,from,known=false) {
    const d=new Int16Array(N).fill(-1), queue=[from];
    d[from]=0;
    for(const p of queue) for(const q of around(p)) {
      if(d[q]!==-1 || !s.tiles[q] || (known && !s.seen[q])) continue;
      d[q]=d[p]+1;
      queue.push(q);
    }
    return d;
  }
  function route(s,to) {
    if(!s.tiles[to] || !s.seen[to] || to===s.p) return [];
    const d=field(s,to,true), path=[];
    for(let p=s.p;d[p]>0;) {
      p=around(p).find(q=>d[q]===d[p]-1);
      path.push(p);
    }
    return path;
  }
  function explore(s) {
    const d=field(s,s.p,true);
    let best=-1;
    for(let p=0;p<N;p++) {
      if(d[p]<=0 || (best!==-1 && d[p]>=d[best])) continue;
      if(around(p).some(q=>!s.seen[q])) best=p;
    }
    return best;
  }

  function clear(s,p,q) {
    const dx=x(q)-x(p), dy=y(q)-y(p), n=Math.max(Math.abs(dx),Math.abs(dy));
    for(let i=1;i<n;i++) {
      if(!s.tiles[Math.round(y(p)+dy*i/n)*W+Math.round(x(p)+dx*i/n)]) return false;
    }
    return true;
  }
  function reveal(s) {
    s.lit={};
    for(let j=-6;j<=6;j++) for(let i=-6;i<=6;i++) {
      const q=s.p+i+j*W;
      if(q<0 || q>=N || x(q)!==x(s.p)+i || i*i+j*j>36 || !clear(s,s.p,q)) continue;
      s.lit[q]=s.seen[q]=true;
    }
  }

  function generate(s) {
    Object.assign(s,{tiles:Array(N).fill(0),seen:{},items:{},bots:[],phase:'play',alarm:false});
    const rooms=[];
    for(let i=0;i<12;i++) {
      const left=i%3*9+1, top=Math.floor(i/3)*9+1;
      const w=5+rand(s,3), h=5+rand(s,3);
      const a=left+rand(s,8-w), b=top+rand(s,8-h);
      const room={cells:[],center:a+(w>>1)+(b+(h>>1))*W};
      for(let j=b;j<b+h;j++) for(let k=a;k<a+w;k++) {
        room.cells.push(j*W+k); s.tiles[j*W+k]=1;
      }
      rooms.push(room);
    }
    // Each room attaches to an earlier neighbor; extra links allow flanking.
    for(let i=1;i<12;i++) {
      const parents=[];
      if(i%3) parents.push(i-1);
      if(i>=3) parents.push(i-3);
      if(parents.length===2 && rand(s,3)) parents.splice(rand(s,2),1);
      for(const j of parents) {
        let p=rooms[i].center;
        const dest=rooms[j].center;
        const axes=rand(s,2)?[x,y]:[y,x];
        for(const axis of axes) while(axis(p)!==axis(dest)) {
          p+=Math.sign(axis(dest)-axis(p))*(axis===x?1:W);
          s.tiles[p]=1;
        }
      }
    }
    s.p=rooms[10].center;
    const take=i=>{
      const cells=rooms[i].cells;
      let p;
      do { p=cells.splice(rand(s,cells.length),1)[0]; } while(p===s.p);
      return p;
    };
    s.exit=take(1); s.shop=take(4);
    s.items[s.exit]='lift'; s.items[s.shop]='shop';
    const guardian=s.depth%3===0, index=rand(s,2)?0:2;
    s.core=take(index);
    s.items[s.core]='core';
    s.stock={...price};
    for(let i=0;i<rooms.length;i++) {
      const kind=['coins','med','coins','grenade','coins','chip'][rand(s,6)];
      s.items[take(i)]=i===10?'coins':kind;
      if(i===10 || i===4) continue;
      const boss=i===index && guardian;
      const type=boss?['mason','siren','regent'][s.depth/3-1]:['mite','drone','guard','gunner','leech','ram'][rand(s,Math.min(6,3+Math.floor(s.depth/2)))];
      const hp=boss?15+s.depth*3:3+s.depth+(type==='guard'?3:0);
      s.bots.push({type,p:boss?s.core:take(i),hp,max:hp,boss,awake:false,aim:false});
      if(s.depth>1) s.items[take(i)]='wire';
    }
    s.items[take(9)]='weapon'; s.items[take(11)]='suit';
    s.items[take(10)]='med';
    const scout=rooms[10].cells.find(p=>gap(p,s.p)>=4);
    s.bots.push({type:'mite',p:scout,hp:3+s.depth,max:3+s.depth,awake:false,aim:false});
    // A sealed side clinic fits between a room and the outer service wall.
    const side=rand(s,2)?2:0;
    const center=rooms[6+side].center;
    const step=side?1:-1;
    let edge=center;
    while(s.tiles[edge+step]) edge+=step;
    s.door=edge+step;
    s.vault=s.door+step*W;
    s.items[s.door]='crack';
    s.items[s.vault]='cache';
    s.tiles[s.vault]=0;
    reveal(s);
    return s;
  }
  function start(seed,role='blade') {
    const max=role==='tank'?34:24;
    return generate({seed,role,max,hp:max,depth:1,weapon:1,suit:0,credits:0,med:2,grenade:1,
      energy:7,skills:{edge:0,shell:0,coil:0},spec:null,points:0,xp:0,level:1,kills:0,turn:0,score:0});
  }
  function strike(s,b,n) {
    b.hp-=n;
    if(b.hp>0) return 'hit';
    s.bots.splice(s.bots.indexOf(b),1);
    s.kills++; s.score+=b.boss?300:35; s.credits+=b.boss?12:2;
    if(s.spec==='edge') s.hp=Math.min(s.max,s.hp+2);
    if(++s.xp>=4) { s.xp=0; s.points++; s.level++; s.max+=2; s.hp+=2; return 'level'; }
    return 'kill';
  }
  function act(s,c) {
    if(s.phase!=='play') return;
    let event='move';
    if(typeof c==='string' && c.startsWith('spec:')) {
      const id=c.slice(5);
      if(s.spec || !s.points || s.skills[id]!==3) return;
      s.points--; s.spec=id; return 'skill';
    }
    if(typeof c==='string' && c.startsWith('buy:')) {
      const id=c.slice(4), cost=s.stock[id];
      if(s.p!==s.shop || !Number.isInteger(cost) || s.credits<cost) return;
      s.credits-=cost; s[id]++; delete s.stock[id]; return 'bought';
    }
    if(Object.hasOwn(s.skills,c)) {
      if(!s.points || s.skills[c]>=3) return;
      s.points--; s.skills[c]++; return 'skill';
    }
    if(c==='med' && s.med && s.hp<s.max) {
      s.med--; s.hp=Math.min(s.max,s.hp+13); event='med';
    } else if(c==='grenade' || c==='burst') {
      const burst=c==='burst';
      if(burst?s.energy<charge(s):!s.grenade) return;
      const targets=s.bots.filter(b=>s.lit[b.p] && gap(s.p,b.p)<=(burst && s.role==='arc'?7:4));
      if(!targets.length) return;
      if(burst) s.energy=0; else s.grenade--;
      for(const b of targets) strike(s,b,burst?attack(s)+(s.role==='arc'?5:2)+(s.spec==='coil'?6:0):12);
      if(burst && s.role==='tank') s.hp=Math.min(s.max,s.hp+6);
      event=c;
    } else if(c==='wait') event='wait';
    else if(c==='lift' && s.p===s.exit && s.alarm) {
      s.turn++; s.score+=250;
      if(s.depth===9) return s.phase='won';
      s.depth++; s.hp=Math.min(s.max,s.hp+6); generate(s); return 'floor';
    } else if(around(s.p).includes(c)) {
      const b=botAt(s,c);
      if(b) event=strike(s,b,attack(s));
      else if(c===s.door && !s.tiles[c]) {
        s.tiles[c]=s.tiles[s.vault]=1; delete s.items[c]; event='secret';
      } else {
        if(!s.tiles[c]) return;
        s.p=c;
        const item=s.items[c];
        if(item==='lift') event=s.alarm?'lift':'locked';
        else if(item==='shop') event='shop';
        else if(item==='core' && s.bots.some(o=>o.boss)) event='boss';
        else if(item) {
          delete s.items[c]; event=item;
          if(item==='core') { s.alarm=true; s.score+=100; }
          if(item==='coins') s.credits+=4;
          if(item==='wire') { if(s.spec==='shell') event='shield';else s.hp-=4; }
          if(item==='chip') s.points++;
          if(item==='cache') { s.med+=2; s.points++; s.score+=150; }
          if(['weapon','suit','med','grenade'].includes(item)) s[item]++;
        }
      }
    } else return;
    s.turn++;
    if(c!=='burst') s.energy=Math.min(charge(s),s.energy+1);
    reveal(s);
    const d=field(s,s.p);
    for(const b of s.bots) {
      if(s.lit[b.p] && d[b.p]<=6) b.awake=true;
      if(!b.awake || d[b.p]<1 || d[b.p]>11) {b.aim=false;continue;}
      const ranged=['gunner','siren','regent'].includes(b.type);
      let damage=2+Math.floor(s.depth/2)+(b.boss?4:b.type==='ram'?2:0);
      if(b.type==='mason' && d[b.p]>1 && d[b.p]<=3 && s.lit[b.p]) {
        if(!b.aim) {b.aim=true;continue;}
        damage+=3;
      } else if(ranged && d[b.p]>1 && d[b.p]<=5 && s.lit[b.p]) {
        if(!b.aim) { b.aim=true; continue; }
        damage+=2;
      } else if(d[b.p]!==1) {
        b.aim=false;
        if(b.type==='guard' && s.turn%2) continue;
        const next=around(b.p).find(q=>d[q]===d[b.p]-1 && !botAt(s,q));
        if(next!==undefined) b.p=next;
        continue;
      }
      b.aim=false;
      s.hp-=Math.max(1,damage-armor(s)-(s.spec==='shell'&&d[b.p]>1?5:0));
      if(b.type==='regent') s.energy=Math.max(0,s.energy-2);
      if(b.type==='leech') b.hp=Math.min(b.max,b.hp+2);
    }
    if(s.hp<=0) { s.hp=0; return s.phase='lost'; }
    return event;
  }
  return {W,H,N,x,y,gap,around,field,route,explore,botAt,start,act,attack,armor,charge,price};
})();
if(typeof module!=='undefined') module.exports=Under;
