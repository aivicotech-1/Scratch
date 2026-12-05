const L=window.StudioXRLogic;
export function logicBlock(B,block,type,host){
 if(!Object.hasOwn(L.specs,type))return false;if(['xr_touching','xr_distance'].includes(type))return false;
 const variable=()=>new B.FieldDropdown(function(){const list=(host.variables?.()||[]).map(v=>[v.name,v.id]),id=this.getValue?.();if(id&&id!=='_'&&!list.some(v=>v[1]===id))list.push(['Missing variable',id]);return list.length?list:[['Choose a variable','_']];});
 const input=(key,label='',check)=>{const row=block.appendValueInput(key);if(check)row.setCheck(check);if(label)row.appendField(label);return row;};
 block.setColour(type.includes('variable')?'#ff8c1a':type==='xr_if_else'?'#ffab19':'#59a943');
 if(L.outputs[type])block.setOutput(true,L.outputs[type]==='Any'?null:L.outputs[type]);else{block.setPreviousStatement(true);block.setNextStatement(true);}
 block.setInputsInline(true);
 if(type==='xr_literal'){block.appendDummyInput().appendField(new B.FieldTextInput('0',v=>v.length<=2000?v:null),'TEXT');return true;}
 if(type.includes('variable')){
  if(type==='xr_variable')block.appendDummyInput().appendField(variable(),'VAR');
  else if(type==='xr_show_variable'||type==='xr_hide_variable')block.appendDummyInput().appendField(type==='xr_show_variable'?'show variable':'hide variable').appendField(variable(),'VAR');
  else input('VALUE').appendField(type==='xr_set_variable'?'set':'change').appendField(variable(),'VAR').appendField(type==='xr_set_variable'?'to':'by');
  block.customContextMenu=options=>{const id=block.getFieldValue('VAR');if(id&&id!=='_')for(const [text,action]of [['Rename variable','rename'],['Delete variable','delete']])options.push({text,enabled:true,callback:()=>host.editVariable?.(action,id)});};
  block.setTooltip('Project variable shared by all scenes. Stop restores the saved value.');return true;
 }
 if(type==='xr_if_else'){input('CONDITION','if','Boolean');block.appendStatementInput('DO').appendField('then');block.appendStatementInput('ELSE').appendField('else');return true;}
 const symbols={xr_add:'+',xr_subtract:'−',xr_multiply:'×',xr_divide:'/',xr_lt:'<',xr_equals:'=',xr_gt:'>',xr_and:'and',xr_or:'or',xr_mod:'mod'};
 if(symbols[type]){input('A','',['xr_and','xr_or'].includes(type)?'Boolean':null);input('B',symbols[type],['xr_and','xr_or'].includes(type)?'Boolean':null);}
 else if(type==='xr_random'){input('A','pick random');input('B','to');}
 else if(type==='xr_join'){input('A','join');input('B');}
 else if(type==='xr_contains'){input('A');input('B','contains');block.appendDummyInput().appendField('?');}
 else if(type==='xr_letter'){input('A','letter');input('B','of');}
 else if(type==='xr_not')input('A','not','Boolean');
 else if(type==='xr_length')input('A','length of');
 else if(type==='xr_round')input('A','round');
 else if(type==='xr_math')input('A').appendField(new B.FieldDropdown(L.mathOptions.map(v=>[v,v])),'OP').appendField('of');
 block.setTooltip('Combine numbers, text and variables. Math angles use degrees.');return true;
}
export function logicEntry(type,fields={}){
 const defaults={xr_random:[1,10],xr_divide:[0,1],xr_mod:[0,1],xr_join:['apple','banana'],xr_letter:[1,'world'],xr_length:['world'],xr_contains:['apple','a'],xr_round:[4.3],xr_math:[9],xr_lt:['',50],xr_equals:['',50],xr_gt:['',50],xr_change_variable:[1],xr_set_variable:[0]};
 const entry={kind:'block',type,fields,inputs:{}};let i=0;
 for(const [key,kind]of Object.entries(['xr_touching','xr_distance'].includes(type)?{}:(L.inputs[type]||{})))if(kind!=='Statement'&&kind!=='Boolean')entry.inputs[key]={shadow:{type:'xr_literal',fields:{TEXT:String(defaults[type]?.[i++]??0)}}};
 return entry;
}
export function wireVariables(workspace,host){
 workspace.registerButtonCallback('XR_MAKE_VARIABLE',()=>host.editVariable?.('create'));
 workspace.registerButtonCallback('XR_MANAGE_VARIABLES',()=>host.editVariable?.('manage'));
 workspace.registerToolboxCategoryCallback('XR_VARIABLES',()=>{
  const vars=host.variables?.()||[];return [{kind:'button',text:'Make a Variable',callbackKey:'XR_MAKE_VARIABLE'},{kind:'button',text:'Manage Variables',callbackKey:'XR_MANAGE_VARIABLES'},...vars.map(v=>logicEntry('xr_variable',{VAR:v.id})),...['xr_set_variable','xr_change_variable','xr_show_variable','xr_hide_variable'].map(type=>logicEntry(type,{VAR:vars[0]?.id||'_'}))];
 });
}
export function variablePanel(host){
 const dialog=document.createElement('dialog');dialog.className='studio-dialog xr-variable-dialog';dialog.setAttribute('aria-label','Variables');
 const title=document.createElement('h2');title.textContent='Variables';const note=document.createElement('p');note.textContent='Shared by all scenes. Stop restores these saved values.';
 const list=document.createElement('div');list.className='xr-variable-list';const error=document.createElement('p');error.setAttribute('role','alert');error.className='xr-variable-error';
 function refresh(){list.replaceChildren();for(const v of host.variables()){
  const row=document.createElement('div');row.className='xr-variable-row';row.dataset.variableId=v.id;
  const label=document.createElement('label'),show=document.createElement('input');show.type='checkbox';show.checked=v.visible;show.setAttribute('aria-label','Show '+v.name);label.append(show,document.createTextNode(v.name));
  const initial=document.createElement('input');initial.value=String(v.value);initial.maxLength=2000;initial.setAttribute('aria-label','Saved value for '+v.name);
  const update=change=>{try{host.update(v.id,change);error.textContent='';}catch(e){error.textContent=e.message;refresh();}};
  show.onchange=()=>update({visible:show.checked});initial.onchange=()=>update({value:initial.value});
  row.append(label,initial);for(const action of ['rename','delete']){const button=document.createElement('button');button.textContent=action==='rename'?'Rename':'Delete';button.setAttribute('aria-label',button.textContent+' '+v.name);button.onclick=async()=>{await host.edit(action,v.id);refresh();};row.append(button);}list.append(row);
 }if(!host.variables().length)list.textContent='No variables yet. Choose Make a Variable to add one.';}
 const actions=document.createElement('div');actions.className='studio-dialog-actions';const add=document.createElement('button'),close=document.createElement('button');add.textContent='Make a Variable';add.onclick=async()=>{await host.edit('create');refresh();};close.textContent='Done';close.onclick=()=>dialog.close();actions.append(add,close);dialog.append(title,note,list,error,actions);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);refresh();dialog.showModal();return dialog;
}
