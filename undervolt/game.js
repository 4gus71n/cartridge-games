'use strict';
const $=id=>document.getElementById(id), U=Under, {C,ICON:I}=Pixel;
const key='undervolt.v1', canvas=$('scene'), g=canvas.getContext('2d');
const motion={at:-1000,dx:0,dy:0,ax:0,ay:0,left:false,path:[],before:new Map()};
let profile={es:navigator.language.startsWith('es'),best:0,deep:1};
try { profile=JSON.parse(localStorage.getItem(key)) || profile; } catch {}
let s=profile.run, screen=s?s.phase:'intro', msg='', last=0;
const t=(en,es)=>profile.es?es:en;
const words={
  blade:['Razor','Filo'],arc:['Spark','Chispa'],tank:['Titan','Titán'],
  med:['Med gel +13','Gel +13'],grenade:['EMP -12','PEM -12'],weapon:['Blade','Hoja'],suit:['Vest','Chaleco'],
  edge:['Edge','Corte'],shell:['Shell','Blindaje'],coil:['Coil','Bobina'],
  core:['Core down. Find lift','Núcleo fuera. Al ascensor'],coins:['+4 credits','+4 créditos'],wire:['Live wire -4','Cable activo -4'],
  locked:['Cut the gold core first','Apaga el núcleo dorado'],lift:['Lift ready','Ascensor listo'],
  chip:['+1 implant point','+1 punto de implante'],secret:['Clinic opened','Clínica abierta'],cache:['+2 gel / +1 point','+2 gel / +1 punto'],
  boss:['Destroy the boss first','Derrota al jefe primero'],level:['Level up! +1 point','¡Nivel! +1 punto'],
  kill:['Bot down +35','Robot caído +35'],hit:['Slash','Corte'],burst:['Pulse','Pulso'],wait:['Wait','Pasar'],
  shop:['Clinic','Clínica'],bought:['Purchased','Comprado'],skill:['Installed','Instalado'],bag:['Gear','Equipo'],
  map:['Map','Mapa'],skills:['Implants','Implantes'],play:['Back','Volver'],intro:['New run','Nueva partida'],
  won:['Grid silenced','Red apagada'],lost:['Flatline','Sin pulso'],floor:['New sector','Nuevo sector'],
  guide:['Field guide','Manual'],move:['Tap to walk or strike','Toca para andar o atacar'],shield:['Wire shielded','Cable aislado']
};
const nameOf=id=>t(...words[id]);
const sector=()=>t(['Transit','Biolabs','Furnace'][Math.floor((s.depth-1)/3)],['Metro','Biolab','Horno'][Math.floor((s.depth-1)/3)]);
const store=()=>{profile.run=s;try{localStorage.setItem(key,JSON.stringify(profile));}catch{}};
const visible=()=>s.bots.some(b=>s.lit[b.p]);
new ResizeObserver(()=>{
  const rows=document.body.clientHeight>=document.body.clientWidth*13/9+192?13:11;
  document.body.style.setProperty('--rows',rows);canvas.height=16*rows;
  if(s) hud();
}).observe(document.body);

function map(cv,scale) {
  const ctx=cv.getContext('2d');
  Art.box(ctx,0,0,cv.width,cv.height,C.black);
  for(let p=0;p<U.N;p++) {
    if(!s.seen[p]) continue;
    const item=s.items[p];
    const color=p===s.p?C.white:s.lit[p]&&U.botAt(s,p)?C.red:item==='core'?C.gold:item==='lift'?C.sky:item==='shop'?C.lime:s.tiles[p]?C.gray:Pixel.RAMPS.purple[0];
    Art.box(ctx,U.x(p)*scale,U.y(p)*scale,scale,scale,color);
  }
}

