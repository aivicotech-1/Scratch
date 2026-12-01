/* Per-cell code editing with a shared static completion/formatting service. */
window.OrbitNotebookEditor=(()=>{
'use strict';
const escape=text=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const words='False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield print range len str int float list dict set tuple enumerate zip sorted sum min max display Sprite event'.split(' ');
function mount(host,cell,index,api,onChange,disabled){
 const wrap=document.createElement('div');wrap.className='nb-code-editor';
 const lines=document.createElement('pre');lines.className='nb-line-numbers';lines.setAttribute('aria-hidden','true');
 const area=document.createElement('div');area.className='nb-code-area';const pre=document.createElement('pre');pre.className='nb-code-highlight';pre.setAttribute('aria-hidden','true');
 const input=document.createElement('textarea');input.value=cell.source;input.maxLength=100000;input.spellcheck=false;input.wrap='off';input.autocapitalize='off';input.autocomplete='off';input.setAttribute('aria-label','Notebook cell '+(index+1));input.readOnly=disabled;
 const popup=document.createElement('div');popup.className='nb-completions';popup.hidden=true;popup.setAttribute('role','listbox');popup.setAttribute('aria-label','Notebook suggestions');
 const status=document.createElement('small');status.className='nb-editor-status';
 area.append(pre,input,popup);wrap.append(lines,area);host.append(wrap,status);
 let history=[cell.source],future=[],choices=[],chosen=0,request=0;
 function highlight(){
  const token=/("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[^\n]*|\b(?:False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b|\b\d+(?:\.\d+)?\b|\b(?:print|range|len|str|int|float|list|dict|Sprite|display)\b)/g;
  let html='',end=0;for(const match of input.value.matchAll(token)){html+=escape(input.value.slice(end,match.index));const value=match[0],kind=value[0]==='#'?'comment':/^["']/.test(value)?'string':/^\d/.test(value)?'number':/^(print|range|len|str|int|float|list|dict|Sprite|display)$/.test(value)?'builtin':'keyword';html+='<span class="syn-'+kind+'">'+escape(value)+'</span>';end=match.index+value.length;}
  pre.innerHTML=html+escape(input.value.slice(end))+'\n';lines.textContent=input.value.split('\n').map((_,i)=>i+1).join('\n');
  input.style.height=pre.style.height=Math.min(420,Math.max(28,input.value.split('\n').length*22+6))+'px';sync();
 }
 function sync(){pre.scrollTop=input.scrollTop;pre.scrollLeft=input.scrollLeft;lines.scrollTop=input.scrollTop;}
 function commit(record=true){if(record&&history.at(-1)!==input.value){history.push(input.value);if(history.length>100)history.shift();future=[];}onChange(input.value);highlight();}
 function close(){popup.hidden=true;}
 function insert(value,start=input.selectionStart,end=input.selectionEnd){input.setRangeText(value,start,end,'end');commit();close();}
 function accept(){const item=choices[chosen];if(!item)return;const before=input.value.slice(0,input.selectionStart),prefix=/\w*$/.exec(before)[0];insert(item.name,input.selectionStart-prefix.length,input.selectionStart);input.focus();}
 function show(items){choices=items.slice(0,20);chosen=0;paint();popup.hidden=!choices.length;}
 function paint(){popup.replaceChildren();choices.forEach((item,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===chosen));b.textContent=item.name+(item.signature||'');b.title=item.doc||'';if(item.doc&&i===chosen){const doc=document.createElement('small');doc.className='nb-completion-doc';doc.textContent=item.doc.slice(0,240);b.append(doc);}b.onpointerdown=e=>{e.preventDefault();chosen=i;accept();};popup.append(b);});}
 input.oninput=()=>{request++;commit();const prefix=/\b[A-Za-z_]\w*$/.exec(input.value.slice(0,input.selectionStart))?.[0];if(prefix?.length>=2)show(words.filter(w=>w.startsWith(prefix)&&w!==prefix).map(name=>({name})));else close();};
 input.onscroll=sync;input.onblur=()=>setTimeout(close,100);
 async function complete(){if(api.isBusy())return;const source=input.value,cursor=input.selectionStart,version=++request;status.textContent='Finding suggestions…';
  try{const items=await api.request('complete',{source,cursor,notebook:true,context:api.getNotebook().slice(0,index).filter(c=>c.type==='code').map(c=>c.source).join('\n')});if(version!==request||source!==input.value||!input.isConnected)return;show(items);status.textContent=items.length?'Use arrows and Enter to insert.':'No static suggestions.';}catch(error){status.textContent=error.message;}}
 async function format(){if(api.isBusy())return;const source=input.value;status.textContent='Formatting…';try{const result=await api.request('format',{source});if(source===input.value&&input.isConnected){input.value=result;commit();status.textContent='Formatted.';}}catch(error){status.textContent=error.message;}}
 input.addEventListener('keydown',e=>{
  if(input.readOnly)return;const ctrl=e.ctrlKey||e.metaKey;
  if(ctrl&&e.code==='Space'){e.preventDefault();e.stopPropagation();complete();return;}
  if(!ctrl&&!popup.hidden&&['ArrowDown','ArrowUp','Enter','Tab','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();if(e.key==='Escape')close();else if(e.key==='Enter'||e.key==='Tab')accept();else{chosen=(chosen+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;paint();popup.querySelector('[aria-selected="true"]').scrollIntoView({block:'nearest'});}return;}
  if(ctrl&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey){if(future.length){input.value=future.pop();history.push(input.value);commit(false);}}else if(history.length>1){future.push(history.pop());input.value=history.at(-1);commit(false);}return;}
  if(ctrl&&e.key==='/'){e.preventDefault();const start=input.value.lastIndexOf('\n',input.selectionStart-1)+1,end=input.value.indexOf('\n',input.selectionEnd),stop=end<0?input.value.length:end,selected=input.value.slice(start,stop).split('\n'),uncomment=selected.every(s=>!s.trim()||/^\s*#/.test(s));insert(selected.map(s=>uncomment?s.replace(/^(\s*)# ?/,'$1'):'# '+s).join('\n'),start,stop);return;}
  if(e.key==='Tab'){e.preventDefault();if(e.shiftKey){const start=input.value.lastIndexOf('\n',input.selectionStart-1)+1,count=/^ {1,4}/.exec(input.value.slice(start))?.[0].length||0;insert('',start,start+count);}else insert('    ');return;}
  if(e.key==='Enter'&&!ctrl){e.preventDefault();const line=input.value.slice(0,input.selectionStart).split('\n').at(-1);insert('\n'+(/^\s*/.exec(line)[0])+(line.trimEnd().endsWith(':')?'    ':''));}
 });
 highlight();status.textContent='Tab: indent · Ctrl+Space: suggestions · Ctrl+/: comment';
 return {input,format,complete};
}
return {mount};
})();
