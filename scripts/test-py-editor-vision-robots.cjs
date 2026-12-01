const path=require('path'),root=path.resolve(__dirname,'..');
const fs=require('fs'),assert=require('assert/strict');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{for(const [name,url] of [["vision-cat-dog.jpg","https://storage.googleapis.com/mediapipe-tasks/object_detector/cat_and_dog.jpg"],["vision-pose.jpg","https://storage.googleapis.com/mediapipe-assets/pose.jpg"]]){const file=path.join(root,'.cache',name);if(!fs.existsSync(file)){const response=await fetch(url);if(!response.ok)throw Error('Fixture download failed: '+url);fs.writeFileSync(file,Buffer.from(await response.arrayBuffer()));}}
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const p=await b.newPage({viewport:{width:1354,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitVision);
const suggestions=await p.evaluate(async()=>{const source='import math as m\nm.sq';return StudioPython.request('complete',{source,cursor:source.length})});assert(suggestions.some(x=>x.name==='sqrt'));console.log('PASS static module completion with signatures');
const paths=await p.evaluate(()=>{StudioPython.writeFile('data/info.txt','42');StudioPython.writeFile('data/helper.py','value=42');OrbitProjectPaths.rename('data','helpers');let blocked=false;try{OrbitProjectPaths.rename('helpers/info.txt','helpers/helper.py')}catch(_){blocked=true;}return {files:StudioPython.getMetadata().files,blocked}});assert.equal(paths.files['helpers/info.txt'],'42');assert(paths.blocked);console.log('PASS folder moves and collision prevention');
await p.evaluate(()=>{const c=StudioPython.getConfiguration();c.extensions.push('face','body','objects','robots');StudioPython.configure(c);});
async function infer(kind,file){
 const data=file?fs.readFileSync(file).toString('base64'):null;
 return p.evaluate(async({kind,data})=>{let input;if(data){input=new Image();input.src='data:image/jpeg;base64,'+data;await input.decode();const c=document.createElement('canvas');c.width=input.naturalWidth;c.height=input.naturalHeight;c.getContext('2d').drawImage(input,0,0);input=c;}else{input=document.createElement('canvas');input.width=480;input.height=360;const g=input.getContext('2d');g.fillStyle='white';g.fillRect(0,0,480,360);}return OrbitVision.detect(kind,input,.5,false);},{kind,data});
}
const objects=await infer('objects',path.join(root,'.cache/vision-cat-dog.jpg'));assert(objects.some(d=>['cat','dog'].includes(d.label)),JSON.stringify(objects));console.log('PASS real object model:',objects.map(d=>d.label).join(','));
const poses=await infer('pose',path.join(root,'.cache/vision-pose.jpg'));assert(poses.length>0);assert.equal(poses[0].landmarks.length,17);console.log('PASS real body model: 17 mapped landmarks');
for(const kind of ['faces','hands']){const result=await infer(kind);assert.equal(result.length,0);console.log('PASS '+kind+' model loads and returns no detections on blank input');}
await p.evaluate(async()=>{
 const {connection}=await OrbitPythonRobots.initialize();await connection.select('quarky');
 window.robotPackets=[];connection.link={write:async bytes=>robotPackets.push([...bytes]),remove(){},close:async()=>{}};
 connection.update({phase:'connected'});
 StudioPython.writeFile('robot-test.py','robot=Quarky()\nrobot.runrobot("FORWARD",30)\nrobot.stoprobot()\nprint("ROBOT COMMANDS PASS")');
 document.getElementById('pt-run').click();
});
await p.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});assert.match(await p.locator('#pt-output').innerText(),/ROBOT COMMANDS PASS/);const packets=await p.evaluate(()=>robotPackets);assert(packets.length>=2);console.log('PASS Python robot commands through mock binary transport',packets.map(x=>x.join(',')).join(' | '));
await p.evaluate(()=>{const c=document.createElement('div');c.id='markdown-test';document.body.append(c);OrbitMarkdown(c,'# Title\n\n**Bold** and [unsafe](javascript:alert(1))\n<script>window.markdownUnsafe=true</script>');});assert(await p.locator('#markdown-test h1').isVisible());assert.equal(await p.evaluate(()=>window.markdownUnsafe),undefined);assert.equal(await p.locator('#markdown-test a').getAttribute('href'),null);console.log('PASS Markdown formatting and active-content rejection');
await p.goto('http://localhost:8601/py-editor/index.html?editor=notebook');await p.locator('#studio-notebook').waitFor();assert.match(await p.locator('.orbit-python-label').innerText(),/Notebook/);console.log('PASS direct notebook entry');
assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
