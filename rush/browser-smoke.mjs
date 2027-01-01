import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFile} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {homeomorphic} from '../special/rules.js';
import {shortName} from './design.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const executablePath=process.env.BROWSER_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser=await chromium.launch({headless:true,executablePath,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const server=http.createServer((req,res)=>{
  if(req.url==='/favicon.ico'){res.writeHead(204).end();return;}
  const file=path.resolve('.','.'+new URL(req.url,'http://localhost').pathname);
  const type={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png'}[path.extname(file)];
  if(!type||!file.startsWith(process.cwd()+path.sep)){res.writeHead(404).end();return;}
  readFile(file,(err,body)=>res.writeHead(err?404:200,{'Content-Type':type}).end(body));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const root='http://127.0.0.1:'+server.address().port;
const page=await browser.newPage({viewport:{width:1280,height:780}});
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
page.on('console',m=>{if(m.type()==='error') console.error(m.text());});
page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
page.setDefaultTimeout(15000);
mkdirSync('rush-previews',{recursive:true});
const $=s=>page.locator(s);
const click=async s=>$(s).click();
const shot=async name=>page.screenshot({path:'rush-previews/'+name+'.png'});
const size=async(width,height)=>{
  await page.setViewportSize({width,height});
  await page.waitForTimeout(400);
};
try{
  await page.goto(process.env.RUSH_FILE||root+'/index.html');
  if(!process.env.RUSH_FILE){
  await shot('lobby');
  await click('#rushEntry');
  }
  await page.waitForFunction(()=>document.querySelector('#start')?.disabled===false);
  assert.equal(await $('#crownLink').getAttribute('href'),'../crown/index.html');
  await page.waitForTimeout(850);
  await shot('menu');
  await size(390,844);await shot('mobile');
  await size(844,390);await shot('wide');
  await size(1280,780);
  await click('[data-racer=clover]');await click('#start');
  await shot('guide');
  await click('[data-do=begin]');
  await page.waitForSelector('[data-view=driving]');
  await page.waitForTimeout(1100);
  await shot('race');
  await page.keyboard.press('Escape');
  await shot('pause');
  assert.ok(await $('[data-do=resume]').isVisible());
  await click('[data-do=menu]');
  await click('#settings');await click('[data-do=light]');
  await page.waitForFunction(()=>!document.querySelector('#start').disabled);
  assert.ok(await $('#track').evaluate(c=>!!c.getContext('2d')));
  await shot('light');
  // Use browser time to drive the complete game through the visible controls.
  // No writes to simulation state or scoring. Keep GPU checks above in real time.
  await page.clock.install();
  await page.reload();
  await page.waitForFunction(()=>!document.querySelector('#start').disabled);
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));
  const advance=async sec=>{
    for(let i=0;i<Math.round(sec*4);i++)await page.clock.fastForward(250);
  };
  const tap=async selector=>$(selector).evaluate(b=>{if(b.disabled||!b.getClientRects().length)throw Error('Disabled or hidden '+b.outerHTML);b.click();});
  const read=async selector=>$(selector).textContent();
  const view=() => $('#app').getAttribute('data-view');
  const idOf=name=>Object.keys(shortName).find(id=>shortName[id]===name.trim());
  async function choose(right=true){
    const target=idOf(await read('#model'));
    const options=await $('#lanes button').evaluateAll(buttons=>buttons.map(b=>b.lastChild.textContent));
    const lane=options.findIndex(name=>homeomorphic(target,idOf(name))===right);
    assert.notEqual(lane,-1);
    await page.keyboard.press('Digit'+(lane+1));
    assert.equal(await $('#lanes button').nth(lane).getAttribute('aria-pressed'),'true');
  }
  await page.setViewportSize({width:390,height:844});
  await tap('[data-mode=practice]');await tap('#start');
  await advance(11);
  assert.ok(await $('#wait').isVisible());
  await tap('#hint');await advance(.25);
  await shot('lesson');
  await page.keyboard.press('Escape');
  await advance(2);await tap('[data-do=resume]');
  assert.equal(await read('#gap'),'10 m');
  for(let i=0;i<5;i++){
    await choose(i!==0);await tap('#confirm');
    await advance(12);
  }
  assert.equal(await view(),'results');
  assert.match(await read('.metrics'),/4 \/ 5/);
  await tap('#mistakes summary');await shot('results');
  await tap('.review-play');assert.ok(Number(await $('#scrub').inputValue())>0);
  await tap('#speed');await advance(2);
  await tap('#freeze');await $('#scrub').evaluate(b=>{b.value=b.max;b.dispatchEvent(new Event('input'));});
  assert.equal(await read('#score'),await read('#total'));
  await tap('#stop');await tap('[data-do=menu]');
  await tap('#locker');await tap('[data-equip=finder]');await tap('#close');
  assert.match(await read('#level'),/모양 탐정/);
  await tap('[data-mode=daily]');await tap('#start');await advance(50);
  assert.match(await read('#sheetTitle'),/하트를 모두/);
  await tap('[data-do=menu]');await tap('[data-mode=cup]');await tap('#start');
  await page.setViewportSize({width:900,height:530});
  await advance(3.25);
  for(let stage=1;stage<=3;stage++){
    assert.equal(await view(),'driving');
    assert.ok((await read('#world')).startsWith(String(stage)));
    await shot('track-'+stage);
    for(let i=0;i<180&&await view()==='driving';i++){
      const meters=parseInt(await read('#gap'),10);
      if(meters>11&&meters<=22&&await $('#prompt').isVisible())await choose();
      if(await $('#jumpCue').isVisible())await page.keyboard.press('Space');
      if(await $('#boost').isEnabled())await page.keyboard.press('Shift');
      await advance(.25);
    }
    if(stage<3){
      assert.equal(await view(),'relic');
      assert.equal(await $('[data-item]').count(),4-stage);
      await tap(stage===1?'[data-item=magnet]':'[data-item=battery]');
      await advance(2.25);
    }
  }
  await advance(2);assert.equal(await view(),'results');
  assert.match(await read('.metrics'),/15 \/ 15/);
  await shot('cup-result');
  await tap('[data-do=menu]');await tap('[data-mode=endless]');await tap('#start');
  await advance(4);await page.keyboard.press('ArrowLeft');
  assert.equal(await $('[data-lane="-1"]').getAttribute('aria-pressed'),'true');
  await tap('#pause');await tap('[data-do=again]');await advance(3.5);
  assert.equal(await $('[data-lane="0"]').getAttribute('aria-pressed'),'true');
  console.log('RUSH passed: garage, race, pause, practice, review, replay, daily, unlocks, cup, restart.');
  assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}
