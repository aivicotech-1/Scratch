const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium}=require('../scratch-editor/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1365,height:643},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://localhost:8601');
 await page.getByRole('button',{name:/open junior/i}).click();
 const frame=page.frameLocator('iframe[title="Blocks Orbit Junior"]');
 const b=name=>frame.getByRole('button',{name,exact:true});
 await b('Motion').waitFor();assert.equal(await frame.locator('#cats button[aria-pressed]').count(),6);
 await b('Add extension').click();await b('Face detection').click();await b('Analyse image').waitFor();
 await b('Events').click();await b('When green flag').click();await b('Pen').click();await b('Pen down').click();
 await b('Motion').click();const tile=frame.locator('#palette').getByRole('button',{name:'Move right',exact:true});
 await tile.dragTo(frame.locator('.chain').first(),{targetPosition:{x:107,y:15}});
 assert.equal(await frame.locator('.chain .piece').count(),3);
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 let p=await saved();assert.deepEqual(p.scenes[0].sprites[0].scripts[0].blocks.map(x=>x.op),['flag','pendown','right']);
 const pix=()=>frame.locator('#stage').evaluate(el=>el.toDataURL());
 const before=await pix();await b('Green flag').click();await page.waitForTimeout(1200);assert.notEqual(await pix(),before);
 await b('Reset stage').click();assert.equal(await pix(),before);
 await b('Undo').click();assert.equal(await frame.locator('.chain .piece').count(),2);await b('Redo').click();
 await b('Add character').click();await b('🐱').click();await b('Add scene').click();await b('Light green').click();
 const promise=page.waitForEvent('download');await b('Save').click();const file=await (await promise).path();
 await frame.locator('#file').setInputFiles(file);await page.waitForTimeout(300);p=await saved();
 assert.equal(p.scenes.length,2);assert.equal(p.scenes[0].sprites.length,2);
 await b('Home').click();await page.getByRole('button',{name:/open junior/i}).click();await frame.locator('#stage').waitFor();
 assert.equal((await saved()).scenes.length,2);assert.deepEqual(errors,[]);
 console.log('PASS: welcome, horizontal drag-and-snap, flag, movement, pen, reset, undo/redo, scenes, characters, project download/import, persistence');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

