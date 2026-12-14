// Uses exported copies of the user's models in an isolated browser context.
// Private model datasets stay under .cache; the report contains no images.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const cache=path.join(root,'.cache','ml-latest-image-audio');
fs.mkdirSync(cache,{recursive:true});
process.env.TEMP=process.env.TMP=cache;
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const input=JSON.parse(fs.readFileSync(process.env.ORBIT_ML_RETRAINED_INPUT||path.join(cache,'input.json'),'utf8'));
const models=input.models,imageModel=models.find(p=>p.kind==='image'),audioModel=models.find(p=>p.kind==='audio');
assert.equal(imageModel?.trained.preprocessing?.type,'unit-vector-v1');
assert.equal(audioModel?.trained.preprocessing?.type,'audio-acoustics-v1');
const report={scope:'Actual latest image/audio model integration using saved images and silent/tone WAV files; no fresh accuracy testing',models:models.map(p=>({id:p.id,name:p.name,kind:p.kind})),checks:[],pageErrors:[]};
const reportPath=path.join(root,'research/validation/ml-latest-image-audio-integration.json');
const writeReport=()=>fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
const pass=(section,check,details={})=>{report.checks.push({section,check,pass:true,...details});writeReport();console.log('PASS '+section+': '+check);};
const fileFromData=(name,data)=>({name,mimeType:data.slice(5,data.indexOf(';')),buffer:Buffer.from(data.split(',')[1],'base64')});
const samples=input.samples.map(sample=>({...sample,model:models.find(p=>p.kind===sample.kind),file:fileFromData(sample.filename,sample.data)}));
const mediaPayload=sample=>({name:sample.file.name,type:sample.file.mimeType,data:sample.file.buffer.toString('base64')});
let browser,page;
async function compare(result,sample){
 assert.equal(result.label,sample.baseline.label,sample.name+' label changed between workspaces');
 assert(Math.abs(result.confidence-sample.baseline.confidence)<.0001,sample.name+' confidence changed between workspaces');
 assert.equal(result.scores.length,sample.baseline.scores.length);for(const score of result.scores){const prior=sample.baseline.scores.find(s=>s.label===score.label);assert(prior);assert(Math.abs(score.score-prior.score)<.0001);}
 if(sample.model.kind==='obj'){
  assert.equal(result.boxes.length,sample.baseline.boxes.length,sample.name+' box count mismatch');
  result.boxes.forEach((box,i)=>{assert.equal(box.label,sample.baseline.boxes[i].label);box.bbox.forEach((v,j)=>assert(Math.abs(v-sample.baseline.boxes[i].bbox[j])<.01));});
 }
}
async function pythonPicker(sample,notebook){
 if(notebook)await page.locator('#nb-library-list').getByRole('button',{name:'My ML models',exact:true}).click();
 else await page.locator('#pf-ml-models').click();
 const select=page.getByRole('combobox',{name:'Saved ML model'});
 await select.locator('option').filter({hasText:sample.model.name}).waitFor({state:'attached'});
 const ids=await select.locator('option').evaluateAll(options=>options.map(o=>o.value));
 assert(models.every(model=>ids.includes(model.id)),'A retrained model is absent from the picker');
 await select.selectOption(sample.model.id);
 await page.locator('.orbit-ml-dialog input[type=file]').setInputFiles(sample.file);
 await page.getByRole('button',{name:'Add example',exact:true}).click();
 if(notebook){
  const id=await page.evaluate(()=>OrbitNotebookUI.selected());
  const code=await page.evaluate(id=>StudioPython.getNotebook().find(c=>c.id===id).source,id);
  assert(code.includes(sample.model.id));return {id,code};
 }
 const editor=page.getByRole('textbox',{name:'Python source code',exact:true});
 const code=await editor.inputValue();assert(code.includes(sample.model.id));return {code,editor};
}
const resultCode='\nimport json\nprint("INTEGRATION_RESULT=" + json.dumps(result))\n';
function parseResult(text){const match=text.match(/INTEGRATION_RESULT=(\{[^\r\n]+\})/);assert(match,'No Python prediction result: '+text.slice(-1800));return JSON.parse(match[1]);}
async function section(name,run){try{await run();}catch(error){report.checks.push({section:name,pass:false,error:error.stack||error.message});writeReport();console.error('FAIL '+name+': '+error.message);}}
(async()=>{
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',downloadsPath:cache,args:['--disk-cache-dir='+path.join(cache,'browser-cache')]});
 try{
  page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(30000);
  await page.exposeFunction('forbiddenMediaRequest',()=>{report.mediaRequests=(report.mediaRequests||0)+1;});
  await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{await window.forbiddenMediaRequest();throw Error('Capture devices are disabled for file-input tests');};});
  page.on('pageerror',error=>{report.pageErrors.push({url:page.url(),message:error.message});});
  await page.goto('http://localhost:8601/creative/index.html?editor=ml',{waitUntil:'domcontentloaded'});
  await page.locator('#ml-new').waitFor({timeout:120000});
  await page.evaluate(async projects=>{
   const R=await import('/creative/ml-runtime.js');await R.listModels();
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('blocks-orbit.ml.v1',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
   await new Promise((resolve,reject)=>{const tx=db.transaction('projects','readwrite');projects.forEach(p=>tx.objectStore('projects').put(StudioMLData.validate(p)));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
  },models);
  for(const sample of samples){
   console.log('RUN reference '+sample.name);
   sample.baseline=await page.evaluate(async({id,file})=>{
    const R=await import('/creative/ml-runtime.js');const f=new File([Uint8Array.from(atob(file.data),c=>c.charCodeAt(0))],file.name,{type:file.type});return R.predict(id,'',{file:f});
   },{id:sample.model.id,file:mediaPayload(sample)});
   if(sample.expected)assert.equal(sample.baseline.label,sample.expected,'Reference '+sample.name+' is unsuitable for this positive/negative integration check');
   else assert(sample.model.trained.labels.includes(sample.baseline.label));
   pass('Reference',sample.name,{model:sample.model.name,source:sample.source,result:sample.baseline});
  }
  await section('Blocks',async()=>{
   await page.goto('http://localhost:8601/#blocks',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:'My ML models',exact:true}).waitFor({timeout:120000});
   await page.waitForFunction(()=>{
    for(const el of document.querySelectorAll('div')){let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber$'))];while(f){if(f.memoizedProps?.vm?.runtime?._primitives?.orbitml_predict)window.integrationVM=f.memoizedProps.vm;if(f.stateNode?.workspace?.getFlyout)window.integrationWorkspace=f.stateNode.workspace;f=f.return;}}
    return !!window.integrationVM&&!!window.integrationWorkspace;
   },null,{timeout:60000});
   await page.getByRole('button',{name:'My ML models',exact:true}).click();
   await page.waitForFunction(()=>integrationWorkspace.getToolbox().getSelectedItem()?.getId()==='orbitml');
   const ids=await page.evaluate(()=>integrationWorkspace.getFlyout().getWorkspace().getAllBlocks(false).find(b=>b.type==='orbitml_menu_models').getField('models').getOptions(false).map(option=>option[1]));
   assert(models.every(model=>ids.includes(model.id)));pass('Blocks','Both retrained models appear in the palette');
   for(const sample of samples){
    const chooserPromise=page.waitForEvent('filechooser');await page.getByRole('button',{name:'ML input',exact:true}).click();const chooser=await chooserPromise;
    const dialogPromise=page.waitForEvent('dialog');await chooser.setFiles(sample.file);const dialog=await dialogPromise;const message=dialog.message();await dialog.accept();assert(message.startsWith('ML input selected:'),message);
    await page.evaluate(async id=>{
     const vm=integrationVM,project=JSON.parse(vm.toJSON()),stage=project.targets.find(t=>t.isStage),sprite=project.targets.find(t=>!t.isStage);
     stage.variables.integration=['ML result',''];stage.variables.integrationDone=['ML done',0];
     sprite.blocks={hat:{opcode:'event_whenflagclicked',next:'predict',parent:null,inputs:{},fields:{},shadow:false,topLevel:true,x:50,y:50},predict:{opcode:'orbitml_predict',next:'assign',parent:'hat',inputs:{MODEL:[1,'model'],INPUT:[1,[10,'']]},fields:{},shadow:false,topLevel:false},model:{opcode:'orbitml_menu_models',next:null,parent:'predict',inputs:{},fields:{models:[id]},shadow:true,topLevel:false},assign:{opcode:'data_setvariableto',next:'done',parent:'predict',inputs:{VALUE:[2,'details']},fields:{VARIABLE:['ML result','integration']},shadow:false,topLevel:false},details:{opcode:'orbitml_details',next:null,parent:'assign',inputs:{},fields:{},shadow:false,topLevel:false},done:{opcode:'data_setvariableto',next:null,parent:'assign',inputs:{VALUE:[1,[10,'1']]},fields:{VARIABLE:['ML done','integrationDone']},shadow:false,topLevel:false}};
     project.extensions=[...new Set([...(project.extensions||[]),'orbitml'])];await vm.loadProject(JSON.stringify(project));vm.greenFlag();
    },sample.model.id);
    await page.waitForFunction(()=>String(integrationVM.runtime.getTargetForStage().variables.integrationDone.value)==='1',null,{timeout:180000});
    const result=JSON.parse(await page.evaluate(()=>integrationVM.runtime.getTargetForStage().variables.integration.value));await compare(result,sample);
    pass('Blocks',sample.name+' file picker → green flag → result reporter',{result});
   }
  });
  await section('Python Editor',async()=>{
   await page.goto('http://localhost:8601/py-editor/index.html?editor=python',{waitUntil:'domcontentloaded'});await page.locator('#pf-ml-models').waitFor({timeout:120000});
   for(const sample of samples){
    const {editor,code}=await pythonPicker(sample,false);
    await page.locator('#pt-clear').click();await editor.fill(code+resultCode+'Sprite("Orbit").goto(73, -21)\n');await page.locator('#pt-run').click();
    await page.locator('#pt-output').getByText('Process finished.',{exact:true}).waitFor({timeout:180000});
    const output=await page.locator('#pt-output').innerText(),result=parseResult(output);await compare(result,sample);
    assert.equal(await page.locator('#px').inputValue(),'73');assert.equal(await page.locator('#py2').inputValue(),'-21');
    pass('Python Editor',sample.name+' model picker → generated example → Run → sprite response',{result});
   }
   for(const sample of samples){await page.evaluate(async({file,id})=>{
    StudioPython.setAssets({[file.name]:{type:file.type,data:file.data}});await StudioPython.request('run',{entries:['<saved input>'],code:'from orbit_ml import MLModel\nr=MLModel('+JSON.stringify(id)+').predict_file('+JSON.stringify(file.name)+')\nprint("FILE_RESULT=" + r["label"])',repl:true});
   },{id:sample.model.id,file:mediaPayload(sample)});
   assert((await page.locator('#pt-output').innerText()).includes('FILE_RESULT='+sample.baseline.label));pass('Python Editor',sample.name+' predict_file reads project assets');}
  });
  await section('Notebook',async()=>{
   await page.goto('http://localhost:8601/py-editor/index.html?editor=notebook',{waitUntil:'domcontentloaded'});await page.locator('#nb-run-selected').waitFor({timeout:120000});
   for(const sample of samples){
    const {id,code}=await pythonPicker(sample,true);
    await page.evaluate(({id,code})=>{const cells=StudioPython.getNotebook();cells.find(c=>c.id===id).source=code;StudioPython.setNotebook(cells);OrbitNotebookUI.render();OrbitNotebookUI.select(id);},{id,code:code+resultCode});
    await page.locator('#nb-run-selected').click();
    await page.waitForFunction(id=>{const cell=StudioPython.getNotebook().find(c=>c.id===id);return !StudioPython.isBusy()&&!OrbitNotebookUI.busy()&&cell.outputs.length>0;},id,{timeout:180000});
    const outputs=await page.evaluate(id=>StudioPython.getNotebook().find(c=>c.id===id).outputs,id);
    assert(!outputs.some(o=>o.output_type==='error'),JSON.stringify(outputs));const text=outputs.map(o=>typeof o.text==='string'?o.text:Array.isArray(o.text)?o.text.join(''):'').join('\n');const result=parseResult(text);await compare(result,sample);
    pass('Notebook',sample.name+' model picker → generated cell → Run → notebook output',{result});
   }
   await page.evaluate(async label=>{await StudioPython.runCell('assert model.result["label"] == '+JSON.stringify(label)+'\nprint("Retained model result passed")','ml-retained');},samples.at(-1).baseline.label);
   pass('Notebook','Model result remains usable in a subsequent cell');
  });
  assert.deepEqual(report.pageErrors,[],'Unexpected browser errors');assert.equal(report.mediaRequests||0,0);pass('Privacy','No camera or microphone requests across all editors');
 }catch(error){report.checks.push({section:'Harness',pass:false,error:error.stack||error.message});console.error(error);}
 finally{if(browser)await browser.close();report.passed=report.checks.every(c=>c.pass)&&report.pageErrors.length===0;writeReport();console.log('RESULT '+JSON.stringify({passed:report.passed,checks:report.checks.length,report:reportPath}));if(!report.passed)process.exitCode=1;}
})().catch(error=>{console.error(error);process.exitCode=1;});