function hud() {
  $('hp').textContent=`${I.heart} ${s.hp}/${s.max}  L${s.level}`;
  $('life').style.setProperty('--value',`${100*s.hp/s.max}%`);
  $('energy').style.setProperty('--value',`${Math.min(100,100*s.energy/U.charge(s))}%`);
  $('floor').textContent=`${sector()} ${s.depth}`;
  $('goal').textContent=s.alarm?t('Find the blue lift','Busca el ascensor azul'):s.bots.some(b=>b.boss)?t('Destroy the guardian','Destruye al guardián'):t('Find the gold core','Busca el núcleo dorado');
  $('bag').textContent=nameOf('bag')+(s.points?'+':'');
  $('burst').textContent=nameOf('burst');
  $('burst').disabled=s.energy<U.charge(s);
  $('action').textContent=s.p===s.exit&&s.alarm?t('Down','Bajar'):s.p===s.shop?t('Shop','Tienda'):nameOf('wait');
  $('map').textContent=nameOf('map');
  $('scan').textContent=t('Scan','Radar');
  $('log').textContent=msg || (s.alarm?nameOf('lift'):nameOf('move'));
  map($('mini'),1);
  Art.paint(g,s,motion,performance.now());
}

function panel(id) {
  screen=id; motion.path=[];
  document.documentElement.lang=profile.es?'es':'en';
  document.querySelector('main').hidden=!s;
  document.querySelector('.overlay').hidden=id==='play';
  const menu=$('menu');menu.replaceChildren();
  if(s) {
    document.body.style.setProperty('--accent',Art.themes[Math.floor((s.depth-1)/3)][2]);
    hud();
  }
  const add=(tag,text='',parent=menu)=>{
    const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  };
  const button=(label,action,parent=menu)=>{
    const el=add('button',label,parent);
    el.onclick=()=>{Juice.sfx('tap');action();};return el;
  };
  const nav=(dest,parent=menu)=>button(nameOf(dest),()=>panel(dest),parent);
  const row=()=>{const el=add('div');el.className='row';return el;};
  const image=(w,h,cls,parent=menu)=>{
    const cv=add('canvas','',parent);cv.width=w;cv.height=h;cv.className=cls;return cv;
  };
  if(id==='play') return;
  if(id==='intro' || id==='guide') {
    if(id==='intro') {
      const cover=image(120,43,'art').getContext('2d');
      Art.box(cover,0,0,120,43,Pixel.RAMPS.purple[0]);
      for(let i=0;i<120;i+=7) {
        const h=4+(i*11)%19;
        Art.box(cover,i,h,6,43,C.black);
        for(let j=h+2;j<38;j+=4) Art.box(cover,i+1,j,3,1,(i+j)%3?C.blue:C.pink);
      }
      Art.box(cover,0,34,120,9,C.black); Art.box(cover,0,34,120,1,C.sky);
      Art.hero(cover,32,34,'blade',false,0); Art.sprite(cover,'boss',88,34);
      Pixel.text(cover,'VS',54,26,1,C.gold);
      add('h2','Undervolt');
      add('p',t('9 floors. 3 machine lords. Cut each gold core and ride the lift down.','9 pisos. 3 jefes. Apaga cada núcleo dorado y baja en ascensor.'));
      for(const role of ['blade','tank','arc']) {
        const locked=role==='arc' && profile.deep<3;
        const detail=locked?t('Reach F3','Llega al 3'):role==='blade'?t('+1 damage','+1 daño'):role==='tank'?t('34 HP / heal','34 PV / cura'):t('Long pulse','Pulso largo');
        const el=button(`${nameOf(role)} / ${detail}`,()=>{
          s=U.start(Date.now(),role);msg='';store();panel('play');Juice.sfx('whoosh');
        });
        el.disabled=locked;
        if(role==='blade') el.className='primary';
      }
      if(profile.best) add('p',`${t('Best','Récord')} ${profile.best} / F${profile.deep}`);
    } else {
      add('h2',nameOf('guide'));
      add('p',t('Tap a floor to walk or a bot to attack. Scan walks to the edge of explored space. Use the map to return.', 'Toca el suelo para andar o un robot para atacar. Radar te lleva al borde explorado. Usa el mapa para volver.'));
      add('p',t('Cut the gold core, then use the blue lift. Bosses guard floors 3, 6 and 9. Tap a cracked wall marked ? to enter a hidden clinic.', 'Apaga el núcleo dorado y usa el ascensor azul. Hay jefes en 3, 6 y 9. Toca el muro con ? para abrir la clínica secreta.'));
      add('p',t('Pulse hits visible bots within 4 steps. Spark reaches 7. Titan heals 6. Dodge ! shots behind walls. Spend implant points in Gear.', 'Pulso golpea a 4 pasos. Chispa llega a 7. Titán cura 6. Evita disparos ! tras muros. Mejora implantes en Equipo.'));
    }
    const controls=row();
    nav(id==='intro'?'guide':s?'play':'intro',controls);
    button(profile.es?'EN':'ES',()=>{profile.es=!profile.es;msg='';store();panel(id);},controls);
    button(Juice.muted?I.soundOff:I.soundOn,()=>{Juice.setMuted(!Juice.muted);panel(id);},controls);
    if(id==='guide' && s) button(t('Abandon run','Abandonar'),()=>panel('confirm'));
    return;
  }
  if(id==='confirm') {
    add('p',t('Erase this run?','¿Borrar la partida?'));
    button(t('Erase','Borrar'),()=>{s=null;store();panel('intro');});
  } else if(id==='won'||id==='lost') {
    add('h2',nameOf(id));
    add('p',`${nameOf(s.role)} / ${sector()} ${s.depth}\n${s.kills} bots / ${s.turn} ${t('turns','turnos')}\n${s.score} PTS / ${t('Best','Récord')} ${profile.best}`);
    if(profile.deep>=3) add('p',t('Spark unlocked','Chispa disponible'));
    button(nameOf('intro'),()=>{s=null;store();panel('intro');}).className='primary';return;
  } else if(id==='map') {
    add('h2',sector()+' '+s.depth);
    const cv=image(108,144,'map');map(cv,4);
    cv.onclick=e=>{const p=cell(e,cv,U.W,U.H);panel('play');walk(p);};
    add('p',t('White: you / Gold: core\nBlue: lift / Green: shop','Blanco: tú / Oro: núcleo\nAzul: salida / Verde: tienda'));
  } else if(id==='skills') {
    add('h2',`${nameOf(id)} ${s.points}`);
    for(const [k,desc] of Object.entries({edge:t('+1 damage','+1 daño'),shell:t('+1 armor','+1 defensa'),coil:t('Pulse faster','Pulso veloz')})) {
      button(`${nameOf(k)} ${s.skills[k]}/3 / ${desc}`,()=>{turn(k);panel(id);}).disabled=!s.points||s.skills[k]>=3;
    }
    add('p',s.spec?t('Specialized','Especialidad')+': '+nameOf(s.spec):t('Max a branch to pick one specialty','Completa una rama y elige una especialidad'));
    for(const [k,desc] of Object.entries({edge:t('+2 HP per kill','+2 PV por baja'),shell:t('Safe wires / +5 vs shots','Sin cables / +5 vs tiros'),coil:t('+6 pulse damage','+6 daño de pulso')})) {
      if(s.spec===k) add('p',desc);
      else if(!s.spec && s.skills[k]===3) button(desc,()=>{turn('spec:'+k);panel(id);}).disabled=!s.points;
    }
    nav('bag');
  } else if(id==='bag'||id==='shop') {
    const shop=id==='shop';
    add('h2',`${nameOf(id)} / ${s.credits} CR`);
    add('p',`${nameOf(s.role)} L${s.level} / XP ${s.xp}/4\n${t('ATK','ATQ')} ${U.attack(s)} / DEF ${U.armor(s)}`);
    for(const k of Object.keys(U.price)) {
      const gear=k==='suit'||k==='weapon';
      const label=shop?s.stock[k]?`${s.stock[k]} CR`:'---':`${gear?'+':'x'}${s[k]}`;
      const el=button(`${nameOf(k)}  ${label}`,()=>{
        if(shop) {turn('buy:'+k);panel('shop');}
        else {panel('play');turn(k);}
      });
      el.className='item';
      Art.sprite(image(16,16,'',el).getContext('2d'),k,8,14);
      el.disabled=shop?!s.stock[k]||s.credits<s.stock[k]:gear||!s[k]||(k==='med'&&s.hp===s.max);
    }
    if(!shop) button(`${nameOf('skills')} +${s.points}`,()=>panel('skills')).className='primary';
  }
  nav('play');
}

