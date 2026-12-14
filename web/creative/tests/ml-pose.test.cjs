const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../ml-data.js'),tf=require('../vendor/ml/tf.min.js');
global.window={StudioMLData:D,tf};

// Two short sequences. The estimated lower body can move between shots
// when the feet are outside the camera frame. No real camera data here.
function pose(D,up,i,drift=0){
 // Slight shoulder depth changes accompany the two training poses.
 const points=Array.from({length:33},(_,n)=>({x:.5+.025*Math.cos(n),y:.18+.02*Math.sin(n),z:-.05}));
 const set=(n,x,y,z=0)=>{points[n]={x,y,z};};
 for(let side=0;side<2;side++){
  const sign=side?1:-1;
  set(11+side,.5+sign*.13,.35);
  set(13+side,.5+sign*.21,up?.23:.52);
  for(let j=15;j<=21;j+=2)set(j+side,.5+sign*(.26+(j-15)*.005),up?.08:.64,-.04);
  set(23+side,.5+sign*.09,.77);
  set(25+side,.5+sign*.10,1.05+drift,.1);
  for(let j=27;j<=31;j+=2)set(j+side,.5+sign*.11,1.35+drift,.12+drift);
 }
 for(const [n,p] of points.entries()){
  p.x+=.001*Math.sin(i+n)+drift*(n<23?.13:0);
  p.y+=.001*Math.cos(i-n);
  p.z+=.001*Math.cos(2*i+n)+(n<23?((up?.002:-.002)+drift*.2):0);
 }
 return D.normalizeLandmarks(points);
}
test('upper-body predictions tolerate framing changes after save and restore',async()=>{
 await tf.setBackend('cpu');
 const E=await import('../ml-engine.js'),p=D.create('pose');
 for(const [i,c] of p.classes.entries()){
  c.name=i?'Raised':'Lowered';
  c.samples=Array.from({length:8},(_,j)=>({features:pose(D,i,j)}));
 }
 const {model,artifacts}=await E.train(p);
 p.trained=artifacts;
 assert(artifacts.stats.sd.every(s=>s>=.1));
 const restored=await E.restore(D.validate(p).trained);
 try{
  const errors=[];
  for(const drift of [-.14,-.07,0,.07,.14])for(const [i,c] of p.classes.entries()){
   const result=await E.predict(restored,artifacts,pose(D,i,11,drift));
   if(result.scores[0].label!==c.name)errors.push([drift,c.name,result.scores[0].label]);
  }
  assert.deepEqual(errors,[]);
 }finally{model.dispose();restored.dispose();}
});
