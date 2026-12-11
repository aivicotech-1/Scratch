const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/junior/index.html');
 const b=name=>page.getByRole('button',{name,exact:true});
 await b('Looks').click();await b('Choose costume value').click();
 const poses=page.locator('.costume-options button');assert.equal(await poses.count(),6);
 await page.getByRole('button',{name:'Next costumes',exact:true}).click();await page.waitForTimeout(350);assert(await page.locator('.costume-options').evaluate(e=>e.scrollLeft>0));
 await b('Orbit Jump').hover();await page.screenshot({path:path.join(root,'.cache/junior-tobi-picker.png')});
 await b('Orbit Jump').click();await b('Choose costume').click({position:{x:15,y:18}});
 await page.evaluate(()=>{window.drawnPoses=[];const original=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(image,...args){if(this.canvas.id==='stage'&&image.src?.includes('/art/tobi/'))window.drawnPoses.push(image.src.split('/').pop());return original.call(this,image,...args);};});
 await page.locator('.chain').getByRole('button',{name:'Choose costume',exact:true}).click({position:{x:15,y:18}});await page.waitForFunction(()=>window.drawnPoses.includes('jump.svg'));
 // Existing version-1 projects without costume lists gain all six poses.
 await page.evaluate(async()=>{const p=(await import('./blocks.js')).freshProject();p.scenes[0].sprites[0].scripts=[{x:30,y:40,blocks:[{op:'next'}]}];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));});await page.reload();
 await page.evaluate(()=>{window.drawnPoses=[];const original=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(image,...args){if(this.canvas.id==='stage'&&image.src?.includes('/art/tobi/'))window.drawnPoses.push(image.src.split('/').pop());return original.call(this,image,...args);};});
 for(const name of ['walking-1.svg','walking-2.svg','walking-3.svg','mouth-closed.svg','jump.svg','standing.svg']){
 await page.locator('.chain').getByRole('button',{name:'Next costume',exact:true}).click();await page.waitForFunction(name=>window.drawnPoses.at(-1)===name,name);await page.waitForTimeout(260);
 }
 await b('Edit Orbit').click();await b('Choose costume').click();await b('Orbit walking 2').click();
 const getProject=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 const saved=await getProject();assert.equal(saved.scenes[0].sprites[0].builtin,'walking-2');
 const download=page.waitForEvent('download');await b('Save').click();await page.locator('#file').setInputFiles(await(await download).path());assert.deepEqual(await getProject(),saved);
 assert(await page.evaluate(async p=>(await import('./blocks.js')).validProject(p),saved));
 assert.equal(await page.evaluate(async p=>{p.scenes[0].sprites[0].builtin='../bad';return(await import('./blocks.js')).validProject(p);},saved),false);
 assert.deepEqual(errors,[]);console.log('PASS: six Orbit poses, carousel, selected pose execution, full next-costume cycle, old projects, saved pose and import validation');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
