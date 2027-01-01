// Lightweight renderer. The simulation, track positions, timing and answer
// options are shared with WebGL. Cache the skyline and each character once.
import {RACERS} from '../kart/racers.js';
import {createPortraitCanvas} from '../kart/portrait.js';
import {LANE_WIDTH} from './engine.js';

const lanes = ['#6cf3ff','#ffcd5c','#ff84ca'];
const skies = [
  ['#322463','#fc8cb1','#ffcb88','#553179'],
  ['#1652b8','#76e7e4','#ffddb3','#17568a'],
  ['#080d49','#8433c8','#fa9087','#2e1d69']
];
const TAU = Math.PI*2;
const kartBase = new URL('../kart/',import.meta.url);
function layer(w,h){
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return canvas.getContext('2d');
}
function gradient(c,y,h,...colors){
  const g = c.createLinearGradient(0,y,0,y+h);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
  return g;
}
function path(c,d,fill,stroke,width=1){
  const p = new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
}
function oval(c,x,y,rx,ry,fill,stroke,width=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
const star='M0 -12 L3 -4 11 -3 5 3 7 11 0 7 -7 11 -5 3 -11 -3 -3 -4Z';
const glint='M0 -13 Q1 -1 10 0 Q1 1 0 13 Q-1 1 -10 0 Q-1 -1 0 -13';

// Original photos stay at their original aspect ratios. The clover portrait
// shares the hand-traced silhouette from the five-player kart mode.
async function portrait(r){
  const img=new Image();
  img.src=new URL(r.face,kartBase).href;
  try{
    await img.decode();
    return r.faceWindow ? createPortraitCanvas(img,r.faceWindow) : img;
  }catch{ return null; }
}
function kart(r,face){
  const c=layer(600,600);
  const {color,light,trim,vehicle}=r, ink='#20163e';
  c.scale(2.5,2.5);c.translate(120,0);c.lineJoin='round';c.lineCap='round';
  const gold=gradient(c,154,48,'#fff5af','#ffa944','#fff1ad');
  const paint=gradient(c,143,64,light,color,'#451753');
  // Suspension, grippy tyres and twin light strips.
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path(c,'M52 146 Q84 125 100 145 L102 180 62 185Z',ink,'#4f4272',4);
    path(c,'M67 168 Q80 153 101 161 Q118 165 117 199 Q116 231 104 232 L78 232 Q62 228 65 200Z',
      gradient(c,160,70,'#6e7194','#252243','#100c28'),ink,4);
    for(let n=0;n<5;n++){
      c.fillStyle='#14112f';c.fillRect(97,174+n*11,16,4);
    }
    oval(c,91,195,8,29,color,light,2);
    path(c,'M44 182 Q73 143 108 173 L109 161 Q73 137 48 157Z',paint,ink,3);
    path(c,'M57 159 Q87 143 104 163',null,trim,4);
    c.restore();
  }
  oval(c,0,155,92,34,color,ink,4);
  oval(c,0,152,80,25,ink,trim,4);
  path(c,'M-32 106 Q0 90 32 106 L43 159 -43 159Z',color,ink,4);
  path(c,'M-31 111 Q0 140 31 111 L24 141 -24 141Z',trim);
  for(const x of [-34,34]){
    oval(c,x,122,18,20,gradient(c,100,36,'#fff',light,color),ink,3);
    oval(c,x,140,12,19,'#ffe8cb',ink,3);
  }
  oval(c,0,151,37,18,null,ink,9);
  oval(c,0,150,36,18,null,'#847696',3);
  for(const x of [-32,32]) oval(c,x,147,13,11,'#ffefdd',ink,3);
  if(face){
    const s=108/Math.max(face.width,face.height), w=s*face.width, h=s*face.height;
    c.drawImage(face,-w/2,119-h,w,h);
  }else{
    // Stay playable offline if a portrait request failed.
    oval(c,0,72,44,46,paint,ink,4);oval(c,0,79,43,19,ink,trim,3);
    oval(c,0,74,32,5,'#75efff');
  }
  c.save();c.translate(-24,28);c.rotate(-.35);
  path(c,'M-17 3 L-22 -12 -8 -6 0 -21 8 -6 22 -12 17 3Z','#ffce57',ink,2.5);
  oval(c,0,-4,4,5,color,trim,2);c.restore();
  path(c,'M-85 155 Q0 171 85 155 L75 196 Q68 214 0 214 Q-68 214 -75 196Z',paint,ink,4);
  path(c,'M-85 195 Q-32 215 0 207 Q32 215 85 195 L78 216 Q0 234 -78 216Z',ink,ink,3);
  path(c,'M-77 204 Q0 225 77 204',null,trim,5);
  // The five hoods have different silhouettes and badges.
  if(vehicle==='donut'){
    path(c,'M-87 147 Q0 169 87 147 L86 164 Q0 201 -86 164Z','#d99055',ink,4);
    path(c,'M-87 148 Q0 170 87 148 L85 159 Q60 181 46 169 Q36 191 22 174 Q5 184 -17 174 Q-29 190 -45 168 Q-63 178 -85 159Z',light);
    for(let i=-5;i<=5;i++){
      c.save();c.translate(i*13,166-i*i*.38);c.rotate(i*2);c.fillStyle=i%2?color:trim;
      c.fillRect(-4,-1.5,8,3);c.restore();
    }
    oval(c,0,190,14,14,color,trim,3);oval(c,-4,184,4,3,'#fff');
  }else if(vehicle==='cup'){
    oval(c,84,161,23,21,null,trim,8);
    path(c,'M-88 142 Q0 161 88 142 Q78 213 0 206 Q-78 213 -88 142Z',gradient(c,145,62,'#fffdf2',light,color),ink,3);
    path(c,'M-85 145 Q0 167 85 145',null,gold,6);
    oval(c,0,181,19,19,color,trim,3);c.save();c.translate(0,181);path(c,star,trim);c.restore();
  }else if(vehicle==='crown'){
    path(c,'M-81 180 L-85 137 -38 166 0 135 38 166 85 137 81 180 Q0 202 -81 180Z',gold,ink,3);
    path(c,'M0 152 L14 171 0 188 -14 171Z','#f85c83',trim,3);
  }else if(vehicle==='ribbon'){
    path(c,'M0 173 Q-80 119 -67 171 Q-60 218 0 175 Q60 218 67 171 Q80 119 0 173Z',light,ink,3);
    oval(c,0,172,17,15,color,trim,3);
  }else{
    path(c,'M0 160 C-34 133 -57 173 0 201 C57 173 34 133 0 160Z',light,trim,3);
    path(c,'M-55 162 Q-73 159 -81 148 M55 162 Q73 159 81 148',null,trim,6);
  }
  for(const x of [-57,57]){
    oval(c,x,187,15,9,'#ffbb5d',ink,3);
    oval(c,x,185,12,6,'#fffbe2','#fff',1);
  }
  return c.canvas;
}

