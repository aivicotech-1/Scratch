const test=require('node:test'),assert=require('node:assert/strict');
const P=require('E:/PictobloxREA/web/creative/xr-block-program.js');
const object=(id,name)=>({id,name,type:'box',position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],color:'#fff',visible:true,physics:false,material:'matte',mass:0,bounce:0});
const block=(type,fields={},next)=>({type,fields,...(next?{next:{block:next}}:{})});
test('XR sensing reporters compile and execute',async()=>{
 const objects=[object('a','A'),object('b','B')];
 const program={blocks:{languageVersion:0,blocks:[block('xr_start',{},block('xr_if',{},{DO:{block:block('xr_wait',{SECONDS:0})}}))]}};
 const sensing=block('xr_start',{},block('xr_wait_until',{},null));
 // Reporter fields are carried by a real condition socket in serialized Blockly.
 sensing.next.block.fields={};
 const condition={type:'xr_touching',fields:{A:'a',B:'b'}};
 sensing.next.block.inputs={CONDITION:{block:condition}};
 const plan=P.compile({blocks:{languageVersion:0,blocks:[sensing]}},objects);
 assert.equal(plan.stacks.length,1);
 let runs=0;
 await P.execute(plan,{value:(type,f)=>type==='xr_touching',command:async()=>{runs++;}},{signal:new AbortController().signal});
 assert.equal(runs,0);
});
test('repeat-until and forever are bounded by cancellation',async()=>{
 const objects=[object('a','A')],stop=new AbortController();let runs=0;
 const until=block('xr_start',{},block('xr_repeat_until',{},block('xr_wait',{SECONDS:0})));
 until.next.block.inputs={CONDITION:{block:{type:'xr_literal',fields:{TEXT:'false'}}},DO:{block:block('xr_wait',{SECONDS:0})}};
 const plan=P.compile({blocks:{languageVersion:0,blocks:[until]}},objects);
 setTimeout(()=>stop.abort(),10);
 await assert.rejects(P.execute(plan,{value:()=>false,command:async()=>{runs++;}},{signal:stop.signal}),/Blocks stopped/);
 assert(runs>=0);
});
