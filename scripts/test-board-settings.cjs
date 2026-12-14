const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const cache = path.join(root, '.cache', 'board-settings');
fs.mkdirSync(cache, {recursive: true});
process.env.TEMP = process.env.TMP = cache;
const {chromium} = require(path.join(root, 'scratch-editor/node_modules/playwright'));
const origin = 'http://localhost:8601';
const models = {quarky:'Quarky',wizbot:'Wizbot',maxx:'Wizbot Maxx',arduino:'Arduino',esp32:'ESP32',microbit:'micro:bit'};
(async () => {
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(60000);
 const panel=page.locator('.orbit-board-panel'),gear=page.locator('.orbit-board-gear');
 const close=()=>page.getByRole('button',{name:'Close board panel'}).click();
 const select=id=>panel.locator('.orbit-board-grid button[value="'+id+'"]').click();
 const field=name=>panel.getByLabel(name,{exact:true});
 async function images(locator,count){
  await locator.first().waitFor();
  assert.equal(await locator.count(),count);
  await locator.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  assert(await locator.evaluateAll(images=>images.every(img=>img.naturalWidth>0 && img.offsetWidth>0)));
 }
 async function check(model){
  await panel.getByRole('heading',{name:models[model]+' Settings',exact:true}).waitFor();
  await images(panel.locator('.orbit-board-model img'),1);
  assert(await panel.getByText('Run command',{exact:true}).isDisabled());
  assert(await panel.getByText('Supported pins and connection details',{exact:true}).isVisible());
  assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }
 try{
  await page.goto(origin+'/creative/index.html?editor=paint',{waitUntil:'domcontentloaded'});
  const board=page.getByRole('button',{name:'Select board',exact:true});
  await board.click({timeout:90000});
  await images(panel.locator('.orbit-board-grid img'),6);
  await panel.screenshot({path:path.join(cache,'picker.png')});
  for(const [i,id] of Object.keys(models).entries()){
   if(i)await board.click();
   await select(id);await check(id);
   if(id==='arduino'){
    await field('Baud rate').fill('38400');
    await field('Default test pin').fill('9');
    await panel.getByRole('button',{name:'Save settings',exact:true}).click();
    await panel.screenshot({path:path.join(cache,'arduino.png')});
   }
   if(id==='esp32')assert.equal(await field('Baud rate').inputValue(),'115200');
   if(id==='quarky'){
    await field('Default movement speed').selectOption('50');
    await panel.getByRole('button',{name:'Save settings',exact:true}).click();
   }
   if(id==='microbit')assert(await panel.getByText('Apply delay via Bluetooth').isDisabled());
   await close();await gear.click();await check(id);
   if(id==='quarky')assert.equal(await field('Default movement speed').inputValue(),'50');
   if(id==='arduino'){
    assert.equal(await field('Baud rate').inputValue(),'38400');
    assert.equal(await field('Pin or analog channel').inputValue(),'9');
   }
   await close();
   console.log('PASS',id,'image, gear and settings');
  }
  await page.setViewportSize({width:390,height:740});
  await page.locator('.orbit-more summary').first().click();
  await gear.click();await check('microbit');
  await panel.screenshot({path:path.join(cache,'mobile.png')});
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1440,height:900});
  await board.click();await panel.locator('#orbit-board-select').selectOption('');
  await page.waitForFunction(()=>document.querySelector('.orbit-board-gear').hidden);
  await close();assert(await gear.isHidden());
  for(const name of ['xr','ml','python','notebook','junior','blocks']){
   const python=['python','notebook'].includes(name),jr=name==='junior';
   await page.goto(origin+(name==='blocks'?'/#blocks':jr?'/junior/index.html':(python?'/py-editor/':'/creative/')+'index.html?editor='+name),{waitUntil:'domcontentloaded'});
   await page.locator(jr?'#board':python?'#bdBtn':'[aria-label="Select board"]').click();
   if(jr){
    await images(page.locator('.board-grid img'),5);
    await page.locator('.board-grid').getByText('Wizbot').click();
    await images(page.locator('.wizbot-model-grid img'),2);
    await page.getByLabel('Back to boards').click();
    await page.locator('.board-grid').getByText('Arduino').click();
    await images(page.locator('#cats .robot-category-icon'),1);
    await page.locator('#sprites img[src$="arduino-board.svg"]').first().waitFor();
   } else {
    await images(panel.locator('.orbit-board-grid img'),6);
    await select('arduino');await check('arduino');await close();
   }
   await gear.click();await check('arduino');
   assert.equal(await field('Baud rate').inputValue(),'38400');
   if(name==='blocks'){
    await panel.getByText('Reset defaults').click();
    assert.equal(await field('Baud rate').inputValue(),'57600');
    await panel.getByRole('button',{name:'Save settings',exact:true}).click();
   }
   await close();console.log('PASS',name,'board images and settings');
  }
  assert.deepEqual(errors,[]);
 }catch(e){console.error(errors);await page.screenshot({path:path.join(cache,'failure.png'),timeout:5000}).catch(()=>{});throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
