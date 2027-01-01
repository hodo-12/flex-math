import {modelIcon} from '../special/icons.js';

export const tracks = ['노을 시티','구름 군도','별빛 궁전'];
export const modes = {
  cup:{name:'컵 대회',icon:'cup',text:'<b>같은 구조의 문</b>을 통과하며 라이벌보다 먼저 세 코스를 완주하세요. 코스 사이에 아이템을 골라요.'},
  daily:{name:'오늘의 도전',icon:'calendar',text:'매일 밤 12시(한국 시간)에 바뀌는 다섯 개의 문.'},
  endless:{name:'무한 주행',icon:'infinity',text:'하트가 남아 있는 한 계속 달려요. 다섯 문마다 <b>하트 1개</b>를 되찾아요.'},
  practice:{name:'연습',icon:'book',text:'문 앞에서 멈춰요. 힌트를 보고 차선을 고른 뒤 <b>이 문 통과</b>를 눌러 보세요.'}
};
const paths = {
  crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5L3 6zm3 15h12',
  fast:'M4 5l7 7-7 7m9-14 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',
  gear:'M10 2h4l1 3 3-1 3 4-2 3v2l2 3-3 4-3-1-1 3h-4l-1-3-3 1-3-4 2-3v-2L3 8l3-4 3 1z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  close:'M5 5l14 14M19 5 5 19',pause:'M8 5v14m8-14v14',play:'M6 4l13 8-13 8z',
  jump:'M4 14l8-8 8 8M4 20l8-8 8 8M5 3h14',bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  medal:'M6 3h12l-3 7H9zM11 3l3 7m4 5a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 14v3',
  shield:'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM9 12l2 2 4-5',
  magnet:'M3 4h6v9a3 3 0 0 0 6 0V4h6v9a9 9 0 0 1-18 0zM3 9h6m6 0h6',
  flag:'M5 22V3h14l-2 5 2 5H5 M5 8h12 M10 3v5m4 0v5',
  cup:'M6 3h12v5a6 6 0 1 1-12 0z M6 5H2v1q0 5 5 5m11-6h4v1q0 5-5 5M12 14v6m-5 1h10',
  infinity:'M12 12C-3-6-3 30 12 12S27 30 12 12Z',
  calendar:'M3 5h18v16H3z M8 3v5m8-5v5M3 10h18m-13 5 3 3 5-5',
  book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  speaker:'M3 9h4l6-5v16l-6-5H3z M16 8q4 4 0 8m3-11q6 7 0 14',
  mute:'M3 9h4l6-5v16l-6-5H3z M17 9l5 6m0-6-5 6',
  replay:'M3 10a9 9 0 1 1 0 5M3 4v6h6M11 9l5 3-5 3z',
  copy:'M9 8h11v13H9z M5 16H3V3h12v2'
};
export function icon(id){
  return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
}
export const shortName={
  sphere:'구 표면',egg:'알 표면',torus:'도넛 표면',ovalTorus:'긴 도넛 표면',
  circle:'원 둘레',ellipse:'타원 둘레',segment:'선분',arc:'굽은 선분'
};
export function hint(id){
  if(['sphere','egg'].includes(id))return '뚫린 통로가 없는 닫힌 표면을 찾아요.';
  if(['torus','ovalTorus'].includes(id))return '통로가 하나 뚫린 두꺼운 고리의 표면을 찾아요.';
  if(['segment','arc'].includes(id))return '얇은 선의 양 끝점이 보이나요?';
  return '양 끝이 만나는 얇은 선을 찾아요. 내부는 제외해요.';
}
export function instructions(){
  const pair=(a,b,label)=>'<div class="pair">'+modelIcon(a)+modelIcon(b)+label+'</div>';
  return '<div class="how">'+
    '<p><b>통과</b><span>위에 나온 모형과 위상동형인 문을 찾아 그 차선으로 달려요. 잘라 내거나 붙이지 않고 바꿀 수 있으면 정답이에요.</span></p>'+
    '<div class="samples">'+pair('torus','ovalTorus','표면 · 통로 1개')+pair('sphere','egg','표면 · 통로 없음')+
    pair('circle','ellipse','선 · 끝점 없음')+pair('segment','arc','선 · 끝점 2개')+'</div>'+
    '<p><b>구별</b><span>두꺼운 모형은 속을 제외한 전체 표면, 가는 모형은 두께와 내부가 없는 선이에요. 선분에는 양 끝점도 포함해요.</span></p>'+
    '<p><b>차선</b><span>아래 세 버튼이나 숫자 1·2·3으로 바로 이동해요. ← →, A D, 좌우 스와이프는 한 칸씩 움직여요.</span></p>'+
    '<p><b>점프</b><span>빨간 장애물 앞에서 점프 버튼, 스페이스바 또는 위로 스와이프! 부딪히면 속도가 줄어요.</span></p>'+
    '<p><b>부스트</b><span>별을 모으고 문을 맞혀 충전하세요. 100%가 되면 부스트 버튼이나 Shift로 가속해요. 장애물을 돌파해도 문은 맞혀야 해요.</span></p>'+
    '<p><b>하트</b><span>틀린 문을 통과하면 하트 1개를 잃고 콤보가 끊겨요. 연습에선 하트가 줄지 않아요. P 또는 Esc로 쉬어 갈 수 있어요.</span></p></div>';
}
