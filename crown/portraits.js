import {createPortraitCanvas} from '../kart/portrait.js';

// Original uploads tracked in SPECIAL ROUND PR #5. Use the existing display
// mask utility for the HUD and 3D faces. Never resave or retouch the photos.
export const cast=[
  {file:'../special/assets/first-face.png',window:{
    x:9,y:0,width:540,height:676,
    outline:'M44 255 Q22 239 21 182 Q13 144 52 157 Q64 121 98 94 Q89 59 129 59 Q146 22 190 56 Q206 27 229 51 Q248 12 283 43 Q322 18 331 67 Q393 70 432 112 Q463 102 467 144 Q518 166 516 228 Q550 269 494 423 Q486 487 448 511 Q409 598 351 626 Q297 685 207 643 Q111 613 80 515 Q27 467 54 390 Q43 312 44 255Z'
  }},
  {file:'../special/assets/third-face.png',window:{
    x:240,y:338,width:660,height:850,
    outline:'M263 928 C292 819 262 676 308 540 C329 454 438 343 544 349 Q662 353 763 435 Q831 511 834 652 C845 814 891 890 863 1015 Q849 1094 760 1137 L579 1183 Q454 1149 336 1083 Q248 1044 263 928Z'
  }}
];
export async function portraits(){
  return Promise.all(cast.map(async config=>{
    const photo=new Image();
    photo.src=new URL(config.file,import.meta.url).href;
    await photo.decode();
    return createPortraitCanvas(photo,config.window);
  }));
}

