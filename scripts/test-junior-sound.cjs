const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.played=[];window.audioStops=0;window.streams=[];
  const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start=function(...args){window.played.push({duration:this.buffer.duration,rate:this.playbackRate.value});return start.apply(this,args);};
  AudioBufferSourceNode.prototype.stop=function(...args){window.audioStops++;return stop.apply(this,args);};
  const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async options=>{const stream=await get(options);window.streams.push(stream);return stream;};
 });
 await page.goto('http://localhost:8601/junior/index.html');
 const b=name=>page.getByRole('button',{name,exact:true}),palette=page.locator('#palette'),saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 await b('Sound').click();assert.equal(await palette.locator('.sound-tool svg').count(),2);
 assert.deepEqual(await palette.locator('.picture-piece').evaluateAll(es=>es.map(e=>e.dataset.op)),['play','instrument','note','speak','quiet']);
 await palette.screenshot({path:path.join(root,'.cache/junior-sound.png')});
 // Exercise actual playback through both pickers, including formerly unsupported ADPCM.
 await b('Play sound value').click();await page.getByRole('searchbox',{name:'Search sounds'}).fill('Bell');await b('Preview Bell').click();
 await page.waitForFunction(()=>window.played.length===1);await b('Bell').click();
 await palette.getByRole('button',{name:'Play sound',exact:true}).click({position:{x:15,y:18}});
 await page.locator('.chain').getByRole('button',{name:'Play sound',exact:true}).click({position:{x:15,y:18}});
 await page.waitForFunction(()=>window.played.length===2);await b('Stop scripts').click();
 await b('Choose library sound').click();await page.getByRole('searchbox').fill('Boing');await b('Preview Boing').click();await page.waitForFunction(()=>window.played.length===3);await b('Boing').click();
 assert.equal(await palette.getByRole('button',{name:'Play sound value',exact:true}).textContent(),'Boing');
 // Every instrument is selectable; the keyboard previews the selected one.
 const instrumentNames=await page.evaluate(async()=>(await import('./audio.js')).instruments.map(i=>i.name));
 for(const name of instrumentNames){await palette.getByRole('button',{name:'Instrument value',exact:true}).click();assert.equal(await page.locator('.jr-picker.instrument button').count(),21);await b(name).click();}
 const before=await page.evaluate(()=>window.played.length);await palette.getByRole('button',{name:'Play MIDI note value',exact:true}).click();await b('Higher octave').click();await b('Lower octave').click();await b('D3').click();await page.waitForFunction(n=>window.played.length>n,before);
 // Recording, preview, persistence, import/export, and microphone cleanup.
 await b('Record sound').click();await page.getByRole('textbox',{name:'Recording name'}).fill('My voice');await page.waitForTimeout(400);await b('Stop recording').click();await b('Save recording').click();
 assert(await page.evaluate(()=>window.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
 const p=await saved();assert.equal(p.recordings[0].name,'My voice');
 await palette.getByRole('button',{name:'Play sound value',exact:true}).click();await page.getByRole('searchbox',{name:'Search sounds'}).fill('My voice');const recBefore=await page.evaluate(()=>window.played.length);await b('Preview My voice').click();await page.waitForFunction(n=>window.played.length>n,recBefore);await b('My voice').click();
 const download=page.waitForEvent('download');await b('Save').click();const file=await(await download).path();await page.locator('#file').setInputFiles(file);assert.deepEqual(await saved(),p);
 await b('Record sound').click();await page.keyboard.press('Escape');await page.waitForFunction(()=>window.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended')));
 // A Stop action during a slow download must prevent deferred playback.
 await page.route('**/slow-test.wav',async route=>{await new Promise(resolve=>setTimeout(resolve,400));await route.fulfill({path:path.join(root,'web/media-library/assets/f1686e1f85e807b7f457601577be4bf2.wav')});});
 assert.equal(await page.evaluate(async()=>{const {playClip,stopNotes}=await import('./audio.js');const count=window.played.length;const pending=playClip('./slow-test.wav');stopNotes();await pending;return window.played.length-count;}),0);
 // Verify real Web Audio sources stop, including the Stop sound block in a script.
 await page.evaluate(async()=>{const {freshProject}=await import('./blocks.js');const p=freshProject();p.scenes[0].sprites[0].scripts=[{x:20,y:20,blocks:[{op:'flag'},{op:'instrument',v:12},{op:'note',v:48},{op:'play',v:'Bell'},{op:'quiet'}]}];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));});await page.reload();await b('Green flag').click();await page.waitForFunction(()=>window.played.length===2&&window.audioStops>=3);
 // Speech needs an installed OS voice. Stub only the OS boundary to test ordering,
 // text, cancellation, and failures without claiming audible headless TTS output.
 console.log('Installed browser voices:',await page.evaluate(()=>speechSynthesis.getVoices().length));
 console.log('System speech check:',await page.evaluate(async()=>{
  const {speakText,stopSpeech}=await import('./audio.js');let timer;
  try{return await Promise.race([speakText('Hello Blocks Orbit.').then(()=> 'completed'),new Promise(resolve=>{timer=setTimeout(()=>{stopSpeech();resolve('timed out');},15000);})]);}
  catch(error){return error.message;}finally{clearTimeout(timer);}
 }));
 assert(await page.evaluate(async()=>{
  const {speakText,stopSpeech}=await import('./audio.js');const synth=window.speechSynthesis;let said='',cancelled=0,utterance;
  synth.resume=()=>{};synth.speak=u=>{said=u.text;utterance=u;};synth.cancel=()=>{cancelled++;};
  let finished=false;const first=speakText('Hello Blocks Orbit').then(()=>{finished=true;});await Promise.resolve();if(finished||said!=='Hello Blocks Orbit')return false;utterance.onend();await first;
  const pending=speakText('Stop this');stopSpeech();await pending;if(cancelled!==1)return false;
  const failed=speakText('Error');utterance.onerror({error:'voice-unavailable'});try{await failed;return false;}catch(e){return e.message.includes('voice-unavailable');}
 }));
 // Narrow layouts keep the first controls visible when changing categories.
 await page.setViewportSize({width:731,height:580});await b('Motion').click();await palette.evaluate(e=>e.scrollLeft=999);await b('Sound').click();assert.equal(await palette.evaluate(e=>e.scrollLeft),0);assert(await b('Record sound').isVisible());
 await palette.screenshot({path:path.join(root,'.cache/junior-sound-narrow.png')});
 assert.deepEqual(errors,[]);console.log('PASS: Sound toolbar, both sound pickers, ADPCM playback, 21 instruments, note keyboard, recording/playback/save/import/cleanup, stop and cancellation, speech lifecycle, narrow layout.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
