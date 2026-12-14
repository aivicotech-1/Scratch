// Saved-model round trips through the ML Studio UI, using private isolated
// browser profiles. Exports and sample images remain in the ignored .cache.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const cache=path.join(root,'.cache','ml-latest-image-audio-roundtrip',Date.now()+'-'+process.pid);
fs.mkdirSync(cache,{recursive:true});process.env.TEMP=process.env.TMP=cache;
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const {models,samples:inputSamples}=JSON.parse(fs.readFileSync(process.env.ORBIT_ML_RETRAINED_INPUT||path.join(root,'.cache/ml-latest-image-audio/input.json'),'utf8'));
assert.equal(models.length,2,'Expected the latest actual image and audio models');
assert(models.some(p=>p.kind==='image'&&p.trained.preprocessing?.type==='unit-vector-v1'));assert(models.some(p=>p.kind==='audio'&&p.trained.preprocessing?.type==='audio-acoustics-v1'));
const report={models:models.map(p=>({id:p.id,name:p.name,kind:p.kind})),scope:'ML Studio Save, browser restart, Export Project and Open ML Project using isolated copies of the actual retrained models',checks:[],pageErrors:[]};
const reportPath=path.join(root,'research/validation/ml-latest-image-audio-roundtrip.json');
const saveReport=()=>fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
const pass=(section,check,details={})=>{report.checks.push({section,check,pass:true,...details});saveReport();console.log('PASS '+section+': '+check);};
const dataFile=(name,data)=>({name,mimeType:data.slice(5,data.indexOf(';')),buffer:Buffer.from(data.split(',')[1],'base64')});
const samplesFor=model=>inputSamples.filter(sample=>sample.kind===model.kind).map(sample=>({...sample,file:dataFile(sample.filename,sample.data)}));
const modelCases=models.map(model=>({original:model,name:model.name+' saved copy',samples:samplesFor(model),exportPath:path.join(cache,model.kind+'.ml.json')}));
let context,page;
async function launch(profile){
 context=await chromium.launchPersistentContext(path.join(cache,profile),{headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',acceptDownloads:true,downloadsPath:cache,viewport:{width:1440,height:900}});
 await context.exposeBinding('forbiddenMediaRequest',()=>{report.mediaRequests=(report.mediaRequests||0)+1;});
 await context.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{await window.forbiddenMediaRequest();throw Error('Capture devices disabled in file-input tests');};});
 page=context.pages()[0]||await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',error=>report.pageErrors.push({url:page.url(),message:error.message}));
 await page.goto('http://localhost:8601/creative/index.html?editor=ml',{waitUntil:'domcontentloaded'});await page.locator('#ml-new').waitFor({timeout:120000});
}
async function stored(){return page.evaluate(async()=>{const R=await import('/creative/ml-runtime.js');return R.listModels();});}
async function ready(){await page.waitForFunction(()=>document.getElementById('ml-studio').getAttribute('aria-busy')==='false',null,{timeout:180000});}
async function menu(id){const details=page.locator('.ml-file-menu');if(!await details.getAttribute('open')){if(!(await details.evaluate(e=>e.open)))await details.locator('summary').click();}await page.locator(id).click();}
async function home(){await menu('#ml-file-home');await page.locator('#ml-home').waitFor({state:'visible'});await ready();}
async function open(id){
 await page.locator('tr[data-project-id="'+id+'"] .ml-project-open').click();await ready();
 assert((await page.locator('#ml-status').innerText()).includes('Trained model restored'));
}
async function fileAction(button,payload,viaMenu=false){const choose=page.waitForEvent('filechooser');if(viaMenu)await menu(button);else await page.locator(button).click();await(await choose).setFiles(payload);await ready();}
async function predict(sample){
 const audio=sample.kind==='audio';await fileAction(audio?'#ml-upload-audio-test':'#ml-upload-test',sample.file);assert((await page.locator('#ml-status').innerText()).includes(audio?'Test audio loaded':'Test image loaded'));
 await page.locator('#ml-predict').click();await ready();
 assert.equal(await page.locator('#ml-status').innerText(),'Prediction complete.');return page.evaluate(()=>structuredClone(StudioML.lastResult));
}
function compare(actual,expected){
 if(expected.scores){assert.equal(actual.scores.length,expected.scores.length);actual.scores.forEach((s,i)=>{assert.equal(s.label,expected.scores[i].label);assert(Math.abs(s.score-expected.scores[i].score)<.0001);});}
 else {assert.equal(actual.boxes.length,expected.boxes.length);actual.boxes.forEach((b,i)=>{const prior=expected.boxes[i];assert.equal(b.label,prior.label);assert(Math.abs(b.score-prior.score)<.0001);b.bbox.forEach((v,j)=>assert(Math.abs(v-prior.bbox[j])<.01));});}
}
function sameContents(actual,expected){for(const field of ['kind','classes','trained','epochs','batchSize','rate','trainingRuntime','csv','mode','header','description'])assert.deepEqual(actual[field],expected[field],field+' changed during the round trip');}
async function exportProject(file){const pending=page.waitForEvent('download');await menu('#ml-export');const download=await pending;assert.equal(await download.failure(),null);await download.saveAs(file);return {data:JSON.parse(fs.readFileSync(file,'utf8')),filename:download.suggestedFilename()};}
async function importProject(file,workspace=false){
 const before=(await stored()).map(p=>p.id);await fileAction(workspace?'#ml-file-open':'#ml-import',file,workspace);
 assert.equal(await page.locator('#ml-status').innerText(),'ML project imported and saved on this device.');
 const added=(await stored()).filter(p=>!before.includes(p.id));assert.equal(added.length,1);return added[0];
}
async function rejectImport(data,name,expectedMessage){
 const before=await stored(),activeName=await page.locator('#ml-name').inputValue();
 await fileAction('#ml-file-open',{name,mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))},true);
 const status=await page.locator('#ml-status').innerText();assert.match(status,expectedMessage,status);
 assert.deepEqual(await stored(),before,'Rejected import changed saved models');assert.equal(await page.locator('#ml-name').inputValue(),activeName,'Rejected import replaced the active project');
 pass('Import validation',name+' is rejected without replacing a saved or active model',{message:status});
}
(async()=>{
 try{
  await launch('saved-profile');
  await page.evaluate(async projects=>{
   const R=await import('/creative/ml-runtime.js');await R.listModels();
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('blocks-orbit.ml.v1',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
   await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');projects.forEach(p=>tx.objectStore('projects').put(StudioMLData.validate(p)));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
  },models);await page.reload();await page.locator('#ml-new').waitFor();
  for(const item of modelCases){
   await open(item.original.id);await page.locator('#ml-name').fill(item.name);await page.locator('#ml-save-icon').click();await ready();
   assert.equal(await page.locator('#ml-status').innerText(),'Project saved on this device.');
   const saved=(await stored()).find(p=>p.id===item.original.id);assert.equal(saved.name,item.name);sameContents(saved,item.original);item.saved=saved;
   pass('Save',item.original.kind+' preserves all dataset, trained-model and preprocessing fields');
   for(const sample of item.samples){console.log('RUN initial '+sample.name);sample.baseline=await predict(sample);if(sample.expected)assert.equal(sample.baseline.scores[0].label,sample.expected);assert(sample.baseline.scores.every(s=>Number.isFinite(s.score)));pass('Prediction before round trip',sample.name,{result:sample.baseline});}
   const exported=await exportProject(item.exportPath);assert.equal(exported.filename,item.name+'.ml.json');assert.equal(exported.data.name,item.name);assert.equal(exported.data.id,item.saved.id);sameContents(exported.data,item.saved);item.exported=exported.data;
   pass('Export',item.original.kind+' downloads a complete .ml.json project with weights, samples and new metadata');await home();
  }
  await context.close();context=null;
  await launch('saved-profile');
  for(const item of modelCases){
   await open(item.original.id);assert.equal(await page.locator('#ml-name').inputValue(),item.name);sameContents((await stored()).find(p=>p.id===item.original.id),item.saved);
   for(const sample of item.samples){console.log('RUN reopened '+sample.name);const result=await predict(sample);compare(result,sample.baseline);pass('Reopen',sample.name+' prediction is unchanged after fully closing and restarting the browser');}await home();
  }
  await context.close();context=null;
  await launch('import-profile');assert.equal((await stored()).length,0);
  for(const item of modelCases){
   const imported=await importProject(item.exportPath);assert.notEqual(imported.id,item.saved.id);assert.equal(imported.name,item.name);sameContents(imported,item.saved);assert.equal(imported.usedInBlocks,false);assert.equal(imported.blockCommand,undefined);item.imported=imported;
   pass('Import',item.original.kind+' restores into an empty browser profile with a new project ID');
   for(const sample of item.samples){console.log('RUN imported '+sample.name);const result=await predict(sample);compare(result,sample.baseline);pass('Imported prediction',sample.name+' label, confidence and boxes match before export');}
   const reexport=await exportProject(path.join(cache,item.original.kind+'-reexport.ml.json'));sameContents(reexport.data,item.exported);assert.equal(reexport.data.id,imported.id);
   pass('Re-export',item.original.kind+' imported project retains all model and dataset fields');await home();
  }
  const item=modelCases.find(i=>i.original.kind==='audio'),beforeDuplicate=await stored(),duplicate=await importProject(item.exportPath);
  assert(!beforeDuplicate.some(p=>p.id===duplicate.id));sameContents(duplicate,item.saved);const afterDuplicate=await stored();assert.equal(afterDuplicate.length,beforeDuplicate.length+1);for(const original of beforeDuplicate)assert.deepEqual(afterDuplicate.find(p=>p.id===original.id),original);
  pass('Repeated import','Importing the same project again creates an independent copy without overwriting existing models');
  const badImage=structuredClone(modelCases.find(i=>i.original.kind==='image').exported);badImage.trained.preprocessing.inputDimension++;
  await rejectImport(badImage,'invalid-image-preprocessing.ml.json',/Invalid feature preprocessing/);
  const badAudio=structuredClone(item.exported);badAudio.trained.preprocessing.inputDimension=2000;
  await rejectImport(badAudio,'invalid-audio-preprocessing.ml.json',/Invalid feature preprocessing/);
  const truncated=structuredClone(item.exported);truncated.trained.weights=truncated.trained.weights.slice(0,-4);
  await rejectImport(truncated,'truncated-weights.ml.json',/incomplete/);
  await rejectImport('{broken json','invalid-json.ml.json',/JSON|property name|Unexpected/i);
  const badShape=structuredClone(item.exported);badShape.trained.topology.config.layers.find(l=>l.class_name==='Dense').config.units+=1;
  await rejectImport(badShape,'incompatible-model-shape.ml.json',/shape|weight/i);
  // A failed import must leave the current in-memory model usable as well.
  const result=await predict(item.samples[0]);compare(result,item.samples[0].baseline);pass('Import validation','The active model still predicts correctly after rejected imports');
  await context.close();context=null;await launch('import-profile');
  for(const item of modelCases){await open(item.imported.id);sameContents((await stored()).find(p=>p.id===item.imported.id),item.imported);await home();}
  pass('Imported persistence','Both imported models remain trained and reopen after restarting the destination browser');
  assert.deepEqual(report.pageErrors,[]);assert.equal(report.mediaRequests||0,0);pass('Privacy','Save/reopen and import/export never request camera or microphone access');
 }catch(error){report.checks.push({section:'Failure',pass:false,error:error.stack||error.message});console.error(error);}
 finally{if(context)await context.close();report.passed=report.checks.every(c=>c.pass)&&report.pageErrors.length===0;saveReport();console.log('RESULT '+JSON.stringify({passed:report.passed,checks:report.checks.length,report:reportPath}));if(!report.passed)process.exitCode=1;}
})().catch(error=>{console.error(error);process.exitCode=1;});
