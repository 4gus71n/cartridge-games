'use strict';
const $ = id => document.getElementById(id);
const {C, RAMPS:R, ICON:I} = Pixel;
const neon = [R.cyan[2], C.pink, C.red];
const board = $('board'), g = board.getContext('2d'), fx = Pixel.particles();
const key = 'night-relay.v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
let es = saved?.es ?? navigator.language.startsWith('es');
let best = saved?.best || 0, s = saved?.run, help = false, eventName = 'step';
const t = (en, spanish) => es ? spanish : en;
const sprites = {
  runner: ['....wwwww....','...wcccccb...','..wcccccbbb..','..cckkkkkkk..','..cbkyyywwk..','..bbkkkkkkk..','pppppppppb...','..ppbcccb.w..','.wk.bcccb.w..','.cb.bbbbk.c..','....ck.kk.b..','...cb..bk....','..www..www...'],
  hound: ['.a........a.','.aa......aa.','.daaaaaaaad.','..awaaaadd..','..dkkkkkkd..','..dwwkkwwd..','.aaddddddaa.', 'ad.aaaaaa.da','dk..dddd..kd','a..ad..da..a'],
  tank: ['...aaaaaa...','..awwwaaad..','..akkkkkkd..','..kaawwaak..','aaaaddddaaaa','wadkaaaakwad','aadkawwakaad','dddkddddkddd','...aa..aa...','..add..dda..'],
  eye: ['.....a.....','....awa....','a..aaada..a','aaakkkkkaaa','dadkwwakdad','..dkwaakd..','..adkkkda..','...addda...','....ada....','.....a.....'],
  warden: ['a.....a.....a','aa...aaa...aa','aaaawwwwwaaaa','.daaaaaaaaad.','..akkkkkkka..','..akyykyyka..','aaadddddddaaa','yadkayyyakday','aadkayayakdaa','dddkadddakddd','a..aadddaa..a','..aad...daa..','.yyy.....yyy.'],
  relay: ['.y.......y.','y..y...y..y','y.y..w..y.y','y.y.wyw.y.y','.y...y...y.','.....y.....','....yoy....','...y.o.y...','..y..o..y..','.yyyyyyyyy.'],
  kit: ['..wwwww..','.wgggggw.','wwggwggww','wggwwwggw','wgggwgggw','wgggggggw','.wwwwwww.'],
  cell: ['....cc.','...cc..','..cc...','.ccccc.','...cc..','..cc...','.c.....'],
  chip: ['.y.y.y.', 'yyyyyyy','.ykkky.','yykwkyy','.ykkky.','yyyyyyy','.y.y.y.'],
  lift: ['....a....','...awa...','..awwwa..','.awwwwwa.','....a....','...awa...','..awwwa..','.awwwwwa.','aaaaaaaaa']
};
const colors = {w:C.white,k:C.black,c:R.cyan[2],b:C.blue,y:C.gold,o:C.orange,g:C.green,p:C.pink};
function rect(ctx,x,y,w,h,color) { ctx.fillStyle=color; ctx.fillRect(x,y,w,h); }

// Layered skyline behind the roof, with narrow windows and rooftop aerials.
function skyline(ctx,w,h) {
  rect(ctx,0,0,w,h,R.purple[0]);
  for (let x=0;x<w;x+=3) {
    const y = (x*x+31)%h;
    rect(ctx,x,y,1,1,C.lilac);
  }
  for (let j=-11;j<=11;j++) {
    const n=Math.round(Math.sqrt(121-j*j));
    if (j<2 || j%3) rect(ctx,w-27-n,14+j,2*n,1,j<0?C.rose:C.pink);
  }
  for (let layer=0;layer<2;layer++) for (let x=-layer*4;x<w;x+=9) {
    const y= Math.round(h*(0.22+layer*0.22))+((x+8)*17)%Math.ceil(h/3);
    const color=layer?C.black:C.navy;
    rect(ctx,x,y,8+layer,h,color);
    rect(ctx,x+2,y-5,1,5,color);
    rect(ctx,x+2,y-6,1,1,C.pink);
    for (let j=y+2;j<h;j+=4) for (let i=1;i<8;i+=3) {
      if ((i*x+j)%7<3) rect(ctx,x+i,j,2,1,layer?R.purple[0]:C.blue);
    }
  }
}
skyline($('city').getContext('2d'),154,300);