function turn(c) {
  const p=s.p, hp=s.hp, before=new Map(s.bots.map(b=>[b,b.p]));
  const wasVisible=visible(), enemy=U.botAt(s,c), score=s.score;
  const event=U.act(s,c);
  if(!event) {
    motion.path=[];msg=t('No valid target','Sin objetivo');hud();Juice.sfx('error');return;
  }
  const dx=event==='floor'?0:U.x(s.p)-U.x(p),dy=event==='floor'?0:U.y(s.p)-U.y(p);
  const ax=enemy?U.x(c)-U.x(p):0,ay=enemy?U.y(c)-U.y(p):0;
  const hurt=hp>s.hp;
  Object.assign(motion,{dx,dy,ax,ay,before,at:performance.now(),hit:!!enemy,label:enemy?`-${U.attack(s)}`:hurt?`-${hp-s.hp}`:''});
  if(dx||ax) motion.left=(dx||ax)<0;
  if(event!=='move' || wasVisible || visible() || hurt || s.items[motion.path[0]]==='wire') motion.path=[];
  profile.deep=Math.max(profile.deep,s.depth);profile.best=Math.max(profile.best,s.score);store();
  msg=event==='kill'?`+${s.score-score} PTS`:event==='med'&&typeof c==='number'?t('Gel found','Gel obtenido'):nameOf(event);
  if(s.bots.some(b=>b.aim && s.lit[b.p])) msg=t('! Break line of sight','! Busca cobertura');
  if(hurt) {Juice.shake(canvas,4,140);msg+=` -${hp-s.hp} HP`;}
  const sounds={move:'tap',hit:'hit',kill:'pop',lost:'lose',won:'win',floor:'win',burst:'whoosh',wait:'key',grenade:'hit'};
  Juice.sfx(hurt&&s.hp?'hit':sounds[event]||'coin',{volume:event==='move'?.28:.9});
  Juice.haptic(hurt?'heavy':s.score>score?'success':'light');
  if(event!=='move' || hurt) Art.fx.burst(72+ax*14,88+ay*14,[C.white,hurt?C.red:C.gold],14,42);
  if(s.phase!=='play'||event==='floor') panel(s.phase);
  else if(event==='shop') panel('shop');
  else hud();
}

