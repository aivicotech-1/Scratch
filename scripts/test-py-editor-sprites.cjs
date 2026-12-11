const path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const page=await browser.newPage({viewport:{width:1354,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/py-editor/index.html?editor=python');
 await page.waitForFunction(()=>window.OrbitSpriteLibrary);
 async function choose(){await page.locator('#fwS>.fab').hover();await page.locator('#fwS-menu').getByRole('menuitem',{name:'Choose a Sprite',exact:true}).click();}
 const lib=page.locator('.orbit-sprite-library');
 await choose();await page.waitForFunction(()=>document.querySelectorAll('.orbit-sprite-card').length===63);
 const assets=await page.evaluate(async()=>{
   const {library}=await import('../junior/library-catalog.js');
   const costumes=library.sprites.flatMap(s=>s.costumes),failures=[];
   for(let i=0;i<costumes.length;i+=20)await Promise.all(costumes.slice(i,i+20).map(async c=>{
     const im=new Image();im.src='../library-assets/'+c.asset;
     try{await im.decode();if(!im.naturalWidth||!im.naturalHeight)throw Error('Zero dimensions');}catch(e){failures.push(c.asset);}
   }));
   return {count:costumes.length,failures};
 });
 assert.equal(assets.count,95);assert.deepEqual(assets.failures,[]);
 await page.screenshot({path:path.join(root,'.cache/python-sprite-library.png')});
 await lib.locator('select').selectOption('animals');
 assert((await lib.locator('.orbit-sprite-card').count())>1);
 await lib.locator('input').fill('zzzz-no-sprite');assert.equal(await lib.locator('.orbit-sprite-card').count(),0);
 await lib.locator('select').selectOption('');await lib.locator('input').fill('Fish');
 await lib.getByRole('button',{name:'Fish',exact:true}).click();await lib.waitFor({state:'detached'});
 const sprite=await page.evaluate(()=>({name:SP[spi].n,costumes:COS,scene:StudioScene.capture()}));
 assert.equal(sprite.name,'Fish');assert.equal(sprite.costumes.length,2);
 assert(sprite.costumes.every(c=>c.img.startsWith('data:image/png;base64,')&&!c.e));
 assert.equal(await page.locator('#sprl .scard.on img').count(),1);
 const beforeCostume=await page.evaluate(async()=>{await OrbitSpriteRuntime.draw(SP[spi]);return SP[spi]._canvas.toDataURL();});
 await page.evaluate(()=>{cosI=1;SP[spi].cosI=1;showCos();listSp();queueAutosave();});
 const afterCostume=await page.evaluate(async()=>{await OrbitSpriteRuntime.draw(SP[spi]);return SP[spi]._canvas.toDataURL();});
 assert.notEqual(afterCostume,beforeCostume,'Switching costumes must change stage artwork');assert(await page.locator('#stage .sprite canvas').last().isVisible());
 await page.screenshot({path:path.join(root,'.cache/python-sprite-stage.png')});
 await page.reload();await page.waitForFunction(()=>window.OrbitSpriteLibrary);
 assert.deepEqual(await page.evaluate(()=>COS),sprite.costumes);assert.equal(await page.evaluate(()=>cosI),1);
 const roundtrip=await page.evaluate(async()=>{const zip=await OrbitPythonArchive.create();return (await OrbitPythonArchive.parse(zip)).project.scene.sprites.find(s=>s.n==='Fish');});
 assert.deepEqual(roundtrip.costumes,sprite.costumes);
 console.log('PASS: 63 library choices, 95 costume assets decode, filters, image stage/cards, costumes, reload and archive roundtrip');
 // Use real Python commands with the newly selected sprite and its costumes.
 await page.evaluate(()=>{StudioPython.writeFile('library-test.py',"sprite=Sprite('Fish')\nsprite.switchcostume('Fish Swim2')\nsprite.gotoxy(50,20)\nprint('sprite library OK')");document.getElementById('pt-clear').click();document.getElementById('pt-run').click();});
 await page.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});
 const output=await page.locator('#pt-output').innerText();assert(output.includes('sprite library OK'),output);assert(!output.includes('Traceback'),output);
 assert.equal(await page.evaluate(()=>COS[cosI].n),'Fish Swim2');
 assert.equal(await page.evaluate(()=>x),50);
 await choose();await lib.locator('input').fill('Fish');await lib.getByRole('button',{name:'Fish',exact:true}).click();await lib.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>SP[spi].n),'Fish2');
 let n=await page.evaluate(()=>SP.length);
 await page.locator('#fwS>.fab').hover();await page.locator('#fwS-menu').getByRole('menuitem',{name:'Surprise',exact:true}).click();
 await page.waitForFunction(n=>SP.length===n+1,n);
 assert(await page.evaluate(()=>COS.every(c=>!!c.img&&!c.e)));
 await choose();await lib.getByRole('button',{name:'Close sprite library'}).click();await lib.waitFor({state:'detached'});
 await choose();await lib.locator('[data-back]').click();await lib.waitFor({state:'detached'});
 await choose();await page.keyboard.press('Escape');await lib.waitFor({state:'detached'});
 // A missing later costume must not leave a partially inserted sprite.
 n=await page.evaluate(()=>SP.length);
 await page.route('**/library-assets/6fbbe0a805c39047252b07c4bd5f893a.png',route=>route.abort());
 await choose();await lib.locator('input').fill('Fish');await lib.getByRole('button',{name:'Fish',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.orbit-sprite-library [role=status]').textContent.includes('Could not add sprite'));
 assert.equal(await page.evaluate(()=>SP.length),n);
 await page.unrouteAll();await lib.getByRole('button',{name:'Fish',exact:true}).click();await lib.waitFor({state:'detached'});
 console.log('PASS: Python costume/movement commands, unique names, image Surprise, Back/Escape/close, failed costume load and retry');
 await page.setViewportSize({width:390,height:600});await page.evaluate(()=>OrbitSpriteLibrary.open());
 await page.waitForFunction(()=>document.querySelectorAll('.orbit-sprite-card').length===63);
 assert(await lib.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth+1;}));
 await page.screenshot({path:path.join(root,'.cache/python-sprite-mobile.png')});
 assert.deepEqual(errors,[]);console.log('PASS: narrow chooser layout and no browser exceptions');
}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
