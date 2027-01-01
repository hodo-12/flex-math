import * as T from '../three.module.js';

// The atmospheric layers are painted just once per theme/size. Foreground
// islands, portals and lights have real perspective as we approach them.
const WORLDS = [
  {zenith:'#3b2287',sky:'#da5bb3',horizon:'#ffc996',shadow:'#382763',fog:'#c985bd',
    sun:'#ffe28d',cloud:'#ffaad0',edge:'#ff80c4',accent:'#ffc44d',light:'#fff0d4'},
  {zenith:'#12409a',sky:'#19abdc',horizon:'#ffedc4',shadow:'#175882',fog:'#a3dfef',
    sun:'#fffcb2',cloud:'#b7f9ff',edge:'#38f7ef',accent:'#ffd65e',light:'#f3ffff'},
  {zenith:'#070824',sky:'#342184',horizon:'#cf7ccb',shadow:'#271950',fog:'#77439f',
    sun:'#d9d9ff',cloud:'#9d92f3',edge:'#9e8cff',accent:'#ffbb58',light:'#fee5ff'}
];
const TAU=Math.PI*2;
function sequence(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export function canvasMap(w,h,paint){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}
function paintSky(ctx,w,h,stage,title){
  const p=WORLDS[stage-1],rand=sequence(603);
  const horizon=h*(title?.47:.34),land=horizon+h*.12;
  const sky=ctx.createLinearGradient(0,0,0,land);
  for(const [y,color] of [[0,p.zenith],[.39,p.sky],[.73,p.horizon],[.91,p.fog],[1,p.shadow]])sky.addColorStop(y,color);
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const unit=Math.min(w,h),sx=w*(title&&w>h?.77:.62),sy=horizon-unit*.065,r=unit*(title?.155:.109);
  const glow=ctx.createRadialGradient(sx,sy,r*.6,sx,sy,r*3.2);
  glow.addColorStop(0,p.sun+'f0');glow.addColorStop(.4,p.sun+'56');glow.addColorStop(1,p.sun+'00');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,horizon+r*2);
  function sparkle(x,y,s){
    ctx.beginPath();ctx.moveTo(x-s,y);
    for(const d of [-1,1]){ctx.quadraticCurveTo(x,y,x,y+d*s*1.5);ctx.quadraticCurveTo(x,y,x-d*s,y);}
    ctx.fill();
  }
  for(let i=0;i<190;i++){
    const x=rand()*w,y=rand()*horizon;
    ctx.fillStyle=i%12?'#fffbf0a6':'#fff9c8';
    if(i%12)ctx.fillRect(x,y,1.6,1.6);else sparkle(x,y,(.002+rand()*.006)*unit);
  }
  for(let i=0;i<4;i++){
    const x=rand()*w,y=(.04+rand()*.24)*horizon;
    const tail=ctx.createLinearGradient(x,y,x+r,y-r*.36);
    tail.addColorStop(0,'#fff5cfde');tail.addColorStop(1,'#ffffff00');
    ctx.fillStyle=tail;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r,y-r*.36);ctx.lineTo(x,y+2);ctx.fill();
  }
  // Orbital tracks and the striped sun / ringed planet.
  ctx.save();ctx.translate(sx,sy);
  for(let i=0;i<3;i++){
    ctx.strokeStyle=i===0?'#fff4ceab':'#fff4ce50';ctx.lineWidth=i===0?2:1;
    ctx.beginPath();ctx.ellipse(0,0,r*(1.09+i*.22),r*(1.09+i*.22),0,0,TAU);ctx.stroke();
  }
  ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.save();ctx.clip();
  const disc=ctx.createLinearGradient(0,-r,0,r);
  disc.addColorStop(0,'#ffffed');disc.addColorStop(.5,p.sun);disc.addColorStop(1,stage===3?'#9271ed':'#ff9a77');
  ctx.fillStyle=disc;
  if(stage===1){
    ctx.fillRect(-r,-r,r*2,r);
    for(let i=0;i<9;i++)ctx.fillRect(-r,i*r/9,r*2,r*(.105-.007*i));
  }else ctx.fillRect(-r,-r,r*2,2*r);
  ctx.restore();
  if(stage===3){
    ctx.rotate(-.34);
    for(let i=0;i<3;i++){
      ctx.strokeStyle=['#ffe3a6','#dba8ff','#fff7d6'][i];ctx.lineWidth=i===1?r*.08:r*.018;
      ctx.beginPath();ctx.ellipse(0,0,r*(1.88-.12*i),r*(.39-.03*i),0,-.9,Math.PI+.9);ctx.stroke();
    }
  }
  ctx.restore();
  for(let layer=0;layer<3;layer++){
    for(let i=0;i<11;i++){
      const x=rand()*w,y=horizon*(.46+rand()*.61),size=unit*(.06+rand()*.22);
      if(Math.abs(x-sx)<r*.95&&Math.abs(y-sy)<r*.78)continue;
      ctx.fillStyle=layer===0?p.cloud+'42':layer===1?'#ffe4d653':p.cloud+'65';
      ctx.beginPath();ctx.moveTo(x-size,y);
      ctx.bezierCurveTo(x-size*.3,y-size*.012,x-size*.25,y-size*.17,x,y-size*.17);
      ctx.bezierCurveTo(x+size*.24,y-size*.17,x+size*.22,y-size*.07,x+size*.25,y-size*.07);
      ctx.bezierCurveTo(x+size*.49,y-size*.14,x+size*.41,y,x+size,y);ctx.fill();
    }
  }
  // Three depths of hand-built silhouettes, leaving a warm valley at centre.
  for(let layer=0;layer<3;layer++){
    const base=horizon+h*layer*.059;
    let x=0;
    while(x<w){
      const size=unit*(.015+rand()*.055)*(1+layer*.42);
      const height=unit*(.022+rand()*.21)*(.32+Math.abs(x/w-.5)*1.6);
      const top=base-height;
      ctx.fillStyle=[p.shadow+'42',p.shadow+'85',p.shadow][layer];
      if(stage===2){
        ctx.beginPath();ctx.moveTo(x-size,base);ctx.lineTo(x+size*.5,top);
        ctx.lineTo(x+size*1.6,base);ctx.fill();
      }else{
        ctx.fillRect(x,top,size,base-top+1);
        if(stage===3||rand()<.32){
          ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x+size*.5,top-size*(stage===3?1.3:.5));
          ctx.lineTo(x+size,top);ctx.fill();
          ctx.fillStyle=p.sun;ctx.fillRect(x+size*.5,top-size*(stage===3?1.3:.5),2,2);
        }
        ctx.fillStyle=p.light+'9e';
        for(let j=1;j<6;j++)if(rand()<.6)ctx.fillRect(x+size*.16,top+height*j/7,size*.48,1.3);
      }
      x+=size;
    }
    ctx.fillStyle=[p.shadow+'42',p.shadow+'85',p.shadow][layer];ctx.fillRect(0,base,w,h-base);
  }
}

