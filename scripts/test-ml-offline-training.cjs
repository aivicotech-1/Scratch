const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const cache=path.join(root,'.cache/ml-offline-training');
process.env.TEMP=process.env.TMP=cache;
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const report={checks:[],datasets:[],pageErrors:[],mediaRequests:0,limitations:['Offline text examples and controlled numeric datasets do not establish accuracy on arbitrary user data.','Media feature tests validate Python training and serialization, not fresh camera or microphone accuracy.']};
(async()=>{
 await fs.mkdir(cache,{recursive:true});
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',downloadsPath:cache,args:['--disk-cache-dir='+path.join(cache,'browser-cache')]});
 try{
 const page=await browser.newPage();
 await page.exposeFunction('offlineProgress',s=>console.log(s));
 await page.exposeFunction('forbiddenMedia',()=>{report.mediaRequests++;});
 await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{await window.forbiddenMedia();throw Error('Capture disabled for offline tests');};});
 page.on('pageerror',e=>report.pageErrors.push(e.message));
 page.context().on('requestfailed',r=>{(report.failedRequests??=[]).push({url:r.url(),error:r.failure()?.errorText});console.log('REQUEST FAILED '+r.url()+' '+r.failure()?.errorText);});
 await page.goto('http://localhost:8601/creative/index.html?editor=ml');
 await page.waitForFunction(()=>!!window.StudioMLData);
 const result=await page.evaluate(async()=>{
  const D=window.StudioMLData,E=await import('/creative/ml-engine.js'),P=await import('/creative/ml-python.js');
  const result={checks:[],datasets:[],models:[]};
  const check=(name,ok,details)=>{result.checks.push({name,passed:!!ok,...(details?{details}: {})});};
  const sentences=[
   ['Food',['I want to order a pizza','The restaurant serves pasta','Please bring me a sandwich','I cooked a delicious dinner','We ate soup for lunch','I am hungry and need breakfast','The chef made a tasty meal','I would like a bowl of rice']],
   ['Travel',['I booked a flight to London','The train leaves the station','I need a ticket for the bus','Our hotel is near the airport','We are going on vacation abroad','The taxi takes us to the hotel','My passport is ready for the journey','The plane lands in Paris']],
   ['Weather',['It is raining heavily outside','The weather is sunny today','Snow is falling on the mountains','There will be a thunderstorm tonight','The forecast predicts strong winds','Today is cloudy and cold','The temperature is very hot','It will be foggy tomorrow morning']]
  ];
  const text=D.create('text');text.epochs=100;text.classes=[];
  for(const [name,phrases] of sentences){const c={id:D.id(),name,samples:[]};for(const display of phrases)c.samples.push({display,features:await E.textFeatures(display)});text.classes.push(c);}
  const textTests=[];
  for(const [input,label] of [['I would like to eat a hamburger','Food'],['We are cooking noodles for dinner','Food'],['I need to fly to Berlin tomorrow','Travel'],['I bought a ticket for my train journey','Travel'],['Heavy rain and strong winds are expected','Weather'],['It is a cold snowy day','Weather']])textTests.push({input,features:await E.textFeatures(input),label});
  const cases=[{name:'Text / three topics',p:text,tests:textTests}];
  const classification=D.create('num');classification.header=true;classification.epochs=150;
  classification.csv='temperature,pressure,label\n'+[-1,0,1].flatMap((c,k)=>Array.from({length:18},(_,i)=>[c*100+(i%6-2.5)*3,100000+(i-8)*17,['Cold','Warm','Hot'][k]].join(','))).join('\n');
  cases.push({name:'Numbers / three classes and mixed scales',p:classification,tests:[{features:[-94,100020],label:'Cold'},{features:[4,99950],label:'Warm'},{features:[108,100130],label:'Hot'}]});
  for(const mode of ['linear','multivariable']){
   const p=D.create('num');p.mode='reg';p.epochs=250;
   p.csv=Array.from({length:60},(_,i)=>{const x=(i%15)-7,y=Math.floor(i/15)*3-4;return mode==='linear'?[x,3*x+7].join(','):[x,y,2*x-3*y+20].join(',');}).join('\n');
   cases.push({name:'Regression / '+mode,p,tests:mode==='linear'?[{features:[-5.5],value:-9.5,tolerance:1},{features:[3.7],value:18.1,tolerance:1}]:[{features:[2.5,1.2],value:21.4,tolerance:2},{features:[-4.3,3.5],value:.9,tolerance:2}]});
  }
  for(const item of cases)for(const runtime of ['js','python']){
   const name=item.name+' / '+runtime;await window.offlineProgress('TEST '+name);
   let trained,restored;
   try{
    const p=structuredClone(item.p);p.trainingRuntime=runtime;const epochs=[];
    trained=await(runtime==='python'?P.trainPython:E.train)(p,(epoch,logs)=>epochs.push({epoch,loss:logs.loss}));
    check(name+' progress',epochs.length===p.epochs&&epochs.every(x=>Number.isFinite(x.loss)));
    p.trained=trained.artifacts;const imported=D.validate(JSON.parse(JSON.stringify(p)));restored=await E.restore(imported.trained);
    const predictions=[];
    for(const sample of item.tests){const a=await E.predict(trained.model,p.trained,sample.features),b=await E.predict(restored,imported.trained,sample.features);const passed=sample.label?a.scores[0].label===sample.label:Math.abs(a.value-sample.value)<=sample.tolerance;check(name+' unseen '+JSON.stringify(sample.input||sample.features),passed,{expected:sample.label??sample.value,actual:a.scores?.[0].label??a.value});check(name+' roundtrip prediction',JSON.stringify(a)===JSON.stringify(b));predictions.push({input:sample.input||sample.features,expected:sample.label??sample.value,prediction:a});}
    const fingerprint=JSON.stringify(p.trained);
    try{await(runtime==='python'?P.trainPython:E.train)(p,()=>{},()=>true);check(name+' cancellation',false);}catch(e){check(name+' cancellation',/cancelled/i.test(e.message)&&JSON.stringify(p.trained)===fingerprint);}
    try{await E.predict(trained.model,p.trained,[NaN]);check(name+' invalid input',false);}catch(e){check(name+' invalid input',/finite|input|features|Expected/i.test(e.message));}
    result.datasets.push({name,metric:p.trained.metric,evaluation:p.trained.evaluation,trainCount:p.trained.trainCount,testCount:p.trained.testCount,predictions});
    result.models.push(p);
   }catch(e){check(name,false,{error:e.stack});}finally{trained?.model.dispose();restored?.dispose();}
  }
  for(const [name,csv]of [['missing value','1,,A\n2,3,B'],['inconsistent dimensions','1,2,A\n3,B'],['nonfinite','Infinity,A\n2,B']]){try{D.rows(csv);check('CSV rejects '+name,false);}catch{check('CSV rejects '+name,true);}}
  for(const [kind,size]of [['image',1024],['pose',99],['hand',63],['audio',2000],['audio',2032]]){
   const name='Python '+kind+' '+size;await window.offlineProgress('TEST '+name);let trained,restored;
   try{
    const p=D.create(kind);p.epochs=30;p.trainingRuntime='python';
    for(const [k,c]of p.classes.entries())c.samples=Array.from({length:6},(_,i)=>({features:Array.from({length:size},(_,j)=>(k?1:-1)+Math.sin(j+i)*.02)}));
    trained=await P.trainPython(p);p.trained=trained.artifacts;restored=await E.restore(D.validate(JSON.parse(JSON.stringify(p))).trained);
    for(let k=0;k<2;k++){const f=p.classes[k].samples[0].features,a=await E.predict(trained.model,p.trained,f),b=await E.predict(restored,p.trained,f);check(name+' train and restore class '+k,a.scores[0].label===p.classes[k].name&&JSON.stringify(a)===JSON.stringify(b));}
   }catch(e){check(name,false,{error:e.message});}finally{trained?.model.dispose();restored?.dispose();}
  }
  return result;
 });
 report.checks=result.checks;report.datasets=result.datasets;
 await fs.writeFile(path.join(cache,'trained-models.json'),JSON.stringify(result.models));
 report.checks.push({name:'No capture devices requested',passed:report.mediaRequests===0},{name:'No page errors',passed:report.pageErrors.length===0});
 }finally{await browser.close();report.passed=report.checks.filter(x=>x.passed).length;report.failed=report.checks.filter(x=>!x.passed).length;await fs.writeFile(path.join(root,'research/validation/ml-offline-training.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,failed:report.failed,failures:report.checks.filter(x=>!x.passed)},null,2));}
 assert.equal(report.failed,0);
})().catch(e=>{console.error(e);process.exitCode=1;});
