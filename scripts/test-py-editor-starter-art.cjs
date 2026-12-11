const assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1354,height:649}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://localhost:8601/#python');
 const f=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');await f.locator('#pe-input').waitFor();let frame=page.frames().find(x=>x.url().includes('/py-editor/index.html'));
 const oldNames=['Cat','Cat walking 1','Cat walking 2','Cat walking 3','Cat mouth','Cat jump'],oldEmoji=['🐱','😺','😸','😻','😼','🙀'];
 const saved=await frame.evaluate(({oldNames,oldEmoji})=>{
   const p=StudioPython.getProject();delete p.scene.soundsBySprite;p.scene.sprites[0].n='Sprite1';p.scene.sprites[0].x=65;p.scene.sprites[0].costumes=oldNames.map((n,i)=>({n,e:oldEmoji[i],img:''}));p.scene.sprites[0].cosI=2;
   const custom=JSON.parse(JSON.stringify(p.scene.sprites[0]));custom.n='My Cat';custom.x=-150;custom.y=-80;p.scene.sprites.push(custom);
   p.files={'Sprite1.py':"sprite = Sprite('Sprite1')\nsprite.move(10)\nprint('saved-script-ok')"};p.active='Sprite1.py';p.savedAt=Date.now()+10000;
   return p;
 },{oldNames,oldEmoji});
 await page.addInitScript(p=>{if(location.pathname.includes('/py-editor/')&&!sessionStorage.getItem('seeded-old-starter')){sessionStorage.setItem('seeded-old-starter','1');localStorage.removeItem('orbit.py-editor.scene.v1');localStorage.setItem('orbit.py-editor.python.v1',JSON.stringify(p));}},saved);
 await page.reload();await f.locator('#pe-input').waitFor();frame=page.frames().find(x=>x.url().includes('/py-editor/index.html'));
 const state=await frame.evaluate(()=>({scene:StudioScene.capture(),file:StudioPython.getActive(),code:StudioPython.getProject().files['Sprite1.py']}));
 assert.equal(state.scene.sprites[0].n,'Sprite1');assert.equal(state.scene.sprites[0].x,65);assert.equal(state.scene.sprites[0].cosI,2);assert(state.scene.sprites[0].costumes.every(c=>c.img.startsWith('data:image/png;base64,')));assert.equal(state.scene.sprites[1].costumes[0].e,'🐱');assert.match(state.code,/Sprite\('Sprite1'\)/);
 for(const sel of ['#tP svg','#pf-add svg']){assert.equal(await f.locator(sel).getAttribute('viewBox'),'0 0 128 128');assert.equal(await f.locator(sel+' path').getAttribute('fill'),'currentColor');}
 await f.locator('#pt-run').click();await f.locator('#pt-output').getByText('saved-script-ok',{exact:true}).waitFor({timeout:90000});await frame.waitForFunction(()=>!StudioPython.isBusy());assert.equal(await f.locator('#px').inputValue(),'75');
 await page.reload();await f.locator("#pe-input").waitFor();await f.locator(".stage #sp canvas").waitFor();assert(await f.locator(".stage #sp canvas").evaluate(c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)));
 await page.screenshot({path:path.join(root,'.cache/py-tobi-logo-fix.png')});assert.deepEqual(errors,[]);console.log('PASS: old saved starter becomes Orbit, custom cat preserved, names/scripts/position/costume index preserved, Python executes, reload keeps fix, both Python logos render.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