function draw() {
  if (!s) return;
  const blink = Math.floor(performance.now()/320)%2;
  const moves = Relay.near(s.pos);
  for (let p=0;p<Relay.N;p++) {
    const x=p%7*16, y=Math.floor(p/7)*16;
    rect(g,x,y,16,16,C.black);
    if (s.walls.includes(p)) {
      rect(g,x,y,15,14,R.purple[0]);
      rect(g,x,y,15,9,C.purple);
      rect(g,x,y,15,1,C.lilac);
      for (let j=2;j<9;j+=2) rect(g,x+3,y+j,9,1,R.purple[0]);
      rect(g,x+2,y+11,3,1,p%2?C.pink:C.sky);
      continue;
    }
    rect(g,x,y,15,15,moves.includes(p)?R.blue[0]:C.ink);
    rect(g,x+1,y+1,2,1,moves.includes(p)?C.ice:C.gray);
    rect(g,x+12,y+13,2,1,C.black);
    if (p in s.rails) {
      for (let i=0;i<14;i+=3) rect(g,x+i,y+1,2,13,s.rails[p]===s.power?neon[s.power]:C.gray);
      rect(g,x,y+5,15,5,C.black);
    }
    const bot=s.bots.find(b=>b.pos===p);
    const kind=p===s.pos?'runner':bot?.type || s.items[p] || (p===3?'lift':null);
    if (!kind) continue;
    const on=bot && Relay.active(s,bot);
    const a=bot?neon[bot.power]:s.online?C.lime:C.gray;
    const bob=kind==='eye'||kind==='relay'||kind==='runner'?blink:0;
    rect(g,x+2,y+12,11,2,C.black);
    Pixel.sprite(g,sprites[kind],x+8,y+8-bob,{...colors,a,d:bot?.power===1?R.pink[1]:R.blue[0]});
    if (bot) {
      if (s.items[p]==='relay') Pixel.text(g,I.flag,x,y,1,C.gold);
      rect(g,x+1,y+14,13,2,C.black);
      rect(g,x+1,y+14,Math.ceil(13*bot.hp/bot.max),1,a);
      if (!on) Pixel.text(g,'Z',x+9,y,1,C.white);
      if (bot.aim) Pixel.text(g,'!',x+9,y,1,C.gold);
    }
  }
  fx.draw(g);
}
setInterval(()=>{ if (s && !help && s.phase==='play') { fx.step(0.08); draw(); } },80);

