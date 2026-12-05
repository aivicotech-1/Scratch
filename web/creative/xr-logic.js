(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.StudioXRLogic=api;})(globalThis,()=>{
 'use strict';
 const mathOptions=['abs','floor','ceiling','sqrt','sin','cos','tan','asin','acos','atan','ln','log','e ^','10 ^'];
 const specs={xr_literal:{TEXT:'0'},xr_touching:{A:'_',B:'_'},xr_distance:{A:'_',B:'_'},xr_variable:{VAR:'_'},xr_set_variable:{VAR:'_'},xr_change_variable:{VAR:'_'},xr_show_variable:{VAR:'_'},xr_hide_variable:{VAR:'_'},xr_if_else:{}};
 const outputs={xr_literal:'Any',xr_variable:'Any',xr_touching:'Boolean',xr_distance:'Number'};
 const inputs={xr_touching:{A:'Object',B:'Object'},xr_distance:{A:'Object',B:'Object'},xr_set_variable:{VALUE:'Any'},xr_change_variable:{VALUE:'Number'},xr_if_else:{CONDITION:'Boolean',DO:'Statement',ELSE:'Statement'}};
 for(const name of ['add','subtract','multiply','divide','random','mod','lt','equals','gt','and','or','join','contains','letter','not','length','round','math']){
  const type='xr_'+name,boolean=['lt','equals','gt','and','or','not','contains'].includes(name);
  specs[type]=name==='math'?{OP:'abs'}:{};outputs[type]=boolean?'Boolean':['join','letter'].includes(name)?'String':'Number';
  inputs[type]=['not','length','round','math'].includes(name)?{A:name==='not'?'Boolean':name==='length'?'Any':'Number'}:{A:['and','or'].includes(name)?'Boolean':'Any',B:['and','or'].includes(name)?'Boolean':'Any'};
 }
 function variables(items=[]){
  if(!Array.isArray(items)||items.length>100)throw Error('A project supports up to 100 variables.');
  const ids=new Set(),names=new Set();return items.map(item=>{
   if(!item||typeof item.id!=='string'||!item.id||item.id==='_'||item.id.length>100||ids.has(item.id))throw Error('Invalid or duplicate variable ID.');
   const name=typeof item.name==='string'?item.name.trim():'';
   if(!name||name.length>80||/[\u0000-\u001f]/.test(name)||names.has(name.toLowerCase()))throw Error('Use a unique variable name (1–80 characters).');
   const value=Object.hasOwn(item,'value')?item.value:0;if(!['number','string','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value)||typeof value==='string'&&value.length>2000)throw Error('Use a finite number, text (up to 2000 characters) or Boolean as a saved variable value.');
   if(item.visible!==undefined&&typeof item.visible!=='boolean')throw Error('Invalid variable visibility.');
   ids.add(item.id);names.add(name.toLowerCase());return {id:item.id,name,value,visible:item.visible??true};
  });
 }
 function number(v){const n=Number(v);return Number.isNaN(n)?0:n;}
 function boolean(v){return typeof v==='string'?!['','0','false'].includes(v.toLowerCase()):!!v;}
 function compare(a,b){let x=Number(a),y=Number(b);if(x===0&&typeof a==='string'&&!a.trim())x=NaN;if(y===0&&typeof b==='string'&&!b.trim())y=NaN;if(Number.isNaN(x)||Number.isNaN(y)){x=String(a).toLowerCase();y=String(b).toLowerCase();return x<y?-1:x>y?1:0;}return x===y?0:x-y;}
 const integer=v=>typeof v==='string'?!v.includes('.'):typeof v==='boolean'||Number.isInteger(v)||Number.isNaN(v);
 function calculate(type,f,a,b,random=Math.random){
  const x=number(a),y=number(b);
  switch(type){
   case'xr_add':return x+y;case'xr_subtract':return x-y;case'xr_multiply':return x*y;case'xr_divide':return x/y;
   case'xr_mod':{const m=x%y;return m/y<0?m+y:m;}
   case'xr_random':{const lo=Math.min(x,y),hi=Math.max(x,y);return lo===hi?lo:integer(a)&&integer(b)?lo+Math.floor(random()*(hi-lo+1)):lo+random()*(hi-lo);}
   case'xr_lt':return compare(a,b)<0;case'xr_equals':return compare(a,b)===0;case'xr_gt':return compare(a,b)>0;
   case'xr_and':return boolean(a)&&boolean(b);case'xr_or':return boolean(a)||boolean(b);case'xr_not':return !boolean(a);
   case'xr_join':return String(a)+String(b);case'xr_letter':return x<1||x>String(b).length?'':String(b).charAt(x-1);
   case'xr_length':return String(a).length;case'xr_contains':return String(a).toLowerCase().includes(String(b).toLowerCase());
   case'xr_round':return Math.round(x);
   case'xr_math':switch(f.OP){
    case'abs':return Math.abs(x);case'floor':return Math.floor(x);case'ceiling':return Math.ceil(x);case'sqrt':return Math.sqrt(x);
    case'sin':return Number(Math.sin(x*Math.PI/180).toFixed(10));case'cos':return Number(Math.cos(x*Math.PI/180).toFixed(10));
    case'tan':{const d=((x%360)+360)%360;return d===90?Infinity:d===270?-Infinity:Number(Math.tan(x*Math.PI/180).toFixed(10));}
    case'asin':return Math.asin(x)*180/Math.PI;case'acos':return Math.acos(x)*180/Math.PI;case'atan':return Math.atan(x)*180/Math.PI;
    case'ln':return Math.log(x);case'log':return Math.log(x)/Math.LN10;case'e ^':return Math.exp(x);case'10 ^':return 10**x;
   }
  }
  throw Error('Unsupported operator.');
 }
 function bounded(value){if(typeof value==='string'&&value.length>2000)throw Error('Variable or expression text exceeds 2000 characters.');return value;}
 function session(definitions){const state=new Map(variables(definitions).map(v=>[v.id,{value:v.value,visible:v.visible}]));return {get(id){const v=state.get(id);if(!v)throw Error('The variable no longer exists.');return v;},command(type,id,value){const v=this.get(id);if(type==='xr_set_variable')v.value=bounded(value);else if(type==='xr_change_variable')v.value=number(v.value)+number(value);else if(type==='xr_show_variable')v.visible=true;else if(type==='xr_hide_variable')v.visible=false;else throw Error('Unsupported variable command.');},state};}
 function removeReferences(program,id){const copy=JSON.parse(JSON.stringify(program));function walk(b){if(!b)return null;if(b.fields?.VAR===id)return walk(b.next?.block);if(b.next?.block){const next=walk(b.next.block);if(next)b.next={block:next};else delete b.next;}for(const input of Object.values(b.inputs||{}))for(const key of ['block','shadow'])if(input[key]){const next=walk(input[key]);if(next)input[key]=next;else delete input[key];}return b;}copy.blocks.blocks=copy.blocks.blocks.map(walk).filter(Boolean);return copy;}
 return {specs,outputs,inputs,mathOptions,variables,number,boolean,compare,calculate,bounded,session,removeReferences};
});