function roadMap(p){
  return canvasMap(1024,1024,(ctx,w,h)=>{
    const floor=ctx.createLinearGradient(0,0,w,0);
    for(const [x,color] of [[0,p.edge],[.045,'#583979'],[.14,'#2b2353'],[.35,'#36305f'],
      [.5,'#433868'],[.65,'#36305f'],[.86,'#2b2353'],[.955,'#583979'],[1,p.edge]])floor.addColorStop(x,color);
    ctx.fillStyle=floor;ctx.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=w/18){ctx.fillStyle='#f4caff12';ctx.fillRect(i,0,1.5,h);}
    for(let y=0;y<h;y+=h/12){ctx.fillStyle='#f9d8ff18';ctx.fillRect(0,y,w,2);}
    for(let i=1;i<3;i++){
      const x=w*i/3;
      ctx.fillStyle='#b990ff55';ctx.fillRect(x-2,0,4,h);
      for(let y=0;y<h;y+=h/4){ctx.fillStyle='#f6e6ffcc';ctx.fillRect(x-4,y+50,8,111);}
    }
    for(let side=0;side<2;side++){
      ctx.save();if(side){ctx.translate(w,0);ctx.scale(-1,1);}
      ctx.fillStyle=p.accent;ctx.fillRect(0,0,11,h);ctx.fillStyle='#fff7c9';ctx.fillRect(2,0,5,h);
      ctx.fillStyle=p.edge;ctx.fillRect(22,0,4,h);
      ctx.fillStyle='#ffe9b6';
      for(let y=0;y<h;y+=h/16){
        ctx.beginPath();ctx.moveTo(34,y);ctx.lineTo(47,y+10);ctx.lineTo(47,y+26);ctx.lineTo(34,y+16);ctx.fill();
      }
      ctx.restore();
    }
  });
}

