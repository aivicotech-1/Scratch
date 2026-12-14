const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const sounds=require(path.join(root,'web/media-library/sounds.json'));
const report={date:'2026-12-11',checks:[],errors:[],microphoneUsed:false,cameraUsed:false,mlRecordingsUsed:false};
const output=path.join(root,'research/validation/natural-sounds.json');
const pass=(name,data={})=>{report.checks.push({name,...data});console.log('PASS:',name);};
function instrument(){
 window.__starts=[];window.__media=[];window.__deviceRequests=0;
 const start=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){window.__starts.push({time:performance.now(),duration:this.buffer?.duration});return start.apply(this,args);};
 const play=HTMLMediaElement.prototype.play;
 HTMLMediaElement.prototype.play=function(...args){if(!window.__media.includes(this))window.__media.push(this);return play.apply(this,args);};
 if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{window.__deviceRequests++;throw Error('Camera/microphone disabled in sound-library tests');};
}
const base='http://localhost:8601';
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1366,height:900}});await context.addInitScript(instrument);
 const p=await context.newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>report.errors.push(e.message));
 const requests=[];p.on('request',r=>requests.push(r.url()));
 for(const mode of ['python','notebook']){
  await p.goto(base+'/py-editor/index.html?editor='+mode);await p.waitForFunction(()=>window.OrbitSounds&&window.StudioScene);await p.evaluate(()=>StudioScene.reset());
  await p.getByRole('button',{name:'Open sound library',exact:true}).click();
  const library=p.locator('.orbit-sound-library');await p.waitForFunction(()=>document.querySelectorAll('.orbit-sound-library-grid>div').length===28);
  const categories=await library.locator('select option').allTextContents();assert(categories.includes('Birds')&&categories.includes('Water'));
  await library.getByLabel('Sound category',{exact:true}).selectOption('water');assert.equal(await library.locator('.orbit-sound-library-grid>div').count(),sounds.filter(s=>s.tags.includes('water')).length);
  await library.getByLabel('Sound category',{exact:true}).selectOption('');
  for(const sound of sounds){
   await library.getByLabel('Search sounds',{exact:true}).fill(sound.name);
   const started=await p.evaluate(()=>__starts.length);
   await library.getByRole('button',{name:'Preview '+sound.name,exact:true}).click();
   await p.waitForFunction(n=>__starts.length>n,started);
   await library.locator('[data-stop]').click();assert.equal(await p.evaluate(()=>OrbitSounds.playing),0);
  }
  pass(mode+': all 28 real recordings preview and stop through the visible sound library');
  await library.getByLabel('Search sounds',{exact:true}).fill('no-matching-sound');assert.equal(await library.locator('.orbit-sound-library-grid>div').count(),0);
  await library.getByRole('button',{name:'Close sound library',exact:true}).click();
  for(const name of ['Birdsong in the Forest','Cat Meow','Flowing Stream']){
   await p.getByRole('button',{name:'Open sound library',exact:true}).click();await library.getByLabel('Search sounds',{exact:true}).fill(name);
   await library.getByRole('button',{name:'Add '+name,exact:true}).click();await library.waitFor({state:'detached'});
  }
  const original=await p.evaluate(()=>SND.map(s=>({name:s.n,url:s.url})));
  const roundtrip=await p.evaluate(async()=>{const archive=await OrbitPythonArchive.create(),parsed=await OrbitPythonArchive.parse(archive);StudioScene.restore(parsed.project.scene);return SND.map(s=>({name:s.n,url:s.url}));});
  assert.deepEqual(roundtrip,original);assert.equal(original.length,3);
  await p.reload();await p.waitForFunction(()=>window.OrbitSounds&&window.StudioScene);
  assert.deepEqual(await p.evaluate(()=>SND.map(s=>s.n)),original.map(s=>s.name));
  pass(mode+': add, project export/import, save/reopen and sound names/data preserved');
  if(mode==='python'){
   const rendered=await p.evaluate(async sounds=>{
    const rows=[];
    for(const s of sounds){
     const buffer=await OrbitSounds.buffer({n:s.name,url:'/library-assets/'+s.md5ext});
     const ctx=new OfflineAudioContext(1,buffer.length,buffer.sampleRate),source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);source.start();
     const result=await ctx.startRendering(),data=result.getChannelData(0);let peak=0,sum=0,invalid=0;
     for(const v of data){if(!Number.isFinite(v))invalid++;peak=Math.max(peak,Math.abs(v));sum+=v*v;}
     rows.push({name:s.name,duration:buffer.duration,frames:result.length,rms:Math.sqrt(sum/data.length),peak,invalid});
    }return rows;
   },sounds);
   report.fullClipRendering=rendered;assert(rendered.every(r=>r.invalid===0&&r.rms>.0005&&r.peak<.999&&r.frames>0),JSON.stringify(rendered.filter(r=>r.invalid||r.rms<=.0005||r.peak>=.999||!r.frames)));
   pass('All 28 complete clips decode and render with finite, non-silent, non-clipped samples');
  }
 }
 await p.goto(base+'/junior/index.html');await p.getByRole('button',{name:'Sound',exact:true}).click();
 await p.getByRole('button',{name:'Choose library sound',exact:true}).click();
 const library=p.locator('.orbit-natural-library');await p.waitForFunction(()=>document.querySelectorAll('.orbit-natural-grid article').length===28);
 await library.getByRole('combobox',{name:'Natural sound category'}).selectOption('water');assert.equal(await library.locator('article').count(),sounds.filter(s=>s.tags.includes('water')).length);
 await library.getByRole('combobox',{name:'Natural sound category'}).selectOption('');
 for(const sound of sounds){
  await library.getByRole('searchbox').fill(sound.name);await library.getByRole('button',{name:'Preview '+sound.name,exact:true}).click();
  await p.waitForFunction(()=>__media.some(m=>!m.paused&&m.readyState>=2));
  await library.locator('[data-stop]').click();assert(await p.evaluate(()=>__media.every(m=>m.paused)));
 }
 pass('Junior/shared HTML audio previews start and stop for all 28 recordings');
 await library.getByRole('searchbox').fill('Birdsong in the Forest');await library.getByRole('button',{name:'Choose Birdsong in the Forest',exact:true}).click();await library.waitFor({state:'detached'});
 assert((await p.getByRole('button',{name:'Play sound value',exact:true}).getAttribute('title'))!==null);
 for(const close of ['back','escape','outside']){
  await p.getByRole('button',{name:'Choose library sound',exact:true}).click();await library.getByRole('searchbox').fill('Flowing Stream');
  await library.getByRole('button',{name:'Preview Flowing Stream',exact:true}).click();await p.waitForFunction(()=>__media.some(m=>!m.paused));
  if(close==='back')await library.locator('[data-back]').click();else if(close==='escape')await p.keyboard.press('Escape');else await p.mouse.click(2,2);
  await library.waitFor({state:'detached'});assert(await p.evaluate(()=>__media.every(m=>m.paused)));
 }
 await p.getByRole('button',{name:'Choose library sound',exact:true}).click();await p.setViewportSize({width:390,height:760});
 await p.screenshot({path:path.join(root,'.cache/natural-sounds/junior-mobile.png')});
 assert(await library.evaluate(el=>el.getBoundingClientRect().left>=0&&el.getBoundingClientRect().right<=innerWidth));
 await p.keyboard.press('Escape');await p.setViewportSize({width:1366,height:900});
 pass('Junior selection, Back, Escape, outside close, stopped audio and mobile dialog bounds');
 await p.evaluate(async()=>{const {freshProject}=await import('./blocks.js');const project=freshProject();project.scenes[0].sprites[0].scripts=[{x:30,y:30,blocks:[{op:'flag'},{op:'play',v:'Sheep Bleat'},{op:'play',v:'Goat Bleat'}]}];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(project));});
 await p.reload();await p.locator('#run').click();await p.waitForFunction(()=>__starts.length>=2);const starts=await p.evaluate(()=>__starts);
 assert(starts[1].time-starts[0].time>=650);await p.locator('#stop').click();
 assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')).scenes[0].sprites[0].scripts[0].blocks[1].v==='Sheep Bleat'));
 pass('Junior executes real sound blocks in sequence and restores named sounds after reopen');
 for(const mode of ['paint','ml']){
  await p.goto(base+'/creative/index.html?editor='+mode);await p.getByRole('button',{name:'Open sound library',exact:true}).click();
  await library.getByRole('searchbox').fill('Water Splash');await library.getByRole('button',{name:'Preview Water Splash',exact:true}).click();
  await p.waitForFunction(()=>__media.some(m=>!m.paused&&m.readyState>=2));
  const pending=p.waitForEvent('download');await library.getByRole('link',{name:'Download Water Splash',exact:true}).click();const download=await pending;
  assert.equal(download.suggestedFilename(),'Water Splash.wav');assert(fs.readFileSync(await download.path()).equals(fs.readFileSync(path.join(root,'web/media-library/assets',sounds.find(s=>s.name==='Water Splash').md5ext))));
  if(mode==='paint'){
   const asset='**/library-assets/'+sounds.find(s=>s.name==='Water Splash').md5ext;
   let failed=false;
   await p.route(asset,route=>{if(!failed){failed=true;return route.fulfill({status:503,body:'Temporarily unavailable'});}return route.continue();});
   await library.getByRole('link',{name:'Download Water Splash',exact:true}).click();
   await library.getByRole('status').filter({hasText:'Could not download Water Splash. Try again.'}).waitFor();
   const retry=p.waitForEvent('download');await library.getByRole('link',{name:'Download Water Splash',exact:true}).click();
   assert.equal((await retry).suggestedFilename(),'Water Splash.wav');await p.unroute(asset);
   pass('Sound downloads report failed requests and allow a named-file retry');
   let release,entered;const waiting=new Promise(r=>entered=r),held=new Promise(r=>release=r);
   await p.route(asset,async route=>{entered();await held;await route.fulfill({contentType:'audio/wav',body:fs.readFileSync(path.join(root,'web/media-library/assets',sounds.find(s=>s.name==='Water Splash').md5ext))});});
   let lateDownloads=0;const onDownload=()=>lateDownloads++;p.on('download',onDownload);
   await library.getByRole('link',{name:'Download Water Splash',exact:true}).click();await waiting;
   await library.locator('[data-close]').click();release();await p.waitForTimeout(500);
   assert.equal(lateDownloads,0);p.off('download',onDownload);await p.unroute(asset);
   pass('Closing the library cancels a pending download');
  }else await library.locator('[data-close]').click();
  assert(await p.evaluate(()=>__media.every(m=>m.paused)));
  assert.equal(await p.evaluate(()=>__deviceRequests),0);
  pass(mode+': branded library, real playback, named WAV download and close cleanup');
 }
 await p.goto(base+'/credits.html');await p.waitForFunction(()=>document.querySelectorAll('#rows tr').length===146);await p.locator('#search').fill('BigSoundBank');assert.equal(await p.locator('#rows tr').count(),28);assert.equal(await p.locator('header img').getAttribute('alt'),'Blocks Orbit');
 const removed=require(path.join(root,'web/media-library/removed-audio.json')).assets;assert(!requests.some(u=>removed.some(r=>u.includes(r.file))));
 assert.deepEqual(report.errors,[]);pass('All new sound credits shown; no removed-audio requests, camera, microphone or ML recordings used');
 report.pass=true;
}catch(error){report.pass=false;report.failure=error.stack;throw error;}
finally{fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
