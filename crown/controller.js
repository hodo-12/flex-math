import {Duel,sample,LENGTH} from './duel.js';
import {portraits} from './portraits.js';
import {modelIcon} from '../special/icons.js';
import {models,explain} from '../special/rules.js';
import {icon,shortName} from '../rush/design.js';
import {makeSound} from '../rush/sound.js';

const $=id=>document.getElementById(id);
const names=['빨강 공주','노랑 공주'];
const stars=[...document.querySelectorAll('.stars')];
const tabs=[...document.querySelectorAll('.tabs button')];
const panel=$('panel'),dialog=document.querySelector('dialog'),sound=makeSound();
let duel=new Duel(),selected,show,photos,playing=null,ready=false,active=true;
let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,audio=false;
let elapsed=0,clock=0,prev=performance.now(),lastDraw=0,stage='';
const describe=id=>models[id].dimension===2?'표면 · 종수 '+models[id].genus:'곡선 · 끝점 '+models[id].boundary+'개';
const label=id=>models[id].dimension===2?'2차원 표면':'1차원 곡선';
const btn=(id,text,cls='primary')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>';
const pickButton=(id,i)=>'<button class="pick" data-id="'+id+'" aria-pressed="false"><kbd>'+(i+1)+'</kbd>'+modelIcon(id)+
  '<span>'+shortName[id]+'<small>'+label(id)+'</small></span></button>';
