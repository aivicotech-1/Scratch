const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:915,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.audioStops=0;const stop=AudioBufferSourceNode.prototype.stop;AudioBufferSourceNode.prototype.stop=function(...args){window.audioStops++;return stop.apply(this,args);};});
 await page.goto('http://localhost:8601/junior/index.html');const b=name=>page.getByRole('button',{name,exact:true});await b('Sound').click();
 const before=await page.evaluate(()=>localStorage.getItem('orbit.junior.project.v1'));const selected=await b('Play sound value').textContent();
 await b('Choose library sound').click();const category=page.getByRole('combobox',{name:'Library category'});const options=await category.locator('option').allTextContents();assert.equal(options.filter(t=>/^8[ -]?bit$/i.test(t)).length,1);
 await category.selectOption('8-bit');assert.deepEqual(await page.locator('.library-card span').allTextContents(),['Video Game 1']);
 await b('Preview Video Game 1').click();await page.waitForTimeout(500);await b('← Back').click();assert(await page.locator('#dialog').evaluate(e=>!e.open));assert(await page.evaluate(()=>window.audioStops>0));assert.equal(await b('Play sound value').textContent(),selected);
 for(const close of ['button','escape','outside']){await b('Choose library sound').click();if(close==='button')await b('Close dialog').click();if(close==='escape')await page.keyboard.press('Escape');if(close==='outside')await page.mouse.click(2,2);assert(await page.locator('#dialog').evaluate(e=>!e.open));}
 assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.junior.project.v1')),before);
 await b('Play sound value').click();await b('Close sound picker').click();assert.equal(await page.locator('.sound-picker:popover-open').count(),0);
 await b('Choose library sound').click();await page.setViewportSize({width:390,height:700});await page.screenshot({path:path.join(root,'.cache/junior-library-close.png')});await b('Close dialog').click();
 // A normalized category includes entries carrying either spelling, without altering data.
 assert.deepEqual(await page.evaluate(async()=>{const {libraryView}=await import('./library-view.js');const root=libraryView([{name:'One',tags:['8bit']},{name:'Two',tags:['8-bit']}],()=>{});const select=root.querySelector('select');select.value='8-bit';select.dispatchEvent(new Event('change'));return [...root.querySelectorAll('.library-card span')].map(e=>e.textContent);}),['One','Two']);
 assert.deepEqual(errors,[]);console.log('PASS: merged 8-bit filter, both tag spellings, Back, Close, Escape, outside click, stopped preview, unchanged selection/project, close picker, mobile close.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
