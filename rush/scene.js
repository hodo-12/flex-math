import * as T from '../three.module.js';
import {createDriver} from '../kart/driver.js';
import {createVehicle} from '../kart/vehicles.js';
import {RACERS} from '../kart/racers.js';
import {createPortraitCanvas} from '../kart/portrait.js';
import {LANE_WIDTH} from './engine.js';
import {canvasMap,makeScenery} from './scenery.js';

const LANES=['#6cf3ff','#ffcd5c','#ff84ca'];
const clamp=T.MathUtils.clamp, TAU=Math.PI*2;
const flat=(color,params)=>new T.MeshBasicMaterial({color,...params});
const satin=(color,params)=>new T.MeshStandardMaterial({color,roughness:.38,metalness:.18,...params});
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const object=new T.Mesh(geometry,material);
  object.position.set(x,y,z);parent.add(object);return object;
}
const box=(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
const plane=(p,m,x,y,z,w,h)=>mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);
function group(parent){const g=new T.Group();parent.add(g);return g;}

function corona(parent,map,color,size,x,y,z,opacity=1){
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending
  }));
  sprite.scale.set(size,size,1);sprite.position.set(x,y,z);parent.add(sprite);return sprite;
}

function portrait(racer){
  const image=new Image();
  // The green portrait has a kart-local path and a hand-traced display mask.
  image.src=new URL(racer.face,new URL('../kart/',import.meta.url)).href;
  return image.decode().then(()=>{
    const map=racer.faceWindow
      ? new T.CanvasTexture(createPortraitCanvas(image,racer.faceWindow))
      : new T.Texture(image);
    map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;return map;
  });
}

function makePilot(parent,config,photo,glow,trailMap){
  const root=group(parent),vehicle=createVehicle(T,config);
  const driver=createDriver(T,vehicle.seatRoot,config,photo);
  root.add(vehicle.root);
  // A separate grounded shadow follows a jumping kart.
  const shadow=vehicle.root.children.find(o=>o.geometry?.type==='CircleGeometry');
  root.add(shadow);shadow.material.color.set('#0c082a');shadow.material.opacity=.6;
  const fx=group(vehicle.root),paint=flat('#58eaff',{
    map:trailMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  });
  const exhaust=[];
  for(const side of [-1,1]){
    const track=plane(fx,paint,side*.42,.19,0,.62,1);
    track.rotation.x=-Math.PI/2;
    const nozzle=mesh(fx,new T.TorusGeometry(.125,.035,6,16),satin('#fbe2a8'),side*.42,.29,-.68);
    const hot=mesh(nozzle,new T.CircleGeometry(.112,16),flat('#efffff',{side:T.DoubleSide}));
    hot.position.z=-.01;
    const flare=corona(nozzle,glow,'#58eaff',1.1,0,0,-.075);
    exhaust.push({track,flare});
  }
  // The floating coronet sits above the head, independently of its bitmap.
  const crown=group(driver.rig.head),gold=satin('#ffbe21'),rim=flat('#fff2a0');
  const band=mesh(crown,new T.TorusGeometry(.22,.037,8,32),gold);
  band.rotation.x=Math.PI/2;
  for(let i=0;i<5;i++){
    const x=Math.cos(i*TAU/5)*.21,z=Math.sin(i*TAU/5)*.21;
    mesh(crown,new T.ConeGeometry(.097,.185,5),gold,x,.078,z);
    mesh(crown,new T.SphereGeometry(.034,8,6),rim,x,.177,z);
  }
  crown.rotation.z=-.18;
  const state={index:0,rank:1,bump:0,speed:0,boost:0,distance:0,lean:0};
  function setTrail(color){
    paint.color.set(color);for(const {flare} of exhaust)flare.material.color.set(color);
  }
  function draw(p,time,motion,title,winner,done,isRival){
    const turn=clamp((p.lane*LANE_WIDTH-p.x)*.68,-1,1);
    const dash=p.dash>0&&motion;
    const wobble=motion?p.hit*1.8:0;
    state.bump=wobble;state.speed=Math.min(1,p.speed);state.boost=p.dash;
    state.distance=p.distance;state.lean=motion?turn:0;state.finished=done;
    vehicle.root.position.y=p.y+(motion&&title?.035+.025*Math.sin(time*2):0);
    vehicle.root.rotation.set(
      !motion||!p.jumpTime?0:Math.sin((p.jumpTime/.86-.5)*Math.PI)*-.21,
      title?-.73+(motion?.1*Math.sin(time*.73):0):Math.PI-(motion?turn*.27:0),
      motion?turn*.06:0
    );
    shadow.material.opacity=.55-p.y*.22;
    crown.position.set(.06,.57+(motion?.027*Math.sin(time*2.2):0),0);
    crown.visible=!isRival;
    paint.opacity=dash?1:title?.91:.6;
    for(const {track,flare} of exhaust){
      const length=(dash?4.1:title?3.15:1.65)*(motion?.96+.04*Math.sin(time*32):1);
      track.position.z=-.62-length/2;track.scale.y=length;
      flare.material.opacity=dash?1:.7;
    }
    vehicle.animate(state,time,motion);
    driver.pose(state,{time,motion,finished:done,winner});
    // Bring the wrists toward the steering wheel in the garage.
    if(title)for(const arm of driver.rig.arms){
      arm.shoulder.rotation.set(-.53,0,-arm.side*.035);
      arm.elbow.rotation.x=-.88;
    }
  }
  return {root,draw,setTrail};
}

