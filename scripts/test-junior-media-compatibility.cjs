const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.starts=0;const original=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){window.starts++;return original.apply(this,a);};});
 await p.goto('http://localhost:8601/junior/index.html');
 const fixture=await p.evaluate(async()=>{const {freshProject,validProject}=await import('./blocks.js'),{legacyAssets}=await import('./media-compatibility.js');const x=freshProject(),old=Object.keys(legacyAssets).find(s=>s.endsWith('.svg'));x.scenes[0].asset=old;const a=x.scenes[0].sprites[0];a.asset=old;a.scripts=[{x:30,y:30,blocks:[{op:'play',v:'Grunt'}]}];if(!validProject(x))throw Error('Invalid fixture');localStorage.setItem('orbit.junior.project.v1',JSON.stringify(x));return {project:x,replacement:legacyAssets[old]};});
 const requests=[];p.on('request',r=>requests.push(r.url()));await p.reload();await p.getByText('Updated library media',{exact:true}).waitFor();await p.getByRole('button',{name:'Close dialog',exact:true}).click();
 await p.waitForFunction(()=>[...document.images].some(i=>i.src.includes('/internalapi/asset/')&&i.complete&&i.naturalWidth));
 assert(requests.some(u=>u.includes(fixture.replacement)));assert(!requests.some(u=>u.includes(fixture.project.scenes[0].asset)));
 await p.locator('.chain').getByRole('button',{name:'Play sound',exact:true}).click({position:{x:15,y:18}});await p.locator('#dialog[open]').waitFor();assert.match(await p.locator('#dialog').innerText(),/sound|recording/i);assert.equal(await p.evaluate(()=>window.starts),0);await p.getByRole('button',{name:'Close dialog',exact:true}).click();
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1'))),fixture.project);
 const embedded=await p.evaluate(async()=>{const x=JSON.parse(localStorage.getItem('orbit.junior.project.v1')),c=document.createElement('canvas');c.width=c.height=10;c.getContext('2d').fillRect(0,0,10,10);x.scenes[0].image=c.toDataURL();x.scenes[0].sprites[0].image=c.toDataURL();x.scenes[0].sprites[0].scripts=[];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(x));return x;});
 await p.reload();await p.getByRole('button',{name:'Sound',exact:true}).waitFor();assert.equal(await p.getByText('Updated library media',{exact:true}).count(),0);assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1'))),embedded);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(root,'research/validation/junior-media-compatibility.json'),JSON.stringify({date:'2026-12-11',checks:['Legacy image references use reviewed alternatives','Unavailable legacy sounds explain how to choose a new recording without substituted playback','Visible closable replacement notice','Saved original references preserved','Embedded media preserved without unnecessary notice'],errors},null,2));
 console.log('PASS: legacy image alternatives and missing-sound handling, notice, saved references and embedded media preservation');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
