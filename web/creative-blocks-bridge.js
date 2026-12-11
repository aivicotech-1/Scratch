import {getMainWorkspace} from 'scratch-blocks';
const runtime=()=>import(/* webpackIgnore: true */ new URL('./creative/ml-runtime.js',location.href).href);
const installed=new WeakSet();
const mlStates=new WeakMap();
export function chooseMLInput(){const picker=document.createElement('input');picker.type='file';picker.accept='image/*,audio/*';picker.onchange=async()=>{if(!picker.files[0])return;try{await(await runtime()).setInputFile(picker.files[0]);alert('ML input selected: '+picker.files[0].name);}catch(error){alert(error.message);}};picker.click();}
export function installCreativeBlocks(vm){if(!vm||installed.has(vm))return()=>{};installed.add(vm);let disposed=false,refreshing=false;
const art=async()=>{if(disposed||!vm.editingTarget)return;let transfer;try{transfer=JSON.parse(localStorage.getItem('blocks-orbit.paint-transfer')||'null');if(!transfer||transfer.workspace!=='blocks')return;if(!/^data:image\/png;base64,/.test(transfer.data)||transfer.data.length>5000000)throw Error('Invalid Paint artwork.');const bytes=Uint8Array.from(atob(transfer.data.split(',')[1]),c=>c.charCodeAt(0)),storage=vm.runtime.storage,asset=storage.createAsset(storage.AssetType.ImageBitmap,storage.DataFormat.PNG,bytes,null,true),costume={name:String(transfer.name).slice(0,120),asset,assetId:asset.assetId,dataFormat:'png',md5ext:asset.assetId+'.png',bitmapResolution:2,rotationCenterX:480,rotationCenterY:360};if(transfer.kind==='backdrop')await vm.addBackdrop(costume.md5ext,costume);else await vm.addCostume(costume.md5ext,costume);if(JSON.parse(localStorage.getItem('blocks-orbit.paint-transfer')||'null')?.id===transfer.id)localStorage.removeItem('blocks-orbit.paint-transfer');}catch(error){console.error('Paint import:',error);}};
let importing=false;const receive=()=>{if(importing)return;importing=true;art().finally(()=>{importing=false;});};vm.on('PROJECT_LOADED',receive);vm.on('targetsUpdate',receive);receive();
// Keep extension state across palette refreshes and React remounts.
let state=mlStates.get(vm);
if(!state){
 state={items:[],result:{label:'No prediction yet',confidence:0},error:''};
 const extension={
  getInfo:()=>({id:'orbitml',name:'My ML models',color1:'#087f79',color2:'#05665f',color3:'#044c48',
   blocks:[
    {opcode:'predict',blockType:'command',text:'predict with [MODEL] input [INPUT]',arguments:{MODEL:{type:'string',menu:'models',defaultValue:state.items[0]?.value||''},INPUT:{type:'string',defaultValue:'0'}}},
    {opcode:'answer',blockType:'reporter',text:'model answer'},
    {opcode:'confidence',blockType:'reporter',text:'model confidence %'},
    {opcode:'details',blockType:'reporter',text:'model result JSON'},
    {opcode:'error',blockType:'reporter',text:'model error'},
    {opcode:'camera',blockType:'command',text:'use camera / microphone for model'},
    {opcode:'stopCamera',blockType:'command',text:'stop model camera'}],
   menus:{models:{acceptReporters:true,items:'getModels'}}}),
  getModels:()=>state.items.length?state.items:[{text:'Train and save a model in ML Studio',value:''}],
  async predict(args){
   try{if(!args.MODEL)throw Error('Train and save a model in ML Studio first.');state.result=await(await runtime()).predict(args.MODEL,args.INPUT);state.error='';}
   catch(e){state.error=e.message;state.result={label:'Prediction failed',confidence:0};}
  },
  answer:()=>state.result.label,confidence:()=>state.result.confidence*100,
  details:()=>JSON.stringify(state.result),error:()=>state.error,
  camera:async()=>(await runtime()).clearInput(),stopCamera:async()=>(await runtime()).stopCamera()
 };
 state.extension=extension;mlStates.set(vm,state);
}
const manager=vm.extensionManager;
// Register before project loading, including when no model has been exported yet.
// This also lets saved Scratch projects resolve their orbitml extension.
if(!manager.isExtensionLoaded('orbitml')){
 const service=manager._registerInternalExtension(state.extension);
 manager._loadedExtensions.set('orbitml',service);
}
let refreshAgain=false,showRequested=false,selectionTimer;
const pendingModel=()=>{try{return sessionStorage.getItem('blocks-orbit.ml-open')||'';}catch{return '';}};
const status=message=>window.dispatchEvent(new CustomEvent('orbit:ml-models-status',{detail:message}));
const selectCategory=(attempt=0)=>{
 clearTimeout(selectionTimer);
 if(disposed||location.hash!=='#blocks')return;
 const workspace=getMainWorkspace(),toolbox=workspace?.getToolbox(),item=toolbox?.getToolboxItemById('orbitml');
 if(item&&vm.editingTarget&&document.querySelector('.orbit-block-pane')?.offsetWidth){
  const selected=pendingModel();
  for(const block of workspace.getFlyout().getWorkspace().getAllBlocks(false)){
   if(block.type!=='orbitml_predict')continue;
   const field=block.getInput('MODEL')?.connection.targetBlock()?.getField('models');
   if(field&&(selected||!state.items.some(p=>p.value===field.getValue())))field.setValue(selected||state.items[0]?.value||'');
  }
  toolbox.setSelectedItem(item);showRequested=false;
  try{sessionStorage.removeItem('blocks-orbit.ml-open');}catch{}
 }else if(attempt<100)selectionTimer=setTimeout(()=>selectCategory(attempt+1),50);
};
const refreshModels=async()=>{
 if(disposed)return;
 if(refreshing){refreshAgain=true;return;}
 refreshing=true;
 try{
  do{
   refreshAgain=false;
   const ml=await runtime(),saved=await ml.listModels();if(disposed)return;
   const selected=pendingModel();
   // Saved trained models are available directly, without a hidden export flag.
   const sorted=[...saved].sort((a,b)=>(b.id===selected)-(a.id===selected)||a.name.localeCompare(b.name));
   state.items=sorted.map(p=>({text:p.name+(saved.filter(x=>x.name===p.name).length>1?' · '+p.kind+' · '+p.id.slice(-6):''),value:p.id}));
   await manager.refreshBlocks();if(disposed)return;
   vm.emitWorkspaceUpdate();
   status(state.items.length?state.items.length+' saved ML model(s) available.':'Train and save a model in ML Studio, then open My ML models.');
   if(showRequested||selected)selectionTimer=setTimeout(()=>selectCategory(),100);
  }while(refreshAgain&&!disposed);
 }catch(error){state.error=error.message;status('Could not load ML models: '+error.message);console.error('ML models:',error);}
 finally{refreshing=false;}
};
const showModels=()=>{showRequested=true;refreshModels();};
const route=()=>{if(location.hash==='#blocks'){receive();refreshModels();window.dispatchEvent(new Event('resize'));}else{vm.stopAll();runtime().then(ml=>ml.stopCamera()).catch(()=>{});}};
const focus=()=>{if(location.hash==='#blocks')refreshModels();};
window.addEventListener('hashchange',route);window.addEventListener('focus',focus);window.addEventListener('orbit:show-ml-models',showModels);vm.on('PROJECT_LOADED',refreshModels);refreshModels();
const stop=()=>runtime().then(ml=>ml.stopCamera()).catch(()=>{});
vm.on('PROJECT_STOP_ALL',stop);
return()=>{
 disposed=true;clearTimeout(selectionTimer);
 window.removeEventListener('hashchange',route);window.removeEventListener('focus',focus);window.removeEventListener('orbit:show-ml-models',showModels);
 vm.removeListener('PROJECT_LOADED',refreshModels);vm.removeListener('PROJECT_LOADED',receive);vm.removeListener('targetsUpdate',receive);vm.removeListener('PROJECT_STOP_ALL',stop);stop();installed.delete(vm);
};}