function makeGate(scene,glow){
  const gate=group(scene);
  const dark=flat('#14193f'),light=flat('#fffbdb');
  const panels=LANES.map((color,i)=>{
    const x=LANE_WIDTH*(i-1),panel=group(gate),neon=flat(color);
    panel.position.x=x;
    const shade=flat(color,{transparent:true,opacity:.14,depthWrite:false,blending:T.AdditiveBlending});
    for(const side of [-1,1]){
      const edge=side*1.25;
      box(panel,dark,edge,2.25,0,.13,4.5,.18);
      box(panel,neon,edge,2.25,.105,.075,4.50,.045);
      box(panel,shade,edge,2.25,.12,.28,4.5,.02);
      const slant=box(panel,neon,edge-side*.17,4.6,0,.13,.63,.13);
      slant.rotation.z=side*.78;
    }
    plane(panel,shade,0,2.18,0,2.39,4.36);
    box(panel,dark,0,3.63,0,2.42,2.1,.14);
    box(panel,neon,0,4.8,0,1.85,.15,.16);
    box(panel,neon,0,2.54,0,2.48,.095,.15);
    box(panel,neon,0,.015,0,2.5,.025,.4);
    const glowSpot=corona(panel,glow,color,3.15,0,3.58,.09,.44);
    return {glowSpot,neon};
  });
  // Each gate has three distinct options. Full surfaces are solid and shaded,
  // while the only thickness on a curve is a high-contrast display stroke.
  const material=satin('#ffe086',{emissive:'#733616'}),wire=flat('#fff8da');
  const shapes={
    torus:mesh(gate,new T.TorusGeometry(.59,.224,12,42),material),
    ovalTorus:mesh(gate,new T.TorusGeometry(.55,.19,12,42),material),
    sphere:mesh(gate,new T.SphereGeometry(.76,24,16),material),
    egg:mesh(gate,new T.SphereGeometry(.76,24,16),material),
    circle:mesh(gate,new T.TorusGeometry(.73,.046,6,48),wire),
    ellipse:mesh(gate,new T.TorusGeometry(.73,.046,6,48),wire)
  };
  shapes.ovalTorus.scale.set(1.31,.72,1);
  shapes.egg.scale.set(.76,1.15,1);
  shapes.ellipse.scale.set(1.3,.70,1);
  for(const id of ['segment','arc']){
    const a=new T.Vector3(-.82,id==='arc'?-.35:0,0),b=new T.Vector3(.82,a.y,0);
    const path=id==='segment'?new T.LineCurve3(a,b):
      new T.QuadraticBezierCurve3(a,new T.Vector3(0,1.35,0),b);
    const line=mesh(gate,new T.TubeGeometry(path,20,.052,8,false),wire);
    for(const point of [a,b])mesh(line,new T.SphereGeometry(.115,10,8),light).position.copy(point);
    shapes[id]=line;
  }
  return (item,distance,lane,time)=>{
    gate.visible=Boolean(item)&&item.distance-distance<66;
    if(!gate.visible)return;
    gate.position.z=distance-item.distance;
    for(const m of Object.values(shapes))m.visible=false;
    item.options.forEach((id,i)=>{
      const m=shapes[id];m.visible=true;
      m.position.set((i-1)*LANE_WIDTH,3.59,.28);
      m.rotation.x=id.includes('orus')?.25+.1*Math.sin(time*2):0;
      panels[i].glowSpot.material.opacity=i-1===lane?.86:.31;
    });
  };
}

