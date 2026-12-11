const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const page=await browser.newPage({viewport:{width:1298,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.text().startsWith('AUDIT:'))console.log(m.text());});
 await page.goto('http://localhost:8601/py-editor/index.html?editor=python');
 await page.waitForFunction(()=>window.OrbitSounds);
 await page.locator('#tS').click();await page.locator('#orbit-choose-sound').click();
 const lib=page.locator('.orbit-sound-library');
 await page.waitForFunction(()=>document.querySelectorAll('.orbit-sound-library-grid>div').length===298);
 await page.screenshot({path:path.join(root,'.cache/python-sound-library.png')});
 await lib.getByLabel('Sound category',{exact:true}).selectOption('effects');
 assert((await lib.locator('.orbit-sound-library-grid>div').count())>0);
 assert.equal(await lib.locator('option').filter({hasText:/^Effects$/}).count(),1);
 await lib.getByLabel('Search sounds',{exact:true}).fill('zzzz-no-sound');
 assert.equal(await lib.locator('.orbit-sound-library-grid>div').count(),0);
 await lib.getByLabel('Sound category',{exact:true}).selectOption('');
 await lib.getByLabel('Search sounds',{exact:true}).fill('Bell');
 await lib.getByRole('button',{name:'Preview Bell',exact:true}).click();
 await page.waitForFunction(()=>OrbitSounds.playing>0);
 assert.equal(await lib.getByRole('button',{name:'Preview Bell',exact:true}).getAttribute('aria-pressed'),'true');
 await lib.locator('[data-stop]').click();assert.equal(await page.evaluate(()=>OrbitSounds.playing),0);
 await lib.getByRole('button',{name:'Close sound library'}).click();
 // Full offline output for every recording, plus a real playback start/stop using the production path.
 if(!process.argv.includes('--ui-only')){
 const report=await page.evaluate(async()=>{
   const {library}=await import('../junior/library-catalog.js');
   const rows=[];
   for(const item of library.sounds){
     const row={name:item.name,asset:item.asset};
     try{
       const sound={n:item.name,url:'../library-assets/'+item.asset},audio=await OrbitSounds.buffer(sound);
       row.seconds=audio.duration;row.channels=audio.numberOfChannels;row.sampleRate=audio.sampleRate;
       if(!(audio.duration>0))throw Error('Empty audio');
       const offline=new OfflineAudioContext(audio.numberOfChannels,audio.length,audio.sampleRate);
       const source=offline.createBufferSource(),gain=offline.createGain();
       source.buffer=audio;source.connect(gain);gain.connect(offline.destination);source.start();
       const rendered=await offline.startRendering();
       let sum=0,peak=0,nonfinite=0;
       for(let c=0;c<rendered.numberOfChannels;c++){
         const values=rendered.getChannelData(c);
         for(const value of values){if(!Number.isFinite(value))nonfinite++;sum+=value*value;peak=Math.max(peak,Math.abs(value));}
       }
       row.peak=peak;row.rms=Math.sqrt(sum/(rendered.length*rendered.numberOfChannels));
       if(nonfinite||!Number.isFinite(row.rms)||peak<.00001)throw Error('Silent or invalid rendered samples');
       if(rendered.length!==audio.length)throw Error('Truncated rendered sound');
       let ended=false;
       const playback=playS(item.name,[sound],true).finally(()=>{ended=true;});
       const start=performance.now();
       while(!OrbitSounds.playing&&!ended&&performance.now()-start<3000)await new Promise(r=>setTimeout(r,5));
       if(!OrbitSounds.playing&&!ended)throw Error('Playback did not start');
       await new Promise(r=>setTimeout(r,40));
       stopSnd();await playback;
       if(OrbitSounds.playing!==0)throw Error('Playback did not stop');
       row.playback='started/stopped';row.fullRender='passed';
     }catch(error){row.error=error.message;stopSnd();}
     rows.push(row);
     if(rows.length%50===0)console.log('AUDIT: '+rows.length+'/'+library.sounds.length+' recordings checked');
   }
   return {count:rows.length,rows,contextState:AC.state};
 });
 fs.writeFileSync(path.join(root,'.cache/python-all-sounds-report.json'),JSON.stringify(report,null,2));
 assert.equal(report.count,298);
 assert.deepEqual(report.rows.filter(r=>r.error),[]);
 assert.equal(report.contextState,'running');
 console.log('PASS: all 298 recordings decode, full-clip offline rendering is finite and non-silent, production playback starts/stops');
 }
 await page.locator('#orbit-choose-sound').click();
 await lib.getByLabel('Search sounds',{exact:true}).fill('Bell');
 await lib.getByRole('button',{name:'Add Bell',exact:true}).click();await lib.waitFor({state:'detached'});
 assert(await page.evaluate(()=>SND.find(s=>s.n==='Bell').url.startsWith('data:audio/wav;base64,')));
 await page.locator('#orbit-choose-sound').click();await lib.getByLabel('Search sounds',{exact:true}).fill('Bell');
 await lib.getByRole('button',{name:'Add Bell',exact:true}).click();await lib.waitFor({state:'detached'});
 assert(await page.evaluate(()=>SND.some(s=>s.n==='Bell 2')));
 await page.reload();await page.waitForFunction(()=>window.OrbitSounds);await page.locator('#tS').click();
 assert(await page.evaluate(()=>SND.some(s=>s.n==='Bell')));
 // Natural completion via Python, not just an abbreviated preview.
 await page.locator('#tP').click();
 await page.evaluate(()=>{StudioPython.writeFile('sound-library-test.py',"sprite=Sprite('Orbit')\nsprite.playsounduntildone('Bell')\nprint('sound finished')");document.getElementById('pt-clear').click();document.getElementById('pt-run').click();});
 await page.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});
 const output=await page.locator('#pt-output').innerText();assert(output.includes('sound finished'),output);assert(!output.includes('Traceback'),output);
 await page.locator('#tS').click();
 // Network failure cannot add a broken sample; retry recovers.
 const asset=await page.evaluate(async()=>{const {library}=await import('../junior/library-catalog.js');return library.sounds.find(s=>s.name==='Bell').asset;});
 await page.route('**/library-assets/'+asset,r=>r.abort());
 await page.locator('#orbit-choose-sound').click();await lib.getByLabel('Search sounds',{exact:true}).fill('Bell');
 const n=await page.evaluate(()=>SND.length);await lib.getByRole('button',{name:'Add Bell',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.orbit-sound-library [role=status]').textContent.includes('Could not add sound'));
 assert.equal(await page.evaluate(()=>SND.length),n);await page.unrouteAll();
 await lib.getByRole('button',{name:'Add Bell',exact:true}).click();await lib.waitFor({state:'detached'});
 for(const method of ['back','escape','close']){
   await page.locator('#orbit-choose-sound').click();await lib.getByLabel('Search sounds',{exact:true}).fill('Bell');
   await lib.getByRole('button',{name:'Preview Bell',exact:true}).click();
   await page.waitForFunction(()=>OrbitSounds.playing>0);
   if(method==='escape')await page.keyboard.press('Escape');else await lib.locator('[data-'+method+']').click();
   await lib.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>OrbitSounds.playing),0);
 }
 await page.setViewportSize({width:390,height:600});await page.locator('#orbit-choose-sound').click();
 await page.waitForFunction(()=>document.querySelectorAll('.orbit-sound-library-grid>div').length===298);
 assert(await lib.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth+1;}));
 await page.screenshot({path:path.join(root,'.cache/python-sound-library-mobile.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS: filters, preview/Stop, adding/unique names, reload, Python completion, missing-file retry, Back/Escape/close and mobile layout');
}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