// Paint into an offscreen layer only when the chapter or viewport changes.
function skyline(w,h,stage,title){
  const c=layer(w,h), [top,mid,base,far]=skies[stage-1];
  let seed=1987;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const x=w*(title ? .66 : .5), y=h*.277, r=Math.min(w*.23,h*.14);
  c.fillStyle=gradient(c,0,h*.64,top,mid,base,far,'#16143d');
  c.fillRect(0,0,w,h);
  for(let i=0;i<130;i++){
    const px=rand()*w,py=rand()*.34*h;
    oval(c,px,py,.4+rand(),.4+rand(),'#ffffff9a');
    if(!(i%14)){c.save();c.translate(px,py);c.scale(.56,.56);path(c,glint,'#fffad4');c.restore();}
  }
  glow(c,x,y,r*2.6,'#ffecd1ba');
  const sun=gradient(c,y-r,2*r,'#fffde6',stage===3?'#93baff':'#ffda74',stage===1?'#ff5d75':'#ffd693');
  oval(c,x,y,r,r,sun);
  if(stage===1){
    c.save();c.clip();
    for(let n=0;n<8;n++){c.fillStyle=mid;c.fillRect(x-r,y+(n-1)*r/8,r*2,n*.009*r+1);}
    c.restore();
  }else if(stage===3){
    c.save();c.translate(x,y);c.rotate(-.26);
    oval(c,0,0,r*1.62,r*.21,null,'#ffe3cc',3);
    oval(c,0,0,r*1.72,r*.25,null,'#fff5',1);
    c.restore();
  }
  // Ribbon clouds over the distant horizon.
  for(let i=0;i<28;i++){
    const a=rand()*w, b=h*(.16+.31*rand()), q=(.025+rand()*.13)*h;
    oval(c,a,b,q*1.5,q*.07,'#fff4e04d');
    oval(c,a-.35*q,b-.06*q,q*.65,q*.08,'#fff2de40');
  }
  for(let i=0;i<3;i++){
    c.fillStyle=[far+'66',far+'b0',far][i];
    c.beginPath();c.moveTo(0,h);
    for(let j=0;j<=22;j++)c.lineTo(w*j/22,h*(.29+.071*i+rand()*.105));
    c.lineTo(w,h);c.fill();
  }
  const unit=Math.min(w,h)/720;
  if(stage===2){
    for(let i=0;i<11;i++){
      const a=(i+.1)*w/10,b=(.22+rand()*.25)*h, q=(16+rand()*48)*unit;
      c.save();c.translate(a,b);c.scale(q,q);
      path(c,'M-1 0 L-.45 .65 -.2 .46 0 .97 .5 .61 1 0Z','#286690');
      path(c,'M-.1 0 L0 .97 .5 .61 1 0Z','#48477d');
      oval(c,0,0,1,.21,'#73f8ba','#d3ffd4',.055);
      for(const dx of [-.53,.1,.48]){
        const l=.3+rand()*.65;
        c.fillStyle='#2c6d7c';c.fillRect(dx,-l,.06,l);
        oval(c,dx,-l,.23,l*.57,'#27b79f','#8afccd',.05);
      }
      c.restore();
    }
  }else{
    // A nocturnal palace grows spires where day one's city had antennas.
    const palace=stage===3;
    for(let i=0;i<2;i++){
      for(let a=-5;a<w;){
        const bw=(22+rand()*48)*unit;
        const by=h*(.30+i*.074+rand()*.16-.14*Math.abs(a/w-.5));
        const front=i?'#24204f':far, edge=i?'#69397a':'#9c5a91';
        c.fillStyle=front;c.fillRect(a,by,bw,h-by);
        c.fillStyle=edge;c.fillRect(a,by,bw*.28,h-by);
        if(palace){
          path(c,`M${a-3} ${by} l${bw/2+3} ${-bw*1.4} ${bw/2+3} ${bw*1.4}Z`,front,'#ffca80',unit*2);
          oval(c,a+bw/2,by-bw*1.4,3*unit,3*unit,'#ffe598');
        }else if(rand()>.6){
          c.fillStyle=front;c.fillRect(a+bw*.5,by-bw*.6,2*unit,bw*.62);
          oval(c,a+bw*.5,by-bw*.6,2*unit,2*unit,'#fff2d8');
        }
        for(let j=0;j<10;j++){
          c.fillStyle=rand()>.6?'#ffdb8c':'#bf8df76b';
          c.fillRect(a+bw*.39,by+(j+1)*10*unit,bw*(rand()*.36+.13),2*unit);
        }
        a+=bw+unit*1.5;
      }
    }
  }
  c.fillStyle=gradient(c,.39*h,.32*h,'#33175900','#38205e','#16132f');c.fillRect(0,.39*h,w,.61*h);
  glow(c,x,h*.335,r*1.4,base+'77');
  return c.canvas;
}

