'use strict';
const Art=(()=>{
  const {C,RAMPS:R}=Pixel, {W,N,x,y}=Under;
  const cyan=R.cyan[2], ink=R.purple[0], wine=R.pink[0];
  const palette={k:C.black,w:C.white,s:C.silver,g:C.gray,n:ink,b:C.blue,a:cyan,c:C.ice,
    p:C.pink,d:R.pink[1],r:C.red,o:C.orange,y:C.gold,t:C.cream,v:C.lilac,u:C.purple,l:C.lime,m:C.mint};
  // Original sprite masks, anchored to the ground under each actor's feet.
  const masks={
    hero:['.....kkkkk....','....kwwaaak...','...kcaabbbbk..','...kaakkkkkkk.','...kabkwwpppk.','...kbbkkkddkk.','..pppppkkkkk..','.pddkpppppak..','pd.kakkcbkakk.','..kcbkabbkkak.','..kbkkkppkkbk.','..kkkabkkabkk.','....kbkk.kbk..','...kwwk..kwwk.','...kkk...kkkk.'],
    mite:['..r.......r..','..or.rrr.ro..','..kroooookk..','rk.owwwook.kr','.rrkkkkkkkrr.','..kyykkyykk..','.rkokkkkokor.','ok..rrrrr..ko','r..rk...kr..r'],
    drone:['p..........p.','dd..pppp..dd.','ppkppwwppkpp.','ddpkwwwwkpdd.','..pkkyykkp...','...dpkkpd....','....dddd.....','.....pp......'],
    guard:['....ggggg....','...gwwsssg...','...skkkkkg...','...krrrrrk...','.ssggkkkggss.','wssgssgssgssg','ggkgsgggsgkgg','sskgggrgggkss','ggkgggkgggkgg','..ksggkgssk..','..kkk...kkk..'],
    gunner:['.....yyy...y.','....yytto..o.','....okkkkkko.','....kyyookko.','...ogkkkko...', '..gyyyyoog...','..gkgggkkkkkk','..okrroowwwrr','..gkgggkkk...','...goookko...','...yk...ok...','..ggg...ggg..'],
    leech:['...lll....l..','..lmml...lm..','.lmllll..l...','.lkkkll.ll...','.lrrrklml....','..kkkll......','..lml..ll....','.ll..ll.ll...','l...l....l...'],
    ram:['t...ooo...t..','yyoyyyyyoyy..','.ooooyoooo...','..okkkkko....','.rokrrrkor...','rooooooooor..','orokkkkkoro..','..oo...oo....','.kkk...kkk...'],
    boss:['y......y......y','oy....yty....yo','oyy..yttty..yyo','.ooyyyyyyyyyoo.','..oggwwwwwggo..','..ogkkkkkkkgo..','.ggkrrwwwrrkgg.','ysgkkkrrrkkkgsy','ywwgyykkkyygwwy','oggoyyyryyyoggo','oggkooyryookggo','yggkggkkkggkggy','okkoyggkggoykko','..oggg...gggo..','.kkkkk...kkkkk.'],
    coins:['...yyyy..','..ytttyo.','..oooooo.','.yyyyyo..','yttttyoyy','ooooooyto','.yyyyyooo'],
    med:['..ggggg..','.sssssss.','wwwwwwwww','wrrwwwrrs','wrwwwwwrs','wrrwwwrrs','wrrrrrrrs','.ggggggg.'],
    grenade:['....ssgg.','...gkk.g.','..gggg...','.yllllk..','yymlllg..','ylllllg..','.ggggg...'],
    chip:['.y.y.y.','yyyyyyy','.ypupy.','yyuwuyy','.ypupy.','yyyyyyy','.y.y.y.'],
    weapon:['.........w','........wc','.......wc.','......wc..','.....wc...','..p.wc....','...pc.....','..spp.....','.g...p....','g.........'],
    suit:['ww.....ww','wsg...gsw','wwssgssww','.gacccag.','.gsaaasg.','.gssassg.','.ggggggg.','..ggggg..'],
    shop:['.yyyyyyyyy.','yttttttttty','ykkkkkkkkko','ykklllllkko','yklkkkklkko','ykklllllkko','ykkkkkkkkko','.ooooooooo.','.gsssgsssg.','.gkkkykkkg.','.ggggggggg.'],
    core:['.....y.....','....yty....','...ytoty...','..ytoroty..','.ytorwroty.','ytorwwwroty','.ytorwroty.','..ytoroty..','...ytoty...','....yty....','.....y.....'],
    cache:['..ppppppp..','.pwwpppppd.','pgggggggggd','kkkkkykkkkk','duuuyyyuuud','duuuuyuuuud','ddddddddddd'],
    lift:['aaaaaaaaaaaa','akkkkkkkkkka','akgggkkgggka','akgggaagggka','akgggaagggka','akgaaaaaagka','akggaaaaggka','akgggaagggka','akgggkkgggka','akkkkkkkkkka','aaaaaaaaaaaa'],
    wire:['r..r..r..r..r','.ro.ro.ro.ro.','..r..r..r..r.']
  };
  const themes=[[R.blue[0],R.blue[1],cyan],[ink,C.purple,C.pink],[wine,R.pink[1],C.gold]];
  const box=(g,a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(a),Math.round(b),w,h);};
  function sprite(g,id,a,b,override={}) {
    const mask=masks[id];
    Pixel.sprite(g,mask,Math.round(a),Math.round(b-mask.length/2),{...palette,...override});
  }
  function hero(g,a,b,role,left,frame) {
    g.save();g.translate(Math.round(a),Math.round(b));g.scale(left?-1:1,1);
    const outfit=role==='tank'?{a:C.gold,b:C.orange,c:C.cream}:role==='arc'?{a:C.lilac,b:C.purple,c:C.rose}:{};
    sprite(g,'hero',0,-frame,outfit);
    if(role==='tank') box(g,-7,-8,5,4,C.peach);
    if(role==='arc') box(g,6,-11-frame,2,2,C.pink);
    g.restore();
  }
  const fx=Pixel.particles();
  function paint(g,s,motion,time) {
    const [shade,mid,bright]=themes[Math.floor((s.depth-1)/3)];
    const frame=(time/350|0)%2, progress=Math.min(1,(time-motion.at)/135);
    const dx=Math.round(motion.dx*16*(1-progress)),dy=Math.round(motion.dy*16*(1-progress));
    const left=4-x(s.p), top=5-y(s.p);
    const sx=p=>(x(p)+left)*16+dx, sy=p=>(y(p)+top)*16+dy;
    const extra=(g.canvas.height-176)/32;
    g.save();g.translate(0,extra*16);
    box(g,0,-extra*16,144,g.canvas.height,C.black);
    const visible=[];
    for(let j=-1-extra;j<12+extra;j++) for(let i=-1;i<10;i++) {
      if(i-left<0 || i-left>=W) continue;
      const p=i-left+(j-top)*W;
      if(p<0 || p>=N || !s.seen[p]) continue;
      visible.push(p);
      const a=sx(p),b=sy(p),r=(p*37+s.depth*11)%17;
      if(s.tiles[p]) {
        box(g,a,b,16,16,C.ink);
        box(g,a,b,16,1,C.black); box(g,a,b,1,16,C.black);
        box(g,a+1,b+1,14,1,shade);box(g,a+1,b+2,1,13,shade);
        box(g,a+2,b+2,1,1,C.gray);box(g,a+13,b+13,1,1,shade);
        if(r<3) for(let k=4;k<14;k+=2) box(g,a+4,b+k,8,1,C.black);
        if(r===6 || r===8) {box(g,a+3,b+11,5,1,shade);box(g,a+8,b+10,4,1,shade);}
        if(!s.tiles[p-W]) box(g,a,b,16,3,C.black);
        if(!s.tiles[p-1]) box(g,a,b,2,16,mid);
        if(!s.tiles[p+1]) box(g,a+14,b,2,16,shade);
      } else {
        box(g,a,b,16,16,shade);
        box(g,a,b,16,1,mid);box(g,a,b,1,14,C.black);
        box(g,a+2,b+2,12,5,C.ink);
        for(let k=3;k<14;k+=3) box(g,a+k,b+3,1,3,shade);
        box(g,a,b+8,16,1,C.black);box(g,a,b+9,16,2,mid);
        box(g,a+2,b+12,12,4,C.black);
        if(r<8) {
          box(g,a+3,b+12,10,2,bright);box(g,a+4,b+12,6,1,C.white);
        } else for(let k=3;k<13;k+=4) box(g,a+k,b+12,2,1,k===7?C.red:mid);
        if(s.items[p]==='crack') Pixel.text(g,'?',a+5,b+3,1,C.gold);
      }
      const id=s.items[p];
      if(id && id!=='crack' && s.tiles[p]) {
        box(g,a+3,b+13,10,2,C.black);
        sprite(g,id,a+8,b+14-(['core','chip','coins','weapon','med'].includes(id)?frame:0),id==='lift'&&!s.alarm?{a:C.gray}:{});
      }
      if(!s.lit[p]) box(g,a,b,16,16,'rgba(0,0,0,.66)');
    }
    for(const p of motion.path) if(visible.includes(p)) box(g,sx(p)+7,sy(p)+7,2,2,C.ice);
    for(const b of s.bots) {
      if(!s.lit[b.p]) continue;
      const last=motion.before.get(b)??b.p;
      const a=sx(b.p)+8+Math.round((x(last)-x(b.p))*16*(1-progress));
      const h=sy(b.p)+15+Math.round((y(last)-y(b.p))*16*(1-progress));
      box(g,a-6,h-2,12,2,C.black);
      const dye=b.type==='siren'?{y:C.pink,o:C.purple}:b.type==='regent'?{y:C.red,o:C.maroon}:{};
      sprite(g,b.boss?'boss':b.type,a,h-frame,dye);
      box(g,a-6,h-17,12,2,C.black);box(g,a-6,h-17,Math.ceil(b.hp/b.max*12),1,C.red);
      if(b.aim) Pixel.text(g,'!',a+4,h-25,1,C.gold);
    }
    const lunge=motion.hit?Math.sin(progress*Math.PI)*5:0;
    box(g,66,93,12,2,C.black);
    hero(g,72+motion.ax*lunge,95+motion.ay*lunge,s.role,motion.left,progress<1?1:frame);
    if(motion.hit && progress<1) sprite(g,'weapon',72+motion.ax*10,92+motion.ay*10);
    fx.draw(g);
    if(time-motion.at<500 && motion.label) {
      const a=70+motion.ax*14,h=66+motion.ay*14-Math.floor((time-motion.at)/55);
      Pixel.text(g,motion.label,a+1,h+1,1,C.black);Pixel.text(g,motion.label,a,h,1,C.white);
    }
    g.restore();
  }
  return {paint,hero,sprite,box,fx,themes};
})();
