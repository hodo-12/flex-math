import * as T from '../three.module.js';
import {createCharacterRig} from '../character-rig.js';
import {makeModel} from './model.js';
import {mesh,paint,basic,buildRing} from './ring.js';

const tau=Math.PI*2;
function coronet(parent){
  const g=new T.Group();parent.add(g);
  const gold=paint('#ffbe12'),light=basic('#ffed92');
  mesh(g,new T.TorusGeometry(.235,.04,8,24),gold).rotation.x=Math.PI/2;
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=.21*Math.cos(a),z=.21*Math.sin(a);
    mesh(g,new T.ConeGeometry(.118,.22,5),gold,x,.08,z);
    mesh(g,new T.SphereGeometry(.03,8,6),light,x,.2,z);
  }
  g.position.set(.04,.5,0);g.rotation.z=-.12;return g;
}

export function createShow(canvas,photos){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,50);
  scene.background=new T.Color('#191334');
  scene.add(new T.HemisphereLight(0xffeddc,0xbca8ff,1.72));
  const main=new T.DirectionalLight(0xfff2dc,2.12);main.position.set(2,5,5);scene.add(main);
  const rim=new T.DirectionalLight(0xa9c9ff,2);rim.position.set(-1,3,-4);scene.add(rim);
  const ring=buildRing(scene);
  const players=photos.map((photo,i)=>{
    const rig=createCharacterRig(T,scene);
    const map=new T.CanvasTexture(photo);map.colorSpace=T.SRGBColorSpace;
    rig.setCharacter(i?'cat':'hood',map);
    rig.face.scale.set(.87*photo.width/photo.height,.87,1);
    const color=i?'#ffd34d':'#ff4062';
    for(const arm of rig.arms){
      mesh(arm.elbow,new T.CapsuleGeometry(.112,.06,4,10),paint(color),0,-.38,.005);
      mesh(arm.elbow,new T.CylinderGeometry(.12,.12,.086,12),paint('#32224c'),0,-.29,0);
    }
    const crown=coronet(rig.head);
    const shadow=mesh(scene,new T.CircleGeometry(.61,32),new T.MeshBasicMaterial({color:0x160f31,transparent:true,opacity:.47,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;shadow.position.y=.01;
    const pad=mesh(scene,new T.TorusGeometry(.72,.018,6,42),basic(color));
    pad.rotation.x=Math.PI/2;pad.position.y=.017;
    const aura=new T.Sprite(new T.SpriteMaterial({map:ring.glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color}));
    scene.add(aura);
    return {rig,crown,pad,aura,shadow};
  });
  const confetti=new T.InstancedMesh(new T.PlaneGeometry(.043,.094),new T.MeshBasicMaterial({side:T.DoubleSide}),108);
  const temp=new T.Object3D();
  for(let i=0;i<confetti.count;i++)confetti.setColorAt(i,new T.Color(['#ff4894','#ffe977','#80f9fa','#cb91ff','#fffcf0'][i%5]));
  confetti.frustumCulled=false;scene.add(confetti);
  let target,held=[],orbit=0;
  function reset(board,picks){
    if(target?.id!==board.target){
      target?.dispose();
      target=makeModel(scene,board.target,'#76fff6');target.id=board.target;
    }
    players.forEach(({rig},i)=>{
      if(held[i]?.id!==picks[i]||!held[i]){
        held[i]?.dispose();
        held[i]=makeModel(scene,picks[i],i?'#ffe259':'#ff98b5');held[i].id=picks[i];
      }
      rig.reset();
    });
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  const observe=new ResizeObserver(resize);observe.observe(canvas);resize();
  function draw(frame,right,dt,t,motion,final){
    const {guard,raise,gap,morph,cheer}=frame;
    const angle=orbit+(motion?.058*Math.sin(t*.63)+.115*guard:0);
    const radius=Math.max(7.6,8.25/camera.aspect)-(motion?.7*guard:0)+.61*cheer;
    camera.position.set(Math.sin(angle)*radius,3.25-.65*guard*(motion?1:0),Math.cos(angle)*radius);
    camera.lookAt(0,1.48+.18*cheer,0);
    ring.animate(motion?t:0);
    target.group.position.set(0,2.19+(motion?.055*Math.sin(2*t):0),.25);
    target.group.quaternion.copy(camera.quaternion);
    target.group.scale.setScalar(1.3+.12*raise);
    players.forEach(({rig,pad,shadow,crown,aura},i)=>{
      const dir=i?-1:1,winning=right[i]&&cheer>.45;
      const yaw=dir*(.58+.34*guard-.42*cheer);
      rig.root.position.x=-dir*gap;rig.root.position.z=.22;
      rig.root.rotation.y=yaw;
      rig.tick({dt,time:motion?t:0,moving:motion&&frame.moving,targetAngle:yaw,cameraPosition:camera.position,celebrating:motion&&winning});
      if(!winning||!motion){
        rig.arms.forEach((arm,j)=>{
          const forward=j===i?raise:guard*.3;
          arm.shoulder.rotation.set(-.41-.79*forward,0,arm.side*(winning?2.23:.19+.15*guard));
          arm.elbow.rotation.x=winning?-.4:-1.53+.57*forward;
        });
      }
      rig.root.updateMatrixWorld(true);
      const hand=held[i];
      // Keep the model just above the inside glove. Pull into the central
      // comparison plane during the reveal without passing through the rival.
      rig.arms[1-i].elbow.localToWorld(hand.group.position.set(0,-.42,.04));
      hand.group.position.lerp(new T.Vector3(-dir*.61,1.37,.95),raise);
      hand.group.quaternion.copy(camera.quaternion);
      hand.group.scale.setScalar(.85+.32*raise);
      hand.update(right[i]?morph:0);
      shadow.position.x=pad.position.x=rig.root.position.x;
      shadow.position.z=pad.position.z=rig.root.position.z;
      shadow.scale.setScalar(1-.42*rig.root.position.y);
      pad.scale.setScalar(winning?1.19:1);
      crown.visible=!!winning;crown.scale.setScalar(final?1.26:1);
      aura.position.copy(hand.group.position);aura.position.z-=.17;
      aura.scale.setScalar(1.12+raise*.84);
      aura.material.opacity=hand.id ? .32+(right[i]?morph*.54:0) : 0;
    });
    confetti.visible=!!(motion&&cheer&&right.some(Boolean));
    if(confetti.visible){
      for(let i=0;i<confetti.count;i++){
        const x=Math.sin(i*35.74)*3.47+.18*Math.sin(3*t+i);
        const y=4.3-((i*1.316+t*(1.24+i%4*.19))%4.4);
        temp.position.set(x,y,-.52+Math.cos(i*36.192)*1.34);
        temp.rotation.set(i+t*4,i+t*3,i+t*2);
        temp.scale.setScalar(cheer);temp.updateMatrix();
        confetti.setMatrixAt(i,temp.matrix);
      }
      confetti.instanceMatrix.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  return {reset,draw,rotate(){orbit=orbit===0?.29:orbit>0?-.29:0;},dispose(){
    observe.disconnect();
    const assets=new Set();
    scene.traverse(o=>{
      if(o.geometry)assets.add(o.geometry);
      if(o.isInstancedMesh)assets.add(o);
      if(o.material)for(const m of [o.material].flat()){assets.add(m);if(m.map)assets.add(m.map);}
    });
    assets.forEach(a=>a.dispose());renderer.dispose();
  }};
}

