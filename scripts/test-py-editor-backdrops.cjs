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
 await page.waitForFunction(()=>window.OrbitBackdropLibrary);
 async function menu(action){
   await page.locator('#fwB>.fab').hover();
   await page.locator('#fwB-menu').getByRole('menuitem',{name:action,exact:true}).click();
 }
 await menu('Choose a Backdrop');
 const library=page.locator('.orbit-backdrop-library');
 await page.waitForFunction(()=>document.querySelectorAll('.orbit-backdrop-card').length===22);
 const assets=await page.evaluate(async()=>{
   const {library}=await import('../junior/library-catalog.js');
   return await Promise.all(library.backdrops.map(async item=>{
     const image=new Image();image.src='../library-assets/'+item.asset;
     try{await image.decode();return {name:item.name,width:image.naturalWidth,height:image.naturalHeight};}
     catch(e){return {name:item.name,error:e.message};}
   }));
 });
 assert.equal(assets.length,22);assert(assets.every(a=>a.width>0&&a.height>0),JSON.stringify(assets.filter(a=>!a.width)));
 await page.screenshot({path:path.join(root,'.cache/python-backdrop-library.png')});
 await library.locator('select').selectOption('outdoors');
 const filtered=await library.locator('.orbit-backdrop-card').count();assert(filtered>0&&filtered<22);
 await library.locator('input').fill('zzzz-no-backdrop');assert.equal(await library.locator('.orbit-backdrop-card').count(),0);
 assert.match(await library.locator('[role=status]').innerText(),/No backdrops/);
 await library.locator('input').fill('Orbit Beach');
 await library.getByRole('button',{name:'Orbit Beach',exact:true}).click();
 await library.waitFor({state:'detached'});
 const selected=await page.evaluate(async()=>{
   const backdrop=BK[bki],image=new Image();image.src=/^url\(([^)]+)\)/.exec(backdrop.c)[1];await image.decode();
   const c=document.createElement('canvas');c.width=480;c.height=360;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
   const pixels=ctx.getImageData(0,0,480,360).data,colors=new Set();
   for(let i=0;i<pixels.length;i+=400)colors.add([...pixels.slice(i,i+3)].join(','));
   return {name:backdrop.n,background:backdrop.c,colors:colors.size,scene:StudioScene.capture()};
 });
 assert.equal(selected.name,'Orbit Beach');assert(selected.background.startsWith('url(data:image/png;base64,'));assert(selected.colors>5);
 assert.equal(selected.scene.backdrops.at(-1).n,'Orbit Beach');
 await page.screenshot({path:path.join(root,'.cache/python-backdrop-stage.png')});
 await page.reload();await page.waitForFunction(()=>window.OrbitBackdropLibrary);
 assert.equal(await page.evaluate(()=>BK[bki].n),'Orbit Beach');
 assert.equal(await page.evaluate(()=>BK[bki].c),selected.background);
 const archive=await page.evaluate(async()=>{const data=await OrbitPythonArchive.create();return (await OrbitPythonArchive.parse(data)).project.scene.backdrops;});
 assert(archive.some(b=>b.n==='Orbit Beach'&&b.c===selected.background));
 console.log('PASS: 22 image assets, previews, search/category filters, selection, image pixels, recovery and archive roundtrip');
 let n=await page.evaluate(()=>BK.length);
 await menu('Surprise');await page.waitForFunction(n=>BK.length===n+1,n);
 assert(await page.evaluate(()=>BK[bki].c.startsWith('url(data:image/png;base64,')));
 await page.locator('#bkr .orbit-backdrop-add').click();
 await library.locator('[data-back]').click();assert.equal(await library.count(),0);
 await menu('Choose a Backdrop');await page.keyboard.press('Escape');assert.equal(await library.count(),0);
 await menu('Choose a Backdrop');await library.getByRole('button',{name:'Close backdrop library'}).click();assert.equal(await library.count(),0);
 // SVG backdrop conversion and unique names.
 await menu('Choose a Backdrop');await library.locator('input').fill('Orbit Football Field');await library.getByRole('button',{name:'Orbit Football Field',exact:true}).click();await library.waitFor({state:'detached'});
 await menu('Choose a Backdrop');await library.locator('input').fill('Orbit Football Field');await library.getByRole('button',{name:'Orbit Football Field',exact:true}).click();await library.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>BK[bki].n),'Orbit Football Field 2');
 await page.locator('#bkr').getByRole('button',{name:'Orbit Beach',exact:true}).click();
 assert.equal(await page.evaluate(()=>BK[bki].c),selected.background);
 // Preserve upload and painter actions.
 await menu('Paint');await page.frameLocator('iframe[title="Blocks Orbit Backdrop Paint Editor"]').locator('canvas').first().waitFor();await page.getByRole('button',{name:'Close backdrop painter'}).click();
 const chooser=page.waitForEvent('filechooser');await menu('Upload Backdrop');
 n=await page.evaluate(()=>BK.length);
 await(await chooser).setFiles({name:'Uploaded backdrop.png',mimeType:'image/png',buffer:Buffer.from(selected.background.slice('url(data:image/png;base64,'.length).split(')')[0],'base64')});
 await page.waitForFunction(n=>BK.length===n+1,n);
 assert.equal(await page.evaluate(()=>BK[bki].n),'Uploaded backdrop');
 console.log('PASS: image Surprise, SVG conversion, unique names, thumbnail switching, add, Back/Escape/close, painting and uploads');
 // Failure is recoverable and doesn't create a broken backdrop.
 await page.route('**/library-assets/5895bb117e4d79b635b8836003bcbb4b.svg',route=>route.abort());
 await menu('Choose a Backdrop');await library.locator('input').fill('Orbit Beach');
 await page.waitForFunction(()=>document.querySelector('.orbit-backdrop-card')?.disabled);
 await page.keyboard.press('Escape');await page.unrouteAll();
 await page.setViewportSize({width:390,height:600});await page.evaluate(()=>OrbitBackdropLibrary.open());
 await page.waitForFunction(()=>document.querySelectorAll('.orbit-backdrop-card').length===22);
 assert(await library.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth+1;}));
 await page.screenshot({path:path.join(root,'.cache/python-backdrop-mobile.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS: unavailable images disabled, narrow modal fits, no browser exceptions');
}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
