import {splitGroups,imageReferences,decideImage} from './ml-image.js';
import {captureAudioSample} from './ml-media.js';
import {preprocessingFor,transformFeatures,fitObjectSupport,withinObjectSupport,acousticSummary} from './ml-features.js';
const D=window.StudioMLData;
const yieldToUI=()=>globalThis.scheduler?.yield?globalThis.scheduler.yield():new Promise(resolve=>setTimeout(resolve,0));
const loaded=new Map(),base=new Map();
const asset=file=>new URL(file,import.meta.url).href;
function script(file,global){if(window[global])return Promise.resolve(window[global]);if(!loaded.has(file))loaded.set(file,new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=asset('vendor/ml/'+file);const timeout=setTimeout(()=>{loaded.delete(file);reject(Error('Model library load timed out. Reload the page and try again.'));},30000);tag.onload=()=>{clearTimeout(timeout);resolve(window[global]);};tag.onerror=()=>{clearTimeout(timeout);loaded.delete(file);reject(Error('Could not load '+file+'. Check the local ML assets.'));};document.head.append(tag);}));return loaded.get(file);}
function bounded(promise,label,ms=45000){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timed out. Reload the page and retry with other ML tabs closed.')),ms);})]).finally(()=>clearTimeout(timer));}
// Drain each response before handing it to TFJS. Waiting for all shard headers
// before consuming large bodies can exhaust a local HTTP/1 connection pool.
async function completeResponse(url,init){const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),30000);try{const response=await fetch(url,{...init,signal:abort.signal});if(!response.ok)throw Error('Model asset unavailable: '+response.status);const data=await response.arrayBuffer();return new Response(data,{status:response.status,statusText:response.statusText,headers:response.headers});}finally{clearTimeout(timer);}}
let tfReady;
export async function tensorFlow(){return tfReady??=(async()=>{const tf=await script('tf.min.js','tf');await tf.setBackend('cpu');await tf.ready();return tf;})().catch(e=>{tfReady=null;throw e;});}
export async function engine(kind){if(base.has(kind))return base.get(kind);const promise=(async()=>{const tf=await tensorFlow();if(kind==='image'||kind==='obj-custom'){const model=await tf.loadLayersModel(asset('vendor/ml/models/mobile/model.json'));const layer=model.getLayer('conv_pw_13_relu');return tf.model({inputs:model.inputs,outputs:layer.output});}if(kind==='text'){const use=await script('use.min.js','use');return use.load({modelUrl:tf.io.browserHTTPRequest(asset('vendor/ml/models/use/model.json'),{fetchFunc:completeResponse}),vocabUrl:asset('vendor/ml/models/use/vocab.json')});}if(kind==='obj'){const coco=await script('coco-ssd.min.js','cocoSsd');return coco.load({base:'lite_mobilenet_v2',modelUrl:asset('vendor/ml/models/coco/model.json')});}if(kind==='pose'||kind==='hand'){const v=await import('./vendor/ml/vision_bundle.mjs');const files=await v.FilesetResolver.forVisionTasks(asset('vendor/ml/wasm'));return (kind==='pose'?v.PoseLandmarker:v.HandLandmarker).createFromOptions(files,{baseOptions:{modelAssetPath:asset('vendor/ml/models/'+kind+'.task'),delegate:'CPU'},runningMode:'IMAGE',...(kind==='pose'?{numPoses:1}:{numHands:1})});}if(kind==='audio'){const speech=await script('speech.min.js','speechCommands');const recognizer=speech.create('BROWSER_FFT',null,new URL('vendor/ml/models/speech/model.json',import.meta.url).href,new URL('vendor/ml/models/speech/metadata.json',import.meta.url).href);await recognizer.ensureModelLoaded();return recognizer;}throw Error('Unknown feature engine.');})();base.set(kind,promise);try{return await bounded(promise,'Loading '+kind+' model');}catch(e){base.delete(kind);throw e;}}
export async function visualFeatures(kind,source){const tf=await tensorFlow(),model=await engine(kind==='obj'?'image':kind);if(kind==='image'||kind==='obj'){const vector=tf.tidy(()=>{const input=tf.browser.fromPixels(source).toFloat().resizeBilinear([224,224]).div(127.5).sub(1).expandDims();return model.predict(input).mean([1,2]).flatten();});const result=Array.from(await vector.data());vector.dispose();return result;}const result=model.detect(source),points=result.landmarks?.[0];if(!points)throw Error('No '+(kind==='hand'?'hand':'body pose')+' detected. Use a clear, well-lit image with the complete '+(kind==='hand'?'hand':'body')+' visible.');return D.normalizeLandmarks(points);}
export async function textFeatures(text){const tf=await tensorFlow(),previous=tf.getBackend();await tf.setBackend('cpu');try{const model=await engine('text'),tensor=await model.embed([text]);const result=Array.from(await tensor.data());tensor.dispose();return result;}finally{if(previous!=='cpu')await tf.setBackend(previous);}}
export async function audioFeatures(arrayBuffer){
 const tf=await tensorFlow(),recognizer=await engine('audio'),ctx=new AudioContext();
 try{
  const decoded=await ctx.decodeAudioData(arrayBuffer.slice(0)),frames=recognizer.modelInputShape()[1],bins=recognizer.modelInputShape()[2],rate=recognizer.params().sampleRateHz||44100;
  const offline=new OfflineAudioContext(1,Math.max(frames*1024,Math.ceil(decoded.duration*rate)),rate),src=offline.createBufferSource();src.buffer=decoded;src.connect(offline.destination);src.start();
  const rendered=await offline.startRendering(),data=rendered.getChannelData(0);
  const tensor=tf.tidy(()=>{
   const values=new Float32Array(frames*1024);values.set(data.subarray(0,values.length));
   const blackman=n=>tf.tensor1d(Array.from({length:n},(_,i)=>.42-.5*Math.cos(2*Math.PI*i/n)+.08*Math.cos(4*Math.PI*i/n)));
   return tf.signal.stft(tf.tensor1d(values),1024,1024,1024,blackman).abs().div(1024).slice([0,0],[frames,bins]).add(1e-12).log().mul(20/Math.log(10)).reshape([1,frames,bins,1]);
  });
  const normalized=tf.tidy(()=>{const {mean,variance}=tf.moments(tensor);return tensor.sub(mean).div(variance.sqrt().add(1e-7));});
  try{const summary=acousticSummary({data:await tensor.data(),frameSize:bins}),result=await recognizer.recognize(normalized,{includeEmbedding:true});try{return [...Array.from(await result.embedding.data()),...summary];}finally{result.embedding.dispose();}}finally{normalized.dispose();tensor.dispose();}
 }finally{await ctx.close();}
}
export async function captureAudioFeatures(onState){
 let deviceId='';try{deviceId=localStorage.getItem('blocks-orbit.ml-microphone')||'';}catch{}
 onState?.('Loading audio model…');
 return captureAudioSample(await engine('audio'),12000,{onState,preparationMs:3000,warmupSamples:1,sampleCount:2,includeAcoustics:true,audioTrackConstraints:{autoGainControl:false,echoCancellation:false,noiseSuppression:false,...(deviceId?{deviceId:{exact:deviceId}}:{})}});
}
const to64=buffer=>{const a=new Uint8Array(buffer);let text='';for(let i=0;i<a.length;i+=8192)text+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(text);};
const from64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer;
export async function train(project,onEpoch=()=>{},cancel=()=>false){const tf=await tensorFlow();if(project.kind!=='num'&&project.classes.some(c=>c.samples.length<2))throw Error('Every class needs at least two examples before training.');let entries,regression=project.kind==='num'&&project.mode==='reg';if(project.kind==='num')entries=D.rows(project.csv,regression,project.header);else entries=project.classes.flatMap(c=>c.samples.map(s=>({features:s.features,target:c.name})));if(entries.length<4)throw Error('Add at least four examples before training.');const labels=regression?[]:[...new Set(entries.map(e=>e.target))];if(!regression&&(labels.length<2||labels.some(label=>entries.filter(e=>e.target===label).length<2)))throw Error('Each of at least two classes needs two examples.');if(labels.length>20)throw Error('Limit: 20 target classes.');const groups=regression?[entries]:labels.map(label=>entries.filter(e=>e.target===label));const {training,validation}=splitGroups(groups);
 const preprocessing=preprocessingFor(project.kind,training[0].features.length);for(const entry of [...training,...validation])entry.features=transformFeatures(entry.features,preprocessing);
 const stats=preprocessing?{mean:Array(training[0].features.length).fill(0),sd:Array(training[0].features.length).fill(1)}:D.stats(training.map(e=>e.features)),targetStats=regression?D.stats(training.map(e=>[e.target])):null;
 // Pose coordinates are scaled to a unit body radius. Short camera bursts
 // can have almost no variation in depth or in extrapolated feet. Limit
 // scaling to 10x so a tiny shift cannot swamp actual joint movement.
 // Store this in the model's existing stats to keep older models unchanged.
 if(project.kind==='pose'&&stats.sd.length===99)stats.sd=stats.sd.map(s=>Math.max(.1,s));
 const xs=tf.tensor2d(training.map(e=>D.standardize(e.features,stats))),ys=regression?tf.tensor2d(training.map(e=>[(e.target-targetStats.mean[0])/targetStats.sd[0]])):tf.tidy(()=>tf.oneHot(tf.tensor1d(training.map(e=>labels.indexOf(e.target)),'int32'),labels.length));
 const model=tf.sequential();if(!preprocessing)model.add(tf.layers.dense({inputShape:[stats.mean.length],units:Math.min(64,Math.max(8,stats.mean.length)),activation:'relu',kernelInitializer:tf.initializers.glorotUniform({seed:42})}));model.add(tf.layers.dense({...(preprocessing?{inputShape:[stats.mean.length],kernelRegularizer:tf.regularizers.l2({l2:.001})}:{}),units:regression?1:labels.length,activation:regression?'linear':'softmax',kernelInitializer:tf.initializers.glorotUniform({seed:43})}));const optimizer=tf.train.adam(project.rate);model.compile({optimizer,loss:regression?'meanSquaredError':'categoricalCrossentropy',metrics:regression?['mse']:['accuracy']});const disposeModel=model.dispose.bind(model);let disposed=false;model.dispose=()=>{if(disposed)return;disposed=true;optimizer.dispose();return disposeModel();};
 // Compute balancing from the training split only; held-out examples stay untouched.
 const classWeight=project.kind==='image'?Object.fromEntries(labels.map((label,index)=>[index,training.length/(labels.length*training.filter(e=>e.target===label).length)])):undefined;
 try{await model.fit(xs,ys,{...(classWeight?{classWeight}:{}),epochs:project.epochs,yieldEvery:'never',batchSize:Math.min(project.batchSize||16,training.length),shuffle:true,callbacks:{onEpochEnd:async(epoch,logs)=>{onEpoch(epoch+1,logs);if(cancel())model.stopTraining=true;await yieldToUI();}}});if(cancel())throw Error('Training cancelled. Your previous model is retained.');let metric=0;const evaluation=validation.length?validation:training;for(const e of evaluation){const input=tf.tensor2d([D.standardize(e.features,stats)]),out=model.predict(input),values=await out.data();if(regression){const prediction=values[0]*targetStats.sd[0]+targetStats.mean[0];metric+=(prediction-e.target)**2;}else if(labels[values.indexOf(Math.max(...values))]===e.target)metric++;input.dispose();out.dispose();}metric=regression?Math.sqrt(metric/evaluation.length):metric/evaluation.length;let artifacts;await model.save(tf.io.withSaveHandler(async data=>{artifacts={topology:data.modelTopology,specs:data.weightSpecs,weights:to64(data.weightData),stats,targetStats,labels,regression,...(preprocessing?{preprocessing}:{}),...(project.kind==='obj'?{support:fitObjectSupport(training,labels)}:{}),metric,metricName:regression?'RMSE':'accuracy',evaluation:validation.length?'held-out':'training only',trainCount:training.length,testCount:validation.length};return {modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));return {model,artifacts};}catch(e){model.dispose();throw e;}finally{xs.dispose();ys.dispose();}}
export async function restore(trained){const tf=await tensorFlow();return bounded(tf.loadLayersModel(tf.io.fromMemory({modelTopology:trained.topology,weightSpecs:trained.specs,weightData:from64(trained.weights)})),'Restoring model');}
export async function predict(model,trained,features){if(!trained.preprocessing&&trained.stats.mean.length===2000&&features.length===2032)features=features.slice(0,2000);features=transformFeatures(features,trained.preprocessing);const tf=await tensorFlow(),x=tf.tensor2d([D.standardize(features,trained.stats)]),y=model.predict(x);try{const values=Array.from(await y.data());if(trained.regression)return {value:values[0]*trained.targetStats.sd[0]+trained.targetStats.mean[0]};const scores=trained.labels.map((label,i)=>({label,score:values[i]})).sort((a,b)=>b.score-a.score);return {scores,...(trained.support?{recognized:withinObjectSupport(features,scores[0].label,trained.support)}:{})};}finally{x.dispose();y.dispose();}}
const imageIndices=new WeakMap();
export async function predictImage(model,project,source,check=()=>{}){
 if(!imageIndices.has(model))imageIndices.set(model,imageReferences(project));
 const index=imageIndices.get(model);
 // Snapshot live video once so a retry cannot see the next object.
 let frame=source;
 if(source.videoWidth){
  frame=document.createElement('canvas');frame.width=source.videoWidth;frame.height=source.videoHeight;
  frame.getContext('2d').drawImage(source,0,0);
 }
 const evaluate=async input=>{
  check();
  const features=await visualFeatures('image',input);
  check();
  const {scores}=await predict(model,project.trained,features);
  check();
  return {features,scores};
 };
 const first=await evaluate(frame);
 return decideImage(index,first,async()=>{
  await yieldToUI();check();
  const crop=document.createElement('canvas');crop.width=crop.height=224;
  const w=frame.naturalWidth||frame.width,h=frame.naturalHeight||frame.height;
  crop.getContext('2d').drawImage(frame,w*.1,h*.1,w*.8,h*.8,0,0,224,224);
  return evaluate(crop);
 });
}
export async function detect(source,customModel,trained,threshold=.65,{check=()=>{},onProgress=()=>{}}={}){
 // CPU inference is synchronous inside each network call. Yield between calls
 // so camera controls and cancellation can run before starting another region.
 const checkpoint=async()=>{await yieldToUI();check();};
 await checkpoint();onProgress('Finding object regions…');
 const detector=await engine('obj');await checkpoint();
 const proposals=await detector.detect(source,20,.3);await checkpoint();
 if(!customModel)return proposals.filter(p=>p.score>=threshold).map(p=>({label:p.class,score:p.score,bbox:p.bbox}));
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height,candidates=proposals.map(p=>p.bbox);
 if(!candidates.length)for(const size of [.5,.85])for(const x of [0,1-size])for(const y of [0,1-size])candidates.push([x*w,y*h,size*w,size*h]);
 const regions=candidates.slice(0,12),boxes=[];
 for(const [index,bbox] of regions.entries()){
  onProgress('Checking object region '+(index+1)+' of '+regions.length+'…');await checkpoint();
  const crop=document.createElement('canvas');crop.width=224;crop.height=224;crop.getContext('2d').drawImage(source,...bbox,0,0,224,224);
  const features=await visualFeatures('image',crop);await checkpoint();
  const result=await predict(customModel,trained,features),best=result.scores[0];check();
  if(result.recognized!==false&&best.score>=threshold&&!/^(background|none|_background_noise_)$/i.test(best.label))boxes.push({...best,bbox});
 }
 await checkpoint();
 if(proposals.length)return D.suppress(boxes);
 // Prefer localized matches to the broad fallback windows. A broad crop
 // covers 100% of the nearest quadrant, 70% of either adjoining quadrant
 // and 49% of the opposite one. Never merge two distinct quadrants.
 const localized=boxes.filter(b=>b.bbox[2]===w*.5);
 return D.suppress(boxes.filter(b=>b.bbox[2]===w*.5||!localized.some(s=>
  s.label===b.label&&D.iou(s.bbox,b.bbox)>.2)));
}

export async function importPythonModel(result){
 const tf=await tensorFlow();if(result?.format!=='block-studio-python-dense'||result.version!==1||!Number.isInteger(result.dimension)||result.dimension<1||result.dimension>5000||!Number.isInteger(result.hidden)||result.hidden<1||result.hidden>64||typeof result.regression!=='boolean'||!Array.isArray(result.labels))throw Error('Invalid Python model response.');
 const units=result.regression?1:result.labels.length;if(units<1||units>20)throw Error('Invalid Python model output.');const shapes=[[result.dimension,result.hidden],[result.hidden],[result.hidden,units],[units]];if(JSON.stringify(result.shapes)!==JSON.stringify(shapes))throw Error('Python model weight dimensions do not match.');const buffer=from64(result.weights),values=new Float32Array(buffer);if(values.length!==shapes.reduce((n,shape)=>n+shape.reduce((a,b)=>a*b,1),0)||values.some(v=>!Number.isFinite(v)))throw Error('Invalid Python model weights.');
 const model=tf.sequential();model.add(tf.layers.dense({inputShape:[result.dimension],units:result.hidden,activation:'relu'}));model.add(tf.layers.dense({units,activation:result.regression?'linear':'softmax'}));const tensors=[];let offset=0;try{for(const shape of shapes){const count=shape.reduce((a,b)=>a*b,1);tensors.push(tf.tensor(values.slice(offset,offset+count),shape));offset+=count;}model.setWeights(tensors);let artifacts;await model.save(tf.io.withSaveHandler(async data=>{artifacts={topology:data.modelTopology,specs:data.weightSpecs,weights:to64(data.weightData),stats:result.stats,targetStats:result.targetStats,labels:result.labels,regression:result.regression,metric:result.metric,metricName:result.metricName,evaluation:result.evaluation,trainCount:result.trainCount,testCount:result.testCount,runtime:'python',engine:result.engine};return {modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));D.validate({...D.create('num'),trained:artifacts});return {model,artifacts};}catch(error){model.dispose();throw error;}finally{tensors.forEach(t=>t.dispose());}
}
