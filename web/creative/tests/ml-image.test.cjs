const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../ml-data.js');
const matcher=import('../ml-image.js');

function project(){
 const classes=['A','B'].map((name,k)=>({
  name,samples:Array.from({length:k?5:20},()=>({features:k?[0,1,0]:[1,0,0]}))
 }));
 return {kind:'image',classes,trained:{labels:['A','B'],stats:{mean:[0,0,0]},trainCount:20}};
}
function result(features,a){
 const scores=[{label:'A',score:a},{label:'B',score:1-a}].sort((x,y)=>y.score-x.score);
 return {features,scores};
}

test('more examples of A cannot overwhelm strong visual evidence for B',async()=>{
 const {imageReferences,decideImage}=await matcher;
 const index=imageReferences(project());
 assert.deepEqual(index.map(g=>g.views.length),[16,4]);
 const prediction=await decideImage(index,result([0,7,0],.61));
 assert.equal(prediction.recognized,true);
 assert.equal(prediction.scores[0].label,'B');
});

test('unfamiliar image stays unknown even with high softmax confidence',async()=>{
 const {imageReferences,decideImage}=await matcher;
 const prediction=await decideImage(imageReferences(project()),result([0,0,1],.99),()=>assert.fail('no retry'));
 assert.deepEqual(prediction,{recognized:false,label:'Unknown object',confidence:0,scores:[]});
});

test('a partial likeness to a tightly grouped class is not a match',async()=>{
 const {imageReferences,decideImage}=await matcher;
 const index=imageReferences(project());
 // The closest class has cosine similarity 0.72 but its training views
 // all agree with one another. A confident classifier alone is insufficient.
 const unfamiliar=result([.72,0,Math.sqrt(1-.72**2)],.99);
 const rejected=await decideImage(index,unfamiliar,()=>unfamiliar);
 assert.deepEqual(rejected,{recognized:false,label:'Unknown object',confidence:0,scores:[]});
 const centered=await decideImage(index,unfamiliar,()=>result([1,0,0],.99));
 assert.equal(centered.scores[0].label,'A');
});

test('a common background cannot decide a close match between two classes',async()=>{
 const {imageReferences,decideImage}=await matcher;
 const p=project();
 // Nearly identical background, small distinguishing object in each class.
 for(const [i,c] of p.classes.entries())for(const sample of c.samples){
  sample.features=[Math.sqrt(.9),i?0:Math.sqrt(.1),i?Math.sqrt(.1):0,0];
 }
 p.trained.stats.mean=[0,0,0,0];
 const index=imageReferences(p);
 const weak=result([.88,.09,0,Math.sqrt(1-.88**2-.09**2)],.98);
 assert.equal((await decideImage(index,weak,()=>weak)).recognized,false);
 for(const [i,c] of p.classes.entries()){
  const known=result(c.samples[0].features,i?.02:.98);
  const prediction=await decideImage(index,known);
  assert.equal(prediction.scores[0].label,c.name);
 }
});

test('retry an ambiguous view once and reject unresolved or conflicting views',async()=>{
 const {imageReferences,decideImage}=await matcher;
 const index=imageReferences(project()),tie=result([1,1,0],.5);
 let attempts=0;
 const recovered=await decideImage(index,tie,()=>{attempts++;return result([0,1,0],.2);});
 assert.equal(attempts,1);
 assert.equal(recovered.scores[0].label,'B');
 assert.equal((await decideImage(index,tie,()=>tie)).recognized,false);
 assert.equal((await decideImage(index,result([1,.9,0],.01),()=>result([0,1,0],.2))).recognized,false);
});

test('validation samples stay outside the reference set for both trainers',async()=>{
 const {imageReferences,splitGroups}=await matcher;
 const p=project();
 const {validation}=splitGroups(p.classes.map(c=>c.samples));
 for(const s of validation)s.features=[0,0,1];
 const js=imageReferences(p);
 assert.ok(js.every(g=>g.views.every(v=>v[2]===0)));
 p.trained.runtime='python';
 const rows=p.classes.flatMap(c=>c.samples);
 p.trained.imageTrainingIndices=rows.flatMap((s,i)=>validation.includes(s)?[]:[i]);
 const python=imageReferences(p);
 assert.ok(python.every(g=>g.views.every(v=>v[2]===0)));
});

test('legacy Python projects without split metadata use a conservative score check',async()=>{
 const {imageReferences,decideImage}=await matcher;
 const p=project();
 p.trained.runtime='python';
 const index=imageReferences(p);
 assert.equal(index,null);
 assert.equal((await decideImage(index,result([0,1,0],.55))).recognized,false);
 assert.equal((await decideImage(index,result([0,1,0],.1))).scores[0].label,'B');
});

test('Python image training split survives save and reopen and rejects invalid indices',async()=>{
 const fixture=require('./ml-fixtures/python-dense-models.json').find(f=>f.kind==='image');
 const tf=require('../vendor/ml/tf.min.js');
 global.window={StudioMLData:D,tf};
 await tf.setBackend('cpu');
 const E=await import('../ml-engine.js');
 const {artifacts,model}=await E.importPythonModel(fixture.result);
 model.dispose();
 const p=D.create('image');
 p.trainingRuntime='python';
 p.trained=artifacts;
 p.classes.forEach((c,i)=>{
  c.name=artifacts.labels[i];
  c.samples=Array.from({length:10},()=>({features:fixture.features,display:'test'}));
 });
 const indices=Array.from({length:artifacts.trainCount},(_,i)=>i);
 p.trained.imageTrainingIndices=indices;
 const reopened=D.validate(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(reopened.trained.imageTrainingIndices,indices);
 for(const bad of [-1,1,.5,20]){
  indices[0]=bad;
  assert.throws(()=>D.validate(p),/image training split/);
 }
});