// Batch repeating geometry by shape and material to keep draw calls O(1).
function instances(parent,geometry,lit,entries){
  const material=lit?new T.MeshLambertMaterial():new T.MeshBasicMaterial();
  const batch=new T.InstancedMesh(geometry,material,entries.length);
  const pose=new T.Object3D(),tint=new T.Color();
  entries.forEach(([x,y,z,w,h,d,color],i)=>{
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix();
    batch.setMatrixAt(i,pose.matrix);batch.setColorAt(i,tint.set(color));
  });
  parent.add(batch);return batch;
}
function district(p,stage){
  const group=new T.Group(),rand=sequence(stage+4);
  const structures=[],lights=[],cones=[],spheres=[],spires=[];
  for(const side of [-1,1])for(let i=0;i<12;i++){
    const x=side*(9+rand()*11),y=-3.7+rand()*4,z=-i*8;
    const body=[p.shadow,'#5f548e','#494276'][i%3],size=1.6+rand()*2;
    if(stage===1){
      const height=1+rand()*5;
      structures.push([x,y+height-8,z,size,16,size,body],
        [x,y+height+.36,z,size*.73,.72,size*.73,body]);
      lights.push([x,y+height+.02,z,size+.08,.15,size+.08,p.edge],
        [x,y+height+.73,z,size*.76,.08,size*.76,p.accent]);
      if(i%3===1)lights.push([x,y+height+1.7,z,.08,2,.08,p.light]);
      for(let j=0;j<9;j++){
        if(rand()>.62)continue;
        lights.push([x,y+height-.55-j*.67,z,size+.025,.12,size+.025,j%3?p.edge:p.accent]);
      }
    }else{
      // Floating islands with inverted faceted hulls and illuminated rims.
      cones.push([x,y-2,z,size,-4,size,body]);
      lights.push([x,y,z,size*1.4,.16,size*1.4,p.accent]);
      if(stage===2){
        for(let j=-1;j<=1;j++){
          const h=1+rand()*1.7;
          cones.push([x+j*size*.46,y+h*.49,z+j*.4,.86,h,.86,j===0?'#39dccf':'#199ea7']);
          spheres.push([x+j*size*.46,y+.22,z-1,.62,.58,.62,'#b7f8c9']);
        }
      }else{
        for(let j=-1;j<=1;j++){
          const height=j===0?4.2:1.9,tx=x+j*size*.58;
          structures.push([tx,y+height/2,z,1.15,height,1.15,body]);
          spires.push([tx,y+height+1.1,z,.93,2.2,.93,p.accent]);
          lights.push([tx,y+height-.2,z,1.2,.15,1.2,p.edge],[tx,y+height+2.42,z,.07,.95,.07,p.light]);
        }
      }
    }
  }
  if(structures.length)instances(group,new T.BoxGeometry(),true,structures);
  instances(group,new T.BoxGeometry(),false,lights);
  if(cones.length)instances(group,new T.ConeGeometry(1,1,7),true,cones).material.side=T.DoubleSide;
  if(spires.length)instances(group,new T.ConeGeometry(1,1,8),true,spires);
  if(spheres.length)instances(group,new T.IcosahedronGeometry(1,1),true,spheres);
  return group;
}

export function makeScenery(scene,renderer){
  const road=new T.Mesh(new T.PlaneGeometry(8.1,144),new T.MeshBasicMaterial());
  road.rotation.x=-Math.PI/2;road.position.z=-50;scene.add(road);
  const rails=new T.Group(),posts=new T.Group();
  const bars=[],lamps=[],poles=[];
  for(const s of [-1,1]){
    bars.push([4.19*s,-.025,-52,.28,.26,144,'#554281'],[4.21*s,.44,-52,.2,.09,144,'#ffd478'],
      [4.21*s,.49,-52,.125,.037,144,'#fff4d1'],[4.21*s,.17,-52,.12,.043,144,'#ee92ff']);
    for(let i=0;i<30;i++){
      const z=10-i*4;
      poles.push([4.21*s,.21,z,.26,.62,.20,'#675a9a']);
      lamps.push([4.21*s,.55,z,.24,.1,.23,'#ffeecd']);
      if(i%3===0){
        poles.push([4.46*s,.65,z,.18,1.61,.17,'#382653']);
        lamps.push([4.46*s,1.62,z,.135,.91,.14,'#adffff']);
      }
    }
  }
  instances(rails,new T.BoxGeometry(),false,bars);
  instances(posts,new T.BoxGeometry(),false,poles);
  instances(posts,new T.BoxGeometry(),false,lamps);
  scene.add(rails,posts);scene.fog=new T.Fog(WORLDS[0].fog,16,90);
  const built=new Map();
  let lastSky='';
  function draw(stage,distance,title){
    const p=WORLDS[stage-1],canvas=renderer.domElement;
    const key=[stage,canvas.width,canvas.height,title].join('/');
    if(key!==lastSky){
      lastSky=key;
      scene.background?.dispose();
      scene.background=canvasMap(canvas.width,canvas.height,(ctx,w,h)=>paintSky(ctx,w,h,stage,title));
      scene.fog.color.set(p.fog);
    }
    if(!built.has(stage)){
      const map=roadMap(p);
      map.wrapT=T.RepeatWrapping;map.repeat.y=12;
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      const block=district(p,stage),copy=block.clone();
      scene.add(block,copy);
      built.set(stage,{map,block,copy});
    }
    for(const [id,b] of built)b.block.visible=b.copy.visible=id===stage;
    const {map,block,copy}=built.get(stage);
    block.position.z=title?-24:distance%96+5;copy.position.z=block.position.z-96;
    road.material.map=map;map.offset.y=(distance/12)%1;
    posts.position.z=distance%12;
  }
  return {draw,dispose(){
    scene.background?.dispose();for(const d of built.values())d.map.dispose();
  }};
}
