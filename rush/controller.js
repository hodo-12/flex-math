import {RACERS,portraitHTML} from '../kart/racers.js';
import {Run} from './engine.js';
import {Profile,daily,DAILY_BONUS} from './profile.js';
import {Tape} from './replay.js';
import {modes,tracks,icon,instructions,shortName} from './design.js';
import {headline,results,records,shareText,upgrades} from './panels.js';
import {createHUD,points} from './hud.js';
import {makeSound} from './sound.js';

const $=id=>document.getElementById(id);
const storageKey='flex-math.rush.preferences';
const profile=new Profile(),sound=makeSound(),hud=createHUD();
let pref;
try { pref=JSON.parse(localStorage.getItem(storageKey)); } catch {}
let mode=Object.hasOwn(modes,pref?.mode)?pref.mode:'cup';
let racer=RACERS.find(x=>x.id===pref?.racer)||RACERS[0];
let motion=pref?.motion??!matchMedia('(prefers-reduced-motion: reduce)').matches;
let light=pref?.light===true, audio=false, ready=false;
let run,scene,tape,player,startDate,award,view='menu',panel='',beforePause;
let last=performance.now(),countdown=0,freeze=false,rate=1,finishDelay=0;
const sheet=$('sheet');

function save(){
  try{localStorage.setItem(storageKey,JSON.stringify({mode,racer:racer.id,motion,light}));}catch{}
}
function state(name){
  view=name;
  $('app').dataset.view=name;
  $('menu').hidden=name!=='menu';
  $('play').hidden=name==='menu';
  $('controls').hidden=name==='replay';
  $('replay').hidden=name!=='replay';
  $('pause').hidden=name==='replay';
  $('countdown').hidden=name!=='count';
  sound.play(name==='driving'||name==='count'||(name==='replay'&&!freeze));
  last=performance.now();
}
function modal(id,label,title,body,locked=false){
  panel=id;
  $('sheetBody').innerHTML='<span class="kicker">'+label+'</span><h2 id="sheetTitle">'+title+'</h2>'+body;
  $('close').hidden=locked;
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
}
function hide(){
  $('app').append($('sparkles'));
  $('sparkles').replaceChildren();
  panel='';sheet.close();
}
function refreshMenu(){
  $('level').innerHTML='Lv. '+profile.level+'<small>'+profile.equipped.name+'</small>';
  $('best').textContent='최고 '+points(profile.best[mode])+'점';
  for(const btn of $('modes').children)btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
  $('tagline').innerHTML=modes[mode].text+(mode==='daily'
    ?' <b>'+(profile.dailyDone?'오늘의 보상 획득 완료':'첫 성공 +'+DAILY_BONUS+' XP')+'</b>':'');
  for(const btn of $('drivers').children)btn.setAttribute('aria-pressed',String(btn.dataset.racer===racer.id));
  $('driverName').textContent=racer.name;
  $('vehicle').textContent=racer.vehicleName;
  if(ready){
    $('start').querySelector('span').textContent=mode==='practice'?'연습 시작':'레이스 시작';
    scene.setTrail(profile.equipped.color);
  }
}
function garage(){
  hide();run=tape=player=undefined;state('menu');hud.clear();
  profile.refresh();refreshMenu();$('start').focus({preventScroll:true});
}
function opponent(){return racer.id==='sunny'?'ruby':'sunny';}
function select(){
  scene?.setRacer(racer.id,opponent());refreshMenu();save();
}
async function loadGraphics(){
  ready=false;$('start').disabled=$('help').disabled=true;$('loadError').hidden=true;
  $('start').querySelector('span').textContent='코스 준비 중…';
  scene?.dispose();scene=null;
  const canvas=$('track').cloneNode(false);
  $('track').replaceWith(canvas);
  const opts={motion,racer:racer.id,rival:opponent()};
  try{
    scene=light?await (await import('./flat.js')).createFlat(canvas,opts)
      :await (await import('./scene.js')).createScene(canvas,opts);
    scene.render(run,0);
    ready=true;select();$('start').disabled=$('help').disabled=false;
    if(panel==='settings')settings();
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      if(!canvas.isConnected)return;
      if(view==='driving'||view==='count')pause();
      if(view==='replay')freezeReplay(true);
      light=true;loadGraphics();
    });
  }catch(e){
    if(!light){light=true;await loadGraphics();return;}
    console.error(e);$('loadError').hidden=false;
  }
}
function soundUI(){
  $('raceSound').innerHTML=icon(audio?'speaker':'mute');
  $('raceSound').setAttribute('aria-pressed',String(audio));
}
function toggleAudio(){
  audio=sound.set(!audio);soundUI();sound.effect('star');
}
function settings(){
  const toggle=(id,title,label,on)=>'<div class="row"><span>'+title+'</span><button class="sub" aria-pressed="'+on+'" data-do="'+id+'">'+label+'</button></div>';
  modal('settings','PREFERENCES','설정',
    toggle('audio','음악과 효과음',audio?'켜짐':'꺼짐',audio)+
    toggle('motion','카메라와 파티클',motion?'켜짐':'줄이기',motion)+
    toggle('light','그래픽',light?'가벼운 2D':'입체 3D',light)+
    '<details><summary>다른 게임으로 이동</summary><div class="actions">'+
    '<a href="../crown/index.html">왕관 대결</a><a href="../special/index.html">격투기장</a><a href="../bonus/index.html">댄스 배틀</a><a href="../kart/index.html">공주 카트</a></div></details>');
  sheet.querySelector('[data-do=light]').disabled=!ready;
}
function locker(){modal('locker','DRIVER CLUB','칭호와 기록',records(profile));}
function guide(first=false){
  modal('guide','HOW TO PLAY','같은 구조의 문을 찾아요',instructions()+
    '<div class="actions"><button class="sub" data-do="practice">연습 모드</button><button class="cta" data-do="'+
    (first?'begin':'close')+'">'+(first?modes[mode].name+' 시작':'알겠어요')+'</button></div>');
}
for(const el of document.querySelectorAll('[data-icon]'))el.outerHTML=icon(el.dataset.icon);
for(const [id,m] of Object.entries(modes)){
  const b=document.createElement('button');b.dataset.mode=id;
  b.innerHTML=icon(m.icon)+m.name;
  b.onclick=()=>{mode=id;refreshMenu();save();sound.effect('move');};
  $('modes').append(b);
}
for(const c of RACERS){
  const b=document.createElement('button');b.dataset.racer=c.id;
  b.style.setProperty('--color',c.color);
  b.setAttribute('aria-label',c.name+' · '+c.vehicleName);
  b.innerHTML=portraitHTML({...c,face:new URL(c.face,new URL('../kart/',import.meta.url)).href});
  b.onclick=()=>{racer=c;select();sound.effect('move');};
  $('drivers').append(b);
}

