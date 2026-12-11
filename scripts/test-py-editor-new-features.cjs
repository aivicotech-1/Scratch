const path=require('path'),root=path.resolve(__dirname,'..');
const fs=require('fs'),assert=require('assert/strict');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{for(const [name,url] of [["reference-python.sb3","https://ai.thestempedia.com/wp-content/uploads/2022/08/Costumes-in-PictoBlox-Python.sb3"]]){const file=path.join(root,'.cache',name);if(!fs.existsSync(file)){const response=await fetch(url);if(!response.ok)throw Error('Fixture download failed: '+url);fs.writeFileSync(file,Buffer.from(await response.arrayBuffer()));}}
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const p=await b.newPage({viewport:{width:1354,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitPythonArchive);
const run=async code=>{await p.evaluate(code=>{StudioPython.writeFile('test-new.py',code);document.getElementById('pt-clear').click();document.getElementById('pt-run').click()},code);await p.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});const text=await p.locator('#pt-output').innerText();assert(!text.includes('Traceback'),text);return text;};
console.log(await run("stage=Sprite('Stage')\nassert stage.backdrop('number') == 1\nsprite=Sprite('Orbit')\nsprite.gotoxy(10,20)\nsprite.right(90)\nsprite.move(10)\nassert round(sprite.x()) == 10\nassert round(sprite.y()) == 10\nsprite.setx(30)\nsprite.changey(delta_y=5)\nsprite.setsize(120)\nsprite.changesize(-20)\nassert sprite.size()==100\nsprite.switchcostume('Orbit Jump')\nassert sprite.costume('name')=='Orbit Jump'\nsprite.nextcostume()\nsprite.setrotationstyle('left-right')\nsprite.seteffect('ghost',20)\nsprite.say('Timed bubble',0.05)\nsprite.think('Persistent thought')\nprint('SPRITE PASS',sprite.x(),sprite.y())\nwith open('result.txt','w') as f: f.write('Generated output')\nwith open('pixels.bin','wb') as f: f.write(bytes([1,2,3]))"));
assert.equal(await p.evaluate(()=>StudioPython.getMetadata().files['result.txt']),'Generated output');assert.equal(await p.evaluate(()=>StudioPython.getAssets()['pixels.bin'].data),'AQID');
assert.equal(await p.locator('.bubble[data-sprite="Orbit"]').innerText(),'Persistent thought');
console.log('PASS documented Sprite commands, timed bubble, automatic text/binary collection');
const sounds=await p.evaluate(()=>{
 const first=SP[spi];first.sounds=SND;addSprite('Other','O','');selSprite(SP.length-1);
 const empty=SND.length;SND.push({...OrbitStarterSound,n:'Other sound'});const captured=StudioScene.capture();selSprite(0);const original=SND.map(s=>s.n);StudioScene.restore(captured);return {empty,original,selected:SND.map(s=>s.n),sets:StudioScene.capture().soundsBySprite};
});assert.equal(sounds.empty,0);assert(sounds.original.includes('Grunt'));assert.deepEqual(sounds.selected,['Other sound']);console.log('PASS per-sprite sound isolation and scene roundtrip');
const effect=await p.evaluate(()=>{
 const a=new AudioBuffer({length:4,numberOfChannels:1,sampleRate:8000});a.copyToChannel(new Float32Array([.1,.2,.3,.4]),0);
 const reversed=OrbitWaveform.effect(a,'reverse',0,a.duration),trim=OrbitWaveform.effect(a,'trim',1/8000,3/8000),fade=OrbitWaveform.effect(a,'fadeout',0,a.duration);
 return {reverse:[...reversed.getChannelData(0)],trim:[...trim.getChannelData(0)],last:fade.getChannelData(0)[3],wav:OrbitWaveform.wav(a).startsWith('data:audio/wav;base64,')};
});assert(Math.abs(effect.reverse[0]-.4)<.0001);assert.equal(effect.trim.length,2);assert.equal(effect.last,0);assert(effect.wav);
await p.evaluate(()=>{selSprite(0);window.tab('tS')});await p.getByRole('button',{name:'Edit Grunt',exact:true}).click();await p.locator('#wave-canvas').waitFor();await p.getByRole('button',{name:'Reverse',exact:true}).click();await p.locator('#wave-undo').click();await p.locator('#wave-name').fill('Edited Grunt');await p.locator('#wave-save').click();assert(await p.getByText('Edited Grunt',{exact:true}).isVisible());
console.log('PASS waveform effects, undo and save');
await p.evaluate(()=>OrbitBackdropPainter.open());await p.locator('#paint-name').fill('Painted test');const paint=p.frameLocator('.orbit-backdrop-paint-host iframe');await paint.getByTitle('Rectangle',{exact:true}).click();const rect=await paint.locator('canvas').first().boundingBox();await p.mouse.move(rect.x+rect.width*.4,rect.y+rect.height*.3);await p.mouse.down();await p.mouse.move(rect.x+rect.width*.6,rect.y+rect.height*.5);await p.mouse.up();await p.waitForFunction(()=>document.getElementById('paint-status').textContent.startsWith('Unsaved'));await p.locator('#paint-save').click();await p.locator('.orbit-full-painter').waitFor({state:'detached'});assert(await p.evaluate(()=>BK.some(b=>b.n==='Painted test'&&b.c.startsWith('url(data:image/png'))));
console.log('PASS backdrop canvas drawing and save');
const recording=await p.evaluate(async()=>{
 selSprite(0);const owner=SP[0],before=SND.length;window.fakeMicStopped=false;
 const originalGet=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices),OriginalRecorder=window.MediaRecorder;
 navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){window.fakeMicStopped=true}}]});
 window.MediaRecorder=class {constructor(){this.mimeType='audio/wav'}start(){}stop(){this.ondataavailable({data:new Blob([OrbitProjectAssets.decode(OrbitStarterSound.url.split(',')[1])],{type:'audio/wav'})});this.onstop();}};
 try{rec();await new Promise(resolve=>setTimeout(resolve,20));addSprite('Recording other','R','');selSprite(SP.length-1);rec();
 await new Promise((resolve,reject)=>{let tries=0;const timer=setInterval(()=>{if(owner.sounds.length===before+1){clearInterval(timer);resolve();}else if(++tries>100){clearInterval(timer);reject(Error('Recording did not save'));}},20);});
 return {owner:owner.sounds.length,before,current:SND.length,stopped:fakeMicStopped};
 }finally{navigator.mediaDevices.getUserMedia=originalGet;window.MediaRecorder=OriginalRecorder;}
});assert.equal(recording.owner,recording.before+1);assert.equal(recording.current,0);assert(recording.stopped);console.log('PASS recording stays with original sprite after switching (simulated microphone)');
const archive=await p.evaluate(async base64=>{
 const imported=await OrbitPythonArchive.parse(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer);
 StudioPython.loadMetadata(imported.project);StudioScene.restore(imported.project.scene);const output=await OrbitPythonArchive.create(),zip=await JSZip.loadAsync(output),again=await OrbitPythonArchive.parse(output);
 return {files:imported.project.files,costumes:imported.project.scene.sprites[0].costumes.length,name:imported.project.scene.sprites[0].n,paths:Object.keys(zip.files),again:again.project.files};
},fs.readFileSync(path.join(root,'.cache/reference-python.sb3')).toString('base64'));
assert(archive.files['Orbit.py']);assert.equal(archive.costumes,6);assert.equal(archive.name,'Orbit');assert(archive.paths.includes('ppy/Orbit.py'));assert.deepEqual(archive.again,archive.files);console.log('PASS official PictoBlox Python .sb3 import and Blocks Orbit archive roundtrip');
await p.screenshot({path:path.join(root,'.cache/python-new-features.png')});assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
