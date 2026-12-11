const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const classify=import(pathToFileURL(path.resolve(__dirname,'../web/junior/hand-signs.js')));
function hand(extended,thumb=false,spread=false){
 const p=Array.from({length:21},()=>({x:.5,y:.9,z:0}));
 const put=(i,x,y)=>p[i]={x,y,z:0};
 put(1,.36,.75);
 if(thumb){put(2,.28,.70);put(3,.20,.65);put(4,.12,.60);}
 else{put(2,.32,.67);put(3,.40,.65);put(4,.47,.70);}
 for(let f=0;f<4;f++){
  const i=5+f*4,x=[.4,.5,.6,.69][f],y=[.6,.58,.6,.65][f];put(i,x,y);
  if(extended[f]){const dx=spread?(f===0?-.14:f===1?.06:0):0;put(i+1,x+dx/3,y-.11);put(i+2,x+dx*2/3,y-.22);put(i+3,x+dx,y-.33);}
  else{put(i+1,x,y-.08);put(i+2,x+.02,y+.01);put(i+3,x+.01,y+.10);}
 }
 return p;
}
const transform=(p,angle=0,mirror=false,scale=1)=>p.map(v=>{const x=(v.x-.5)*(mirror?-1:1),y=v.y-.5;return{x:.5+scale*(x*Math.cos(angle)-y*Math.sin(angle)),y:.5+scale*(x*Math.sin(angle)+y*Math.cos(angle)),z:0};});
test('number, U and L rules work for either hand, rotation and scale',async()=>{
 const {classifyHandSign:c}=await classify;
 const cases=[['1',hand([1,0,0,0])],['2',hand([1,1,0,0],false,true)],['3',hand([1,1,1,0])],['4',hand([1,1,1,1])],['5',hand([1,1,1,1],true)],['U',hand([1,1,0,0])],['L',hand([1,0,0,0],true)]];
 for(const [sign,p]of cases)for(const mirror of [false,true])for(const angle of [0,.4,-.6,1.7])for(const scale of [.65,1])assert.equal(c(transform(p,angle,mirror,scale),{aspectRatio:1}).sign,sign);
});
test('thumb directions honor displayed camera mirroring',async()=>{
 const {classifyHandSign:c}=await classify,p=hand([0,0,0,0],true);
 for(const [angle,sign]of [[0,'Left'],[Math.PI/2,'Up'],[Math.PI,'Right'],[-Math.PI/2,'Down']])assert.equal(c(transform(p,angle),{aspectRatio:1}).sign,sign);
 assert.equal(c(p,{aspectRatio:1,mirrored:true}).sign,'Right');
});
test('OK pinch differs from three fingers; fist and invalid landmarks are unknown',async()=>{
 const {classifyHandSign:c}=await classify,p=hand([0,1,1,1]);p[4]={...p[8],x:p[8].x-.02};
 assert.equal(c(p,{aspectRatio:1}).sign,'Ok');
 for(const input of [[],null,hand([0,0,0,0]),Array(21).fill({x:0,y:0}),Array(21).fill({x:NaN,y:0})])assert.deepEqual(c(input,{aspectRatio:1}),{sign:'',confidence:0});
 const ambiguous=hand([1,0,0,0]);ambiguous[7]={x:.45,y:.38,z:0};ambiguous[8]={x:.46,y:.45,z:0};assert.equal(c(ambiguous,{aspectRatio:1}).sign,'');
});
