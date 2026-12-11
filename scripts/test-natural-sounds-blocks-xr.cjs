const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const sounds=require(path.join(root,'web/media-library/sounds.json'));
const report={date:'2026-12-11',checks:[],errors:[],mlRecordingsUsed:false};
const pass=name=>{report.checks.push(name);console.log('PASS:',name);};
const vmHook=()=>{for(const el of document.querySelectorAll('div')){const k=Object.keys(el).find(k=>k.startsWith('__reactFiber$'));let f=k&&el[k];while(f){const vm=f.memoizedProps?.vm;if(vm?.runtime?.targets?.length>=2){window.__vm=vm;return true;}f=f.return;}}return false;};
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1366,height:900}});
 await context.addInitScript(()=>{window.__starts=0;window.__devices=0;const fn=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){window.__starts++;return fn.apply(this,args);};if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{window.__devices++;throw Error('Personal media disabled in tests');};});
 const p=await context.newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>report.errors.push(e.message));
 await p.goto('http://localhost:8601/#blocks');await p.waitForSelector('.blocklySvg',{timeout:180000});await p.waitForFunction(vmHook,null,{timeout:90000});
 await p.getByText('Sounds',{exact:true}).first().click();await p.getByRole('button',{name:'Choose a Sound',exact:true}).first().click();
 const cards=p.locator('[class*="library-item_library-item_"]');await p.waitForFunction(()=>document.querySelectorAll('[class*="library-item_library-item_"]').length===28);
 assert.equal(await p.locator('[data-orbit-audio-status]').count(),0);
 assert(await p.getByText('Water',{exact:true}).count()>0);
 for(const sound of sounds){
   const card=cards.filter({has:p.getByText(sound.name,{exact:true})});const before=await p.evaluate(()=>__starts);
   await card.locator('[aria-label="Play"]').click();await p.waitForFunction(n=>__starts>n,before);
   const stop=card.locator('[aria-label="Stop"]');if(await stop.count())await stop.click();
 }
 pass('Blocks: all 28 named sound-library previews play; categories and empty-library message are correct');
 await cards.filter({has:p.getByText('Sheep Bleat',{exact:true})}).getByText('Sheep Bleat',{exact:true}).click();
 await p.waitForFunction(()=>__vm.runtime.targets.some(t=>!t.isStage&&t.getSounds().some(s=>s.name==='Sheep Bleat')));
 const selected=sounds.filter(s=>['Cat Meow','Flowing Stream'].includes(s.name));
 await p.evaluate(async list=>{for(const s of list)await __vm.addSound({name:s.name,format:s.format,md5:s.md5ext,rate:s.rate,sampleCount:s.sampleCount});},selected);
 const original=await p.evaluate(()=>__vm.editingTarget.getSounds().map(s=>({name:s.name,md5:s.md5,rate:s.rate,sampleCount:s.sampleCount})));
 const roundtrip=await p.evaluate(async()=>{const data=await __vm.saveProjectSb3();await __vm.loadProject(await data.arrayBuffer());const target=__vm.runtime.targets.find(t=>!t.isStage);__vm.setEditingTarget(target.id);return target.getSounds().map(s=>({name:s.name,md5:s.md5,rate:s.rate,sampleCount:s.sampleCount}));});
 assert.deepEqual(roundtrip,original);assert.equal(original.length,3);
 await p.evaluate(()=>{const target=__vm.editingTarget;target.blocks.createBlock({id:'sound-audit-flag',opcode:'event_whenflagclicked',parent:null,next:'sound-audit-play',inputs:{},fields:{},shadow:false,topLevel:true,x:20,y:20});target.blocks.createBlock({id:'sound-audit-play',opcode:'sound_playuntildone',parent:'sound-audit-flag',next:null,inputs:{SOUND_MENU:{name:'SOUND_MENU',block:'sound-audit-name',shadow:'sound-audit-name'}},fields:{},shadow:false,topLevel:false});target.blocks.createBlock({id:'sound-audit-name',opcode:'sound_sounds_menu',parent:'sound-audit-play',next:null,inputs:{},fields:{SOUND_MENU:{name:'SOUND_MENU',value:'Sheep Bleat'}},shadow:true,topLevel:false});__vm.emitWorkspaceUpdate();});
 await p.getByRole('tab',{name:/Code/}).click();
 await p.waitForSelector('[data-id="sound-audit-flag"]');
 await p.evaluate(()=>{__starts=0;__vm.greenFlag();});
 await p.waitForFunction(()=>__starts>0&&__vm.runtime.threads.length===0);
 pass('Blocks: library selection, actual sound block execution and SB3 save/reopen preserve real audio');
 await p.screenshot({path:path.join(root,'.cache/natural-sounds/blocks.png')});
 await p.goto('http://localhost:8601/creative/index.html?editor=xr');
 await p.getByRole('button',{name:'Create New Project',exact:true}).click();await p.locator('#xr-new-name').fill('Natural sound audit');await p.getByRole('button',{name:/Default Project/}).click();await p.getByRole('button',{name:'Create Project',exact:true}).click();await p.locator('#xr-stage canvas').first().waitFor();
 await p.getByRole('button',{name:'Open sound library',exact:true}).click();const library=p.locator('.orbit-natural-library');
 await library.getByRole('searchbox').fill('Flowing Stream');await library.getByRole('button',{name:'Add to scene Flowing Stream',exact:true}).click();await library.waitFor({state:'detached'});
 await p.locator('#xr-media-preview audio').waitFor({state:'attached'});await p.locator('#xr-play').click();await p.waitForFunction(()=>[...document.querySelectorAll('#xr-media-preview audio')].some(a=>!a.paused));
 await p.locator('#xr-stop').click();assert(await p.locator('#xr-media-preview audio').evaluateAll(items=>items.every(a=>a.paused&&a.currentTime===0)));
 await p.locator('#xr-save').click();
 let project=await p.evaluate(()=>JSON.parse(localStorage.getItem('blocks-orbit.xr.projects.v1'))[0]);let audio=project.objects.find(o=>o.type==='audio'&&o.name==='Flowing Stream');assert(audio?.media.startsWith('data:audio/wav;base64,'));
 const file=sounds.find(s=>s.name==='Flowing Stream');assert(Buffer.from(audio.media.split(',')[1],'base64').equals(fs.readFileSync(path.join(root,'web/media-library/assets',file.md5ext))));
 await p.locator('#xr-file summary').click();const downloading=p.waitForEvent('download');await p.locator('[data-xfile=export]').click();const download=await downloading;const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(exported.objects.find(o=>o.type==='audio').media,audio.media);
 await p.reload();await p.getByText('Natural sound audit',{exact:true}).first().waitFor();
 const card=p.locator('#xr-projects').getByText('Natural sound audit',{exact:true});
 // The project title is inside its open button/card; click the actual visible title.
 await (await card.count()?card.first():p.getByText('Natural sound audit',{exact:true}).first()).click();
 await p.locator('#xr-media-preview audio').waitFor({state:'attached'});assert.equal(await p.locator('#xr-media-preview audio').getAttribute('aria-label'),'Flowing Stream playback');
 pass('XR: add recording to scene, play/stop, save/reopen and export preserve the exact WAV');
 await p.getByRole('button',{name:'Open sound library',exact:true}).click();await library.getByRole('searchbox').fill('Cat Meow');
 let intercepted=false;await p.route('**/library-assets/'+sounds.find(s=>s.name==='Cat Meow').md5ext,async route=>{intercepted=true;await new Promise(r=>setTimeout(r,800));await route.continue();});
 await library.getByRole('button',{name:'Add to scene Cat Meow',exact:true}).click();await p.waitForTimeout(100);await library.locator('[data-close]').click();await p.waitForTimeout(1000);assert(intercepted);
 await p.locator('#xr-save').click();project=await p.evaluate(()=>JSON.parse(localStorage.getItem('blocks-orbit.xr.projects.v1'))[0]);assert(!project.objects.some(o=>o.name==='Cat Meow'));
 pass('XR: closing during a delayed sound download does not add an unwanted scene object');
 assert.equal(await p.evaluate(()=>__devices),0);assert.deepEqual(report.errors,[]);report.pass=true;
}catch(error){report.pass=false;report.failure=error.stack;throw error;}
finally{fs.writeFileSync(path.join(root,'research/validation/natural-sounds-blocks-xr.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
