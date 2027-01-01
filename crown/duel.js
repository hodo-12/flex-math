import {homeomorphic} from '../special/rules.js';

// Each family here has exactly two members. A board has one deformation of
// the reference, one distractor of the same dimension and one of the other.
const pairs=[['sphere','egg'],['torus','ovalTorus'],['circle','ellipse'],['segment','arc']];
const shuffled=(items,rng)=>{
  const copy=items.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
};
export function deck(rng=Math.random){
  const pick=list=>list[Math.floor(list.length*rng())];
  return shuffled(pairs.map((pair,i)=>{
    const [target,answer]=shuffled(pair,rng);
    const near=pick(pairs[i^1]);
    const far=pick(i<2?[...pairs[2],...pairs[3]]:[...pairs[0],...pairs[1]]);
    return {target,answer,options:shuffled([answer,near,far],rng)};
  }),rng);
}

export class Duel{
  constructor(players=1,rng=Math.random){
    if(![1,2].includes(players))throw Error('Select one or two players');
    this.players=players;
    this.deck=deck(rng);
    this.scores=[0,0];
    this.history=[];
    this.index=this.turn=0;
    this.picks=[];
    this.phase='pick';
  }
  get board(){return this.deck[this.index];}
  get last(){return this.index+1===this.deck.length;}
  get champions(){
    if(this.phase!=='complete')return [];
    const best=Math.max(...this.scores);
    return [0,1].filter(i=>best>0&&this.scores[i]===best);
  }
  submit(id){
    if(this.phase!=='pick'||!this.board.options.includes(id))return false;
    this.picks.push(id);
    if(!this.turn&&this.players===2){this.phase='pass';return true;}
    const {target,options}=this.board;
    // Solo is a teaching duel. The opponent presents the opposite outcome,
    // so choosing a matching shape always wins, even without a time limit.
    if(this.players===1){
      const right=homeomorphic(target,id);
      this.picks.push(options.find(o=>homeomorphic(target,o)!==right));
    }
    this.right=this.picks.map(o=>homeomorphic(target,o));
    this.phase='show';
    return true;
  }
  handover(){
    if(this.phase!=='pass')return false;
    this.turn=1;this.phase='pick';return true;
  }
  finish(){
    if(this.phase!=='show')return false;
    this.right.forEach((yes,i)=>{if(yes)this.scores[i]++;});
    this.history.push({board:this.board,picks:this.picks.slice(),right:this.right.slice()});
    this.phase='result';return true;
  }
  next(){
    if(this.phase!=='result')return false;
    if(this.last)this.phase='complete';
    else{this.index++;this.turn=0;this.phase='pick';this.picks=[];this.right=null;}
    return true;
  }
}

// The rivals stay on their side of the ring. A guard step, feint, presentation
// and salute use the same timeline at all display frame rates.
export const LENGTH=4.8;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function sample(time){
  const ease=(a,b)=>smooth((time-a)/(b-a));
  const step=ease(.3,1.05)-ease(2.7,3.5);
  return {
    gap:1.69-.34*step,
    guard:step,raise:ease(1,1.65)-ease(2.6,3.32),
    morph:ease(1.72,2.68),cheer:ease(3.18,3.64),
    moving:time>.3&&time<1.05||time>2.7&&time<3.5,
    phase:time<.38?'ready':time<1.45?'step':time<2.88?'compare':'result',
    done:time>=LENGTH
  };
}

