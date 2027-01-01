import {tracks, shortName, hint} from './design.js';
import {modelIcon} from '../special/icons.js';
const $=id=>document.getElementById(id);
const format=new Intl.NumberFormat('ko-KR');
export const points=n=>format.format(n);

export function createHUD(){
  let currentGate, lastFeedback=0;
  const lanes=[-1,0,1].map(lane=>{
    const b=document.createElement('button');
    b.dataset.lane=lane;
    b.style.setProperty('--lane','var(--'+['a','b','c'][lane+1]+')');
    $('lanes').append(b);
    return b;
  });
  function announce(text,style='',duration=1.28){
    $('feedback').textContent=text;
    $('feedback').className=style;
    $('feedback').hidden=false;
    lastFeedback=duration;
    if(document.body.dataset.motion!=='off'){
      $('feedback').animate([{transform:'scale(.7)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:155});
    }
  }
  function displayGate(gate){
    currentGate=gate;
    $('prompt').hidden=!gate;
    $('hintText').hidden=true;
    $('hint').hidden=false;
    if(gate){
      $('reference').innerHTML=modelIcon(gate.target);
      $('model').textContent=shortName[gate.target];
      $('hintText').textContent=hint(gate.target);
      $('status').textContent='기준 '+shortName[gate.target]+'. 왼쪽부터 '+gate.options.map(id=>shortName[id]).join(', ');
    }
    lanes.forEach((button,i)=>{
      const model=gate?.options[i];
      const label=['왼쪽','가운데','오른쪽'][i];
      button.innerHTML='<kbd>'+(i+1)+'</kbd>'+(model?modelIcon(model)+shortName[model]:label);
      button.setAttribute('aria-label',label+' 차선 '+(shortName[model]||''));
    });
  }
  function paint(run,dt,replay=false){
    const gate=run.nextGate,hurdle=run.nextHurdle;
    if(currentGate!==gate)displayGate(gate);
    const lead=run.lead;
    $('score').textContent=points(run.score);
    $('stars').textContent='★ '+run.stars;
    $('hp').textContent=run.mode==='practice'?'♥ ∞':'♥'.repeat(run.hearts)+(run.shield?' ◆':'');
    $('hp').setAttribute('aria-label','하트 '+(run.mode==='practice'?'무제한':run.hearts));
    $('combo').textContent=run.combo>1?run.combo+' COMBO':'';
    $('world').textContent=run.section+' · '+tracks[run.stage-1];
    $('racePosition').textContent=run.rival
      ? (Math.abs(lead)<.5?'접전':Math.abs(Math.round(lead))+'m '+(lead>0?'앞':'뒤'))
      : Math.floor(run.distance)+'m';
    $('distance').style.width=run.progress*100+'%';
    if(gate)$('gap').textContent=Math.ceil(gate.distance-run.distance)+' m';
    lanes.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===run.lane+1));
      b.disabled=run.committed;
    });
    $('wait').hidden=!run.waiting||replay;
    $('jump').disabled=!!(run.waiting||run.jumpTime||run.committed);
    $('boost').disabled=!!(run.waiting||run.committed||run.energy<100||run.dash);
    $('boost').style.setProperty('--energy',run.energy+'%');
    $('energy').textContent=run.dash?'가속!':run.energy===100?'부스트':Math.floor(run.energy)+'%';
    lastFeedback-=dt;
    if(lastFeedback<=0)$('feedback').hidden=true;
    $('jumpCue').hidden=!(hurdle&&hurdle.lane===run.lane&&hurdle.distance-run.distance<run.speed*.68
      &&run.jumpTime===0&&!run.dash&&!replay&&$('feedback').hidden);
  }
  return {paint,announce,clear(){
    lastFeedback=0;
    $('feedback').hidden=$('jumpCue').hidden=true;
    currentGate=undefined;
  }};
}
