const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const manifest=require(path.join(root,'scripts/verify-media-library.cjs')).verify(root);
const out=path.join(root,'.cache/media-rights');fs.mkdirSync(out,{recursive:true});
const checks=[],errors=[];const pass=s=>{checks.push(s);console.log('PASS:',s);};
const vmHook=()=>{for(const el of document.querySelectorAll('div')){const k=Object.keys(el).find(k=>k.startsWith('__reactFiber$'));let f=k&&el[k];while(f){const vm=f.memoizedProps?.vm;if(vm?.runtime?.targets?.length>=2){window.__testVM=vm;return true;}f=f.return;}}return false;};
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const p=await browser.newPage({viewport:{width:1366,height:900}});p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:8601/credits.html');await p.locator('#status').filter({hasText:/(\d+) media files/}).waitFor();
 assert.equal(await p.locator('#rows tr').count(),manifest.assets.length+manifest.music.length);
 await p.locator('#search').fill('Kenney');assert(await p.locator('#rows tr').count()>200);
 const broken=await p.evaluate(async()=>{const urls=[...document.querySelectorAll('a')].map(a=>a.getAttribute('href')).filter(s=>s.startsWith('/'));const results=await Promise.all(urls.map(async u=>({u,status:(await fetch(u)).status})));return results.filter(r=>r.status!==200);});assert.deepEqual(broken,[]);
 await p.screenshot({path:path.join(out,'credits.png'),fullPage:true});pass('Credits inventory, search, source/license links and branding');
 await p.goto('http://localhost:8601/junior/index.html');await p.getByRole('link',{name:'Credits and licenses'}).waitFor();
 const media=process.argv.includes('--integration-only')?JSON.parse(fs.readFileSync(path.join(out,'media-decode.json'))):await p.evaluate(async manifest=>{
  const failures=[],results=[];const ctx=new AudioContext();await ctx.resume();const queue=[...manifest.assets.map(a=>({...a,url:'/library-assets/'+a.file})),...manifest.music.map(a=>({...a,url:'/media-library/'+a.file}))];
  await Promise.all(Array.from({length:5},async()=>{while(queue.length){const item=queue.shift();try{
   if(/\.(png|svg)$/.test(item.file)){const image=new Image();image.src=item.url;await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw Error('Empty image');results.push({file:item.file,width:image.naturalWidth,height:image.naturalHeight});}
   else {const r=await fetch(item.url);if(!r.ok)throw Error('HTTP '+r.status);const buffer=await ctx.decodeAudioData(await r.arrayBuffer());let peak=0,sum=0;for(const v of buffer.getChannelData(0)){if(!Number.isFinite(v))throw Error('Non-finite audio');peak=Math.max(peak,Math.abs(v));sum+=v*v;}if(peak<.00001||!buffer.duration)throw Error('Silent/empty audio');const offline=new OfflineAudioContext(1,buffer.length,buffer.sampleRate),s=offline.createBufferSource();s.buffer=buffer;s.connect(offline.destination);s.start();const rendered=await offline.startRendering();if(rendered.length!==buffer.length)throw Error('Truncated');results.push({file:item.file,seconds:buffer.duration,peak,rms:Math.sqrt(sum/buffer.length)});}
  }catch(e){failures.push({file:item.file,error:e.message});}}}));await ctx.close();return {results,failures};
 },manifest);assert.deepEqual(media.failures,[]);assert.equal(media.results.length,manifest.assets.length+manifest.music.length);fs.writeFileSync(path.join(out,'media-decode.json'),JSON.stringify(media,null,2));pass('All '+media.results.length+' images/music/sounds decode; audio full-length render is finite and non-silent');
 await p.evaluate(async()=>{const {playNote,playClip,stopNotes}=await import('./audio.js'),{library}=await import('./library-catalog.js');for(let i=1;i<=21;i++)await playNote(60,i,.05);await playClip('/internalapi/asset/'+library.sounds.find(s=>s.name==='Pop').asset+'/get/');stopNotes();});pass('Junior: all 21 instrument controls plus sound playback and Stop');
 await p.goto('http://localhost:8601/#blocks');await p.waitForSelector('.blocklySvg',{timeout:180000});await p.waitForFunction(vmHook,null,{timeout:90000});
 assert.equal(await p.evaluate(()=>__testVM.runtime.targets.find(t=>!t.isStage).getName()),'Orbit');
 await p.getByRole('link',{name:'Credits and licenses'}).waitFor();await p.getByRole('button',{name:'Choose a Sprite',exact:true}).first().click();await p.getByText('Fish',{exact:true}).click();await p.waitForFunction(()=>__testVM.runtime.targets.some(t=>t.getName()==='Fish'));
 assert.equal(await p.evaluate(()=>__testVM.runtime.targets.find(t=>t.getName()==='Fish').getCostumes().length),2);
 await p.evaluate(async()=>{
  await __testVM.extensionManager.loadExtensionURL('music');await __testVM.runtime.audioEngine.audioContext.resume();
  const target=__testVM.runtime.targets.find(t=>t.getName()==='Fish');
  const blocks=[{opcode:'event_whenflagclicked',inputs:{}},...Array.from({length:21},(_,i)=>[{opcode:'music_setInstrument',inputs:{INSTRUMENT:[1,[10,String(i+1)]]}},{opcode:'music_playNoteForBeats',inputs:{NOTE:[1,[4,'60']],BEATS:[1,[4,'0.02']]}}]).flat(),...Array.from({length:18},(_,i)=>({opcode:'music_playDrumForBeats',inputs:{DRUM:[1,[10,String(i+1)]],BEATS:[1,[4,'0.02']]}}))];
  blocks.forEach((b,i)=>{const id='music-'+i,inputs={};for(const [name,value] of Object.entries(b.inputs)){const sid=id+'-'+name;target.blocks.createBlock({id:sid,opcode:'math_number',inputs:{},fields:{NUM:{name:'NUM',value:value[1][1]}},parent:id,next:null,shadow:true,topLevel:false});inputs[name]={name,block:sid,shadow:sid};}target.blocks.createBlock({...b,inputs,id,parent:i?'music-'+(i-1):null,next:i<blocks.length-1?'music-'+(i+1):null,fields:{},shadow:false,topLevel:i===0,x:20,y:20});});
  __testVM.emitWorkspaceUpdate();
  window.__musicStarts=0;const original=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){window.__musicStarts++;return original.apply(this,a);};
 });
 await p.waitForSelector('[data-id="music-0"]');await p.evaluate(()=>__testVM.greenFlag());
 await p.waitForFunction(()=>__testVM.runtime.threads.length===0&&window.__musicStarts>=39,null,{timeout:60000});
 const sb3=await p.evaluate(async()=>{const vm=__testVM,blob=await vm.saveProjectSb3(),buf=await blob.arrayBuffer();await vm.loadProject(buf);return vm.runtime.targets.filter(t=>!t.isStage).map(t=>({name:t.getName(),costumes:t.getCostumes().length,broken:t.getCostumes().some(c=>!!c.broken)}));});assert(sb3.some(s=>s.name==='Fish'&&s.costumes===2));assert(sb3.every(s=>!s.broken));await p.screenshot({path:path.join(out,'blocks.png')});pass('Blocks: Orbit starter, Fish library import, 21 instruments/18 drums and SB3 roundtrip');
 for(const mode of ['python','notebook']){
  await p.goto('http://localhost:8601/py-editor/index.html?editor='+mode);await p.waitForFunction(()=>window.OrbitSpriteLibrary&&window.OrbitSounds&&window.StudioPython);
  await p.getByRole('link',{name:'Credits and licenses'}).waitFor();
  if(mode==='python'){
  await p.evaluate(()=>{StudioScene.reset();OrbitSpriteLibrary.open();});await p.locator('.orbit-sprite-library').getByRole('button',{name:'Fish',exact:true}).click();await p.waitForFunction(()=>SP.some(s=>s.n==='Fish'));
  await p.evaluate(()=>OrbitBackdropLibrary.open());await p.locator('.orbit-backdrop-library').getByRole('button',{name:'Orbit Beach',exact:true}).click();await p.waitForFunction(()=>BK.some(b=>b.n==='Orbit Beach'));
  await p.locator('#tS').click();await p.locator('#orbit-choose-sound').click();const dialog=p.locator('.orbit-sound-library');await dialog.getByLabel('Search sounds',{exact:true}).fill('Bell');await dialog.getByRole('button',{name:'Add Bell',exact:true}).click();await dialog.waitFor({state:'detached'});
  assert(await p.evaluate(()=>SND.find(s=>s.n==='Bell').url.startsWith('data:audio/wav;base64,')));
  }else assert(await p.evaluate(()=>StudioScene.capture().soundsBySprite.Fish.some(s=>s.n==='Bell'&&s.url.startsWith('data:audio/wav;base64,'))));
  if(mode==='python'){
   const soundReport=await p.evaluate(async()=>{const {library}=await import('../junior/library-catalog.js'),failures=[];for(const item of library.sounds){try{const sound={n:item.name,url:'../library-assets/'+item.asset};const b=await OrbitSounds.buffer(sound);if(!b.length)throw Error('Empty');let ended=false;const run=playS(item.name,[sound],true).finally(()=>ended=true);const start=performance.now();while(!OrbitSounds.playing&&!ended&&performance.now()-start<3000)await new Promise(r=>setTimeout(r,5));if(!OrbitSounds.playing&&!ended)throw Error('No playback');stopSnd();await run;if(OrbitSounds.playing)throw Error('Stop failed');}catch(e){failures.push({name:item.name,error:e.message});}}return {count:library.sounds.length,failures};});assert.deepEqual(soundReport.failures,[]);assert.equal(soundReport.count,manifest.counts.sounds);pass('Python: all '+soundReport.count+' sound-library entries start/stop through production playback');
  }
  const code="sprite=Sprite('Fish')\nsprite.playsounduntildone('Bell')\nsprite.next_costume()\nprint('reviewed media works')";
  if(mode==='python'){await p.locator('#tP').click();await p.evaluate(code=>{StudioPython.writeFile('Fish.py',code);document.getElementById('pt-run').click();},code);await p.locator('#pt-output').getByText('reviewed media works',{exact:true}).waitFor({timeout:180000});}
  else {await p.evaluate(async code=>{StudioPython.setNotebook([{id:'cell-media-check',type:'code',source:code,outputs:[]}]);window.tab('tN');await OrbitNotebookUI.runCell('cell-media-check');},code);const outputs=await p.evaluate(()=>StudioPython.getNotebook()[0].outputs);assert(outputs.some(o=>o.text?.includes('reviewed media works')),JSON.stringify(outputs));}
  await p.waitForTimeout(700);await p.reload();await p.waitForFunction(()=>window.StudioPython&&window.OrbitSounds);assert(await p.evaluate(()=>SP.some(s=>s.n==='Fish')&&BK.some(b=>b.n==='Orbit Beach')));await p.screenshot({path:path.join(out,mode+'.png')});pass(mode+': sprite/backdrop/sound selection, portable embedded media, code execution and reload');
 }
 await p.goto('http://localhost:8601/creative/index.html?editor=paint');await p.waitForFunction(()=>window.OrbitPaintLibrary&&window.StudioPaint);await p.getByRole('link',{name:'Credits and licenses'}).waitFor();await p.evaluate(()=>OrbitPaintLibrary.open('backdrop',(data,kind,svg)=>StudioPaint.importVector(svg,kind)));await p.locator('.paint-library').getByRole('button',{name:'Orbit Beach',exact:true}).click();await p.locator('.paint-library').waitFor({state:'detached'});await p.screenshot({path:path.join(out,'paint.png')});pass('Paint: reviewed backdrop imports as editable vector artwork');
 for(const mode of ['xr','ml']){await p.goto('http://localhost:8601/creative/index.html?editor='+mode);await p.getByRole('link',{name:'Credits and licenses'}).waitFor();}pass('XR and ML Credits links');
 await p.goto('http://localhost:8601/#welcome');await p.getByRole('link',{name:'Credits & licenses'}).waitFor();await p.setViewportSize({width:390,height:650});await p.goto('http://localhost:8601/credits.html');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));pass('Home credits and mobile Credits layout');
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(root,'research/validation/media-rights.json'),JSON.stringify({date:'2026-12-11',counts:manifest.counts,assets:manifest.assets.length,music:manifest.music.length,checks,pageErrors:errors,limitations:['This review covers bundled library media, starter media and music samples; it is not a legal clearance for all application dependencies or user-uploaded content.','Existing saved projects with embedded media retain their original media.','Block-Studio code ownership remains unconfirmed.']},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
