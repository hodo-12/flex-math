// Reuse the existing optional game beat. Short Web Audio cues are triggered by
// simulation events, so slowing down a device cannot duplicate a pickup.
import {createBeat} from '../bonus/beat.js';
const cues = {
  move:[220,410,.05,.055], jump:[275,880,.21,.08], boost:[100,750,.38,.08],
  correct:[738,1476,.18,.1], wrong:[311,130,.29,.09], hit:[130,40,.22,.13],
  star:[1000,1430,.11,.038], ready:[670,1340,.25,.06], clear:[550,780,.08,.045],
  count:[430,420,.11,.08], go:[860,880,.35,.12], checkpoint:[540,1100,.35,.09]
};
export function makeSound(){
  let context,enabled=false,background=false;
  const beat=createBeat();
  function effect(type){
    if(!enabled||document.hidden||!context||!cues[type])return;
    const [start,end,len,vol]=cues[type],now=context.currentTime;
    const node=context.createOscillator(),gain=context.createGain();
    node.type=type==='boost'||type==='hit'?'triangle':'sine';
    node.frequency.setValueAtTime(start,now);
    node.frequency.exponentialRampToValueAtTime(end,now+len);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(vol,now+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,now+len);
    node.connect(gain).connect(context.destination);
    node.start();node.stop(now+len+.02);
    node.onended=()=>{node.disconnect();gain.disconnect();};
  }
  function sync(){
    if(beat.enabled!==(enabled&&background))beat.setEnabled(enabled&&background).catch(()=>{});
  }
  return {
    effect,
    set(value){
      if(value){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)return false;
        try{context??=new Audio();context.resume().catch(()=>{});}catch{return false;}
      }
      enabled=value;
      sync();
      return enabled;
    },
    play(value){background=value;sync();},
    dispose(){beat.dispose();context?.close();}
  };
}
