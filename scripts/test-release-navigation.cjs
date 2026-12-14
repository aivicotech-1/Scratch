const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=root+'/.cache/temp';const {chromium}=require(root+'/scratch-editor/node_modules/playwright');
const positions=new Map();
const report={date:new Date().toISOString().slice(0,10),checks:[],errors:[],personalDataUsed:false};const pass=n=>{report.checks.push(n);console.log('PASS '+n);};
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{
 const p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(25000);p.on('pageerror',e=>report.errors.push(e.message));
 await p.goto('http://localhost:8601/#welcome');await p.getByRole('heading',{name:'What would you like to create?'}).waitFor({timeout:120000});
 for(const [mode,name,ready]of [['blocks','Blocks','.blocklySvg'],['junior','Junior Blocks','#cats button'],['python','Python Editor','#pe-input'],['notebook','Python Notebook','#notebook-cells'],['paint','Paint','#paint-art'],['xr','3D and XR Studio','#xr-create'],['ml','Machine Learning','#ml-new']]){
  await p.getByRole('button',{name:'Open '+name,exact:true}).click();await p.waitForURL('**/#'+mode);
  let frame=p;if(mode!=='blocks'){await p.locator('iframe:visible').waitFor();frame=await p.locator('iframe:visible').contentFrame();}
  await frame.locator(ready).first().waitFor({timeout:120000});console.log('OPEN '+mode);
  const logo=frame.locator('img[alt="Blocks Orbit"]:visible').first(),home=mode==='blocks'?frame.getByRole('button',{name:'⌂ Home',exact:true}):frame.getByRole('button',{name:/Home|home/});
  await logo.waitFor();await logo.evaluate(e=>e.decode());assert(await logo.evaluate(e=>e.complete&&e.naturalWidth>0));
  const bar=frame.locator('.orbit-topbar');
  await bar.waitFor();
  for (const width of [1440,1366,1351,1250,1151,1024,851,768,701,540,390,320]) {
   await p.setViewportSize({width,height:900});
   await bar.evaluate(h=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const geometry=await bar.evaluate(h=>{
    const box=selector=>{const r=h.querySelector(selector).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round);};
    return {width:h.scrollWidth,height:h.offsetHeight,background:getComputedStyle(h).backgroundColor,logo:box('.orbit-mark'),home:box('.orbit-home')};
   });
   const context=mode+' at '+width+'px '+JSON.stringify(geometry);
   assert(geometry.width<=width+1,context);
   assert.equal(geometry.height,60,context);
   assert.equal(geometry.background,'rgb(16, 35, 50)',context);
   const reference=positions.get(width);
   if(reference){
    assert.deepEqual(geometry.logo,reference.logo,context);
    assert.deepEqual(geometry.home,reference.home,context);
   }else positions.set(width,geometry);
   if(width===390){
    const file=mode==='blocks'?bar.getByRole('button',{name:'File menu'}):bar.getByText('File',{exact:true}).first();
    await file.click();
    const menuItem=bar.locator('details[open]:not(.orbit-more) > div button:visible, .dd button:visible, [class*="menu-bar_menu-bar-menu_"] [class*="menu_menu-item_"]:visible').first();
    await menuItem.waitFor({timeout:6000});
    const item=await menuItem.boundingBox();
    assert(item && item.x>=0 && item.x+item.width<=width+1 && item.y>0 && item.y<900,context+' File menu '+JSON.stringify(item));
    await p.keyboard.press('Escape');
    await p.mouse.move(2,65);
    await menuItem.waitFor({state:'hidden',timeout:3000});
    const more=bar.locator('.orbit-more');
    await more.locator('summary').click();
    const board=more.locator('#board,#bdBtn,[aria-label="Select board"]');
    const connect=more.locator('#connect,#cnBtn,[aria-label="Connect board"]');
    for(const control of [board,connect,more.locator('a[href="/credits.html"]')])assert(await control.isVisible(),context);
    assert.equal(await more.locator('#paint-signin:visible,#paint-language:visible,#xr-signin:visible,#xr-language:visible').count(),0);
    const menu=await more.locator(':scope > div').boundingBox();
    assert(menu.x>=0 && menu.x+menu.width<=width+1,context);
    await p.keyboard.press('Escape');
    assert.equal(await more.evaluate(el=>el.open),false,context);
    await more.locator('summary').click();
    await board.click();
    const dialog=frame.locator('dialog[open], [role="dialog"]:visible, .modal:visible, #ov:not([hidden])').first();
    await dialog.waitFor({timeout:5000});
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden',timeout:5000});
   }
  }
  await p.setViewportSize({width:1440,height:900});
  await bar.locator('a[href="/credits.html"]').waitFor();
  await bar.locator('#board,#bdBtn,[aria-label="Select board"]').waitFor();
  if(mode==='python'||mode==='notebook'){
   // The compact Board action loads the settings gear on demand.
   const gear=bar.locator('#bdBtn + .orbit-board-gear');
   await gear.waitFor({state:'attached'});
   assert(await gear.evaluate(el=>!el.closest('.orbit-more')),mode+' settings stranded in More');
   assert.equal(await bar.locator('.orbit-board-gear').count(),1);
  }
  await p.screenshot({path:root+'/.cache/final-release-check/'+mode+'.png'});
  await home.click();await p.waitForURL('**/#welcome');await p.getByRole('heading',{name:'What would you like to create?'}).waitFor();pass(name+': welcome entry, matching branded header at 12 widths, compact Board menu, and Home return');
 }
 await p.getByRole('button',{name:'Open Blocks',exact:true}).click();await p.locator('.blocklySvg').first().waitFor();await p.getByRole('button',{name:'Home',exact:true}).click();await p.waitForURL('**/#welcome');pass('Blocks logo Home button returns to the workspace chooser');
 await p.getByRole('button',{name:'Open 3D and XR Studio',exact:true}).click();const xr=p.frameLocator('iframe:visible');await xr.locator('#xr-create').waitFor();
 const f=p.frames().find(f=>f.url().includes('/creative/index.html'));
 await f.evaluate(()=>{const M=StudioXRModel,x=M.project('Release navigation');x.objects=[M.object('box',{name:'Navigation cube'})];localStorage.setItem('blocks-orbit.xr.projects.v1',JSON.stringify([x]));});
 await p.reload();await xr.locator('.xr-project-open').filter({hasText:'Release navigation'}).click();await xr.locator('#xr-layers .xr-tree-label[title="Navigation cube"]').click();await xr.getByRole('spinbutton',{name:'position X',exact:true}).fill('3');await xr.getByRole('spinbutton',{name:'position X',exact:true}).press('Tab');
 await xr.getByRole('button',{name:'Home',exact:true}).click();await xr.getByRole('dialog').getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(new URL(p.url()).hash,'#xr');
 await xr.getByRole('button',{name:'Home',exact:true}).click();await xr.getByRole('dialog').getByRole('button',{name:'Save and leave',exact:true}).click();await p.waitForURL('**/#welcome');
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('blocks-orbit.xr.projects.v1'))[0]);assert.equal(saved.objects[0].position[0],3);pass('XR Home protects unsaved edits: Cancel stays, Save and leave persists the scene');
 assert.deepEqual(report.errors,[]);report.pass=true;
}catch(e){report.pass=false;report.failure=e.stack;throw e;}finally{fs.writeFileSync(root+'/research/validation/release-navigation.json',JSON.stringify(report,null,2));await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
