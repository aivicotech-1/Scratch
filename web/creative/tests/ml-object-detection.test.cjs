const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../ml-data.js');
let proposals=[],featureCalls=0,featureHook=()=>{},scores=[.95,.05];
const tensor=()=>({toFloat(){return this;},resizeBilinear(){return this;},div(){return this;},sub(){return this;},expandDims(){return this;},mean(){return this;},flatten(){return this;},data:async()=>{featureHook();return [1];},dispose(){}});
global.window={StudioMLData:D,tf:{setBackend:async()=>{},ready:async()=>{},loadLayersModel:async()=>({getLayer:()=>({output:{}})}),model:()=>({predict:()=>{featureCalls++;return tensor();}}),tidy:fn=>fn(),browser:{fromPixels:tensor},tensor2d:tensor},cocoSsd:{load:async()=>({detect:async()=>proposals})}};
global.document={createElement:()=>({getContext:()=>({drawImage(){}})})};
const head={predict:()=>({data:async()=>scores,dispose(){}})},trained={stats:{mean:[0],sd:[1]},labels:['Phone','Background']},source={width:640,height:480};
const engine=()=>import('../ml-engine.js');
test.beforeEach(()=>{proposals=[{class:'cell phone',score:.9,bbox:[10,10,20,20]},{class:'person',score:.8,bbox:[100,100,20,20]}];featureCalls=0;featureHook=()=>{};scores=[.95,.05];});
test('pretrained detection retains label, score and threshold filtering',async()=>{const {detect}=await engine();assert.deepEqual(await detect(source,null,null,.85),[{label:'cell phone',score:.9,bbox:[10,10,20,20]}]);assert.equal(featureCalls,0);});
test('custom regions yield to queued UI work and report progress',async()=>{const {detect}=await engine();let uiRan=false;const messages=[];featureHook=()=>assert.equal(uiRan,true);const boxes=await detect(source,head,trained,.65,{onProgress:message=>{messages.push(message);setTimeout(()=>{uiRan=true;},0);}});assert.equal(boxes.length,2);assert.equal(featureCalls,2);assert(messages.includes('Checking object region 2 of 2…'));});
test('stop requested before a region prevents its feature extraction',async()=>{const {detect}=await engine();let stopped=false;await assert.rejects(detect(source,head,trained,.65,{check:()=>{if(stopped)throw Error('cancelled');},onProgress:message=>{if(message.startsWith('Checking'))setTimeout(()=>{stopped=true;},0);}}),/cancelled/);assert.equal(featureCalls,0);});
test('stop after extraction discards the result and skips remaining regions',async()=>{const {detect}=await engine();let stopped=false;featureHook=()=>setTimeout(()=>{stopped=true;},0);await assert.rejects(detect(source,head,trained,.65,{check:()=>{if(stopped)throw Error('cancelled');}}),/cancelled/);assert.equal(featureCalls,1);});
test('background fallback windows remain suppressed',async()=>{const {detect}=await engine();proposals=[];scores=[.01,.99];assert.deepEqual(await detect(source,head,trained),[]);assert.equal(featureCalls,8);});
test('nested fallback views count once while separate phones survive',async()=>{
 const {detect}=await engine();
 proposals=[];
 // The first and fifth windows cover the same top-left object. The fourth
 // window sees a different phone in the bottom-right corner.
 featureHook=()=>{scores=[1,4,5].includes(featureCalls)?[.98,.02]:[.01,.99];};
 const boxes=await detect(source,head,trained);
 assert.deepEqual(boxes.map(box=>box.bbox),[[0,0,320,240],[320,240,320,240]]);
});
test('an offset broad fallback must not count the same phone twice',async()=>{
 proposals=[];
 const {detect}=await engine();
 // Bottom-right quadrant and a broad bottom-left crop containing 70% of it.
 featureHook=()=>{scores=featureCalls===4?[.96,.04]:featureCalls===6?[.99,.01]:[.01,.99];};
 const boxes=await detect(source,head,trained);
 assert.deepEqual(boxes.map(b=>b.bbox),[[320,240,320,240]]);
});
test('detector proposals keep their normal overlap threshold',async()=>{
 const {detect}=await engine();
 proposals=[{bbox:[0,0,320,240]},{bbox:[0,0,544,408]}];
 assert.equal((await detect(source,head,trained)).length,2);
});