function track(c,w,h,center,lane,offset){
  // The origin sits at the vanishing point. A unit of depth is the
  // distance from that point to the front tyre contact patch.
  const strip=(left,right,near,far,fill)=>{
    c.fillStyle=fill;c.beginPath();
    c.moveTo(left*near,near);c.lineTo(left*far,far);
    c.lineTo(right*far,far);c.lineTo(right*near,near);c.fill();
  };
  c.save();c.translate(center,h*.3);c.scale(lane,h*.45);
  strip(-1.67,1.67,1.6,0,gradient(c,0,1.54,'#7766ad','#392b67','#241d4b','#171630'));
  for(const x of [-1,0,1]){
    strip(x-.5,x+.5,1.6,0,lanes[x+1]+'0d');
    strip(x-.49,x+.49,1.6,1.53,lanes[x+1]+'40');
  }
  for(const dir of [-1,1]){
    strip(dir*.49,dir*.51,1.6,0,'#ede2ff55');
    for(const [a,b,color] of [[1.48,1.51,'#fff4ae'],[1.51,1.58,'#ab57b5'],[1.58,1.60,'#ffe898'],[1.6,1.66,'#4b3478']]){
      strip(dir*a,dir*b,1.6,0,color);
    }
  }
  for(let i=-1;i<=15;i++){
    const t=project(i*4-offset%4);
    if(t>1.6) continue;
    strip(-1.48,1.48,t,t*1.007,'#ccbaff38');
    for(const dir of [-1,1]){
      strip(dir*.481,dir*.519,t,t+t*t*.088,'#fffaf4bb');
      strip(dir*1.51,dir*1.58,t,t+t*t*.087,'#fff6f9');
    }
  }
  c.restore();
  glow(c,center,h*.3,Math.min(w,h)*.115,'#ffcc93b0');
}
function project(d){return 14/(14+d);}