function makePickups(scene,glow){
  const shape=new T.Shape();
  for(let i=0;i<10;i++){
    const r=i%2?.21:.40,a=i*TAU/10;
    const x=Math.sin(a)*r,y=Math.cos(a)*r;
    if(!i)shape.moveTo(x,y);else shape.lineTo(x,y);
  }
  shape.closePath();
  const gold=satin('#ffbc20',{emissive:'#7b3500'});
  const starGeometry=new T.ExtrudeGeometry(shape,{depth:.12,bevelThickness:.04,bevelSize:.04,bevelSegments:2});
  starGeometry.center();
  const coreGeometry=new T.ShapeGeometry(shape),core=flat('#fff6ac',{side:T.DoubleSide});
  const stars=Array.from({length:8},()=>{
    const pivot=group(scene),star=mesh(pivot,starGeometry,gold);
    for(const side of [-1,1])mesh(star,coreGeometry,core,0,0,side*.108).scale.setScalar(.82);
    corona(pivot,glow,'#ffac27',2.15,0,0,0,.85);
    return {pivot,star};
  });
  const hurdle=group(scene),red=flat('#ff474b'),dark=flat('#601438'),white=flat('#fff2c3');
  box(hurdle,dark,0,.30,0,2.19,.60,.42);
  box(hurdle,red,0,.55,0,2.2,.11,.46);
  for(let i=-4;i<=4;i++){
    const stripe=box(hurdle,i%2?white:red,i*.235,.27,.22,.177,.415,.028);
    stripe.rotation.z=-.42;
  }
  for(const side of [-1,1]){
    box(hurdle,red,side*1.04,.35,.21,.1,.74,.08);
    corona(hurdle,glow,'#ff5a37',1.4,side*1.04,.67,.32);
    const arrow=box(hurdle,white,side*.19,.91,0,.51,.105,.06);arrow.rotation.z=-side*.54;
  }
  return (run,time)=>{
    for(const {pivot} of stars)pivot.visible=false;
    hurdle.visible=false;
    let n=0;
    if(!run)return;
    for(const item of run.items){
      const z=run.distance-item.distance;
      if(z < -58)break;
      if(item.passed)continue;
      const x=LANE_WIDTH*item.lane;
      if(item.type==='star'){
        const {pivot,star}=stars[n++];
        pivot.visible=true;pivot.position.set(x,.87+.085*Math.sin(time*4+item.id),z);
        star.rotation.y=Math.sin(time*2+item.id)*.76;
        star.rotation.z=Math.sin(time*3+item.id)*.12;
      }else if(item.type==='hurdle'){
        hurdle.visible=true;hurdle.position.set(x,0,z);
      }
    }
  };
}

function makeEffects(scene){
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),flat('#ffffff'),90);
  sparks.frustumCulled=false;scene.add(sparks);
  const temp=new T.Object3D(),color=new T.Color();
  const units=[],palette=['#6fffee','#fff5b1','#ff7dac','#af97ff'];
  let lastStars=0,lastCorrect=0,lastHit=0,lastPhase='';
  function burst(x,y,n,tints){
    for(let i=0;i<n;i++){
      const a=i*2.399963;
      const size=n>20?1.4:.72;
      units.push({x,y,z:0,tint:tints[i%tints.length],age:0,size,
        vx:Math.sin(a)*size*4.5,vy:(i%7+2)*size*.84,vz:Math.cos(a)*size*1.5});
    }
  }
  return (run,dt,motion)=>{
    if(!run||!motion){units.length=0;sparks.visible=false;lastPhase='';return;}
    if(lastPhase){
      if(run.stars>lastStars)burst(run.x,run.y+.45,12,['#ffbf2a','#fff5b1']);
      if(run.correct>lastCorrect)burst(run.x,run.y+.82,38,palette);
      if(run.hit>lastHit)burst(run.x,run.y+.82,14,['#ff3345','#ff9880']);
      if(run.phase!==lastPhase&&run.won)burst(run.x,1,76,palette);
    }
    lastPhase=run.phase;lastStars=run.stars;lastCorrect=run.correct;lastHit=run.hit;
    let n=0;
    while(units.length>90)units.shift();
    for(let i=units.length-1;i>=0;i--){
      const a=units[i];a.age+=dt;
      const t=a.age,life=1-t/a.size;
      if(life<=0){units.splice(i,1);continue;}
      temp.position.set(a.x+t*a.vx,a.y+t*(a.vy-t*8),a.z+t*a.vz);
      temp.rotation.set(t*3,i,t*7+i);temp.scale.set(.048,.135,.048).multiplyScalar(life*a.size);
      temp.updateMatrix();sparks.setMatrixAt(n,temp.matrix);sparks.setColorAt(n++,color.set(a.tint));
    }
    sparks.count=n;sparks.visible=n>0;
    if(n){sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true;}
  };
}