function prepare(seconds){
  hud.clear();hud.paint(run,0);
  countdown=seconds;state('count');$('countdown').replaceChildren();drawCount();
}
function drawCount(){
  const n=Math.ceil(countdown);
  if($('countdown').firstChild?.textContent===String(n))return;
  const hint=run.mode==='practice'?'문 앞에서 멈춰요 · 천천히 골라 보세요':'차선 1 · 2 · 3 또는 ← →로 이동';
  $('countdown').innerHTML='<b>'+n+'</b><span>'+tracks[run.stage-1]+' · '+hint+'</span>';
  sound.effect('count');
}
function begin(){
  if(!ready)return;
  hide();save();
  const today=daily();startDate=today.date;
  run=new Run({mode,seed:mode==='daily'?today.seed:undefined});
  tape=new Tape(run);player=undefined;
  prepare(3);
}
function pause(){
  if(!['driving','count'].includes(view))return;
  beforePause=view;state('paused');
  modal('paused','PIT STOP','잠깐 쉬는 중',
    '<p>'+tracks[run.stage-1]+' · '+points(run.score)+'점 · '+Math.floor(run.distance)+'m</p>'+
    '<div class="actions"><button data-do="resume" class="cta">계속 달리기</button></div>'+
    '<div class="actions"><button class="sub" data-do="again">처음부터</button><button class="sub" data-do="menu">차고로</button></div>'+
    '<p class="prize">중간에 그만두면 이번 판의 기록은 남지 않아요.</p>'+
    '<details><summary>조작과 판정 보기</summary>'+instructions()+'</details>');
}
function resume(){
  if(!ready)return;
  hide();
  if(run.waiting)state('driving');
  else prepare(beforePause==='count'?countdown:2);
}
function accept(method,arg){
  if(view!=='driving'||!run[method](arg))return;
  tape.add(method,arg);hud.paint(run,0);
}
function item(id){
  if(view!=='relic'||!run.choose(id))return;
  tape.add('choose',id);hide();prepare(2);
}
function celebration(){
  if(!motion)return;
  sheet.append($('sparkles'));
  const colors=['#ff88c5','#fff092','#69f9ef','#f6a954'];
  for(let i=0;i<65;i++){
    const s=document.createElement('i');
    s.style.cssText='--x:'+Math.random()*100+'%;--drift:'+(Math.random()-.5)*240+'px;--t:'+(1.7+Math.random()*2)+'s;--color:'+colors[i%4];
    s.onanimationend=()=>s.remove();$('sparkles').append(s);
  }
}
function recap(first=false){
  player=undefined;state('results');hud.paint(run,0);
  modal('results',modes[mode].name+' / '+startDate,headline(run),results(run,profile,award,tape.available));
  if(first&&run.won)celebration();
}
async function copy(button){
  const value=shareText(run,startDate);
  try {
    await navigator.clipboard.writeText(value);
    button.textContent='복사했어요 ✓';
  }catch{
    const field=$('copyText');if(!field)return;
    field.hidden=false;field.value=value;field.focus();field.select();
  }
}
function watch(at=0){
  player=tape.player();if(!player)return;
  hide();hud.clear();
  freeze=false;rate=1;$('speed').textContent='1×';
  player.seek(at);hud.paint(player.run,0,true);
  $('scrub').max=player.duration;$('scrub').value=player.position;$('freeze').innerHTML=icon('pause');
  state('replay');
}
function freezeReplay(value){
  freeze=value;$('freeze').innerHTML=icon(value?'play':'pause');
  sound.play(!value);
}
$('freeze').onclick=()=>{
  if(player.ended)player.seek(0);
  freezeReplay(!freeze);
};
$('speed').onclick=()=>{rate=rate===1?2:rate===2?.5:1;$('speed').textContent=rate+'×';};
$('scrub').oninput=()=>{player.seek(Number($('scrub').value));hud.clear();hud.paint(player.run,0,true);};
$('stop').onclick=()=>recap();
function closeSheet(){
  if(panel==='relic')return;
  if(panel==='paused')resume();
  else if(panel==='results')garage();
  else hide();
}
sheet.oncancel=e=>{e.preventDefault();closeSheet();};
$('close').onclick=closeSheet;
sheet.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.time){watch(Math.max(0,Number(b.dataset.time)-3));return;}
  if(b.dataset.item)item(b.dataset.item);
  if(b.dataset.equip&&profile.equip(b.dataset.equip)){
    refreshMenu();locker();sound.effect('correct');sheet.querySelector('[data-equip="'+b.dataset.equip+'"]').focus();
  }
  const actions={
    begin, close:closeSheet, resume,menu:garage,again:begin,watch:()=>watch(),copy:()=>copy(b),
    practice:()=>{mode='practice';refreshMenu();begin();},
    audio:()=>{toggleAudio();settings();},
    motion:()=>{motion=!motion;document.body.dataset.motion=motion?'on':'off';scene?.setMotion(motion);save();settings();},
    light:async()=>{if(!ready)return;light=!light;save();hide();await loadGraphics();}
  };
  actions[b.dataset.do]?.();
};
$('settings').onclick=settings;$('locker').onclick=locker;
$('help').onclick=()=>guide();$('start').onclick=()=>profile.runs===0&&mode!=='practice'?guide(true):begin();
$('pause').onclick=pause;$('raceSound').onclick=toggleAudio;
$('retry').onclick=()=>loadGraphics();
$('hint').onclick=()=>{$('hintText').hidden=false;$('hint').hidden=true;};
$('confirm').onclick=()=>accept('confirm');
$('jump').onclick=()=>accept('jump');$('boost').onclick=()=>accept('boost');
$('lanes').onclick=e=>{
  const lane=e.target.closest('button')?.dataset.lane;
  if(lane!==undefined)accept('setLane',Number(lane));
};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||sheet.open)return;
  if(view==='replay'){
    if(e.code==='Escape')recap();
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('freeze').click();}
    return;
  }
  if(!['driving','count'].includes(view))return;
  const moves={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1};
  const k=e.code;
  if(!Object.hasOwn(moves,k)&&!['ArrowUp','KeyW','Space','ShiftLeft','ShiftRight','KeyP','Escape','Digit1','Digit2','Digit3','Enter'].includes(k))return;
  if(k==='Enter'&&!run.waiting)return;
  e.preventDefault();
  if(e.repeat)return;
  if(k==='KeyP'||k==='Escape')pause();
  else if(k==='Enter')accept('confirm');
  else if(k.startsWith('Digit'))accept('setLane',Number(k.at(-1))-2);
  else if(moves[k])accept('setLane',run.lane+moves[k]);
  else accept(k.startsWith('Shift')?'boost':'jump');
});
let swipe;
$('play').onpointerdown=e=>{
  if(view==='driving'&&!e.target.closest('button,input'))swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
};
$('play').onpointerup=e=>{
  if(swipe?.id!==e.pointerId)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
  if(Math.max(Math.abs(dx),Math.abs(dy))<22)return;
  if(Math.abs(dx)>Math.abs(dy))accept('setLane',run.lane+Math.sign(dx));
  else if(dy<0)accept('jump');
  else accept('boost');
};
$('play').onpointercancel=()=>{swipe=null;};
function inactive(){if(view==='replay')freezeReplay(true);else pause();}
window.addEventListener('blur',inactive);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)inactive();
  else if(view==='menu'){profile.refresh();refreshMenu();}
});
window.addEventListener('pagehide',e=>{
  if(!e.persisted){ready=false;scene?.dispose();sound.dispose();}
});
function effects(r){
  for(const event of r.drain()){
    const type=event.type;
    sound.effect(type);
    if(type==='correct')hud.announce('정답! +'+event.points+'  ·  '+r.combo+' COMBO','good');
    if(type==='wrong')hud.announce((event.shielded?'방패 사용':'오답')+' · 정답은 '+shortName[event.answer],'wrong',1.65);
    if(type==='hit')hud.announce('장애물에 닿았어요!','wrong',.75);
    if(type==='boost')hud.announce('BOOST!','good',.67);
    if(type==='checkpoint'&&mode==='endless')hud.announce(tracks[r.stage-1]+' 진입!','good');
  }
}
function step(dt){
  if(view==='count'){
    countdown-=dt;
    if(countdown<=0){state('driving');sound.effect('go');hud.announce('GO!','good',.58);}
    else drawCount();
  }else if(view==='driving'){
    run.advance(dt);effects(run);hud.paint(run,dt);
    if(run.phase==='relic'){
      state('relic');
      modal('relic','STAGE '+run.stage+' CLEAR','다음 코스의 아이템 선택',upgrades(run),true);
    }else if(run.phase!=='running'){
      award=profile.record(run,startDate);state('finish');finishDelay=1.42;
      if(run.won)sound.effect('checkpoint');
    }
  }else if(view==='finish'){
    finishDelay-=dt;if(finishDelay<=0)recap(true);
  }else if(view==='replay'&&!freeze){
    player.advance(dt*rate);effects(player.run);hud.paint(player.run,dt,true);
    $('scrub').value=player.position;
    if(player.ended)freezeReplay(true);
  }
}
let lastDraw=0;
function tick(now){
  requestAnimationFrame(tick);
  const dt=Math.min(.35,Math.max(0,(now-last)/1000));last=now;
  if(!ready||document.hidden)return;
  step(dt);
  if((sheet.open||freeze&&player||view==='menu')&&now-lastDraw<(sheet.open?200:33))return;
  const delta=(now-lastDraw)/1000;lastDraw=now;
  scene.render(player?.run??run,sheet.open||freeze&&player?0:delta);
}
document.body.dataset.motion=motion?'on':'off';
soundUI();refreshMenu();loadGraphics();requestAnimationFrame(tick);
