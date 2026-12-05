(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.StudioXRWidgets=api;})(globalThis,()=>{
 'use strict';
 const types=['slider','statusbar','menu'];
 const entry=()=>({id:'item-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),label:'Menu item',scene:'',target:''});
 const defaults=type=>type==='menu'?{toggle:true,collapsed:false,layout:'vertical',items:[{...entry(),label:'Explore'},{...entry(),label:'Continue'}]}:{min:0,max:100,step:1,value:50,showValue:true,accent:'#087e87'};
 function validate(w){const c=w.control;if(!c||typeof c!=='object')throw Error('Missing content control settings.');
  if(w.type==='menu'){if(typeof c.toggle!=='boolean'||typeof c.collapsed!=='boolean'||!['vertical','horizontal'].includes(c.layout)||!Array.isArray(c.items)||c.items.length<1||c.items.length>20)throw Error('A menu needs 1–20 items and valid display settings.');const ids=new Set();for(const item of c.items){if(!item||typeof item.id!=='string'||!item.id||item.id==='*'||item.id.length>100||ids.has(item.id))throw Error('Menu item IDs must be unique.');ids.add(item.id);if(typeof item.label!=='string'||!item.label.trim()||item.label.length>120||typeof item.scene!=='string'||item.scene.length>100||typeof item.target!=='string'||item.target.length>100||item.scene&&item.target)throw Error('Give each menu item a label and either a scene or a 3D focus target.');}return;}
  for(const key of ['min','max','value','step'])if(typeof c[key]!=='number'||!Number.isFinite(c[key])||Math.abs(c[key])>10000)throw Error('Enter finite range values between −10000 and 10000.');
  if(c.min>=c.max||c.value<c.min||c.value>c.max||c.step<.001||w.type==='slider'&&c.step>c.max-c.min)throw Error('Minimum must be below maximum; initial value must fit the range and step must be positive.');
  if(typeof c.showValue!=='boolean'||typeof c.accent!=='string'||!/^#[0-9a-f]{6}$/i.test(c.accent))throw Error('Invalid range display settings.');
  if(w.type==='slider'&&Math.abs(clamp(c,c.value,true)-c.value)>1e-8)throw Error('The initial slider value must match its step from the minimum.');
 }
 function clamp(c,value,snap=false){if(typeof value!=='number'||!Number.isFinite(value))throw Error('The control value must be a finite number.');let v=Math.min(c.max,Math.max(c.min,value));if(snap){const last=Math.floor((c.max-c.min)/c.step+1e-9);v=c.min+Math.min(last,Math.max(0,Math.round((v-c.min)/c.step)))*c.step;}return Math.min(c.max,Math.max(c.min,Number(v.toFixed(10))));}
 const percent=c=>100*(c.value-c.min)/(c.max-c.min);
 return {types,entry,defaults,validate,clamp,percent};
});