function makeFinish(scene){
  const arch=group(scene);
  const checker=canvasMap(320,48,(ctx,w,h)=>{
    for(let i=0;i<20;i++)for(let j=0;j<3;j++){
      ctx.fillStyle=(i+j)%2?'#231848':'#fff8ef';ctx.fillRect(16*i,16*j,16,16);
    }
  });
  const banner=flat('#ffffff',{map:checker});
  plane(arch,banner,0,4.1,0,8.2,1.23);
  plane(arch,banner,0,.016,0,8.2,1.23).rotation.x=-Math.PI/2;
  const pole=flat('#ffc44e');
  for(const side of [-1,1])box(arch,pole,side*4.1,2.4,0,.16,4.8,.16);
  return run=>{
    const distance=run?run.stageLength*run.section-run.distance:100;
    arch.position.z=-distance;
    arch.visible=distance<41&&distance>0;
  };
}

function makePlatform(scene,glow){
  const platform=group(scene);
  const base=mesh(platform,new T.CylinderGeometry(1.8,2,.18,64),satin('#464590'),0,.075,0);
  base.scale.z=.92;
  for(const [r,color,width] of [[1.81,'#fff5ac',.024],[1.96,'#ff86ff',.026],[1.36,'#6cf3ff',.016]]){
    const ring=mesh(platform,new T.TorusGeometry(r,width,6,64),flat(color),0,.18,0);
    ring.rotation.x=-Math.PI/2;ring.scale.y=.92;
  }
  const gem=flat('#ffe78c');
  for(let i=0;i<28;i++){
    const a=i*TAU/28;
    mesh(platform,new T.OctahedronGeometry(i%7?.032:.079),gem,
      Math.cos(a)*1.59,.19,Math.sin(a)*1.45);
  }
  corona(platform,glow,'#ff86bb',5,0,1,-1,.75);
  return platform;
}

