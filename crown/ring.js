import * as T from '../three.module.js';

const tau=2*Math.PI;
export const basic=color=>new T.MeshBasicMaterial({color});
export const paint=color=>new T.MeshStandardMaterial({color,metalness:.26,roughness:.49});
export function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
export function texture(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}
function stands(c,w,h){
  const gradient=c.createLinearGradient(0,0,0,h);
  for(const [t,col] of [[0,'#07091c'],[.5,'#1e1451'],[.7,'#251657'],[1,'#080722']])gradient.addColorStop(t,col);
  c.fillStyle=gradient;c.fillRect(0,0,w,h);
  let seed=12;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  for(const top of [200,480]){
    for(let row=0;row<8;row++){
      const y=top+row*24;
      c.fillStyle='#0c0a2e';c.fillRect(0,y+13,w,4);
      for(let x=0;x<w;x+=22){
        const px=x+random()*6,py=y+random()*7;
        c.fillStyle=['#4a4182','#302962','#2b235b','#3d3376'][Math.floor(random()*4)];
        c.beginPath();c.arc(px,py,6,0,tau);c.fill();
        c.fillRect(px-8,py+6,16,9);
        if(random()<.45){
          c.save();c.translate(px+7,py+4);c.rotate(random()-.5);
          c.fillStyle=c.shadowColor=random()<.45?'#ffe991':random()<.5?'#ff69ac':'#79e8ff';
          c.shadowBlur=9;c.fillRect(0,-12,3,14);c.restore();
        }
      }
    }
    c.fillStyle='#141030';c.fillRect(0,top+208,w,60);
    const led=c.createLinearGradient(0,0,w,0);
    led.addColorStop(0,'#ff3976');led.addColorStop(.45,'#fe52a0');led.addColorStop(.55,'#9962ff');led.addColorStop(1,'#ffab43');
    c.strokeStyle=c.fillStyle=led;c.fillRect(0,top+208,w,4);c.fillRect(0,top+263,w,4);
    c.font='italic 900 28px Arial';c.textAlign='center';
    for(let x=128;x<w;x+=256)c.fillText('✦  FLEX MATH  ✦',x,top+246);
  }
  for(let i=0;i<8;i++){
    const x=128+i*256;
    c.fillStyle='#110f29';c.fillRect(x-68,135,136,43);
    for(let j=-3;j<=3;j++){
      c.fillStyle=c.shadowColor=i<4?'#ffc8df':'#fff3af';
      c.shadowBlur=24;c.fillRect(x+j*17-6,143,12,24);c.shadowBlur=0;
    }
  }
}
function mat(c,w){
  c.translate(w/2,w/2);
  const g=c.createRadialGradient(0,0,0,0,0,w*.51);
  g.addColorStop(0,'#654b9c');g.addColorStop(.5,'#463678');g.addColorStop(1,'#201e50');
  c.fillStyle=g;c.fillRect(-512,-512,1024,1024);
  c.lineWidth=1.5;c.strokeStyle='#c9bcff22';
  for(let i=-500;i<=500;i+=40){
    c.beginPath();c.moveTo(i,-512);c.lineTo(i,512);c.moveTo(-512,i);c.lineTo(512,i);c.stroke();
  }
  for(const r of [200,214,426,440]){
    c.lineWidth=r===214?6:2;
    c.strokeStyle=r>400?'#ad99ff':'#fff1a0';
    c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  }
  for(let i=0;i<120;i++){
    c.rotate(tau/120);c.fillStyle=i%5?'#ffffff77':'#fff6b3';c.fillRect(-1,397,3,i%5?8:17);
  }
  c.textAlign='center';c.fillStyle='#fff1b9';c.font='italic 1000 110px Arial';c.fillText('FLEX',0,17);
  c.font='900 37px Arial';c.fillText('★   MATH   ★',0,75);
  for(let i=0;i<8;i++){
    c.rotate(tau/8);c.fillStyle='#ffffff26';c.fillRect(-2,233,4,114);
  }
}
export function buildRing(scene){
  const standsMap=texture(2048,800,stands);
  // The venue lettering is seen from the inside of a half cylinder.
  standsMap.repeat.x=-1;standsMap.offset.x=1;
  mesh(scene,new T.CylinderGeometry(9.5,9.5,10.4,96,1,true,Math.PI/2,Math.PI),
    new T.MeshBasicMaterial({map:standsMap,color:0xbab3d4,side:T.BackSide}),0,2.55,0);
  const glow=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffffff');g.addColorStop(.21,'#ffffff80');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const beams=[];
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(1.85+i*1.68),z=-7.3+i*.9;
      const color=side<0?0xff548f:0xffc55e;
      const bulb=new T.Sprite(new T.SpriteMaterial({map:glow,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
      bulb.position.set(x,4.05,z);bulb.scale.setScalar(2.84);scene.add(bulb);
      const light=mesh(scene,new T.CylinderGeometry(.055,1.05,6,28,1,true),
        new T.MeshBasicMaterial({color,opacity:.095,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),x,4.05,z);
      light.geometry.translate(0,-3,0);light.rotation.x=-.58;
      beams.push({light,side,i});
    }
  }
  const cyan=basic('#69edff'),rose=basic('#ff448c'),gold=basic('#ffd256'),purple=paint('#393074');
  for(const [y,r,m] of [[-.29,4.03,purple],[-.19,4.04,cyan],[-.125,4.05,purple],[-.055,4.06,gold]]){
    mesh(scene,new T.CylinderGeometry(r,r,y===-.29?.18:.064,8,1,false,Math.PI/8),m,0,y,0);
  }
  const floor=mesh(scene,new T.CircleGeometry(4.05,8,Math.PI/8),new T.MeshBasicMaterial({map:texture(1024,1024,mat)}));
  floor.rotation.x=-Math.PI/2;
  const point=i=>new T.Vector3(Math.cos((i+.5)*Math.PI/4)*3.86,0,Math.sin((i+.5)*Math.PI/4)*3.86);
  for(let i=0;i<8;i++){
    const p=point(i),q=point(i+1),m=p.x<0?rose:gold;
    if(p.z<2){
      mesh(scene,new T.CylinderGeometry(.105,.123,1.62,10),purple,p.x,.81,p.z);
      for(const y of [.17,1.49,1.63])mesh(scene,new T.CylinderGeometry(.125,.125,.07,10),m,p.x,y,p.z);
    }
    if(p.z>2||q.z>2)continue;
    for(const y of [.33,.79,1.26]){
      const line=new T.LineCurve3(p.clone().setY(y),q.clone().setY(y));
      mesh(scene,new T.TubeGeometry(line,2,.021,7,false),y===.79?cyan:m);
    }
  }
  return {glow,animate(t){
    for(const {light,side,i} of beams)light.rotation.z=-side*(.25+i*.09+Math.sin(t*.9+i)*.21);
  }};
}

