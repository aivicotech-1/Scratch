const path=require('node:path'),root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const page=await browser.newPage();page.on('pageerror',e=>console.log('PAGE ERROR',e.message));page.on('console',m=>{if(m.text().startsWith('AUDIT '))console.log(m.text());});
await page.addInitScript(()=>{
 window.captureAttempts=0;
 navigator.mediaDevices.getUserMedia=async()=>{window.captureAttempts++;throw Error('Capture disabled in ML tests');};
});
await page.goto('http://localhost:8601/py-editor/index.html?editor=python');await page.locator('#pf-ml-models').waitFor();
const report=await page.evaluate(async requestedKinds=>{
 const R=await import('../creative/ml-runtime.js'),E=await import('../creative/ml-engine.js'),D=window.StudioMLData; await R.listModels();
 const outcomes=[];const assert=(x,m)=>{if(!x)throw Error(m);};
 const db=await new Promise((r,j)=>{const q=indexedDB.open('blocks-orbit.ml.v1');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});
 const save=p=>new Promise((r,j)=>{const t=db.transaction('projects','readwrite');t.objectStore('projects').put(p);t.oncomplete=r;t.onerror=()=>j(t.error);});
 const getFile=async(name,type)=>new File([await(await fetch('../creative/tests/ml-fixtures/'+name)).blob()],name,{type});
 const image=async file=>{const url=URL.createObjectURL(file),im=new Image();im.src=url;await im.decode();URL.revokeObjectURL(url);return im;};
 const fileForCanvas=c=>new Promise(r=>c.toBlob(blob=>r(new File([blob],'input.png',{type:'image/png'}))));
 for(const kind of requestedKinds){
  let model;
  try{
   const p=D.create(kind);p.name='File runtime '+kind;p.epochs=50;
   let file,text='',expected=kind==='num'?'small':'Class 1';
   if(kind==='num'){p.csv='0,0,small\n0,1,small\n1,0,small\n1,1,small\n2,1,small\n8,8,large\n9,8,large\n8,9,large\n9,9,large\n10,9,large';text='0.5,0.4';}
   else if(kind==='text'){
    const phrases=[['I love this wonderful product','This is amazing and excellent','I am very happy with the result','A lovely enjoyable experience','Fantastic service, thank you','This was a great purchase'],['I hate this awful product','This is terrible and disappointing','I am very unhappy with the result','A horrible unpleasant experience','Bad service and a waste of money','This was a dreadful purchase']];
    for(let i=0;i<2;i++)for(const sentence of phrases[i])p.classes[i].samples.push({features:await E.textFeatures(sentence),display:sentence});text='I really enjoyed it and I am pleased';}
   else{
    let a,b;
    if(kind==='image'||kind==='obj'){const c=document.createElement('canvas');c.width=c.height=224;const g=c.getContext('2d');g.fillStyle='red';g.fillRect(0,0,224,224);a=await E.visualFeatures(kind,c);file=await fileForCanvas(c);g.fillStyle='blue';g.fillRect(0,0,224,224);b=await E.visualFeatures(kind,c);}
    else if(kind==='hand'){
     // A reflected palm is still a palm. Use a distinct public fist example.
     file=await getFile('hand.jpg','image/jpeg');
     a=await E.visualFeatures(kind,await image(file));
     b=(await (await fetch('../creative/tests/ml-fixtures/fist-landmarks.json')).json()).training[0];
    }
    else if(kind==='pose'){file=await getFile(kind+'.jpg','image/jpeg');const im=await image(file),c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.translate(c.width,0);g.scale(-1,1);g.drawImage(im,0,0);a=await E.visualFeatures(kind,im);b=await E.visualFeatures(kind,c);}
    else{file=await getFile('tone.wav','audio/wav');a=await E.audioFeatures(await file.arrayBuffer());b=await E.audioFeatures(await(await getFile('tone-high.wav','audio/wav')).arrayBuffer());}
    for(let i=0;i<5;i++){p.classes[0].samples.push({features:a});p.classes[1].samples.push({features:b});}
   }
   const trained=await E.train(p);model=trained.model;p.trained=trained.artifacts;
   const imported=D.validate(JSON.parse(JSON.stringify(p)));await save(imported);
   if(file)StudioPython.setAssets({[file.name]:{type:file.type,data:OrbitProjectAssets.encode(new Uint8Array(await file.arrayBuffer()))}});
   const call=file?'model.predict_file('+JSON.stringify(file.name)+')':'model.predict('+JSON.stringify(text)+')';
   const code='from orbit_ml import MLModel\nmodel = MLModel('+JSON.stringify(p.id)+')\nr = '+call+'\nassert r["label"] == '+JSON.stringify(expected)+', r\nassert 0 <= r["confidence"] <= 1\n'+(kind==='obj'?'assert len(r["boxes"]) > 0\n':'')+'print("Python '+kind+' passed")';
   StudioPython.writeFile('ml_pipeline_test.py',code);
   await StudioPython.request('run',{entries:['ml_pipeline_test.py'],repl:false,code:null});
   if(kind==='image'){
    await OrbitPythonML.open();const picker=document.querySelector('.orbit-ml-dialog input[type=file]'),dt=new DataTransfer();dt.items.add(file);picker.files=dt.files;picker.dispatchEvent(new Event('change'));document.querySelector('.orbit-ml-dialog').close();
    await StudioPython.request('run',{entries:['<media selection>'],code:'from orbit_ml import MLModel\nassert MLModel('+JSON.stringify(p.id)+').predict()["label"] == "Class 1"',repl:true});
    BK[bki].c='#ff0000';for(const s of SP)s.el.style.visibility='hidden';
    await StudioPython.request('run',{entries:['<stage image>'],code:'from orbit_ml import MLModel\nassert MLModel('+JSON.stringify(p.id)+').predict(source="stage")["label"] == "Class 1"',repl:true});
    await OrbitPythonML.open();document.querySelector('.orbit-ml-dialog [data-action=clear]').click();document.querySelector('.orbit-ml-dialog').close();
    await StudioPython.request('run',{entries:['<input errors>'],code:'from orbit_ml import MLModel\nm=MLModel('+JSON.stringify(p.id)+')\nfor test in [lambda: m.predict(), lambda: m.predict_file("missing.png")]:\n    try:\n        test()\n    except Exception:\n        assert m.result is None\n    else:\n        raise AssertionError("Expected an input error")',repl:true});
   }
   if(kind==='image'||kind==='audio'){
    const wrong=kind==='image'?await getFile('tone.wav','audio/wav'):await getFile('hand.jpg','image/jpeg');
    await R.setInputFile(wrong);
    const error=await R.predict(p.id).then(()=>'',e=>e.message);
    assert(error.includes('requires an '+kind+' file'),'Incorrect media error: '+error);
    assert(window.captureAttempts===0,'Wrong file type requested a device');
   }
   R.clearInput();if(file)await R.setInputFile(file);
   const prediction=await R.predict(p.id,text);assert(prediction.label===expected,'Existing Blocks runtime regression: '+prediction.label);
   let note='Python predict_file, real trained model restore, confidence and existing Blocks runtime';
   if(kind==='text'){
    await StudioPython.request('run',{entries:['<unseen text>'],repl:true,code:'from orbit_ml import MLModel\nassert MLModel('+JSON.stringify(p.id)+').predict("It was unpleasant and I regret buying it")["label"] == "Class 2"'});
    const negative=await R.predict(p.id,'It was unpleasant and I regret buying it');assert(negative.label==='Class 2','unseen negative sentence: '+negative.label);
    const unrelated=await R.predict(p.id,'The train arrives at six');note='unseen positive/negative sentences passed; unrelated input forced into '+unrelated.label+' ('+(100*unrelated.confidence).toFixed(1)+'%)';
   }
   outcomes.push({kind,pass:true,note});console.log('AUDIT PASS '+kind+': '+note);
  }catch(e){outcomes.push({kind,pass:false,error:e.message});console.log('AUDIT FAIL '+kind+': '+e.message);}finally{model?.dispose();}
 }
 R.clearInput();db.close();assert(window.captureAttempts===0,'Unexpected capture request');return outcomes;
},(process.env.ORBIT_ML_KINDS||'image,obj,pose,hand,audio,text,num').split(','));console.log(JSON.stringify(report,null,2));if(report.some(r=>!r.pass))process.exitCode=1;
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