function gate(c,id,color,x,y,size){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  c.beginPath();c.moveTo(-45,0);c.lineTo(-45,-62);
  c.arcTo(-45,-92,-15,-92,30);c.lineTo(15,-92);c.arcTo(45,-92,45,-62,30);
  c.lineTo(45,0);c.closePath();
  c.fillStyle=gradient(c,-92,92,'#161331','#36245bcf',color+'14');c.fill();
  c.strokeStyle=color;c.lineWidth=4.5;c.stroke();
  path(c,'M-44 -2 V-23 M44 -2 V-23',null,'#fff',5);
  path(c,'M-13 -9 L0 -16 13 -9',null,color,4);
  // Thin strokes denote curves. Filled surfaces have visible highlights.
  const paint=gradient(c,-82,52,'#fff',color,color,'#6860b7');
  if(id==='sphere'||id==='egg'){
    oval(c,0,-55,id==='egg'?17:23,23,paint);
    oval(c,-7,-65,4,5,'#fff');
  }else if(id==='torus'||id==='ovalTorus'){
    oval(c,0,-55,21,id==='torus'?21:13,null,paint,12);
  }else if(id==='circle'||id==='ellipse'){
    oval(c,0,-55,25,id==='circle'?25:14,null,color,3);
  }else{
    const arc=id==='arc';
    path(c,arc?'M-25 -44 Q0 -93 25 -44':'M-25 -44 L25 -64',null,color,3);
    oval(c,-25,-44,4,4,color);oval(c,25,arc?-44:-64,4,4,color);
  }
  c.restore();
}
function obstacle(c,type,x,y,size,t){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  oval(c,0,0,24,4,'#15123677');
  if(type==='star'){
    c.translate(0,-21+Math.sin(t*4)*2);
    glow(c,0,0,30,'#ffb42dbb');
    path(c,star,'#ffcc35','#fff9ae',2.4);
    oval(c,-2,-3,2,2,'white');
  }else{
    path(c,'M-40 1 L-36 -23 H36 L40 1Z','#e53365','#ffe0de',2);
    for(let n=-1;n<=1;n++){
      c.save();c.translate(n*22,0);path(c,'M-8 -8 L0 -16 8 -8',null,'#fff6d0',4);c.restore();
    }
  }
  c.restore();
}

function drawKart(c,sprite,x,y,size,lift,t,trail,lean,dash,shield,hit){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  oval(c,0,-2,49,6,'#120832aa');
  if(trail){
    for(const dir of [-1,1]){
      const end=(dash?145:75)+Math.sin(t*9)*8;
      c.save();c.scale(dir,1);
      path(c,`M20 -8 L42 -10 66 ${end} 44 ${end}Z`,gradient(c,-8,end,trail+'d8',trail+'00'));
      glow(c,31,2,22,trail+'cc');c.restore();
    }
  }
  c.translate(0,-lift+Math.sin(t*6)*.8);
  c.rotate(lean*.09);
  if(shield) oval(c,0,-48,62,62,'#83f6ff21','#abfbff',1.4);
  c.drawImage(sprite,-50,-98,100,100);
  if(hit)glow(c,0,-23,67,'#ff225c74');
  c.restore();
}

function speedLines(c,w,h,t){
  // Keep streaks away from the three answer signs in the middle.
  c.save();c.translate(w*.5,h*.38);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(let i=0;i<18;i++){
      const x=w*(.32+((t*1.35+i*.31)%1)*.18);
      const y=(i*.057-.42)*h*x/w*2;
      c.beginPath();c.moveTo(x,y);c.lineTo(x*1.25,y*1.25);
      c.strokeStyle=i%2?'#fffcd682':'#93f4ff88';c.lineWidth=1+i%3;c.stroke();
    }
    c.restore();
  }
  c.restore();
}

