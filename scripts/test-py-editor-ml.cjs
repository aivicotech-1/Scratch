/* Real trained-model -> Python worker -> browser inference -> sprite/notebook tests. */
const path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:8601/py-editor/index.html?editor=python');
  await page.locator('#pf-ml-models').waitFor();
  await page.locator('#pf-ml-models').click();
  await page.getByRole('status').filter({hasText:'0 trained model(s).'}).waitFor();
  assert(await page.getByRole('button',{name:'Add example',exact:true}).isDisabled());
  await page.keyboard.press('Escape');
  const ids=await page.evaluate(async()=>{
   const E=await import('../creative/ml-engine.js');await import('../creative/ml-runtime.js');const D=StudioMLData;
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('blocks-orbit.ml.v1',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
   const save=p=>new Promise((resolve,reject)=>{const t=db.transaction('projects','readwrite');t.objectStore('projects').put(p);t.oncomplete=resolve;t.onerror=()=>reject(t.error);});
   const p=D.create('num');p.name='Test numbers';p.epochs=100;p.csv='0,0,small\n0,1,small\n1,0,small\n1,1,small\n2,1,small\n8,8,large\n9,8,large\n8,9,large\n9,9,large\n10,9,large';
   const t=await E.train(p);p.trained=t.artifacts;t.model.dispose();await save(p);
   const duplicate={...p,id:'duplicate-model'};await save(duplicate);
   const archived={...p,id:'archived-model',archived:true};await save(archived);
   const untrained={...p,id:'untrained-model',trained:null};await save(untrained);
   const reg=D.create('num');reg.name='Regression';reg.mode='reg';reg.epochs=200;reg.csv=Array.from({length:40},(_,i)=>i+','+(2*i+2)).join('\n');
   const rt=await E.train(reg);reg.trained=rt.artifacts;rt.model.dispose();await save(reg);db.close();return {num:p.id,reg:reg.id};
  });
  console.log('PASS real numeric training and serialized artifacts');
  const input=page.getByRole('textbox',{name:'Python source code',exact:true}),output=page.locator('#pt-output');
  async function run(code,expected){
   await page.locator('#pt-clear').click();await input.fill(code);await page.locator('#pt-run').click();
   await output.getByText('Process finished.',{exact:true}).waitFor({timeout:180000});
   assert((await output.textContent()).includes(expected),await output.textContent());
  }
  await run(`from orbit_ml import MLModel, list_models\nmodels=list_models()\nassert len(models)==3, models\nmodel=MLModel(${JSON.stringify(ids.num)})\nr=model.predict([0.5,0.4])\nassert r['label']=='small', r\nassert 0<=r['confidence']<=1\nassert len(r['scores'])==2\nSprite('Orbit').goto(73,-21)\nSprite('Orbit').say(r['label'])\nprint('ML classification passed')`,'ML classification passed');
  assert.equal(await page.locator('#px').inputValue(),'73');assert.equal(await page.locator('#py2').inputValue(),'-21');
  console.log('PASS Python model listing, classification, confidence, scores and sprite response');
  await run(`from orbit_ml import MLModel\nr=MLModel(${JSON.stringify(ids.reg)}).predict([15])\nassert abs(r['value']-32)<4, r\nassert r['confidence'] is None\nprint('Regression passed')`,'Regression passed');
  await run(`from orbit_ml import MLModel\nfor ident,data in [('missing',[1,2]),('Test numbers',[1,2]),(${JSON.stringify(ids.num)},[1]),(${JSON.stringify(ids.num)},[True,2])]:\n    try:\n        MLModel(ident).predict(data)\n    except Exception as error:\n        print('Expected:', error)\n    else:\n        raise AssertionError('Invalid input was accepted')\nprint('Errors passed')`,'Errors passed');
  console.log('PASS regression, missing model, duplicate names and invalid dimensions/types');
  await page.locator('#pf-ml-models').click();await page.getByRole('combobox',{name:'Saved ML model'}).selectOption(ids.num);
  await page.getByRole('button',{name:'Add example',exact:true}).click();assert.match(await input.inputValue(),/from orbit_ml import MLModel/);assert((await input.inputValue()).includes(ids.num));
  console.log('PASS Python picker creates example file without replacing existing code');
  await page.goto('http://localhost:8601/py-editor/index.html?editor=notebook');
  await page.locator('#nb-library-list').getByRole('button',{name:'My ML models',exact:true}).click();
  await page.getByRole('combobox',{name:'Saved ML model'}).selectOption(ids.num);await page.getByRole('button',{name:'Add example',exact:true}).click();
  const cell=await page.evaluate(()=>OrbitNotebookUI.selected());
  assert((await page.evaluate(()=>StudioPython.getNotebook())).find(c=>c.id===cell).source.includes(ids.num));
  await page.locator('#nb-run-selected').click();await page.waitForFunction(()=>!StudioPython.isBusy()&&!OrbitNotebookUI.busy(),null,{timeout:180000});
  const saved=await page.evaluate(id=>StudioPython.getNotebook().find(c=>c.id===id),cell);
  assert(!saved.outputs.some(o=>o.output_type==='error'),JSON.stringify(saved.outputs));assert(JSON.stringify(saved.outputs).includes('small'));
  await page.evaluate(async()=>{await StudioPython.runCell("assert model.result['label']=='small'\nprint('Session retained')",'continued');});
  console.log('PASS Notebook picker, real cell execution, output and retained model variable');
  await page.evaluate(()=>StudioPython.restart());
  await page.evaluate(async id=>{await StudioPython.runCell(`from orbit_ml import MLModel\nassert MLModel('${id}').predict([9,9])['label']=='large'`,'restart');},ids.num);
  console.log('PASS restart and saved model reload');
  await page.evaluate(id=>{
   window.mlLoopStarted=false;const watch=e=>{if(e.detail.type==='stdout'&&e.detail.text==='ML loop running'){window.mlLoopStarted=true;document.removeEventListener('studio:python-event',watch);}};document.addEventListener('studio:python-event',watch);
   window.mlPending=StudioPython.runCell(`from orbit_ml import MLModel\nmodel=MLModel('${id}')\nprint('ML loop running')\nwhile True:\n    model.predict([0,0])`,'stop').catch(e=>e.message);
  },ids.num);
  await page.waitForFunction(()=>window.mlLoopStarted);
  await page.evaluate(()=>StudioPython.restart());
  assert.match(await page.evaluate(()=>window.mlPending),/cancelled/);
  await page.evaluate(async id=>{await StudioPython.runCell(`from orbit_ml import MLModel\nassert MLModel('${id}').predict([9,9])['label']=='large'`,'after-stop');},ids.num);
  console.log('PASS Stop during prediction loop and fresh execution afterward');
  await page.evaluate(async id=>{
   const E=await import('../creative/ml-engine.js'),db=await new Promise(r=>{const q=indexedDB.open('blocks-orbit.ml.v1');q.onsuccess=()=>r(q.result);});
   const p=await new Promise(r=>{const q=db.transaction('projects').objectStore('projects').get(id);q.onsuccess=()=>r(q.result);});
   p.csv=p.csv.replaceAll('small','tiny').replaceAll('large','huge');const trained=await E.train(p);p.trained=trained.artifacts;trained.model.dispose();
   await new Promise((r,j)=>{const t=db.transaction('projects','readwrite');t.objectStore('projects').put(p);t.oncomplete=r;t.onerror=()=>j(t.error);});db.close();
  },ids.num);
  await page.evaluate(async id=>{await StudioPython.runCell(`from orbit_ml import MLModel\nassert MLModel('${id}').predict([0,0])['label']=='tiny'`,'retrained');},ids.num);
  console.log('PASS retrained saved artifact replaces cached model');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
