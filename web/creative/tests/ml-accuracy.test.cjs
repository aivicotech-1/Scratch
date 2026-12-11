const test=require('node:test'),assert=require('node:assert/strict');
const load=()=>import('../ml-features.js');
test('hand shape features are invariant to rotation, reflection, scale and translation',async()=>{
 const {transformFeatures}=await load(),points=Array.from({length:21},(_,i)=>[Math.sin(i)*.1+i%5,Math.cos(i)*.2+Math.floor(i/5),i*.02]),config={type:'hand-distances-v1',inputDimension:63};
 const a=transformFeatures(points.flat(),config),b=transformFeatures(points.flatMap(([x,y,z])=>[y*3+8,-x*3-2,-z*3+1]),config);
 assert.equal(a.length,210);assert(a.every((v,i)=>Math.abs(v-b[i])<1e-12));
 const changed=points.map(p=>p.slice());changed[8][1]+=2;const c=transformFeatures(changed.flat(),config);assert(a.some((v,i)=>Math.abs(v-c[i])>.01));
});
test('embedding preprocessing preserves direction without amplifying near-constant coordinates',async()=>{
 const {transformFeatures}=await load(),config={type:'unit-vector-v1',inputDimension:3};
 const a=transformFeatures([1,2,1e-9],config),b=transformFeatures([10,20,1e-8],config);assert(a.every((v,i)=>Math.abs(v-b[i])<1e-12));assert(Math.abs(a[2])<1e-8);
});
test('object support rejects unfamiliar regions even when the classifier gives a high score',async()=>{
 const {fitObjectSupport,withinObjectSupport,unitVector}=await load(),entries=[{target:'A',features:[1,0]},{target:'A',features:unitVector([1,.1])},{target:'B',features:[-1,0]},{target:'B',features:unitVector([-1,.1])}],support=fitObjectSupport(entries,['A','B']);
 assert(withinObjectSupport(unitVector([1,.05]),'A',support));assert(!withinObjectSupport([0,1],'A',support));assert(!withinObjectSupport([0,1],'B',support));
});
test('audio acoustic features retain absolute level and reject invalid spectra',async()=>{
 const {acousticSummary}=await load(),quiet=acousticSummary({data:Array(64).fill(-95),frameSize:16}),speech=acousticSummary({data:Array(64).fill(-40),frameSize:16});
 assert.equal(quiet.length,32);assert(speech.every((v,i)=>v>quiet[i]+.4));assert.throws(()=>acousticSummary({data:[1],frameSize:2}),/invalid/);
});
test('older embedding-only audio models accept new captures without inventing missing features',async()=>{
 const {transformFeatures}=await load();assert.equal(transformFeatures(Array(2032).fill(1),{type:'unit-vector-v1',inputDimension:2000}).length,2000);
 assert.throws(()=>transformFeatures(Array(2000).fill(1),{type:'audio-acoustics-v1',inputDimension:2032}),/2032/);
});
test('microphone warm-up is discarded and settled windows are averaged with all tensors released',async()=>{
 const {captureAudioSample}=await import('../ml-media.js');let callback,disposed=0,stopped=0;
 const recognizer={listen:async(fn,options)=>{callback=fn;assert.equal(options.includeSpectrogram,true);},stopListening:async()=>{stopped++;}};
 const job=captureAudioSample(recognizer,500,{warmupSamples:1,sampleCount:2,includeAcoustics:true});await new Promise(r=>setImmediate(r));
 const sample=values=>({embedding:{data:async()=>values,dispose:()=>disposed++},spectrogram:{data:Array(32).fill(-50),frameSize:16}});
 await callback(sample([100,100]));await callback(sample([2,4]));await callback(sample([4,6]));const result=await job;
 assert.deepEqual(result.slice(0,2),[3,5]);assert.equal(result.length,34);assert.equal(disposed,3);assert.equal(stopped,1);
});