function render() {
  document.documentElement.lang=es?'es':'en';
  try { localStorage.setItem(key,JSON.stringify({es,best,run:s})); } catch {}
  const panel=$('panel');
  document.querySelector('main').hidden=!s;
  panel.replaceChildren();
  $('overlay').hidden=!!s && !help && s.phase==='play';
  if (s) {
    document.documentElement.style.setProperty('--accent',neon[s.power]);
    $('level').textContent=`${t('Roof','Piso')} ${s.level}/6`;
    $('hp').textContent=`${I.heart} ${s.hp}/${s.max}`;
    $('hp').style.color=s.hp<=5?C.peach:C.mint;
    $('grid').textContent=s.power?t('Pink ON','Rosa ON'):t('Cyan ON','Cian ON');
    $('goal').textContent=!s.online?t('Get antenna','Ve a la antena'):s.bots.some(b=>b.type==='warden')?t('Kill boss','Mata al jefe'):t('Reach lift','Al ascensor');
    $('flip').textContent=`${t('Flip','Giro')} ${s.cells}`;
    $('heal').textContent=`${t('Heal','Cura')} ${s.kits}`;
    $('wait').textContent=t('Wait','Pasar');
    $('heal').disabled=!s.kits||s.hp===s.max;
    $('flip').disabled=!s.cells;
    const messages={step:t('Tap a lit tile','Toca una casilla azul'),flip:t('Grid reversed','Red invertida'),heal:t('Patched up','Salud recuperada'),hit:`${t('Strike','Golpe')} -${s.damage}`,kill:t('Bot down +50','Robot caído +50'),shock:t('Live wire -3','Descarga -3'),relay:t('On air +100','En vivo +100'),chip:t('Chip +150','Chip +150'),cell:t('Flip +2','Giro +2'),kit:t('Medkit +1','Botiquín +1')};
    $('log').textContent=s.bots.some(b=>b.aim)?t('! Dodge the shot','! Esquiva el tiro'):messages[eventName] || messages.step;
    draw();
  }
  function add(tag,text,action,parent=panel) {
    const el=document.createElement(tag);
    el.textContent=text;
    if (action) { el.className='btn'; el.onclick=()=>{ Juice.sfx('tap'); action(); }; }
    parent.append(el);
    return el;
  }
  if (!s || help) {
    if (!help) {
      const banner=add('canvas','');
      banner.id='banner'; banner.width=112; banner.height=40;
      const ctx=banner.getContext('2d');
      skyline(ctx,112,40);
      Pixel.sprite(ctx,sprites.runner,36,31,colors);
      Pixel.sprite(ctx,sprites.relay,67,31,colors);
    }
    add('h2',t('Night Relay','Relevo nocturno'));
    add('p',t('Six rooftops. Bring the city back on air. Tap blue tiles to move or attack. Grab the gold antenna, then reach the lift.', 'Seis azoteas. Devuelve la señal. Toca casillas azules para moverte o atacar. Activa la antena dorada y sube por el ascensor.'));
    add('p',t('Flip swaps which bots and striped wires are live. Sleeping bots skip turns.', 'Giro cambia qué robots y cables rayados se activan. Los dormidos no actúan.'));
    if (help) add('p',t('! Dodge out of line. Wires cost 3 HP. Red boss never sleeps.', '¡Esquiva el tiro! Los cables quitan 3 vidas. El jefe rojo nunca duerme.')+`\n${t('Strike','Golpe')} ${s.damage} / ${s.score} PTS`);
    else if (best) add('p',`${t('Best','Récord')} ${best}`);
    add('button',help?t('Resume','Volver'):t('Start','Jugar'),()=>{ help=false; s ??= Relay.start(Date.now()); render(); });
    const row=add('nav','');
    add('button',es?'EN':'ES',()=>{ es=!es; render(); },row);
    add('button',Juice.muted?I.soundOff:I.soundOn,()=>{ Juice.setMuted(!Juice.muted); render(); },row);
  } else if (s.phase==='upgrade') {
    add('h2',t('Choose implant','Elige implante'));
    add('p',t('Lift: +3 HP / +1 flip','Ascensor: +3 vida / +1 giro'));
    add('button',t('Blade +1 damage','Hoja +1 daño'),()=>play('blade'));
    add('button',t('Armor +5 HP','Coraza +5 vida'),()=>play('armor'));
    add('button',t('1 kit + 3 flips','1 kit + 3 giros'),()=>play('pack'));
  } else if (s.phase!=='play') {
    add('h2',s.phase==='won'?t('City online','Ciudad en línea'):t('Signal lost','Sin señal'));
    add('p',`${s.score} PTS / ${t('Best','Récord')} ${best}\n${t('Roof','Piso')} ${s.level} / ${s.kills} bots\n${s.turns} ${t('turns','turnos')}`);
    add('button',t('New run','Otra partida'),()=>{ s=Relay.start(Date.now()); eventName='step'; render(); });
  }
}

function play(command) {
  if (!s || help) return;
  const hp=s.hp;
  const event=Relay.act(s,command);
  if (!event) return;
  best=Math.max(best,s.score);
  eventName=event;
  const hurt=s.hp<hp;
  if (hurt) Juice.shake(board,5,160);
  const sound={won:'win',lost:'lose',upgrade:'win',flip:'whoosh',hit:'hit',kill:'pop',step:'tap',wait:'key'};
  Juice.sfx(hurt && s.hp?'hit':sound[event]||'coin');
  Juice.haptic(hurt?'heavy':event==='won'?'success':'light');
  const p=typeof command==='number'?command:s.pos;
  fx.burst(p%7*16+8,Math.floor(p/7)*16+8,[C.white,hurt?C.red:neon[s.power]],event==='step'?3:15,35);
  render();
}
board.onclick=e=>{
  const r=board.getBoundingClientRect();
  play(Math.floor((e.clientX-r.left)*7/r.width)+7*Math.floor((e.clientY-r.top)*9/r.height));
};
for (const id of ['flip','heal','wait']) $(id).onclick=()=>play(id);
$('help').onclick=()=>{ help=true; render(); };
render();