function walk(p) {
  motion.path=[];
  if(p===s.p) {panel('bag');return;}
  if(p===s.door && !s.tiles[p] && U.gap(p,s.p)===1) {turn(p);return;}
  motion.path=U.route(s,p);
  if(!motion.path.length) {msg=t('Tap explored floor','Toca suelo visible');hud();return;}
  turn(motion.path.shift());
}
function cell(e,cv,w,h) {
  const r=cv.getBoundingClientRect();
  return Math.floor((e.clientX-r.left)*w/r.width)+Math.floor((e.clientY-r.top)*h/r.height)*w;
}
canvas.onclick=e=>{
  if(screen!=='play') return;
  if(motion.path.length) {motion.path=[];return;}
  const rows=canvas.height/16,q=cell(e,canvas,9,rows), col=U.x(s.p)+q%9-4;
  if(col>=0 && col<U.W) walk(col+(U.y(s.p)+Math.floor(q/9)-(rows>>1))*U.W);
};
$('scan').onclick=()=>{
  if(visible()) {msg=t('Clear bots first','Elimina los robots');hud();return;}
  const p=U.explore(s);
  if(p===-1) {msg=t('Sector mapped','Sector explorado');hud();return;}
  if(s.items[U.route(s,p)[0]]==='wire') {msg=t('Wire ahead!','¡Cable activo!');hud();return;}
  walk(p);
};
for(const [id,dest] of Object.entries({help:'guide',bag:'bag',stats:'bag',map:'map'})) $(id).onclick=()=>panel(dest);
$('burst').onclick=()=>{motion.path=[];turn('burst');};
$('action').onclick=()=>{motion.path=[];if(s.p===s.shop) panel('shop');else turn(s.p===s.exit&&s.alarm?'lift':'wait');};
function animate(now) {
  if(screen==='play' && now-last>32) {
    Art.fx.step(Math.min(.1,(now-last)/1000));last=now;
    if(motion.path.length && now-motion.at>155) turn(motion.path.shift());
    Art.paint(g,s,motion,now);
  }
  requestAnimationFrame(animate);
}
panel(screen);requestAnimationFrame(animate);
