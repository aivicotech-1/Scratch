/* Project-level notebook file controls. Switching starts a fresh Python kernel. */
(() => {
const api=StudioPython,ui=OrbitNotebookUI,$=id=>document.getElementById(id);
const list=document.createElement('div');list.id='nb-files';$('nb-project-file').replaceWith(list);
const sessionNotice=document.createElement('p');sessionNotice.id='nb-session-notice';sessionNotice.textContent='Switching notebooks resets Python variables. Rerun your cells to continue.';list.after(sessionNotice);
function report(error){$('notebook-status').textContent=error.message||String(error);}
function refresh(){list.replaceChildren();const books=api.getNotebookFiles();sessionNotice.hidden=books.length<2;for(const book of books){const row=document.createElement('div');row.className='nb-file-row';const b=document.createElement('button');b.textContent=book.name;b.title=book.name;b.setAttribute('aria-current',String(book.id===api.getActiveNotebook()));if(books.length>1)b.setAttribute('aria-describedby',sessionNotice.id);b.disabled=api.isBusy()||ui.busy();b.onclick=()=>{try{api.switchNotebook(book.id);}catch(e){report(e);}};row.append(b);list.append(row);}}
async function create(){if(api.isBusy()||ui.busy())return;const existing=api.getNotebookFiles();let i=1;while(existing.some(b=>b.name.toLowerCase()==='notebook'+i+'.ipynb'))i++;const name=await api.ask('New notebook','Notebook filename:','Notebook'+i+'.ipynb',['Create notebook']);if(!name)return;try{api.addNotebook(name.toLowerCase().endsWith('.ipynb')?name:name+'.ipynb');}catch(e){report(e);}}
$('nb-new-notebook').onclick=create;
const menu=$('nb-file-menu').querySelector('.nb-menu');function menuButton(label,action){const b=document.createElement('button');b.textContent=label;b.onclick=async()=>{$('nb-file-menu').open=false;try{await action();}catch(e){report(e);}};menu.append(b);}
menuButton('New notebook',create);
menuButton('Rename notebook',async()=>{const book=api.getNotebookFiles().find(b=>b.id===api.getActiveNotebook());const name=await api.ask('Rename notebook','Notebook filename:',book.name,['Rename']);if(name)api.renameNotebook(book.id,name.toLowerCase().endsWith('.ipynb')?name:name+'.ipynb');});
menuButton('Duplicate notebook',()=>{const book=api.getNotebookFiles().find(b=>b.id===api.getActiveNotebook());let i=1,name;do{name=book.name.replace(/\.ipynb$/i,'')+' copy '+(i++)+'.ipynb';}while(api.getNotebookFiles().some(b=>b.name.toLowerCase()===name.toLowerCase()));api.addNotebook(name,book.cells,book.metadata);});
let deleted=[];
menuButton('Delete notebook',async()=>{if(api.getNotebookFiles().length===1)throw Error('Keep at least one notebook in the project.');const book=api.getNotebookFiles().find(b=>b.id===api.getActiveNotebook());if(!await api.ask('Delete notebook','Remove '+book.name+'? You can restore it from this menu until you reload.',undefined,['Delete notebook']))return;api.removeNotebook(book.id);deleted.push(book);});
menuButton('Restore deleted notebook',()=>{const book=deleted.at(-1);if(!book)throw Error('No deleted notebook to restore.');api.addNotebook(book.name,book.cells,book.metadata);deleted.pop();});
document.addEventListener('studio:notebook-file',()=>{ui.clearHistory();ui.render();refresh();$('notebook-status').textContent='Notebook opened. Run cells to recreate its Python variables.';});
document.addEventListener('studio:notebook-render',refresh);document.addEventListener('studio:configuration',()=>{deleted=[];refresh();});refresh();ui.render();
})();
