const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright')),sounds=require(path.join(root,'web/media-library/sounds.json'));
const report={date:'2026-12-11',checks:[],errors:[],personalMediaUsed:false},pass=s=>{report.checks.push(s);console.log('PASS:',s);};
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1366,height:900}});p.setDefaultTimeout(25000);p.on('pageerror',e=>report.errors.push(e.message));
 await p.addInitScript(()=>{window.__starts=0;const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){window.__starts++;return start.apply(this,a);};if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{throw Error('Personal media disabled');};});
 await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitLibraryAudio&&window.StudioPython);await p.evaluate(()=>StudioScene.reset());
 await p.evaluate(sounds=>{SND=sounds.map(s=>({n:s.name,url:'/library-assets/'+s.md5ext}));document.getElementById('pe-save').click();saveRecovery();},sounds);
 await p.reload();await p.waitForFunction(()=>window.StudioPython);assert.equal(await p.evaluate(()=>SND.length),28);
 const stored=await p.evaluate(()=>({python:localStorage.getItem('orbit.py-editor.python.v1').length,scene:localStorage.getItem('orbit.py-editor.scene.v1').length}));assert(stored.python+stored.scene<1000000);report.storageBytes=stored;
 pass('All 28 library recordings save/reopen within browser storage limits');
 const json=await p.evaluate(async()=>{
  const project=StudioPython.getProject(),text=await OrbitLibraryAudio.exportJSON(project),portable=JSON.parse(text);
  const urls=[portable.scene.sounds,portable.scene.stageSounds,...Object.values(portable.scene.soundsBySprite||{})].flat().filter(Boolean).map(s=>s.url);
  StudioSceneModel.normalize(portable.scene);StudioScene.restore(portable.scene);saveRecovery();
  return {length:text.length,embedded:urls.every(s=>s.startsWith('data:audio/wav;base64,')),count:urls.length,names:SND.map(s=>s.n),references:SND.every(s=>OrbitLibraryAudio.reference(s.url))};
 });assert(json.embedded&&json.references);assert.equal(json.count,28);assert.deepEqual(json.names,sounds.map(s=>s.name));report.portableJSON=json.length;
 const archive=await p.evaluate(async()=>{const bytes=await OrbitPythonArchive.create(),parsed=await OrbitPythonArchive.parse(bytes);StudioScene.restore(parsed.project.scene);return {bytes:bytes.length,count:SND.length,compact:SND.every(s=>OrbitLibraryAudio.reference(s.url))};});assert(archive.compact);assert.equal(archive.count,28);report.archiveBytes=archive.bytes;
 pass('Full collection exports to portable JSON/SB3, imports and restores exact names without duplicate audio');
 const edited=await p.evaluate(async()=>{const bytes=new Uint8Array(await(await fetch(SND[0].url)).arrayBuffer());bytes[100]^=1;let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));const url='data:audio/wav;base64,'+btoa(text),scene=StudioScene.capture();scene.sounds=[{n:'Edited test clip',url}];OrbitLibraryAudio.compactScene(scene);let rejected=0;for(const bad of ['https://example.com/audio.wav','/library-assets/../../secret.wav','javascript:alert(1)']){const copy=StudioScene.capture();copy.sounds=[{n:'Invalid',url:bad}];try{StudioSceneModel.normalize(copy);}catch(_){rejected++;}}return {preserved:scene.sounds[0].url===url,rejected};});assert(edited.preserved);assert.equal(edited.rejected,3);
 pass('Edited audio stays embedded; arbitrary remote and unsafe sound paths remain rejected');
 for(const mode of ['python','notebook']){
  if(mode==='notebook'){await p.goto('http://localhost:8601/py-editor/index.html?editor=notebook');await p.waitForFunction(()=>window.OrbitNotebookUI);}
  const code=await p.evaluate(()=>`sprite=Sprite(${JSON.stringify(SP[spi].n)})\nsprite.playsounduntildone('Sheep Bleat')\nprint('natural sound finished')`);
  await p.evaluate(()=>__starts=0);
  if(mode==='python'){
   await p.locator('#tP').click();await p.evaluate(code=>StudioPython.writeFile('nature-sound-test.py',code),code);await p.locator('#pt-clear').click();await p.locator('#pt-run').click();
   await p.waitForFunction(()=>!StudioPython.isBusy()&&document.getElementById('pt-output').textContent.includes('natural sound finished'),null,{timeout:180000});
   assert(!(await p.locator('#pt-output').innerText()).includes('Traceback'));
  }else{
   await p.evaluate(code=>{StudioPython.setNotebook([{id:'cell-natural-sound-test',type:'code',source:code,outputs:[]}]);OrbitNotebookUI.render();},code);await p.locator('#nb-run-selected').click();
   await p.waitForFunction(()=>!StudioPython.isBusy()&&!OrbitNotebookUI.busy()&&StudioPython.getNotebook()[0].outputs.some(o=>o.text?.includes('natural sound finished')),null,{timeout:180000});
   assert(!(await p.evaluate(()=>StudioPython.getNotebook()[0].outputs)).some(o=>o.output_type==='error'));
  }
  assert(await p.evaluate(()=>__starts>0&&OrbitSounds.playing===0));pass(mode+': real Python Sprite.playsounduntildone executes and waits for natural audio completion');
 }
 // Verify failure recovery on a fresh page without the prior decoded-audio cache.
 await p.reload();await p.waitForFunction(()=>window.OrbitSounds);
 const cat=sounds.find(s=>s.name==='Cat Meow');await p.route('**/library-assets/'+cat.md5ext,r=>r.abort());
 await p.getByRole('button',{name:'Open sound library',exact:true}).click();const lib=p.locator('.orbit-sound-library');await lib.getByLabel('Search sounds',{exact:true}).fill(cat.name);
 const count=await p.evaluate(()=>SND.length);await lib.getByRole('button',{name:'Add '+cat.name,exact:true}).click();await p.waitForFunction(()=>document.querySelector('.orbit-sound-library [role=status]').textContent.includes('Could not add sound'));assert.equal(await p.evaluate(()=>SND.length),count);
 await p.unrouteAll();await lib.getByRole('button',{name:'Add '+cat.name,exact:true}).click();await lib.waitFor({state:'detached'});assert.equal(await p.evaluate(()=>SND.length),count+1);
 pass('A failed sound download adds no broken entry and can be retried successfully');
 await p.getByRole('button',{name:'Open sound library',exact:true}).click();await lib.getByLabel('Search sounds',{exact:true}).fill('');await p.screenshot({path:path.join(root,'.cache/natural-sounds/python-library.png')});await p.keyboard.press('Escape');
 await p.goto('http://localhost:8601/junior/index.html');await p.getByRole('button',{name:'Sound',exact:true}).click();await p.getByRole('button',{name:'Choose library sound',exact:true}).click();await p.setViewportSize({width:390,height:760});await p.waitForFunction(()=>document.querySelectorAll('.orbit-natural-grid article').length===28);
 const bounds=await p.locator('.orbit-natural-library>header').evaluate(el=>({header:el.getBoundingClientRect().bottom,title:el.querySelector('h2').getBoundingClientRect().bottom}));assert(bounds.title<bounds.header);await p.screenshot({path:path.join(root,'.cache/natural-sounds/junior-mobile.png')});pass('Mobile sound-library title fits within its header');
 assert.deepEqual(report.errors,[]);report.pass=true;
}catch(error){report.pass=false;report.failure=error.stack;throw error;}
finally{fs.writeFileSync(path.join(root,'research/validation/natural-sounds-storage.json'),JSON.stringify(report,null,2)+'\n');await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
