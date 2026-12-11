const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const out=path.join(root,'.cache/original-assets');
fs.mkdirSync(out,{recursive:true});
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
(async()=>{
 const checks=[],audit=JSON.parse(fs.readFileSync(path.join(root,'research/validation/license-audit.json')));
 for(const group of audit.copiedPictoGroups)for(const f of group.files){const file=path.join(root,f.path);assert(!fs.existsSync(file)||sha(file)!==f.sha256,'Old copied bytes remain: '+f.path);const built=path.join(root,f.path.replace('web/','web/dist/'));assert(!fs.existsSync(built)||sha(built)!==f.sha256,'Old built bytes remain: '+f.path);}
 for(const p of ['web/junior/art','web/junior/picker-art'])assert.equal(walk(path.join(root,p)).filter(p=>p.endsWith('.png')).length,0);
 assert(!fs.readFileSync(path.join(root,'web/junior/body-model.js'),'utf8').includes('loadLayersModel'));
 checks.push('Audited copied bytes absent from source/current build; legacy PNGs and proprietary sign weights removed');
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage({viewport:{width:1365,height:850}}),errors=[],failures=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failures.push(r.url());});
  await page.goto('http://localhost:8601/junior/index.html');
  const imagePaths=['web/junior/art','web/junior/picker-art'].flatMap(p=>walk(path.join(root,p))).filter(p=>p.endsWith('.svg')).map(p=>'/'+path.relative(path.join(root,'web'),p).replaceAll('\\','/'));
  await page.evaluate(async paths=>{for(const path of paths){const image=new Image();image.src=path;await image.decode();if(!image.naturalWidth)throw Error('Empty image '+path);}},imagePaths);
  assert.equal(await page.getByRole('button',{name:'Edit Orbit',exact:true}).count(),1);
  for(const name of ['Motion','Looks','Events','Control','Sound','Pen'])await page.locator('#cats').getByRole('button',{name,exact:true}).click();
  await page.locator('#cats').getByRole('button',{name:'Looks',exact:true}).click();
  await page.getByRole('button',{name:'Choose costume value',exact:true}).click();
  assert.equal(await page.locator('.costume-options button').count(),6);await page.keyboard.press('Escape');
  await page.screenshot({path:path.join(out,'junior.png')});
  checks.push(imagePaths.length+' original SVGs decoded; six Junior category palettes and mascot chooser opened');
  const sheet=await browser.newPage({viewport:{width:1200,height:950}});
  const samples=['/junior/art/tobi/standing.svg','/junior/art/tobi/walking-1.svg','/junior/art/tobi/walking-3.svg','/junior/art/tobi/jump.svg','/junior/art/quarky-board.svg','/junior/art/robots/wizbot-board.svg','/junior/art/robots/wizbot-maxx-board.svg',...['cat0','cat1','cat2','cat3','cat4','cat5'].map(n=>'/junior/art/'+n+'.svg'),...['quarky-forward','quarky-setSpeed','wizbot-advanced-drawArc','quarky-led-colourMatrix','happy','thinking','wizbot-playNote'].map(n=>'/junior/art/robots/'+n+'.svg'),...['handpose-five','handpose-L','handpose-U','handpose-ok','track-index-finger'].map(n=>'/junior/art/hands/'+n+'.svg')];
  await sheet.setContent('<body style="margin:20px;background:#eff7f7;font-family:Arial"><h1 style="color:#153c50">Blocks Orbit original artwork</h1><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:12px">'+samples.map(src=>'<figure style="margin:0;background:#235064;border-radius:16px;padding:12px;text-align:center;color:white"><img style="width:110px;height:130px;object-fit:contain" src="http://localhost:8601'+src+'"><figcaption style="font-size:11px">'+src.split('/').pop().replace('.svg','')+'</figcaption></figure>').join('')+'</div>');
  await sheet.locator('img').evaluateAll(async imgs=>Promise.all(imgs.map(i=>i.decode())));await sheet.screenshot({path:path.join(out,'artwork-sheet.png'),fullPage:true});await sheet.close();
  const fixture=process.env.ORBIT_LEGACY_STARTER_FIXTURE||path.join(out,'before/web/py-editor/starter-sprite.js');
  const legacy=fs.existsSync(fixture)?JSON.parse(fs.readFileSync(fixture,'utf8').match(/window\.OrbitPythonStarter=(\[.*?\]);/s)[1]):null;
  if(!legacy)checks.push('Legacy PNG fixture unavailable: exact old-image migration not exercised in this run');
  for(const mode of ['python','notebook']){
   const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://localhost:8601/py-editor/index.html'+(mode==='notebook'?'?editor=notebook':''));await p.waitForFunction(()=>window.StudioPython&&window.StudioScene);
   const data=await p.evaluate(()=>({name:SP[0].n,poses:SP[0].COS.map(c=>c.img),files:StudioPython.getProject().files}));assert.equal(data.name,'Orbit');assert.equal(data.poses.length,6);assert(data.files['Orbit.py']);if(legacy)assert(!legacy.some(c=>data.poses.includes(c.img)));
   if(legacy){const migration=await p.evaluate(legacy=>{const scene=StudioScene.capture();delete scene.soundsBySprite;scene.sprites[0].n='Tobi';scene.sprites[0].x=27;scene.sprites[0].costumes=legacy;scene.sprites[0].cosI=4;const custom={...structuredClone(scene.sprites[0]),n:'My art',costumes:[{n:'custom',e:'',img:OrbitPythonStarter[0].img}],cosI:0};scene.sprites.push(custom);StudioScene.restore(scene);const saved=StudioScene.capture();StudioScene.restore(JSON.parse(JSON.stringify(saved)));return {scene:StudioScene.capture(),reference:OrbitPythonStarter.map(c=>c.img)};},legacy);
   assert.equal(migration.scene.sprites[0].n,'Tobi');assert.equal(migration.scene.sprites[0].x,27);assert.equal(migration.scene.sprites[0].cosI,4);assert.deepEqual(migration.scene.sprites[0].costumes.map(c=>c.img),migration.reference);assert.equal(migration.scene.sprites[1].n,'My art');}
   await p.evaluate(()=>{StudioScene.reset();window.tab('tP');StudioPython.writeFile('Orbit.py',"sprite=Sprite('Orbit')\nsprite.move(10)\nsprite.next_costume()\nprint('original-art-run-ok')");});
   if(mode==='python'){await p.locator('#pt-run').click();await p.locator('#pt-output').getByText('original-art-run-ok',{exact:true}).waitFor({timeout:180000});await p.waitForFunction(()=>!StudioPython.isBusy());}
   else {await p.evaluate(async()=>{StudioPython.setNotebook([{id:'cell-art-test',type:'code',source:"sprite=Sprite('Orbit')\nsprite.move(10)\nsprite.next_costume()\nprint('original-art-run-ok')",outputs:[]}]);window.tab('tN');await OrbitNotebookUI.runCell('cell-art-test');});const outputs=await p.evaluate(()=>StudioPython.getNotebook()[0].outputs);assert(!outputs.some(o=>o.output_type==='error'),JSON.stringify(outputs));assert(outputs.some(o=>o.text?.includes('original-art-run-ok')));}
   assert.equal(await p.evaluate(()=>COS[cosI].n),'Orbit walking 1');
   await p.screenshot({path:path.join(out,mode+'.png')});await p.reload();await p.waitForFunction(()=>window.StudioPython&&window.StudioScene);assert.equal(await p.evaluate(()=>SP[0].n),'Orbit');
   checks.push(mode+': original mascot, six poses, '+(legacy?'exact legacy-image migration preserves names/position, JSON scene roundtrip, ':'')+'real Python movement/costume execution and reload');await p.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
  const report={date:'2026-12-11',checks,pageErrors:errors,failedResponses:failures,limitations:['Geometric gesture rules have synthetic coverage; real-camera accuracy is not certified.','Modified or differently rasterized legacy artwork inside user projects is not automatically replaced.','Block-Studio ownership and Scratch library media rights remain separate audit items.']};
  fs.writeFileSync(path.join(root,'research/validation/original-assets.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
