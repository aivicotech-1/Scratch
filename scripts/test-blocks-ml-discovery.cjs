const path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:8601/#ml',{waitUntil:'domcontentloaded'});
 const ml=p.frameLocator('iframe[title="Blocks Orbit Machine Learning"]');await ml.locator('#ml-new').waitFor({timeout:120000});
 await ml.locator('#ml-new').click();await ml.locator('#ml-create-name').fill('Visible numbers');await ml.getByRole('button',{name:'Numbers(C/R)',exact:true}).click();await ml.locator('#ml-create-submit').click();await ml.locator('#ml-demo').click();await ml.locator('#ml-train').click();await ml.locator('#ml-training-status').filter({hasText:'training complete'}).waitFor({timeout:120000});
 await ml.locator('#ml-save-icon').click();await ml.locator('#ml-status').filter({hasText:/saved/i}).waitFor();
 await p.evaluate(()=>location.hash='#blocks');await p.getByRole('button',{name:'My ML models',exact:true}).waitFor({timeout:120000});
 await p.waitForFunction(()=>{for(const el of document.querySelectorAll('div')){let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber$'))];while(f){if(f.memoizedProps?.vm?.runtime?._primitives?.orbitml_predict){window.testVM=f.memoizedProps.vm;}if(f.stateNode?.workspace?.getFlyout){window.testWorkspace=f.stateNode.workspace;}f=f.return;}}return !!window.testVM&&!!window.testWorkspace;},null,{timeout:60000});
 await p.getByRole('button',{name:'My ML models',exact:true}).click();
  try{await p.waitForFunction(()=>testWorkspace.getToolbox().getSelectedItem()?.getId()==='orbitml',null,{timeout:10000});}catch(e){console.log('Selection diagnostic',await p.evaluate(()=>({hash:location.hash,target:!!testVM.editingTarget,width:document.querySelector('.orbit-block-pane')?.offsetWidth,selected:testWorkspace.getToolbox().getSelectedItem()?.getId(),item:!!testWorkspace.getToolbox().getToolboxItemById('orbitml'),button:document.querySelector('.orbit-viewbar button[title*="model"]')?.title,errors:document.body.innerText.slice(-1000)})));await p.screenshot({path:root+'/.cache/ml-selection.png'});throw e;}
 const menuValue=()=>p.evaluate(()=>{const b=testWorkspace.getFlyout().getWorkspace().getAllBlocks(false).find(b=>b.type==='orbitml_predict');return b?.getInput('MODEL')?.connection.targetBlock()?.getFieldValue('models');});
 await p.waitForFunction(()=>testWorkspace.getFlyout().getWorkspace().getAllBlocks(false).some(b=>b.type==='orbitml_menu_models'&&b.getFieldValue('models')));
 const id=await menuValue();assert(id);console.log('PASS trained, saved model appears without Export Model; My ML models opens its palette');
 await p.evaluate(async id=>{
  const vm=testVM,project=JSON.parse(vm.toJSON()),stage=project.targets.find(t=>t.isStage),sprite=project.targets.find(t=>!t.isStage);
  stage.variables.mlanswer=['ML answer',''];sprite.blocks={
   hat:{opcode:'event_whenflagclicked',next:'predict',parent:null,inputs:{},fields:{},shadow:false,topLevel:true,x:50,y:50},
   predict:{opcode:'orbitml_predict',next:'assign',parent:'hat',inputs:{MODEL:[1,'model'],INPUT:[1,[10,'9,9']]},fields:{},shadow:false,topLevel:false},
   model:{opcode:'orbitml_menu_models',next:null,parent:'predict',inputs:{},fields:{models:[id]},shadow:true,topLevel:false},
   assign:{opcode:'data_setvariableto',next:null,parent:'predict',inputs:{VALUE:[2,'answer']},fields:{VARIABLE:['ML answer','mlanswer']},shadow:false,topLevel:false},
   answer:{opcode:'orbitml_answer',next:null,parent:'assign',inputs:{},fields:{},shadow:false,topLevel:false}
  };project.extensions=[...new Set([...(project.extensions||[]),'orbitml'])];await vm.loadProject(JSON.stringify(project));vm.greenFlag();
 },id);
 await p.waitForFunction(()=>testVM.runtime.getTargetForStage().variables.mlanswer.value==='large',null,{timeout:60000});
 console.log('PASS actual green-flag prediction feeds a Scratch variable');
 await p.evaluate(async()=>{const blob=await testVM.saveProjectSb3();await testVM.loadProject(new Uint8Array(await blob.arrayBuffer()));testVM.runtime.getTargetForStage().variables.mlanswer.value='';testVM.greenFlag();});
 await p.waitForFunction(()=>testVM.runtime.getTargetForStage().variables.mlanswer.value==='large',null,{timeout:60000});
 assert.equal(new URL(p.url()).hash,'#blocks');console.log('PASS saved SB3 reopens with working ML blocks and preserves the Blocks route');
 await p.getByRole('button',{name:'ML Studio',exact:true}).click();await ml.locator('.ml-project-open').filter({hasText:'Visible numbers'}).click();await ml.locator('#ml-use').click();await p.waitForURL('**/#blocks');
 await p.waitForFunction(()=>testWorkspace.getToolbox().getSelectedItem()?.getId()==='orbitml');assert.equal(await menuValue(),id);
 assert.equal(await p.evaluate(()=>testVM.runtime.getTargetForStage().variables.mlanswer.value),'large');console.log('PASS Export Model opens the ML category with the exported model selected and scripts preserved');
 await p.evaluate(async id=>{
  const db=await new Promise(r=>{const q=indexedDB.open('blocks-orbit.ml.v1');q.onsuccess=()=>r(q.result);});
  const original=await new Promise(r=>{const q=db.transaction('projects').objectStore('projects').get(id);q.onsuccess=()=>r(q.result);});
  await new Promise(r=>{const t=db.transaction('projects','readwrite');t.objectStore('projects').put({...original,id:'second-saved-model',name:'Second numbers',usedInBlocks:false});t.oncomplete=r;});db.close();
 },id);
 await p.getByRole('button',{name:'My ML models',exact:true}).click();
 await p.waitForFunction(()=>{const b=testWorkspace.getFlyout().getWorkspace().getAllBlocks(false).find(b=>b.type==='orbitml_menu_models');return b?.getField('models').getOptions(false).some(o=>o[1]==='second-saved-model');});
 console.log('PASS refresh discovers another saved model without reloading Blocks');
 await p.evaluate(async id=>{const db=await new Promise(r=>{const q=indexedDB.open('blocks-orbit.ml.v1');q.onsuccess=()=>r(q.result);});await new Promise(r=>{const t=db.transaction('projects','readwrite');t.objectStore('projects').delete(id);t.objectStore('projects').delete('second-saved-model');t.oncomplete=r;});db.close();},id);
 await p.getByRole('button',{name:'My ML models',exact:true}).click();await p.waitForFunction(()=>{const b=testWorkspace.getFlyout().getWorkspace().getAllBlocks(false).find(b=>b.type==='orbitml_menu_models');return b?.getField('models').getOptions(false).length===1&&b.getField('models').getOptions(false)[0][1]==='';});
 console.log('PASS deleted models leave no stale menu options');assert.deepEqual(errors,[]);
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
