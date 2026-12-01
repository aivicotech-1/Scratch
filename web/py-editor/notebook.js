window.OrbitNotebook={init(api,catalog){
'use strict';
const $=id=>document.getElementById(id),model=OrbitNotebookModel;
const button=(label,action,disabled=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;b.disabled=disabled;return b;};
const id=()=> 'cell-'+crypto.randomUUID();
const notebook=document.createElement('section');notebook.id='studio-notebook';notebook.hidden=true;
notebook.innerHTML='<div class="notebook-bar"><div><strong>Blocks Orbit · Py Notebook</strong><small>One shared Python session</small></div><button id="notebook-run-all">▶ Run all cells</button><button id="notebook-stop" disabled>■ Stop</button><button id="notebook-reset">Reset kernel</button><button id="notebook-clear">Clear all outputs</button><button id="notebook-export">Export .ipynb</button><button id="notebook-import">Import .ipynb</button></div><form id="notebook-stdin" hidden><label></label><input aria-label="Notebook input"><button>Send input</button></form><p id="notebook-storage" role="alert" hidden>Browser storage is full or unavailable. Export your notebook to keep your latest changes.</p><p id="notebook-status" role="status">Ready.</p><div id="notebook-cells"></div><div class="nb-add-row"><button id="notebook-add">＋ Add code cell</button><button id="notebook-add-markdown">＋ Add Markdown cell</button></div>';
document.querySelector('main').prepend(notebook);
const tab=button('▤ Notebook',()=>window.tab('tN'));tab.id='tN';tab.setAttribute('role','tab');tab.setAttribute('aria-selected','false');document.querySelector('.tabs').insertBefore(tab,document.querySelector('.run'));
let selected=null,undoStack=[],redoStack=[];
let active=null,counter=0,running=false,epoch=0,pendingClear=false,outputLimit=false;const states=new Map(),displayIds=new Map();
const status=value=>$('notebook-status').textContent=value;
function remember(){if(running||active)return;undoStack.push(api.getNotebook());if(undoStack.length>100)undoStack.shift();redoStack=[];}
function update(cells){remember();api.setNotebook(cells);render();}
function select(cellId){selected=cellId;for(const el of $('notebook-cells').children)el.classList.toggle('nb-selected',el.dataset.cell===selected);document.dispatchEvent(new CustomEvent('studio:notebook-select'));}
function selectedCard(){return [...$('notebook-cells').children].find(c=>c.dataset.cell===selected);}
function cellAction(label){const card=selectedCard();const b=[...card?.querySelectorAll('button')||[]].find(b=>b.textContent===label||(label==='Hide output'&&b.textContent==='Show output'));b?.click();}
function insert(direction){if(running)return;const cells=api.getNotebook();if(cells.length>=100)return;const at=Math.max(0,cells.findIndex(c=>c.id===selected)),newId=id();cells.splice(at+(direction>0?1:0),0,{id:newId,type:'code',source:'',outputs:[]});selected=newId;update(cells);selectedCard()?.querySelector('textarea')?.focus();}
function changeType(type){if(running)return;modify(selected,c=>{c.type=type;c.outputs=[];c.execution_count=null;});render();}
function undo(){if(running||!undoStack.length)return;redoStack.push(api.getNotebook());api.setNotebook(undoStack.pop());render();}
function redo(){if(running||!redoStack.length)return;undoStack.push(api.getNotebook());api.setNotebook(redoStack.pop());render();}
function modify(cellId,fn){const cells=api.getNotebook(),cell=cells.find(c=>c.id===cellId);if(!cell)return;remember();fn(cell);api.setNotebook(cells);document.dispatchEvent(new CustomEvent("studio:notebook-select"));}
function render(){
 const cells=api.getNotebook(),container=$('notebook-cells'),focused=document.activeElement,selection=focused?.tagName==='TEXTAREA'?{id:focused.closest('[data-cell]')?.dataset.cell,start:focused.selectionStart,end:focused.selectionEnd}:null;
 if(!cells.some(c=>c.id===selected))selected=cells[0]?.id;
 container.replaceChildren();
 for(const control of ['notebook-run-all','notebook-add','notebook-add-markdown','notebook-import','notebook-reset','notebook-clear'])$(control).disabled=running;
 $('notebook-stop').disabled=!running;
 cells.forEach((cell,index)=>{
  const card=document.createElement('article');card.className='notebook-cell';card.dataset.cell=cell.id;card.classList.toggle('nb-selected',selected===cell.id);card.onpointerdown=()=>select(cell.id);card.onfocusin=()=>select(cell.id);const state=states.get(cell.id);card.classList.toggle('nb-running',active===cell.id);card.setAttribute('aria-busy',String(active===cell.id));
  const bar=document.createElement('div');bar.className='notebook-cell-bar';const label=document.createElement('strong');label.className='nb-execution';label.textContent=cell.type==='code'?'['+(active===cell.id?'*':cell.execution_count??' ')+']: ':cell.type==='markdown'?'Markdown':'Raw';bar.append(label);
  const stateLabel=document.createElement('span');stateLabel.className='nb-cell-state';stateLabel.textContent=state||'';bar.append(stateLabel);
  let editor;
  bar.append(button('Run cell',()=>runCell(cell.id),running||cell.type!=='code'),button('Format',()=>editor?.format(),running||cell.type!=='code'),button('Suggestions',()=>editor?.complete(),running||cell.type!=='code'));
  const type=document.createElement('select');type.setAttribute('aria-label','Cell '+(index+1)+' type');for(const kind of ['code','markdown','raw']){const option=document.createElement('option');option.value=kind;option.textContent=kind;option.selected=kind===cell.type;type.append(option);}type.disabled=running;type.onchange=()=>{modify(cell.id,c=>{c.type=type.value;c.outputs=[];c.execution_count=null;});render();};bar.append(type);
  const move=delta=>{const next=api.getNotebook(),i=next.findIndex(c=>c.id===cell.id);[next[i],next[i+delta]]=[next[i+delta],next[i]];update(next);};
  bar.append(button('↑',()=>move(-1),running||index===0),button('↓',()=>move(1),running||index===cells.length-1),button('Duplicate',()=>{const next=api.getNotebook(),copy={...cell,id:id(),outputs:[],execution_count:null};delete copy.originalId;next.splice(index+1,0,copy);update(next);},running||cells.length>=100),button('Delete',()=>update(api.getNotebook().filter(c=>c.id!==cell.id)),running||cells.length===1));
  card.append(bar);
  const edited=value=>modify(cell.id,c=>{c.source=value;});
  if(cell.type==='code')editor=OrbitNotebookEditor.mount(card,cell,index,api,edited,running);
  else{const source=document.createElement('textarea');source.value=cell.source;source.setAttribute('aria-label','Notebook cell '+(index+1));source.readOnly=running;source.rows=Math.max(3,Math.min(18,cell.source.split('\n').length));card.append(source);
   const preview=document.createElement('div');preview.className='notebook-markdown';if(cell.type==='markdown'){OrbitNotebookOutput.markdown(preview,cell.source,cell.attachments);card.append(preview);}source.oninput=()=>{edited(source.value);if(cell.type==='markdown')OrbitNotebookOutput.markdown(preview,source.value,cell.attachments);};
  }
  const controls=document.createElement('div');controls.className='nb-output-controls';controls.append(button('Clear output',()=>{modify(cell.id,c=>{c.outputs=[];c.execution_count=null;});states.delete(cell.id);render();},running||!cell.outputs.length),button(cell.metadata.collapsed?'Show output':'Hide output',()=>{modify(cell.id,c=>{c.metadata.collapsed=!c.metadata.collapsed;});render();},!cell.outputs.length));card.append(controls);
  const output=document.createElement('div');output.className='notebook-output';output.setAttribute('role','log');output.hidden=!!cell.metadata.collapsed;OrbitNotebookOutput.render(output,cell.outputs);card.append(output);container.append(card);
 });
 document.dispatchEvent(new CustomEvent('studio:notebook-render'));
 if(selection){const el=[...container.querySelectorAll('[data-cell]')].find(c=>c.dataset.cell===selection.id)?.querySelector('textarea');if(el&&!running){el.focus({preventScroll:true});el.setSelectionRange(selection.start,selection.end);}}
}
function renderOutput(){const cell=api.getNotebook().find(c=>c.id===active),target=[...$('notebook-cells').children].find(el=>el.dataset.cell===active)?.querySelector('.notebook-output');if(cell&&target){target.hidden=false;OrbitNotebookOutput.render(target,cell.outputs);}}
function append(raw){
 if(!active||outputLimit)return;
 if(raw.output_type==='clear_output'){if(raw.wait)pendingClear=true;else{modify(active,c=>{c.outputs=[];});displayIds.clear();renderOutput();}return;}
 try{
  const display=raw.transient?.display_id,updateDisplay=raw.output_type==='update_display_data';
  const item=model.output({...raw,output_type:updateDisplay?'display_data':raw.output_type,execution_count:raw.output_type==='execute_result'?counter:raw.execution_count});
  modify(active,cell=>{
   if(pendingClear){cell.outputs=[];pendingClear=false;displayIds.clear();}
   const previous=cell.outputs.at(-1),index=display&&displayIds.get(display);
   if(updateDisplay&&index!==undefined&&cell.outputs[index])cell.outputs[index]=item;
   else if(item.output_type==='stream'&&previous?.output_type==='stream'&&previous.name===item.name){previous.text=(previous.text+item.text).slice(-1000000);}
   else{if(cell.outputs.length>=100)throw Error('This cell reached the 100-output limit. Clear outputs or print less data.');cell.outputs.push(item);if(display)displayIds.set(display,cell.outputs.length-1);}
  });renderOutput();
 }catch(error){outputLimit=true;status('Output not saved: '+error.message+' Export your notebook or clear older outputs.');}
}
async function runCell(cellId,batch=false){
 if((running&&!batch)||api.isBusy())return false;const cell=api.getNotebook().find(c=>c.id===cellId);if(!cell||cell.type!=='code')return true;
 const version=epoch;selected=cellId;active=cellId;running=true;pendingClear=outputLimit=false;displayIds.clear();counter++;states.set(cellId,'Running…');modify(cellId,c=>{c.outputs=[];c.execution_count=counter;c.metadata.collapsed=false;});render();status('Running cell '+(api.getNotebook().findIndex(c=>c.id===cellId)+1)+'…');const start=performance.now();
 try{await api.runCell(cell.source,cell.id);if(version!==epoch)return false;states.set(cellId,'Finished · '+((performance.now()-start)/1000).toFixed(2)+' s');if(!outputLimit)status('Cell finished · execution '+counter);return true;}
 catch(error){if(version!==epoch)return false;states.set(cellId,'Error');const current=api.getNotebook().find(c=>c.id===cellId);if(!current?.outputs.some(o=>o.output_type==='error'))append({output_type:'error',ename:'ExecutionError',evalue:error.message,traceback:[error.message]});status('Cell failed. Correct the error and run it again.');return false;}
 finally{if(version===epoch){active=null;running=batch;$('notebook-stdin').hidden=true;render();}}
}
async function runAll(range='all'){if(running||api.isBusy())return;const cells=api.getNotebook(),at=Math.max(0,cells.findIndex(c=>c.id===selected)),batch=range==='above'?cells.slice(0,at):range==='below'?cells.slice(at):cells;const version=epoch;states.clear();running=true;render();for(const cell of batch)if(version!==epoch||!(await runCell(cell.id,true)))break;if(version===epoch){running=false;render();if(![...states.values()].includes('Error')&&!outputLimit)status('All cells finished.');}}
function reset(message){epoch++;if(active)states.set(active,'Stopped');active=null;running=false;counter=0;displayIds.clear();$('notebook-stdin').hidden=true;status(message);render();}
$('notebook-stop').onclick=()=>api.restart();$('notebook-reset').onclick=()=>api.restart();
document.addEventListener('studio:notebook-widget-busy',({detail})=>{running=detail;render();});
document.addEventListener('studio:python-reset',()=>reset('Kernel reset. Saved outputs remain; run cells to recreate variables.'));
$('notebook-run-all').onclick=runAll;
$('notebook-clear').onclick=()=>{update(api.getNotebook().map(c=>({...c,outputs:[],execution_count:null})));states.clear();render();status('Outputs cleared. Python variables are unchanged.');};
function add(type){const cells=api.getNotebook();if(cells.length>=100){status('A notebook supports up to 100 cells.');return;}cells.push({id:id(),type,source:'',outputs:[]});update(cells);$('notebook-cells').lastElementChild.querySelector('textarea').focus();}
$('notebook-add').onclick=()=>add('code');$('notebook-add-markdown').onclick=()=>add('markdown');
const importer=document.createElement('input');importer.type='file';importer.accept='.ipynb';importer.hidden=true;notebook.append(importer);$('notebook-import').onclick=()=>importer.click();
importer.onchange=async()=>{try{const file=importer.files[0];if(!file)return;if(file.size>model.maxBytes)throw Error('Notebook exceeds 16 MB.');const data=model.importNotebook(JSON.parse(await file.text()));if(!await api.ask('Import notebook','Add this notebook to the project?',undefined,['Import notebook']))return;let name=file.name;if(!name.toLowerCase().endsWith('.ipynb'))name+='.ipynb';let suffix=1,base=name;while(api.getNotebookFiles().some(b=>b.name.toLowerCase()===name.toLowerCase()))name=base.replace(/\.ipynb$/i,'')+' '+suffix+++'.ipynb';api.addNotebook(name,data.cells,data.metadata);states.clear();render();status('Notebook imported. Saved outputs are displayed; no cells were executed.');}catch(error){status(error.message);}finally{importer.value='';}};
$('notebook-export').onclick=()=>{const metadata=api.getNotebookMetadata();metadata.kernelspec||={display_name:'Python (Blocks Orbit)',language:'python',name:'python3'};metadata.language_info||={name:'python'};api.download(api.getNotebookFiles().find(b=>b.id===api.getActiveNotebook()).name,JSON.stringify(model.exportNotebook(api.getNotebook(),metadata),null,2),'application/x-ipynb+json');};
$('notebook-stdin').onsubmit=e=>{e.preventDefault();$('pt-stdin').value=$('notebook-stdin').querySelector('input').value;$('pt-stdin-form').requestSubmit();$('notebook-stdin').hidden=true;$('notebook-stdin').querySelector('input').value='';};
document.addEventListener('studio:python-event',({detail:d})=>{
 if(!active)return;if(d.cellId&&d.cellId!==active)return;
 if(d.type==='input-request'){$('notebook-stdin').hidden=false;$('notebook-stdin').querySelector('label').textContent=d.prompt||'Input';$('notebook-stdin').querySelector('input').focus();return;}
 if(d.type==='notebook-output')append(d.output);
 if(d.type==='stdout'||d.type==='stderr')append({output_type:'stream',name:d.type,text:d.text+'\n'});
 if(d.type==='sprite'&&d.action==='figure'&&/^data:image\/png;base64,/.test(d.args?.[0]||''))append({output_type:'display_data',data:{'image/png':d.args[0].split(',')[1]},metadata:{}});
});
const previousTab=window.tab;window.tab=n=>{previousTab(n==='tN'?'tP':n);document.body.classList.toggle('notebook-mode',n==='tN');notebook.hidden=n!=='tN';if(n==='tN'){$('python-workspace').hidden=true;$('tP').setAttribute('aria-selected','false');render();}$('tN').setAttribute('aria-selected',n==='tN');};
const previousGo=$('go').onclick;$('go').onclick=()=>document.body.classList.contains('notebook-mode')?runAll():previousGo();$('pf-notebook').onclick=()=>window.tab('tN');
document.addEventListener('click',event=>{if(event.target.closest('[data-w="pn"]')){event.preventDefault();event.stopImmediatePropagation();$('land').hidden=true;window.tab('tN');}},true);
document.addEventListener('keydown',e=>{if(!document.body.classList.contains('notebook-mode')||!(e.ctrlKey||e.metaKey)||e.key!=='Enter')return;e.preventDefault();if(e.shiftKey)runAll();else{const cell=e.target.closest('[data-cell]');if(cell)runCell(cell.dataset.cell);}});
document.addEventListener('studio:storage',({detail})=>{$('notebook-storage').hidden=detail.saved;});
document.addEventListener('studio:configuration',render);const controls={render,runAll,runCell,select,selected:()=>selected,busy:()=>running,insert,changeType,cellAction,remove:()=>cellAction('Delete'),undo,redo,canUndo:()=>undoStack.length>0,canRedo:()=>redoStack.length>0,clearHistory:()=>{undoStack=[];redoStack=[];}};window.OrbitNotebookUI=controls;return controls;
}};
