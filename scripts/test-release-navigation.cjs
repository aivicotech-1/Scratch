const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=root+'/.cache/temp';const {chromium}=require(root+'/scratch-editor/node_modules/playwright');
const report={date:'2026-12-11',checks:[],errors:[],personalDataUsed:false};const pass=n=>{report.checks.push(n);console.log('PASS '+n);};
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{
 const p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(25000);p.on('pageerror',e=>report.errors.push(e.message));
 await p.goto('http://localhost:8601/#welcome');await p.getByRole('heading',{name:'What would you like to create?'}).waitFor({timeout:120000});
 for(const [mode,name,ready]of [['blocks','Blocks','.blocklySvg'],['junior','Junior Blocks','#stage'],['python','Python Editor','#pe-input'],['notebook','Python Notebook','#notebook-cells'],['paint','Paint','#paint-art'],['xr','3D and XR Studio','#xr-create'],['ml','Machine Learning','#ml-new']]){
  await p.getByRole('button',{name:'Open '+name,exact:true}).click();await p.waitForURL('**/#'+mode);
  let frame=p;if(mode!=='blocks'){await p.locator('iframe:visible').waitFor();frame=await p.locator('iframe:visible').contentFrame();}
  await frame.locator(ready).first().waitFor({timeout:120000});console.log('OPEN '+mode);
  const logo=frame.locator('img[alt="Blocks Orbit"]:visible').first(),home=mode==='blocks'?frame.getByRole('button',{name:'⌂ Home',exact:true}):frame.getByRole('button',{name:/Home|home/});
  await logo.waitFor();assert(await logo.evaluate(e=>e.complete&&e.naturalWidth>0));
  for(const width of [1440,1024,768]){await p.setViewportSize({width,height:900});const r=await logo.boundingBox(),h=await home.boundingBox();assert(r&&r.x>=-1&&r.x+r.width<=width+1,mode+' logo fits '+width);assert(h&&h.x>=-1&&h.x+h.width<=width+1,mode+' Home fits '+width);}
  await p.setViewportSize({width:1440,height:900});await p.screenshot({path:root+'/.cache/final-release-check/'+mode+'.png'});
  await home.click();await p.waitForURL('**/#welcome');await p.getByRole('heading',{name:'What would you like to create?'}).waitFor();pass(name+': welcome entry, visible branded logo/Home at 1440/1024/768 px, and Home return');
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