export async function createScene(canvas,{racer='ruby',rival='sunny',motion=true}={}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.09,130);
  scene.add(new T.HemisphereLight('#fff4fe','#ada7ec',1.65));
  const sun=new T.DirectionalLight('#ffe8da',2);
  sun.position.set(4,7,6);scene.add(sun);
  const edge=new T.DirectionalLight('#c2faff',2.8);
  edge.position.set(-4,5,-5);scene.add(edge);
  const glow=canvasMap(128,128,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [p,c] of [[0,'#ffffff'],[.25,'#ffffff80'],[.65,'#ffffff1f'],[1,'#ffffff00']])g.addColorStop(p,c);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  const trailMap=canvasMap(64,256,(ctx,w,h)=>{
    for(let j=0;j<h;j++){
      const g=ctx.createLinearGradient(0,0,w,0);
      g.addColorStop(0,'#ffffff00');g.addColorStop(.5,'#ffffff');g.addColorStop(1,'#ffffff00');
      ctx.globalAlpha=(1-j/h)**1.2;ctx.fillStyle=g;ctx.fillRect(0,j,w,1);
    }
  });
  const scenery=makeScenery(scene,renderer),pilots=new Map();
  let disposed=false,observer,hero,ghost,trail='#58eaff',title=false;
  function dispose(){
    if(disposed)return;
    disposed=true;observer?.disconnect();scenery.dispose();
    const geometries=new Set(),materials=new Set(),textures=new Set([glow,trailMap]);
    scene.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)geometries.add(o.geometry);
      if(o.material)for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        materials.add(mat);if(mat.map)textures.add(mat.map);
      }
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    textures.forEach(t=>t.dispose());renderer.dispose();
  }
  function setRacer(id,rivalId='sunny'){
    hero=pilots.get(id)||pilots.get('ruby');
    ghost=pilots.get(rivalId);
    if(!ghost||hero===ghost)ghost=Array.from(pilots.values()).find(p=>p!==hero);
    for(const pilot of pilots.values())pilot.root.visible=false;
    hero.setTrail(trail);ghost.setTrail('#ff79bc');
  }
  try{
    const photos=await Promise.all(RACERS.map(portrait));
    RACERS.forEach((config,i)=>{
      pilots.set(config.id,makePilot(scene,config,photos[i],glow,trailMap));
    });
    setRacer(racer,rival);
  }catch(error){dispose();throw error;}
  const gate=makeGate(scene,glow),pickups=makePickups(scene,glow),finish=makeFinish(scene);
  const effects=makeEffects(scene),podium=makePlatform(scene,glow);
  function resize(){
    const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
    camera.aspect=width/height;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(1800000/(width*height))));
    renderer.setSize(width,height,false);
  }
  observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  let time=0,eyeX=0,boost=0;
  const idle={x:0,lane:0,y:0,speed:0,distance:0,jumpTime:0,hit:0,dash:0};
  function render(state,dtSeconds=0){
    if(disposed)return;
    const run=title?null:state;
    const dt=clamp(dtSeconds,0,.1);
    if(motion)time+=dt;
    const ratio=camera.aspect;
    const done=run?.phase==='finished'||run?.phase==='failed';
    hero.root.visible=true;ghost.root.visible=false;podium.visible=!run;
    if(!run){
      eyeX=boost=0;
      const landscape=ratio>1||canvas.clientHeight<=550;
      camera.fov=landscape?44:56;
      camera.position.set(0,2.1,landscape?5.88:Math.max(7.25,3.12/ratio));
      camera.rotation.set(landscape?-.157:-.185,0,0);
      const x=landscape?ratio*1.03:0;
      podium.position.set(x,0,0);
      hero.root.position.set(x,.19,0);
      hero.root.scale.setScalar(1.06);
      hero.draw(idle,time,motion,true,false,false,false);
    }else{
      const narrow=clamp((1.21-ratio)/.7,0,1);
      const easing=1-Math.exp(-dt*9);
      const tracking=run.x*(.44+narrow*.31);
      eyeX=motion?eyeX+(tracking-eyeX)*easing:tracking;
      boost+=((motion&&run.dash>0?1:0)-boost)*easing;
      camera.fov=51+narrow*12+boost*6;
      const eyeZ=Math.max(7.35,2.76/(Math.tan(camera.fov*Math.PI/360)*ratio));
      const shake=motion?Math.sin(time*52)*run.hit*.13:0;
      camera.position.set(eyeX+shake,eyeZ*(.49+narrow*.075)+run.y*.12,eyeZ);
      camera.rotation.set(-.19,0,0);
      hero.root.position.set(run.x,.025,0);
      hero.root.scale.setScalar(.94);
      hero.draw(run,time,motion,false,run.won,done,false);
      if(run.rival&&!done){
        const other=run.rival,z=run.distance-other.distance,dx=other.x-run.x;
        // Offset a close ghost slightly within its own lane so the two photos
        // never cover one another. Neither car affects collision detection.
        const close=clamp(1-Math.abs(z)/7,0,1)*clamp(1-Math.abs(dx)/2,0,1);
        ghost.root.visible=z<2.1&&z>-50;
        if(ghost.root.visible){
          const side=other.lane===1?-1:1;
          ghost.root.position.set(other.x+side*1.12*close,other.y*.03+.03,z);
          ghost.root.scale.setScalar(.69);
          ghost.draw(other,time,motion,false,false,false,true);
        }
      }
    }
    camera.updateProjectionMatrix();
    scenery.draw(run?.stage??1,run?.distance??0,!run);
    gate(run?.nextGate,run?.distance??0,run?.lane??0,time);
    pickups(run,time);finish(run);effects(run,dt,motion);
    renderer.render(scene,camera);
  }
  return {render,dispose,setRacer,
    setTitle(on){title=Boolean(on);},setMotion(on){motion=Boolean(on);},
    setTrail(color){trail=color;hero.setTrail(color);}
  };
}
