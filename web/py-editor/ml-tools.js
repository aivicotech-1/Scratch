/* Both Python workspaces use the same local ML store and inference engine as Blocks. */
(() => {
 'use strict';
 const api=StudioPython,previous=window.StudioPythonBridge;
 let runtimePromise,dialog,inputFile=null,generation=0;
 const runtime=()=>runtimePromise||(runtimePromise=import('../creative/ml-runtime.js').catch(e=>{runtimePromise=null;throw e;}));
 const kinds={image:'Image',obj:'Object',pose:'Pose',hand:'Hand',audio:'Audio',text:'Text',num:'Numbers'};
 const metadata=p=>({id:p.id,name:p.name,kind:p.kind,regression:p.trained.regression,labels:p.trained.labels,input_count:p.trained.stats.mean.length});
 async function list(){return (await (await runtime()).listModels()).map(metadata);}
 function mediaFile(file){
  if(!file||file.size>8*1024*1024)throw Error('Choose an image or audio file up to 8 MB.');
  if(!/^(image|audio)\//.test(file.type))throw Error('Choose an image or audio file with a supported extension.');
  return file;
 }
 async function predict(id,data,options={}){
  const version=generation,R=await runtime(),models=await R.listModels();
  const matches=models.filter(p=>p.id===id);
  if(!matches.length)matches.push(...models.filter(p=>p.name===id));
  if(matches.length>1)throw Error('Several models have that name. Use the model ID from list_models().');
  const model=matches[0];
  if(!model)throw Error('Saved model not found. Train and save it in ML Studio, then refresh My ML models.');
  const check=()=>{if(version!==generation)throw Error('ML prediction cancelled.');};
  check();
  const request={check};let text='';
  if(model.kind==='num'){
   const values=Array.isArray(data)?data:typeof data==='string'?data.split(',').map(v=>v.trim()?Number(v):NaN):[];
   if(values.length!==model.trained.stats.mean.length||values.some(v=>typeof v!=='number'||!Number.isFinite(v)))throw Error('Provide '+model.trained.stats.mean.length+' finite numbers in training column order.');
   text=values.join(',');
  }else if(model.kind==='text'){
   if(typeof data!=='string'||!data.trim())throw Error('Provide non-empty text to classify.');
   text=data;
  }else{
   if(data!==null&&data!==undefined)throw Error('Use predict_file(path), source="stage", or choose an input file in My ML models.');
   if(options.source==='stage'){
    if(model.kind==='audio')throw Error('An audio model needs an audio file, not a stage image.');
    request.image=await OrbitVision.stageImage();
   }else if(options.file){
    const f=options.file;
    if(typeof f.data!=='string'||f.data.length>Math.ceil(8*1024*1024/3)*4)throw Error('ML input files must be at most 8 MB.');
    const bytes=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0));
    request.file=mediaFile(new File([bytes],f.name,{type:f.type}));
   }else{
    if(!inputFile)throw Error('Choose an input file in My ML models, use predict_file(path), or source="stage" for an image.');
    request.file=inputFile;
   }
  }
  if(options.source&&options.source!=='stage')throw Error('Unsupported ML input source.');
  if(['num','text'].includes(model.kind)&&(options.source||options.file))throw Error('This model requires text or numeric data, not a media file.');
  check();const result=await R.predict(model.id,text,request);check();
  return {...result,model_id:model.id,kind:model.kind,confidence:model.trained.regression?null:result.confidence};
 }
 window.StudioPythonBridge=async(action,args=[])=>{
  if(action==='ml_list')return list();
  if(action==='ml_predict')return predict(...args);
  return previous(action,args);
 };
 document.addEventListener('studio:python-reset',()=>{generation++;});
 window.addEventListener('pagehide',()=>{generation++;inputFile=null;});
 function example(model){
  const call=model.kind==='text'?'model.predict("Type a sentence to classify")':model.kind==='num'?'model.predict('+JSON.stringify(Array(model.input_count).fill(0))+')':'model.predict()';
  const comment=model.kind==='num'?'# Replace zeros with values in training column order.':model.kind==='text'?'# Replace this sentence with new text.':'# Choose an input file in My ML models first.\n# Or use model.predict_file("sample.wav") for audio / "sample.png" for images.';
  return 'from orbit_ml import MLModel, list_models\n\n# '+model.name.replace(/[\r\n]/g,' ')+'\nmodel = MLModel('+JSON.stringify(model.id)+')\n'+comment+'\nresult = '+call+'\n'+(model.regression?'print("Value:", result["value"])':'print("Label:", result["label"])\nprint("Confidence:", result["confidence"])')+'\n# Sprite("Orbit").say(str(result.get("value", result["label"])))\n';
 }
 async function open(){
  if(dialog?.isConnected){dialog.focus();return;}
  const el=dialog=document.createElement('dialog');el.className='studio-dialog orbit-ml-dialog';
  el.innerHTML='<header><h2>My ML models</h2><button aria-label="Close My ML models">×</button></header><p>Use trained, saved models from ML Studio in this browser. Models stay in browser storage; exporting a Python project does not include them. Import the ML project separately on another computer.</p><label>Saved model<select aria-label="Saved ML model"></select></label><p class="orbit-ml-detail"></p><label class="orbit-ml-input">Prediction input (image or audio, up to 8 MB)<input type="file" accept="image/*,audio/*"></label><p class="orbit-ml-input-name"></p><pre></pre><div class="orbit-ml-actions"><button data-action="add">Add example</button><button data-action="refresh">Refresh models</button><button data-action="clear">Clear input</button></div><p role="status"></p>';
  document.body.append(el);el.querySelector('header button').onclick=()=>el.close();
  el.addEventListener('close',()=>{el.remove();if(dialog===el)dialog=null;},{once:true});el.showModal();
  const select=el.querySelector('select'),status=el.querySelector('[role=status]'),add=el.querySelector('[data-action=add]'),refresh=el.querySelector('[data-action=refresh]');let models=[],code='';
  const name=()=>{el.querySelector('.orbit-ml-input-name').textContent=inputFile?'Input: '+inputFile.name+' (until reload or Clear input)':'No input file selected.';};
  function render(){
   const model=models.find(m=>m.id===select.value);add.disabled=!model;code=model?example(model):'';el.querySelector('pre').textContent=code;
   el.querySelector('.orbit-ml-detail').textContent=model?kinds[model.kind]+' · '+(model.regression?'Numeric regression':model.labels.join(', '))+' · ID: '+model.id:'No trained models. Train and save a project in ML Studio, then refresh.';
   el.querySelector('.orbit-ml-input').hidden=!model||['text','num'].includes(model.kind);el.querySelector('pre').hidden=!model;name();
  }
  select.onchange=()=>{render();status.textContent='';};
  async function reload(){refresh.disabled=add.disabled=true;status.textContent='Loading saved models…';try{const selected=select.value;models=await list();select.replaceChildren(...models.map(m=>new Option(m.name+' · '+kinds[m.kind]+' · '+m.id,m.id)));if(models.some(m=>m.id===selected))select.value=selected;render();status.textContent=models.length+' trained model(s).';}catch(e){status.textContent=e.message;}finally{refresh.disabled=false;}}
  el.querySelector('input').onchange=e=>{try{if(e.target.files[0])inputFile=mediaFile(e.target.files[0]);name();status.textContent='';}catch(error){status.textContent=error.message;}finally{e.target.value='';}};
  el.querySelector('[data-action=clear]').onclick=()=>{inputFile=null;name();};refresh.onclick=reload;
  add.onclick=()=>{try{
   if(api.isBusy())throw Error('Stop Python before adding an example.');
   let cellId;
   if(document.body.classList.contains('notebook-mode')){
    if(api.getNotebook().length>=100)throw Error('Notebook cell limit reached.');
    OrbitNotebookUI.insert(1);cellId=OrbitNotebookUI.selected();const cells=api.getNotebook();cells.find(c=>c.id===cellId).source=code;api.setNotebook(cells);OrbitNotebookUI.render();
   }else{let file='ml_example.py',i=2;const files=api.getMetadata().files;while(Object.hasOwn(files,file))file='ml_example_'+i+++'.py';api.writeFile(file,code);}
   el.close();
   if(cellId){OrbitNotebookUI.select(cellId);document.querySelector('[data-cell="'+cellId+'"] textarea')?.focus();}
  }catch(e){status.textContent=e.message;}};
  await reload();
 }
 const button=document.createElement('button');button.id='pf-ml-models';button.className='module';button.textContent='My ML models';button.onclick=open;document.getElementById('pf-api').after(button);
 window.OrbitPythonML={open};
})();
