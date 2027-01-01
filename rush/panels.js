import {tracks,modes,icon,shortName} from './design.js';
import {BADGES} from './profile.js';
import {points} from './hud.js';
import {explain} from '../special/rules.js';

const button=(command,label,cls='sub')=>'<button class="'+cls+'" data-do="'+command+'">'+label+'</button>';
export function records(p){
  return '<div class="row"><b>Lv. '+p.level+' · '+p.equipped.name+'</b><span>다음 레벨까지 '+p.next+' XP</span></div>'+
    '<div class="bar"><span style="width:'+100*p.progress+'%"></span></div>'+
    '<div class="picks">'+BADGES.map(b=>{
      const locked=!p.badges.includes(b.id);
      return '<button class="pick" data-equip="'+b.id+'" aria-pressed="'+(b.id===p.equipped.id)+'" '+(locked?'disabled':'')+'>'+
        '<span style="color:'+b.color+'">'+icon('medal')+b.name+'</span><small>'+b.description+'</small></button>';
    }).join('')+'</div>'+
    '<p>획득한 칭호를 고르면 카트의 빛줄기 색도 바뀌어요.</p>'+
    '<details><summary>최고 기록 · 총 '+p.runs+'판</summary>'+
    Object.entries(modes).map(([key,m])=>'<div class="row"><b>'+m.name+'</b><span>'+points(p.best[key])+'점</span></div>').join('')+
    (p.runs?'<p>최근 다섯 경기</p>':'')+
    p.recent.map(r=>'<div class="row">'+r.date+' · '+modes[r.mode].name+'<span>'+points(r.score)+'점</span></div>').join('')+'</details>'+
    '<p class="prize">'+(p.persisted?'이 브라우저에 기록이 저장돼요.':'저장 공간을 사용할 수 없어 이번 접속 중에만 기록이 남아요.')+'</p>';
}
export function upgrades(r){
  return '<p>'+tracks[r.stage-1]+' 통과! 다음 코스는 '+tracks[r.stage]+'예요. 하트를 최대 3개까지 한 개 회복했어요.</p>'+
    '<div id="relics">'+r.choices.map(x=>'<button class="pick" data-item="'+x.id+'">'+
    icon(x.id==='battery'?'bolt':x.id)+x.name+'<small>'+x.description+'</small></button>').join('')+'</div>';
}
export function headline(r){
  if(r.mode==='endless')return Math.floor(r.distance)+'m 주행!';
  if(r.phase==='failed')return '하트를 모두 썼어요';
  if(r.mode==='cup')return r.won?'컵 대회 우승!':'라이벌이 앞섰어요';
  if(r.mode==='daily')return r.wrong?'오늘의 도전 성공!':'오늘의 도전 퍼펙트!';
  return r.won?'연습 성공!':'연습 완주!';
}
export function shareText(r,date){
  const marks=r.history.map(e=>e.type==='correct'?'🟩':'🟪').join('');
  return ['FLEX RUSH · '+modes[r.mode].name+' · '+date, headline(r),
    points(r.score)+'점  ★ '+r.stars+'  최대 '+r.bestCombo+'콤보',
    '정답 '+r.correct+'/'+r.history.length,
    ...marks.match(/.{1,5}/gu).slice(-5)].join('\n');
}
export function results(r,p,award,available){
  const wrong=r.history.filter(e=>e.type==='wrong');
  const report=wrong.slice(-20).map(e=>
    '<div class="review"><b class="miss">'+e.index+'번 · '+shortName[e.target]+' → '+shortName[e.selected]+'</b><br>'+
    explain(e.target,e.selected)+'<br><b>정답 · '+shortName[e.answer]+'</b> '+explain(e.target,e.answer)+
    (available?'<button class="review-play" data-time="'+e.time+'">'+icon('replay')+'이 장면 다시보기</button>':'')+'</div>').join('');
  const summary=(r.rival&&r.phase==='finished'?'라이벌과 '+Math.abs(r.lead).toFixed(1)+'m 차이 · ':'')+
    Math.floor(r.distance)+'m · '+r.time.toFixed(1)+'초';
  return '<p>'+summary+'</p><div class="result"><strong id="total">'+points(r.score)+'</strong><div>'+
    '<b>'+(award.newBest?'NEW BEST!':'최고 '+points(award.best)+'점')+'</b>'+
    (award.levelUp?'LEVEL UP! ':'')+'Lv. '+p.level+' · +'+award.xp+' XP</div></div>'+
    '<div class="metrics"><span>정답<b>'+r.correct+' / '+r.history.length+'</b></span><span>최대 콤보<b>'+r.bestCombo+
    '</b></span><span>별<b>★ '+r.stars+'</b></span></div>'+
    (award.dailyBonus?'<p class="prize">오늘의 첫 성공 보너스 +'+award.dailyBonus+' XP 포함</p>':'')+
    (award.unlocked.length?'<p class="prize">새 칭호 획득! '+award.unlocked.map(b=>b.name).join(' · ')+'</p>':'')+
    '<div class="actions">'+button('menu','차고로')+button('again','다시 달리기 '+icon('fast'),'cta')+'</div>'+
    '<div class="actions">'+(available?button('watch',icon('replay')+'다시보기'):'')+button('copy',icon('copy')+'기록 복사')+'</div>'+
    '<textarea id="copyText" aria-label="내 기록" readonly hidden></textarea>'+
    (report?'<details id="mistakes"><summary>틀린 문 복습 · '+wrong.length+'개'+(wrong.length>20?' (최근 20개)':'')+'</summary>'+report+'</details>':'');
}
