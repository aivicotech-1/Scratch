(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.StudioXRProgram=api;})(globalThis,()=>{
 'use strict';
 const Input=typeof module==='object'&&module.exports?require('./xr-input.js'):globalThis.StudioXRInput;
 const Logic=typeof module==='object'&&module.exports?require('./xr-logic.js'):globalThis.StudioXRLogic;
 const hats=['xr_object_clicked','xr_key_pressed','xr_paragraph_clicked','xr_start','xr_clicked','xr_quiz_event','xr_slider_changed','xr_menu_selected'],reporters=[...Object.keys(Logic.outputs),'xr_quiz_value','xr_quiz_selected','xr_number','xr_widget_value','xr_menu_value'];
 const specs={...Logic.specs,xr_object_clicked:{OBJECT:'_'},xr_key_pressed:{KEY:'space'},xr_paragraph_clicked:{CONTENT:'_',ITEM:'_'},xr_number:{NUM:50},xr_slider_changed:{WIDGET:'_'},xr_menu_selected:{WIDGET:'_',ITEM:'*'},xr_widget_value:{WIDGET:'_'},xr_menu_value:{WIDGET:'_'},xr_widget_set:{WIDGET:'_'},xr_object_value:{OBJECT:'_',PROPERTY:'size'},xr_quiz_start:{QUIZ:'_'},xr_quiz_reset:{QUIZ:'_'},xr_quiz_event:{QUIZ:'_',EVENT:'answered',QUESTION:0},xr_quiz_value:{QUIZ:'_',METRIC:'accuracy'},xr_quiz_selected:{QUIZ:'_',QUESTION:1,OPTION:1},xr_content_value:{CONTENT:'_'},xr_if:{},xr_start:{},xr_clicked:{CONTENT:'_'},xr_content_text:{CONTENT:'_',TEXT:'Hello!'},xr_content_visible:{CONTENT:'_',VISIBLE:'show'},xr_scene:{SCENE:'_'},xr_move:{OBJECT:'_',X:1,Y:0,Z:0},xr_position:{OBJECT:'_',X:0,Y:1,Z:0},xr_rotate:{OBJECT:'_',AXIS:'y',ANGLE:90},xr_scale:{OBJECT:'_',SIZE:2},xr_visible:{OBJECT:'_',VISIBLE:'show'},xr_color:{OBJECT:'_',COLOR:'#ff8800'},xr_camera:{OBJECT:'_'},xr_animation:{OBJECT:'_'},xr_wait:{SECONDS:1},xr_repeat:{COUNT:5},xr_forever:{},xr_repeat_until:{},xr_wait_until:{},xr_touching:{A:'_',B:'_'},xr_distance:{A:'_',B:'_'}};
 const child=(b,key)=>b.inputs?.[key]?.block||b.inputs?.[key]?.shadow;
 const inputsFor=type=>['xr_touching','xr_distance'].includes(type)?{}:Logic.inputs[type]||(type==='xr_repeat'||type==='xr_forever'?{DO:'Statement'}:type==='xr_repeat_until'||type==='xr_wait_until'?{CONDITION:'Boolean',DO:'Statement'}:type==='xr_if'?{CONDITION:'Boolean',DO:'Statement'}:['xr_content_value','xr_widget_set','xr_object_value'].includes(type)?{VALUE:type==='xr_content_value'?'Any':'Number'}:{});
 const output=type=>Logic.outputs[type]||({xr_quiz_value:'Number',xr_quiz_selected:'Boolean',xr_number:'Number',xr_widget_value:'Number',xr_menu_value:'String'})[type];
 const empty=()=>({blocks:{languageVersion:0,blocks:[]}});
 function validate(input){
  if(!input||typeof input!=='object'||JSON.stringify(input).length>100000)throw Error('3D blocks project is too large or invalid.');
  if(!input.blocks)return empty();
  if(!Array.isArray(input.blocks.blocks))throw Error('Invalid 3D block workspace.');
  let count=0;const ids=new Set();
  function read(block,depth=0){
   if(!block||!Object.hasOwn(specs,block.type)||++count>300||depth>100)throw Error('Use supported 3D blocks (maximum 300 blocks).');
   const out={type:block.type,fields:{}};
   if(block.id!==undefined){if(typeof block.id!=='string'||block.id.length>100||ids.has(block.id))throw Error('Invalid or duplicate block ID.');ids.add(block.id);out.id=block.id;}
   for(const key of ['x','y'])if(block[key]!==undefined){if(typeof block[key]!=='number'||!Number.isFinite(block[key])||Math.abs(block[key])>100000)throw Error('Invalid block position.');out[key]=block[key];}
   for(const key of ['collapsed','enabled'])if(typeof block[key]==='boolean')out[key]=block[key];
   if(Array.isArray(block.disabledReasons)&&block.disabledReasons.length)out.enabled=false;
   const fields=block.fields||{};
   for(const [key,fallback]of Object.entries(specs[block.type])){
    const v=fields[key]??fallback;
    if(typeof fallback==='number'){
     const min=key==='NUM'?-10000:key==='SIZE'?.01:['SECONDS'].includes(key)?0:key==='COUNT'||key==='OPTION'?1:key==='QUESTION'?0:-1000,max=key==='NUM'?10000:key==='SIZE'?100:key==='SECONDS'?60:['COUNT','QUESTION'].includes(key)?100:key==='OPTION'?8:1000;
     if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(['COUNT','QUESTION','OPTION'].includes(key)&&!Number.isInteger(v)))throw Error('Invalid '+key+' in 3D block.');
    }else if(typeof v!=='string'||v.length>(key==='TEXT'?2000:160))throw Error('Invalid 3D block field.');
    if(key==='AXIS'&&!['x','y','z'].includes(v)||key==='VISIBLE'&&!['show','hide'].includes(v)||key==='COLOR'&&!/^#[a-f0-9]{6}$/i.test(v))throw Error('Invalid 3D block option.');
    if(key==='EVENT'&&!['answered','correct','incorrect','finished'].includes(v)||key==='METRIC'&&!['score','accuracy','answered','total'].includes(v))throw Error('Invalid quiz block option.');
    if(key==='PROPERTY'&&!['size','x','y','z','rotation_x','rotation_y','rotation_z','spin'].includes(v))throw Error('Invalid object value property.');
    if(key==='KEY'&&!Input.keyOptions.some(option=>option[1]===v))throw Error('Choose a supported keyboard key.');
    if(key==='OP'&&!Logic.mathOptions.includes(v))throw Error('Choose a supported math function.');
    out.fields[key]=v;
   }
   if(block.inputs&&Object.keys(block.inputs).length){const allowed=inputsFor(block.type);out.inputs={};for(const [key,input]of Object.entries(block.inputs)){if(!Object.hasOwn(allowed,key))throw Error('Unsupported block input.');if(!input||typeof input!=='object')throw Error('Invalid block input.');out.inputs[key]={};for(const source of ['block','shadow'])if(input[source]){const nested=input[source],valueInput=allowed[key]!=='Statement';if(valueInput!==reporters.includes(nested.type))throw Error('Connect a value reporter to a value input, and commands inside a control block.');out.inputs[key][source]=read(nested,depth+1);}}}
   if(reporters.includes(block.type)&&block.next?.block)throw Error('Reporters cannot start command stacks.');
   if(block.next?.block){if(hats.includes(block.next.block.type))throw Error('Run events must start a stack.');out.next={block:read(block.next.block,depth+1)};}
   return out;
  }
  return {blocks:{languageVersion:0,blocks:input.blocks.blocks.map(b=>read(b))}};
 }
 function compile(input,objects,{content=[],scenes=[],variables=[]}={}){
  const safe=validate(input||empty()),byId=new Map(objects.map(o=>[o.id,o])),widgets=new Map(content.map(w=>[w.id,w])),controlled=new Set(),vars=new Map(Logic.variables(variables).map(v=>[v.id,v]));
  function quizFields(b){const q=widgets.get(b.fields.QUIZ);if(q?.type!=='quiz')throw Error('Choose an existing quiz in the block.');const f=b.fields;if(f.QUESTION!==undefined&&(f.QUESTION>q.quiz.questions.length||b.type==='xr_quiz_selected'&&f.QUESTION<1))throw Error('Choose an existing quiz question.');if(f.OPTION!==undefined&&f.OPTION>q.quiz.questions[f.QUESTION-1].options.length)throw Error('Choose an existing answer option.');}
  function widgetFields(b){const w=widgets.get(b.fields.WIDGET),kind=b.type.startsWith('xr_menu_')?'menu':b.type==='xr_slider_changed'?'slider':null;if(!w||kind&&w.type!==kind||!kind&&!['slider','statusbar'].includes(w.type))throw Error('Choose an existing '+(kind||'slider or status bar')+' in the block.');if(b.fields.ITEM&&b.fields.ITEM!=='*'&&!w.control.items.some(i=>i.id===b.fields.ITEM))throw Error('Choose an existing menu item.');}
  function variableFields(b){if(b.fields.VAR&&!vars.has(b.fields.VAR))throw Error('Choose an existing variable in the block.');}
  function value(b,expected='Any',depth=0){
   if(depth>32)throw Error('Expression nesting exceeds 32 levels.');
   if(!b||!reporters.includes(b.type))throw Error('Connect a value reporter.');
   const kind=output(b.type);if(expected!=='Any'&&kind!==expected&&kind!=='Any')throw Error(expected==='Number'?'Connect a numeric value reporter.':'Connect a Boolean condition.');
   variableFields(b);if(['xr_touching','xr_distance'].includes(b.type)&&(!byId.has(b.fields.A)||!byId.has(b.fields.B)))throw Error('Choose two existing scene objects for sensing.');if(Object.hasOwn(b.fields,'QUIZ'))quizFields(b);if(Object.hasOwn(b.fields,'WIDGET'))widgetFields(b);
   const args={};for(const [key,want]of Object.entries(Logic.inputs[b.type]||{}))args[key]=child(b,key)?value(child(b,key),want,depth+1):{type:'xr_literal',fields:{TEXT:want==='Boolean'?'false':''}};
   return {type:b.type,id:b.id,fields:b.fields,args};
  }
  function chain(block,depth=0){
   if(depth>16)throw Error('Control nesting exceeds 16 levels.');const result=[];
   for(let b=block;b;b=b.next?.block){
    if(b.enabled===false)continue;if(reporters.includes(b.type))throw Error('Connect value reporters to a value input.');
    variableFields(b);if(Object.hasOwn(b.fields,'QUIZ'))quizFields(b);if(Object.hasOwn(b.fields,'WIDGET'))widgetFields(b);
    if(hats.includes(b.type))throw Error('A Run block cannot be inside another block.');const f=b.fields,object=f.OBJECT&&byId.get(f.OBJECT);
    if(Object.hasOwn(f,'CONTENT')&&!widgets.has(f.CONTENT))throw Error('Choose an existing content item in the block.');if(b.type==='xr_content_text'&&widgets.get(f.CONTENT)?.type==='button'&&f.TEXT.length>120)throw Error('Button text is limited to 120 characters.');if(Object.hasOwn(f,'SCENE')&&!scenes.some(s=>s.id===f.SCENE))throw Error('Choose an existing destination scene.');if(f.OBJECT&&!object)throw Error('Choose an existing scene object in the '+b.type.slice(3)+' block.');if(['xr_touching','xr_distance'].includes(b.type)&&(!byId.has(f.A)||!byId.has(f.B)))throw Error('Choose two existing scene objects for sensing.');
    if(b.type==='xr_camera'&&object.type!=='camera')throw Error('Choose a camera in the camera block.');
    if(b.type==='xr_animation'&&(object.states?.length||0)<2)throw Error('Capture at least two animation states for '+object.name+'.');
    if(object&&b.type!=='xr_camera')controlled.add(object.id);
    const entry={type:b.type,id:b.id,fields:f};
    if(['xr_repeat','xr_forever','xr_repeat_until','xr_if','xr_if_else'].includes(b.type))entry.body=chain(child(b,'DO'),depth+1);
    if(b.type==='xr_if_else')entry.otherwise=chain(child(b,'ELSE'),depth+1);
    for(const [key,kind]of Object.entries(inputsFor(b.type)))if(kind!=='Statement'){
     const node=child(b,key);entry.value=node?value(node,kind):['xr_if','xr_if_else'].includes(b.type)?{type:'xr_literal',fields:{TEXT:'false'}}:['xr_set_variable','xr_change_variable'].includes(b.type)?{type:'xr_literal',fields:{TEXT:'0'}}:value(node,kind);
    }
    result.push(entry);
   }return result;
  }
  const stacks=safe.blocks.blocks.filter(b=>b.type==='xr_start'&&b.enabled!==false).sort((a,b)=>(a.y||0)-(b.y||0)||(a.x||0)-(b.x||0)).map(b=>({id:b.id,body:chain(b.next?.block)}));
  const clicks=safe.blocks.blocks.filter(b=>b.type==='xr_clicked'&&b.enabled!==false).map(b=>{if(widgets.get(b.fields.CONTENT)?.type!=='button')throw Error('Choose an existing button for the click event.');return {id:b.id,target:b.fields.CONTENT,body:chain(b.next?.block)};});clicks.push(...safe.blocks.blocks.filter(b=>b.type==='xr_paragraph_clicked'&&b.enabled!==false).map(b=>{const w=widgets.get(b.fields.CONTENT);if(w?.type!=='paragraph'||!w.paragraph?.buttons.some(i=>i.id===b.fields.ITEM))throw Error('Choose an existing paragraph button for the click event.');return {id:b.id,target:b.fields.CONTENT,item:b.fields.ITEM,body:chain(b.next?.block)};}));const quizEvents=safe.blocks.blocks.filter(b=>b.type==='xr_quiz_event'&&b.enabled!==false).map(b=>{quizFields(b);return {id:b.id,quiz:b.fields.QUIZ,event:b.fields.EVENT,question:b.fields.QUESTION,body:chain(b.next?.block)};});const widgetEvents=safe.blocks.blocks.filter(b=>['xr_slider_changed','xr_menu_selected'].includes(b.type)&&b.enabled!==false).map(b=>{widgetFields(b);return {id:b.id,widget:b.fields.WIDGET,item:b.fields.ITEM||'',kind:b.type==='xr_slider_changed'?'slider':'menu',body:chain(b.next?.block)};});const inputEvents=safe.blocks.blocks.filter(b=>['xr_object_clicked','xr_key_pressed'].includes(b.type)&&b.enabled!==false).map(b=>{if(b.type==='xr_object_clicked'&&!Input.pickable(byId.get(b.fields.OBJECT)))throw Error('Choose an existing clickable scene object.');return {id:b.id,kind:b.type==='xr_object_clicked'?'object':'key',target:b.fields.OBJECT||b.fields.KEY,body:chain(b.next?.block)};});return {stacks,clicks,quizEvents,widgetEvents,inputEvents,controlled:[...controlled]};
 }
 function aborted(){const error=new Error('Blocks stopped.');error.name='AbortError';return error;}
 function delay(seconds,signal){return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(aborted());const timer=setTimeout(done,seconds*1000);function done(){signal?.removeEventListener('abort',cancel);resolve();}function cancel(){clearTimeout(timer);signal?.removeEventListener('abort',cancel);reject(aborted());}signal?.addEventListener('abort',cancel,{once:true});});}
 async function execute(plan,host,{signal,onBlock=()=>{},stepLimit=10000}={}){
  let steps=0;const limit=Number.isFinite(stepLimit)?Math.max(1,Math.min(10000,Math.floor(stepLimit))):10000;
  const check=()=>{if(signal?.aborted)throw aborted();if(++steps>limit)throw Error('Run limit reached ('+limit+' block steps). Use fewer repeats.');};
  async function evaluate(node){
   check();let result;
   if(node.type==='xr_literal')result=node.fields.TEXT;
   else if(node.type==='xr_number')result=node.fields.NUM;
   else if(['xr_touching','xr_distance','xr_variable','xr_widget_value','xr_menu_value','xr_quiz_value','xr_quiz_selected'].includes(node.type))result=await host.value(node.type,node.fields);
   else if(Logic.outputs[node.type]&&node.type!=='xr_variable'){
    const a=node.args.A?await evaluate(node.args.A):'',b=node.args.B?await evaluate(node.args.B):'';
    check();result=Logic.calculate(node.type,node.fields,a,b,host.random||Math.random);
   }else result=await host.value(node.type,node.fields);
   check();return Logic.bounded(result);
  }
  async function chain(list){for(const block of list){
   check();onBlock(block.id);const f=block.fields;
   if(block.type==='xr_repeat'){for(let i=0;i<f.COUNT;i++){check();await chain(block.body);await delay(0,signal);}}
   else if(block.type==='xr_forever'){while(true){check();await chain(block.body);await delay(0,signal);}}
   else if(block.type==='xr_repeat_until'||block.type==='xr_wait_until'){let guard=0;while(!Logic.boolean(await evaluate(block.value))){check();if(block.type==='xr_repeat_until')await chain(block.body);await delay(.016,signal);if(++guard>10000)throw Error('Loop limit reached.');}}
   else if(['xr_if','xr_if_else'].includes(block.type)){const condition=Logic.boolean(await evaluate(block.value));check();await chain(condition?block.body:block.otherwise||[]);}
   else if(block.value){let result=await evaluate(block.value);check();if(['xr_widget_set','xr_object_value','xr_change_variable'].includes(block.type))result=Logic.number(result);if(block.type==='xr_content_value'){const text=String(result);if(text.length>2000)throw Error('Content text exceeds 2000 characters.');await host.command('xr_content_text',{CONTENT:f.CONTENT,TEXT:text},signal);}else await host.command(block.type,{...f,VALUE:result},signal);}
   else if(block.type==='xr_wait')await delay(f.SECONDS,signal);else await host.command(block.type,f,signal);
   await delay(0,signal);
  }}
  for(const stack of plan.stacks){check();onBlock(stack.id);await chain(stack.body);}onBlock(null);return steps;
 }
 return {specs,empty,validate,compile,execute,delay};
});