function broadcast(text,state=''){
  $('broadcast').textContent=text;$('broadcast').dataset.state=state;
}
function scores(){
  $('round').textContent=String(duel.index+1).padStart(2,'0')+' / 4';
  stars.forEach((el,i)=>{
    el.innerHTML='★'.repeat(duel.scores[i])+'<span>'+'☆'.repeat(4-duel.scores[i])+'</span>';
    el.setAttribute('aria-label',duel.scores[i]+'점');
  });
}
function controls(){
  $('motion').innerHTML=icon('fast');$('motion').setAttribute('aria-pressed',String(motion));
  $('audio').innerHTML=icon(audio?'speaker':'mute');$('audio').setAttribute('aria-pressed',String(audio));
  tabs.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.players)===duel.players)));
}
function resetStage(picks=[]){
  if(show)show.reset(duel.board,picks);
  else if(photos){
    const el=$('fallback');el.replaceChildren();
    photos.forEach((photo,i)=>{
      const slot=document.createElement('div');
      const copy=document.createElement('canvas');copy.width=photo.width;copy.height=photo.height;
      copy.getContext('2d').drawImage(photo,0,0);slot.append(copy);
      if(picks[i])slot.insertAdjacentHTML('beforeend',modelIcon(picks[i]));
      if(i)el.insertAdjacentHTML('beforeend','<div>'+modelIcon(duel.board.target)+'</div>');
      el.append(slot);
    });
  }
}
function winner(list){
  return list.length===0?'승자 없음':list.length===2?'둘 다 정답!':names[list[0]]+' 승리!';
}
function reference(){
  const id=duel.board.target;
  return '<div class="ref">'+modelIcon(id)+'<div><small>기준 모형 · '+label(id)+'</small><b>'+shortName[id]+'</b></div></div>';
}
function pick(){
  selected=null;playing=null;stage='';elapsed=0;
  resetStage();scores();controls();
  const turn=duel.turn;
  broadcast(duel.players===1?'같은 구조의 모형을 골라요':names[turn]+' 차례');
  panel.innerHTML=reference()+'<h1 class="'+(turn?'gold':'red')+'">'+(turn?'2P':'1P')+' · '+names[turn]+'</h1>'+
    '<p class="desc">'+(duel.players===1?'기준과 위상동형이면 승리! 상대는 반대 결과가 나오는 모형을 들어요.':'둘이서 번갈아 골라요. 정답인 사람은 각각 별 한 개를 받아요.')+'</p>'+
    '<div id="options">'+duel.board.options.map(pickButton).join('')+'</div>'+
    '<button class="primary" id="submit" disabled>모형을 골라 주세요</button>';
  panel.focus({preventScroll:true});
}
function choose(id){
  if(duel.phase!=='pick'||!duel.board.options.includes(id))return;
  selected=id;
  for(const button of panel.querySelectorAll('[data-id]'))button.setAttribute('aria-pressed',String(button.dataset.id===id));
  $('submit').disabled=!ready;
  $('submit').textContent=duel.players===2&&!duel.turn?'선택 숨기고 넘기기 →':'대결 시작 →';
  const picks=[];picks[duel.turn]=selected;resetStage(picks);
  sound.effect('move');
}
function confirm(){
  if(!ready||!duel.submit(selected))return;
  selected=null;
  if(duel.phase==='pass'){
    resetStage();broadcast('선택을 숨겼어요');
    panel.innerHTML='<span class="tag">PLAYER TWO</span><h1>노랑 공주에게 넘겨주세요</h1><p>빨강 공주의 선택은 두 사람이 모두 고른 뒤에 공개돼요.</p>'+btn('pass','준비됐어요');
    $('pass').focus({preventScroll:true});
  }else play();
}
function center(){
  if(matchMedia('(max-width:820px)').matches)$('ring').scrollIntoView({block:'start',behavior:motion?'smooth':'instant'});
}
function play(replay=false){
  stage='';playing=replay?'replay':'live';elapsed=0;prev=performance.now();
  resetStage(duel.picks);sound.effect('go');
  panel.innerHTML=reference()+'<h1>'+(replay?'다시보기':'두 모형 공개!')+'</h1>'+
    duel.picks.map((id,i)=>'<div class="pick">'+modelIcon(id)+'<span>'+names[i]+' · '+shortName[id]+'<small>'+label(id)+'</small></span></div>').join('')+
    '<p>같은 구조의 모형은 자르거나 붙이지 않고 기준 모형으로 변해요.</p>'+btn('skip','결과 바로 보기','sub');
  center();panel.focus({preventScroll:true});
}
function report(entry){
  const {board,picks,right}=entry;
  const ans=board.answer;
  return '<p class="good">정답 · '+shortName[board.target]+' ↔ '+shortName[ans]+'</p>'+
    '<p>'+describe(ans)+' · '+explain(board.target,ans)+'</p>'+
    picks.map((id,i)=>'<div class="report '+(right[i]?'yes':'no')+'">'+modelIcon(id)+'<div><b>'+
      names[i]+' · '+shortName[id]+(right[i]?' ✓ +1':' ×')+'</b>'+
      (right[i]?'':'<p>'+explain(board.target,id)+'</p>')+'</div></div>').join('');
}
function finish(){
  if(!playing)return;
  if(playing==='live')duel.finish();
  playing=null;elapsed=LENGTH;scores();
  const result=winner([0,1].filter(i=>duel.right[i]));
  broadcast(result,'result');
  panel.innerHTML='<h1>'+result+'</h1><div class="result">'+report(duel.history.at(-1))+'</div>'+
    btn('next',duel.last?'최종 시상식 →':'다음 라운드 →')+btn('rewatch','↻ 이 대결 다시보기','sub');
  sound.effect(duel.right.some(Boolean)?'checkpoint':'wrong');
  $('next').focus({preventScroll:true});
}
function ceremony(){
  const list=duel.champions;
  const text=list.length===0?'이번 대회는 우승자 없음':list.length===2?'공동 우승!':names[list[0]]+' 우승!';
  broadcast(text,'complete');resetStage();center();
  panel.innerHTML='<span class="tag">CHAMPIONSHIP / FINAL</span><h1>'+text+'</h1>'+
    '<p><b class="red">빨강 '+duel.scores[0]+'점</b>　·　<b class="gold">노랑 '+duel.scores[1]+'점</b></p>'+
    '<p>각 라운드를 눌러 두 사람의 선택과 정답을 확인해 보세요.</p>'+
    '<div class="review">'+duel.history.map(({board,right},i)=>'<button data-review="'+i+'"><b>'+(i+1)+' · '+shortName[board.target]+'</b>'+
      right.map((r,j)=>'<span class="'+(j?'gold':'red')+'">'+(j?'노랑':'빨강')+(r?' ✓':' ×')+'</span>').join('')+'</button>').join('')+'</div>'+
    btn('again','새 문제로 다시 대결')+btn('swap',duel.players===1?'둘이서 도전하기':'혼자 도전하기','sub');
  $('again').focus({preventScroll:true});
  if(list.length)sound.effect('ready');
}
function restart(n){
  duel=new Duel(n);pick();
  if(innerWidth<=820)window.scrollTo(0,0);
}
function ask(n){
  if(!duel.history.length&&duel.phase==='pick'&&!duel.turn){restart(n);return;}
  $('content').innerHTML='<h2 id="title">처음부터 시작할까요?</h2><p>이번 대회의 결과와 선택이 사라져요.</p>'+btn('resetOK','새로 시작');
  $('resetOK').onclick=()=>{dialog.close();restart(n);};
  dialog.showModal();
}
panel.onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.id){choose(b.dataset.id);return;}
  if(b.dataset.review!==undefined){
    const record=duel.history[Number(b.dataset.review)];
    $('content').innerHTML='<h2 id="title">'+shortName[record.board.target]+' · 판정 기록</h2>'+report(record);
    dialog.showModal();return;
  }
  const actions={submit:confirm,pass:()=>{if(duel.handover())pick();},skip:finish,
    next:()=>{if(duel.next())duel.phase==='complete'?ceremony():pick();},rewatch:()=>play(true),
    again:()=>restart(duel.players),swap:()=>restart(3-duel.players)};
  actions[b.id]?.();
};
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||dialog.open||duel.phase!=='pick')return;
  if(['Digit1','Digit2','Digit3'].includes(e.code)){
    e.preventDefault();choose(duel.board.options[Number(e.code.at(-1))-1]);
  }else if(e.key==='Enter'&&selected&&panel.contains(document.activeElement)){
    e.preventDefault();confirm();
  }
});
$('help').onclick=()=>{
  $('content').innerHTML='<h2 id="title">왕관을 차지하는 법</h2>'+
    '<p>총 네 번의 대결에서 기준과 위상동형인 모형을 고를 때마다 별을 받아요. 카드를 누르거나 숫자 1, 2, 3으로 고른 뒤 시작을 눌러요.</p>'+
    '<p><b class="gold">표면</b>은 속을 채우지 않은 겉면이에요. 여기 나오는 닫힌 가향 표면은 손잡이 수인 종수로 비교해요. 구와 알은 0, 두 도넛은 1이에요.</p>'+
    '<p><b class="good">곡선</b>은 두께와 내부를 빼고 선만 봐요. 원과 타원의 끝점은 없고 선분과 굽은 선분에는 끝점이 두 개 있어요. 표면과 곡선은 차원이 달라요.</p>'+
    '<p>혼자 할 때 노랑 공주는 반대 결과를 보여 줘요. 둘이 할 때는 각자 정답이면 득점해요. 두 사람이 모두 틀리면 승자가 없어요. 마지막에 동점이면 1점 이상일 때만 공동 우승이에요.</p>';
  dialog.showModal();
};
for(const b of tabs)b.onclick=()=>{const n=Number(b.dataset.players);if(duel.players!==n)ask(n);};
$('motion').onclick=()=>{motion=!motion;controls();};
$('audio').onclick=()=>{audio=sound.set(!audio);controls();sound.effect('star');};
$('angle').onclick=()=>show?.rotate();
$('restart').onclick=()=>ask(duel.players);
function tick(now){
  if(!active)return;
  requestAnimationFrame(tick);
  const dt=Math.min(.22,Math.max(0,(now-prev)/1000));prev=now;
  if(!ready||document.hidden||dialog.open)return;
  clock+=dt;
  if(playing){
    elapsed+=dt;
    const f=sample(elapsed);
    if(stage!==f.phase){
      stage=f.phase;
      broadcast({ready:'READY!',step:'가드 · 스텝',compare:'모형 비교!',result:'판정 완료!'}[stage]);
      if(stage==='compare')sound.effect('boost');
    }
    if(f.done)finish();
  }
  if(!show||(!playing&&now-lastDraw<33))return;
  const final=duel.phase==='complete';
  const win=final?[0,1].map(i=>duel.champions.includes(i)):duel.right||[];
  show.draw(sample(elapsed),win,Math.min(.05,(now-lastDraw)/1000),clock,motion,final);
  lastDraw=now;
}
window.addEventListener('pagehide',e=>{
  if(!e.persisted){active=false;sound.dispose();show?.dispose();}
});
document.addEventListener('visibilitychange',()=>{prev=performance.now();});
pick();
try{
  photos=await portraits();
  document.querySelectorAll('.badge').forEach((slot,i)=>slot.append(photos[i]));
  try{
    const canvas=document.createElement('canvas');$('stage').append(canvas);
    const {createShow}=await import('./scene.js');show=createShow(canvas,photos);
  }catch(e){
    console.warn('3D unavailable, using cards',e);
    $('stage').replaceChildren();$('fallback').hidden=false;$('angle').hidden=true;
    $('motion').hidden=true;
  }
  ready=true;$('loading').hidden=true;
  if(selected)choose(selected);else resetStage();
  requestAnimationFrame(tick);
}catch(e){
  $('loading').textContent='사진을 불러오지 못했어요. 새로고침해 주세요.';console.error(e);
}