export async function createFlat(canvas,{racer='ruby',rival='sunny',motion=true}={}){
  const c=canvas.getContext('2d',{alpha:false});
  if(!c) throw new Error('Canvas 2D unavailable');
  const sprites=new Map();
  await Promise.all(RACERS.map(async r=>sprites.set(r.id,kart(r,await portrait(r)))));
  let trail='#58eaff',sky,stamp='',clock=0,disposed=false;
  function render(run,dt=0){
    if(disposed)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(window.devicePixelRatio||1,1.5,1920/width,1440/height);
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    const mobile=width<=height&&height>550;
    const stage=run?.stage??1;
    const key=[w,h,stage,!!run,mobile].join('/');
    if(key!==stamp){
      stamp=key;
      canvas.width=w;canvas.height=h;
      sky=skyline(w,h,stage,!run&&!mobile);
      c.lineCap='round';c.lineJoin='round';
    }
    if(motion) clock+=Math.min(.1,dt);
    const t=motion ? clock : 0;
    const center=w*(!run&&!mobile ? .66 : .5);
    const lane=Math.min(w*.292,h*.345);
    const sprite=sprites.get(racer)||sprites.get('ruby');
    c.drawImage(sky,0,0);
    track(c,w,h,center,lane,run?.distance??t*5);
    if(!run){
      const size=mobile ? Math.min(w*.59,h*.3) : Math.min(w*.34,h*.49);
      const y=h*(mobile ? .44 : .53);
      glow(c,center,y,size*.78,trail+'66');
      for(let i=0;i<12;i++){
        const a=i*TAU/12+t*.19;
        c.save();c.translate(center+Math.cos(a)*size*.67,y+Math.sin(a)*size*.48);
        c.rotate(a);const s=size*(1.15+.35*Math.sin(a*3+t))/390;c.scale(s,s);
        path(c,i%3?glint:star,'#fffbc9');c.restore();
      }
      drawKart(c,sprite,center,y+size*.47,size,0,t,trail,-.52,false,false,false);
      return;
    }

    const floorY=q=>h*(.30+.45*q);
    const heroSize=Math.min(lane*.64,h*.20);
    const ahead=run.nextGate;
    const remaining=run.stageLength*(1-run.progress);
    if(remaining<52){
      const q=project(remaining), block=3*lane*q/18;
      for(let j=0;j<2;j++)for(let i=-9;i<9;i++){
        c.fillStyle=(i+j)%2?'#fdf6ff':'#302046';
        c.fillRect(center+i*block,floorY(q)+j*block*.34,block+.5,block*.34+.5);
      }
    }
    // The next gate is the only set of answers displayed. Draw projected
    // objects back-to-front, but keep the rival faint when it overlaps.
    for(let i=run.items.length-1;i>=0;i--){
      const item=run.items[i], gap=item.distance-run.distance;
      if(item.passed||gap>70)continue;
      const q=project(gap), span=q*lane;
      if(item.type==='gate'){
        if(item!==ahead)continue;
        item.options.forEach((id,n)=>gate(c,id,lanes[n],center+(n-1)*span,floorY(q),span));
      }else obstacle(c,item.type,center+item.lane*span,floorY(q),span,t);
    }
    const x=center+run.x*lane/LANE_WIDTH, lift=heroSize*.31;
    const p=run.rival;
    if(p){
      const gap=p.distance-run.distance;
      if(gap>-4&&gap<75){
        const q=project(gap),rx=center+p.x*lane*q/LANE_WIDTH;
        const overlap=Math.abs(rx-x)<heroSize*.75;
        const alpha=overlap ? Math.min(.58,Math.abs(gap)/8) : .88;
        c.save();c.globalAlpha=alpha;
        drawKart(c,sprites.get(rival)||sprites.get('sunny'),rx,floorY(q),heroSize*q*.75,p.y*lift*q,t,null,0,false,false,false);
        c.restore();
      }
    }
    const lean=motion ? Math.sign(run.lane*LANE_WIDTH-run.x)+Math.sin(t*38)*run.hit : 0;
    drawKart(c,sprite,x,floorY(1),heroSize,run.y*lift,t,trail,lean,run.dash,run.shield,run.hit);
    if(run.dash&&motion) speedLines(c,w,h,t);
  }
  return {
    render,
    setRacer(id,other){racer=id;if(other)rival=other;},
    setMotion(value){motion=value;},
    setTrail(color){trail=color;},
    dispose(){disposed=true;sky=null;sprites.clear();}
  };
}
