const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..'),{chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/junior/index.html');
 const b=name=>page.getByRole('button',{name,exact:true}),cards=()=>page.locator('#sprites .card');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 async function choose(name){await b('Board').click();const d=page.getByRole('dialog');await d.getByRole('button',{name:name.startsWith('Wizbot')?'Wizbot':name,exact:true}).click();if(name.startsWith('Wizbot'))await page.getByRole('dialog').getByRole('button',{name,exact:true}).click();}
 await cards().first().waitFor();assert.equal(await cards().count(),1);
 await choose('Quarky');assert.equal(await cards().count(),2);assert.equal(await cards().first().textContent(),'Quarky');assert.equal(await page.locator('#sprites .active').getAttribute('aria-label'),'Quarky');
 await page.locator('#sprites img').evaluateAll(es=>Promise.all(es.map(e=>e.decode())));
 assert.equal(await page.locator('#scenes .scene-thumb img').count(),2);
 let project=await saved();assert.equal(project.scenes[0].sprites[0].boardCharacter,'quarky');assert.equal(project.scenes[0].sprites[1].name,'Orbit');
 assert(await page.evaluate(async p=>(await import('./blocks.js')).validProject(p),project));
 await page.screenshot({path:path.join(root,'.cache/junior-board-character.png')});
 // A board is a normal actor: motion runs on it without moving Orbit.
 await b('Motion').click();await page.locator('#palette [data-op=right] .glyph').click();await page.locator('#scripts [data-op=right] .glyph').click();
 await choose('No board');await choose('Quarky');assert.equal(await cards().count(),2);assert.equal(await page.locator('#scripts [data-op=right]').count(),1);
 await choose('Wizbot');await choose('Wizbot Maxx');assert.equal(await cards().count(),4);
 await choose('Quarky');assert.equal(await cards().count(),4);assert.equal(await page.locator('#scripts [data-op=right]').count(),1);
 await b('Delete Quarky').click();assert.equal(await cards().count(),3);await b('Undo').click();assert.equal(await cards().count(),4);
 project=await saved();await page.reload();await cards().first().waitFor();assert.equal(await cards().count(),4);assert.equal(await page.locator('#cats .robot-category-icon').count(),0);
 await page.locator('#file').setInputFiles({name:'boards.orbitjr',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});assert.equal(await cards().count(),4);assert.equal(await page.locator('#cats .robot-category-icon').count(),0);
 await page.locator('#sprites img').evaluateAll(es=>Promise.all(es.map(e=>e.decode())));
 assert.deepEqual(errors,[]);console.log('PASS: three board characters, selected card/name/image, scene thumbnail, Orbit retained, independent scripts, duplicate prevention, delete/undo, valid portable save/import, reload without selected board.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
