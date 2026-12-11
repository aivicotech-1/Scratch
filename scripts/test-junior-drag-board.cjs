const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..'),{chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:487,height:579}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/junior/studio.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+`\nexport const auditStage=()=>({actors:copy(actors.filter(a=>a.name==='Orbit')),project:copy({...project,scenes:project.scenes.map(s=>({...s,sprites:s.sprites.filter(a=>a.name==='Orbit')}))}),history:history.length});`});});
 await page.goto('http://localhost:8601/#junior');const frame=page.frameLocator('iframe');await frame.locator('#stage').waitFor();
 const editor=page.frames().find(f=>f.url().includes('/junior/index.html'));
 await editor.evaluate(async()=>window.auditStage=(await import('./studio.js')).auditStage);
 const state=()=>editor.evaluate(()=>window.auditStage()),b=name=>frame.getByRole('button',{name,exact:true}),stage=frame.locator('#stage');
 const robotNames=()=>frame.locator('#cats .robot-category-icon').evaluateAll(es=>es.map(e=>e.parentElement.getAttribute('aria-label')));
 assert.deepEqual(await robotNames(),[]);
 const p=await editor.evaluate(async()=>{const p=(await import('./blocks.js')).freshProject();p.name='Drag test';p.scenes[0].sprites[0].scripts=[{x:20,y:20,blocks:[{op:'tap'},{op:'say',v:'Tapped'}]},{x:20,y:130,blocks:[{op:'q_forward',v:1},{op:'w_stop'},{op:'count'}]}];return p;});
 await frame.locator('#file').setInputFiles({name:'drag.orbitjr',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});assert.deepEqual(await robotNames(),[],'Imported robot scripts must not enable board categories');
 assert.equal(await frame.locator('#cats').getByRole('button',{name:'Face detection',exact:true}).count(),1);
 async function choose(name){await b('Board').click();await frame.getByRole('dialog').getByRole('button',{name,exact:true}).click();if(name==='Wizbot')await frame.getByRole('dialog').getByRole('button',{name:'Wizbot',exact:true}).click();}
 await choose('Quarky');assert.deepEqual(await robotNames(),['Quarky','Quarky LED']);
 await choose('Wizbot');assert.deepEqual(await robotNames(),['Wizbot']);
 await choose('Quarky');assert.deepEqual(await robotNames(),['Quarky','Quarky LED']);
 await choose('No board');await frame.locator('#sprites').getByRole('button',{name:'Orbit',exact:true}).click();assert.deepEqual(await robotNames(),[]);assert.equal(await editor.evaluate(()=>localStorage.getItem('orbit.junior.board.v1')),null);
 assert.equal(await frame.locator('#scripts .robot-piece').count(),2,'Changing boards must preserve saved scripts');
 assert.equal(await frame.locator('#cats').getByRole('button',{name:'Face detection',exact:true}).count(),1);
 await stage.scrollIntoViewIfNeeded();await frame.locator('#paperAvatar img').evaluate(img=>img.decode());
 const point=async()=>{await stage.scrollIntoViewIfNeeded();const r=await stage.boundingBox(),a=(await state()).actors[0];return {r,x:r.x+a.x/20*r.width,y:r.y+(15-a.y)/15*r.height};};
 let start=await point(),before=await state();
 await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(start.x+45,start.y-30,{steps:6});
 let during=await state();assert(during.actors[0].x>before.actors[0].x+1,'Actor must move before release');assert(during.actors[0].y>before.actors[0].y);assert.deepEqual(during.project,before.project,'Drag preview does not save every frame');
 await page.screenshot({path:path.join(root,'.cache/junior-live-drag.png')});
 await page.mouse.up();let after=await state();assert(Math.abs(after.project.scenes[0].sprites[0].x-during.actors[0].x)<.001);assert.equal(after.history,before.history+1);assert.equal(after.actors[0].bubble,'','Dragging must not fire When tapped');
 await b('Undo').click();assert.equal((await state()).actors[0].x,before.actors[0].x);await b('Redo').click();assert(Math.abs((await state()).actors[0].x-after.actors[0].x)<.001);
 // Escape restores the drag start without creating an undo entry.
 start=await point();before=await state();await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(start.x-35,start.y+20,{steps:4});assert.notEqual((await state()).actors[0].x,before.actors[0].x);await page.keyboard.press('Escape');await page.mouse.up();assert.deepEqual((await state()).project,before.project);assert.equal((await state()).actors[0].x,before.actors[0].x);assert.equal((await state()).history,before.history);
 // A true click still runs the tap hat.
 start=await point();await page.mouse.click(start.x,start.y);await editor.waitForFunction(()=>window.auditStage().actors[0].bubble==='Tapped');
 // Pointer cancellation restores the previous position; a grab offset is retained.
 await b('Stop scripts').click();start=await point();before=await state();await page.mouse.move(start.x+5,start.y);await page.mouse.down();await page.mouse.move(start.x+35,start.y,{steps:4});assert(Math.abs((await state()).actors[0].x-before.actors[0].x-30/start.r.width*20)<.01);
 await stage.dispatchEvent('pointercancel',{pointerId:1});await page.mouse.up();assert.equal((await state()).actors[0].x,before.actors[0].x);assert.deepEqual((await state()).project,before.project);
 await choose('Quarky');assert.equal(await editor.evaluate(()=>localStorage.getItem('orbit.junior.board.v1')),null,'Selection is session-only');
 // Simulate an old installation with a remembered board before reopening.
 await editor.evaluate(()=>localStorage.setItem('orbit.junior.board.v1','wizbot'));
 await page.reload();await frame.locator('#sprites').getByRole('button',{name:'Orbit',exact:true}).click();await frame.locator('#scripts .robot-piece').nth(1).waitFor();assert.deepEqual(await robotNames(),[],'Reopening clears both current and legacy board selection');assert.equal(await frame.locator('#scripts .robot-piece').count(),2);
 assert.deepEqual(errors,[]);console.log('PASS: embedded narrow-layout live dragging before release, grab offset, exact drop persistence, undo/redo, Escape/pointer cancellation, tap events; no-board/import gating, board switching, independent face extension and saved scripts preserved.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
