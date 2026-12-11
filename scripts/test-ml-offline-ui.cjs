// Exercises user-facing training and persistence in isolated browser profiles.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..'),cache=path.join(root,'.cache/ml-offline-ui',String(Date.now()));
fs.mkdirSync(cache,{recursive:true});process.env.TEMP=process.env.TMP=cache;
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const models=JSON.parse(fs.readFileSync(path.join(root,'.cache/ml-offline-training/trained-models.json'),'utf8'));
const report={checks:[],pageErrors:[],mediaRequests:0},pass=name=>{report.checks.push({name,passed:true});console.log('PASS '+name);};
let context,page;
async function launch(){context=await chromium.launchPersistentContext(path.join(cache,'profile'),{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,downloadsPath:cache,viewport:{width:1440,height:900}});await context.exposeBinding('forbiddenMedia',()=>report.mediaRequests++);await context.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{await window.forbiddenMedia();throw Error('Capture disabled for offline tests');};});page=context.pages()[0];page.on('pageerror',e=>report.pageErrors.push(e.message));await page.goto('http://localhost:8601/creative/index.html?editor=ml');await page.locator('#ml-new').waitFor();}
async function ready(){await page.waitForFunction(()=>document.getElementById('ml-studio').getAttribute('aria-busy')==='false',null,{timeout:180000});}
async function menu(id){if(!await page.locator('.ml-file-menu').evaluate(e=>e.open))await page.locator('.ml-file-menu summary').click();await page.locator(id).click();}
async function stored(){return page.evaluate(async()=>(await import('/creative/ml-runtime.js')).listModels());}
async function predict(p){const input=p.kind==='text'?'I would like to eat a hamburger':p.mode==='reg'?(p.csv.split('\n')[0].split(',').length===3?'2.5,1.2':'3.7'):'-94,100020';await page.locator(p.kind==='text'?'#ml-test-text':'#ml-test-number').fill(input);await page.locator('#ml-predict').click();await ready();assert.equal(await page.locator('#ml-status').innerText(),'Prediction complete.');return page.evaluate(()=>StudioML.lastResult);}
async function exported(name){const waiting=page.waitForEvent('download');await menu('#ml-export');const download=await waiting;assert.equal(await download.failure(),null);const file=path.join(cache,name+'.ml.json');await download.saveAs(file);return JSON.parse(fs.readFileSync(file,'utf8'));}
async function importModel(p){const waiting=page.waitForEvent('filechooser');await menu('#ml-file-open');await(await waiting).setFiles({name:'test.ml.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await ready();assert.equal(await page.locator('#ml-status').innerText(),'ML project imported and saved on this device.');}
(async()=>{try{
 await launch();const saved=[];
 for(const [i,p]of models.entries()){
  const name=p.kind+' '+p.mode+' '+p.trainingRuntime+' '+i;await importModel(p);
  const prediction=await predict(p);await page.locator('#ml-save-icon').click();await ready();assert.equal(await page.locator('#ml-status').innerText(),'Project saved on this device.');
  const out=await exported('model-'+i);assert.deepEqual(out.trained,p.trained);assert.deepEqual(out.classes,p.classes);assert.equal(out.csv,p.csv);assert.equal(out.trainingRuntime,p.trainingRuntime);
  saved.push({id:out.id,p,prediction});pass(name+' UI import, prediction, save and export');
 }
 await context.close();context=null;await launch();
 for(const item of saved){await page.locator('tr[data-project-id="'+item.id+'"] .ml-project-open').click();await ready();assert.deepEqual(await predict(item.p),item.prediction);pass(item.p.kind+' '+item.p.trainingRuntime+' predictions unchanged after browser restart');await menu('#ml-file-home');await ready();}
 // Real UI selects Python, trains, and then cancels a retrain while retaining its model.
 const item=saved.find(s=>s.p.kind==='num'&&s.p.mode==='classify'&&s.p.trainingRuntime==='js');
 await page.locator('tr[data-project-id="'+item.id+'"] .ml-project-open').click();await ready();
 await page.locator('#ml-python-info').click();await ready();assert.match(await page.locator('#ml-status').innerText(),/Python training selected/);
 await page.locator('#ml-advanced summary').click();
 await page.locator('#ml-epochs').fill('80');await page.locator('#ml-train').click();await ready();assert.equal(await page.locator('#ml-training-status').innerText(),'Python training complete');
 const trainedPrediction=await predict(item.p);assert.equal(trainedPrediction.scores[0].label,'Cold');await page.locator('#ml-save-icon').click();await ready();const before=(await stored()).find(p=>p.id===item.id);assert.equal(before.trained.runtime,'python');pass('Python runtime selector, Train button, progress and actual inference');
 await page.locator('#ml-epochs').fill('500');await page.locator('#ml-train').click();await page.locator('#ml-cancel').click();await ready();assert.match(await page.locator('#ml-training-status').innerText(),/cancelled.*previous model retained/i);assert.deepEqual(await predict(item.p),trainedPrediction);await page.locator('#ml-save-icon').click();await ready();assert.deepEqual((await stored()).find(p=>p.id===item.id).trained,before.trained);pass('Cancel an active Python retrain preserves predictions and saved weights');
 await page.locator('#ml-epochs').fill('10');await page.locator('#ml-train').click();await ready();assert.equal(await page.locator('#ml-training-status').innerText(),'Python training complete');pass('Python training starts again after cancellation');
 // Invalid data is rejected in the real Python worker, not a mocked adapter.
 const invalid=await page.evaluate(async()=>{const P=await import('/creative/ml-python.js');const base={kind:'audio',regression:false,epochs:1,batchSize:4,rate:.01};const errors=[];for(const size of [2001,2031]){const entries=Array.from({length:4},(_,i)=>({features:Array(size).fill(i),target:i<2?'A':'B'}));let j=await P.pythonRequest('training',{...base,entries});while(j.status==='running'){await new Promise(r=>setTimeout(r,100));j=await P.pythonRequest('training/'+j.id);}errors.push(j);}return errors;});assert(invalid.every(j=>j.status==='failed'&&/2000.*2032/.test(j.error)));pass('Python worker rejects unsupported audio dimensions');
 assert.equal(report.mediaRequests,0);assert.deepEqual(report.pageErrors,[]);pass('No camera, microphone or page errors');
 }catch(e){report.checks.push({name:'UI workflow',passed:false,error:e.stack});throw e;}finally{await context?.close();report.passed=report.checks.filter(x=>x.passed).length;report.failed=report.checks.filter(x=>!x.passed).length;fs.writeFileSync(path.join(root,'research/validation/ml-offline-ui.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,failed:report.failed}));}})().catch(e=>{console.error(e);process.exitCode=1;});
