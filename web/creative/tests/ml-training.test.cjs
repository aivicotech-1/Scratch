const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../ml-data.js'),tf=require('../vendor/ml/tf.min.js');global.window={StudioMLData:D,tf};
test('all six feature-classifier heads train and round trip real TensorFlow weights',async()=>{await tf.setBackend('cpu');const E=await import('../ml-engine.js');for(const kind of ['image','obj','pose','hand','audio','text']){const p=D.create(kind);p.epochs=55;for(let i=0;i<6;i++){p.classes[0].samples.push({features:[-2+i*.02,-1],display:'low'});p.classes[1].samples.push({features:[2+i*.02,1],display:'high'});}const result=await E.train(p);p.trained=result.artifacts;assert.doesNotThrow(()=>D.validate(p),kind+' export validation');const corrupt=structuredClone(p);corrupt.trained.specs[0].shape=[5000,5000];assert.throws(()=>D.validate(corrupt),/weights/);const truncated=structuredClone(p);truncated.trained.weights='AAAA';assert.throws(()=>D.validate(truncated),/incomplete/);const low=await E.predict(result.model,p.trained,[-2,-1]);assert.equal(low.scores[0].label,'Class 1',kind);const restored=await E.restore(p.trained);const high=await E.predict(restored,p.trained,[2,1]);assert.equal(high.scores[0].label,'Class 2',kind+' restore');result.model.dispose();restored.dispose();}});
test('numeric dense regression predicts a known relationship',async()=>{await tf.setBackend('cpu');const E=await import('../ml-engine.js'),p=D.create('num');p.mode='reg';p.epochs=180;p.csv=Array.from({length:20},(_,i)=>i+','+(i*2+1)).join('\n');const result=await E.train(p);const output=await E.predict(result.model,result.artifacts,[5]);assert.ok(Math.abs(output.value-11)<2,'Expected about 11, got '+output.value);result.model.dispose();});
test('training cancellation rejects without replacing the project model',async()=>{const E=await import('../ml-engine.js'),p=D.create('num');p.csv='0,A\n1,A\n8,B\n9,B';p.trained={previous:true};await assert.rejects(E.train(p,()=>{},()=>true),/cancelled/);assert.deepEqual(p.trained,{previous:true});});

test('training refuses an empty third class and too many numeric labels',async()=>{const E=await import('../ml-engine.js'),p=D.create('text');p.classes.forEach((c,i)=>c.samples=[{features:[i]},{features:[i+0.1]}]);p.classes.push({id:D.id(),name:'Empty',samples:[]});await assert.rejects(E.train(p),/Every class/);const n=D.create('num');n.csv=Array.from({length:42},(_,i)=>i+',class'+Math.floor(i/2)).join('\n');await assert.rejects(E.train(n),/20 target classes/);});

test('retraining and cancellation release all model and optimizer tensors',async()=>{const E=await import('../ml-engine.js'),p=D.create('num');p.csv='0,A\n1,A\n8,B\n9,B';p.epochs=3;const before=tf.memory().numTensors;for(let i=0;i<3;i++){const trained=await E.train(p);trained.model.dispose();assert.equal(tf.memory().numTensors,before,'training cycle '+i);}await assert.rejects(E.train(p,()=>{},()=>true),/cancelled/);assert.equal(tf.memory().numTensors,before,'cancelled optimizer was disposed');});

test('new audio features survive save and restore with sound-level discrimination',async()=>{
 const E=await import('../ml-engine.js'),p=D.create('audio');p.epochs=50;
 const sample=level=>[...Array.from({length:2000},(_,i)=>i%7/7),...Array(32).fill(level)];
 p.classes.forEach((c,j)=>{c.samples=Array.from({length:6},(_,i)=>({features:sample(j?.7+i*.002:.2+i*.002)}));});
 const r=await E.train(p);try{p.trained=r.artifacts;D.validate(p);assert.equal(p.trained.preprocessing.type,'audio-acoustics-v1');const restored=await E.restore(p.trained);try{assert.equal((await E.predict(restored,p.trained,sample(.21))).scores[0].label,'Class 1');assert.equal((await E.predict(restored,p.trained,sample(.71))).scores[0].label,'Class 2');}finally{restored.dispose();}const bad=structuredClone(p);bad.trained.preprocessing.inputDimension=2000;assert.throws(()=>D.validate(bad),/preprocessing/);}finally{r.model.dispose();}
});

test('object rejection survives model export and rejects an out-of-distribution input',async()=>{
 const E=await import('../ml-engine.js'),p=D.create('obj');p.epochs=40;p.classes.forEach((c,j)=>{c.samples=Array.from({length:6},(_,i)=>({features:[j?-1:1,i*.002,0]}));});
 const r=await E.train(p);try{p.trained=r.artifacts;D.validate(p);const restored=await E.restore(p.trained);try{assert.equal((await E.predict(restored,p.trained,[1,.005,0])).recognized,true);assert.equal((await E.predict(restored,p.trained,[0,0,1])).recognized,false);}finally{restored.dispose();}const bad=structuredClone(p);bad.trained.support[0].radius=-1;assert.throws(()=>D.validate(bad),/support/);}finally{r.model.dispose();}
});

test('image training handles unequal class counts and feature magnitude changes after restore',async()=>{
 const E=await import('../ml-engine.js'),p=D.create('image');p.epochs=80;
 p.classes.forEach((c,j)=>{c.samples=Array.from({length:j?6:24},(_,i)=>{const scale=1+i%5;return {features:j?[scale,4*scale,i*.00001]:[4*scale,scale,i*.00001]};});});
 const original=structuredClone(p.classes),before=tf.memory().numTensors,r=await E.train(p);
 try{
  assert.deepEqual(p.classes,original,'training must not mutate saved examples');
  p.trained=r.artifacts;D.validate(p);assert.equal(p.trained.preprocessing.type,'unit-vector-v1');
  const restored=await E.restore(JSON.parse(JSON.stringify(p.trained)));
  try{for(const [label,features]of [[p.classes[0].name,[4,1,.00001]],[p.classes[1].name,[1,4,.00001]]]){
   const a=await E.predict(restored,p.trained,features),b=await E.predict(restored,p.trained,features.map(v=>v*12));
   assert.equal(a.scores[0].label,label);assert.equal(b.scores[0].label,label);
   assert(Math.abs(a.scores[0].score-b.scores[0].score)<1e-6);
  }}finally{restored.dispose();}
 }finally{r.model.dispose();}
 assert.equal(tf.memory().numTensors,before,'class weighting must release training tensors');
});

test('legacy image models without preprocessing preserve predictions after import',async()=>{
 const E=await import('../ml-engine.js'),p=D.create('image');p.epochs=40;
 p.classes.forEach((c,j)=>{c.samples=Array.from({length:6},(_,i)=>({features:j?[4+i*.01,2]:[-4-i*.01,-2]}));});
 // The text training path retains the legacy standardized two-layer architecture.
 const r=await E.train({...p,kind:'text'});
 try{p.trained=r.artifacts;assert.equal(p.trained.preprocessing,undefined);D.validate(p);
  const expected=await E.predict(r.model,p.trained,[4,2]),restored=await E.restore(JSON.parse(JSON.stringify(p.trained)));
  try{const actual=await E.predict(restored,p.trained,[4,2]);assert.deepEqual(actual,expected);}finally{restored.dispose();}
 }finally{r.model.dispose();}
});
