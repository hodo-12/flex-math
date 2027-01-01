import assert from 'node:assert/strict';
import {existsSync,mkdirSync} from 'node:fs';
import {homeomorphic} from '../special/rules.js';
import {shortName} from '../rush/design.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const executablePath=process.env.BROWSER_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser=await chromium.launch({headless:true,executablePath,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const root=process.env.TEST_ORIGIN||'http://127.0.0.1:8080';
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.url());});
page.setDefaultTimeout(20000);
mkdirSync('crown-previews',{recursive:true});
const $=s=>page.locator(s);
const click=s=>$(s).click();
const tap=s=>$(s).evaluate(b=>{if(b.disabled||!b.getClientRects().length)throw Error('Inactive control');b.click();});
const shot=name=>page.screenshot({path:'crown-previews/'+name+'.png',fullPage:true});
async function choose(right){
  const title=await $('.ref b').textContent();
  const target=Object.keys(shortName).find(id=>shortName[id]===title);
  const option=(await $('[data-id]').evaluateAll(list=>list.map(b=>b.dataset.id))).find(id=>homeomorphic(target,id)===right);
  await tap('[data-id="'+option+'"]');
  assert.equal(await $('[aria-pressed=true].pick').count(),1);
  await tap('#submit');
}
try{
  await page.goto(root+'/index.html');
  await click('#crownEntry');
  await page.waitForSelector('#loading',{state:'hidden'});
  assert.ok(await $('#stage canvas').isVisible());
  await page.waitForTimeout(550);await shot('select');
  await choose(true);await page.waitForTimeout(1700);await shot('compare');
  await page.waitForSelector('#next');await shot('win');
  assert.match(await $('#broadcast').textContent(),/빨강 공주 승리/);
  await click('#rewatch');await tap('#skip');
  assert.equal(await $('.stars').first().getAttribute('aria-label'),'1점');
  await tap('#next');await choose(false);await tap('#skip');
  assert.match(await $('#broadcast').textContent(),/노랑 공주 승리/);
  await click('[data-players="2"]');await click('#resetOK');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(600);await shot('mobile');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const [a,b] of [[false,false],[true,true],[false,true],[true,false]]){
    await choose(a);
    assert.equal(await $('#options').count(),0);
    await tap('#pass');
    assert.equal(await $('.pick[aria-pressed=true]').count(),0);
    await choose(b);await tap('#skip');
    const expected=a?(b?'둘 다 정답!':'빨강 공주 승리!'):(b?'노랑 공주 승리!':'승자 없음');
    assert.equal(await $('#broadcast').textContent(),expected);
    if(!a&&!b)await shot('neither');
    await tap('#next');
  }
  await page.waitForTimeout(500);await shot('final');
  assert.equal(await $('#broadcast').textContent(),'공동 우승!');
  await tap('[data-review="0"]');await click('form button');await tap('#again');
  await page.keyboard.press('Digit2');await page.keyboard.press('Enter');
  await page.waitForSelector('#pass');
  await tap('#pass');await choose(true);
  await tap('#restart');await tap('#resetOK');
  assert.equal(await $('.stars').first().getAttribute('aria-label'),'0점');
  assert.ok(await $('#submit').isDisabled());
  assert.deepEqual(errors,[]);
  console.log('PASS Crown. Solo, replay, local pair, joint and empty awards, review, keyboard, restart and mobile layout.');
}finally{await browser.close();}

