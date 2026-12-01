/* Bounded nbformat 4 data, shared by the UI, worker and project validation. */
(function(root,factory){const api=factory();root.OrbitNotebookModel=api;if(typeof module==='object'&&module.exports)module.exports=api;})(globalThis,()=>{
'use strict';
const LIMIT=16*1024*1024;
function json(value,max=LIMIT){const text=JSON.stringify(value);if(!text||text.length>max)throw Error('Notebook data exceeds its size limit.');const result=JSON.parse(text);function visit(v,depth=0){if(depth>25)throw Error('Notebook data is nested too deeply.');if(v&&typeof v==='object')for(const key of Object.keys(v)){if(['__proto__','constructor','prototype'].includes(key))throw Error('Unsafe notebook property.');visit(v[key],depth+1);}}visit(result);return result;}
function record(value={}){const v=json(value);if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid notebook metadata.');return v;}
function string(value,max=1000000){if(Array.isArray(value)&&value.every(x=>typeof x==='string'))value=value.join('');if(typeof value!=='string'||value.length>max)throw Error('Invalid notebook text.');return value;}
function count(value){if(value===undefined||value===null)return null;if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid execution count.');return value;}
function output(item){
 if(typeof item==='string')return {output_type:'stream',name:'stdout',text:item+'\n'};
 if(!item||typeof item!=='object')throw Error('Invalid notebook output.');
 const type=item.output_type;
 if(type==='stream'){if(!['stdout','stderr'].includes(item.name))throw Error('Invalid output stream.');return {output_type:type,name:item.name,text:string(item.text)};}
 if(type==='error')return {output_type:type,ename:string(item.ename,200),evalue:string(item.evalue,100000),traceback:(Array.isArray(item.traceback)?item.traceback:[]).map(x=>string(x,100000)).slice(0,100)};
 if(!['display_data','execute_result'].includes(type))throw Error('Unsupported notebook output type.');
 const data=record(item.data),metadata=record(item.metadata);
 for(const [mime,value]of Object.entries(data)){if(mime.length>200)throw Error('Invalid MIME type.');if(mime.startsWith('text/')||mime.startsWith('image/'))data[mime]=string(value,8000000);}
 const result={output_type:type,data,metadata};if(type==='execute_result')result.execution_count=count(item.execution_count);return result;
}
function normalize(value){
 if(value===undefined)value=[{id:'cell-1',type:'code',source:"print('Hello from my notebook!')",outputs:[]}];
 if(!Array.isArray(value)||value.length<1||value.length>100)throw Error('A notebook needs 1–100 cells.');
 const ids=new Set();const cells=value.map(cell=>{
  if(!cell||typeof cell.id!=='string'||!/^cell-[A-Za-z0-9_-]{1,70}$/.test(cell.id)||ids.has(cell.id)||!['code','markdown','raw'].includes(cell.type))throw Error('Invalid notebook cell.');ids.add(cell.id);
  const result={id:cell.id,type:cell.type,source:string(cell.source,100000),outputs:[],metadata:record(cell.metadata),execution_count:cell.type==='code'?count(cell.execution_count):null};
  if(cell.originalId!==undefined){if(typeof cell.originalId!=='string'||! /^[A-Za-z0-9_-]{1,64}$/.test(cell.originalId))throw Error('Invalid original cell ID.');result.originalId=cell.originalId;}
  if(cell.attachments!==undefined)result.attachments=record(cell.attachments);
  if(!Array.isArray(cell.outputs||[] )||(cell.outputs||[]).length>100)throw Error('A cell supports at most 100 outputs.');
  if(cell.type==='code')result.outputs=(cell.outputs||[]).map(output);return result;
 });json(cells);return cells;
}
function importNotebook(input){
 const data=json(input);if(data.nbformat!==4||!Array.isArray(data.cells))throw Error('Choose a Jupyter notebook in nbformat 4.');
 const used=new Set();const cells=data.cells.map((c,i)=>{
  if(!['code','markdown','raw'].includes(c.cell_type))throw Error('Unsupported cell type: '+c.cell_type);
  const valid=typeof c.id==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(c.id)&&!used.has(c.id);if(valid)used.add(c.id);
  return {id:'cell-import-'+i,type:c.cell_type,source:string(c.source),outputs:c.outputs||[],metadata:c.metadata||{},execution_count:c.execution_count??null,...(valid?{originalId:c.id}:{}),...(c.attachments?{attachments:c.attachments}:{})};
 });return {cells:normalize(cells.length?cells:[{id:'cell-empty',type:'code',source:'',outputs:[]}]),metadata:record(data.metadata)};
}
function exportNotebook(cells,metadata={}){
 return {nbformat:4,nbformat_minor:5,metadata:record(metadata),cells:normalize(cells).map(c=>{
  const result={id:c.originalId||c.id,cell_type:c.type,metadata:c.metadata,source:c.source};
  if(c.type==='code'){result.execution_count=c.execution_count;result.outputs=c.outputs;}else if(c.attachments)result.attachments=c.attachments;
  return result;
 })};
}
function files(value,legacy,legacyMetadata,active){
 if(value===undefined)value=[{id:'book-main',name:'Notebook1.ipynb',cells:normalize(legacy),metadata:record(legacyMetadata)}];
 if(!Array.isArray(value)||!value.length||value.length>20)throw Error('A project supports 1–20 notebook files.');
 const ids=new Set(),names=new Set();const result=value.map(book=>{
  if(!book||typeof book.id!=='string'||!/^book-[A-Za-z0-9_-]{1,70}$/.test(book.id)||ids.has(book.id))throw Error('Invalid notebook file ID.');
  if(typeof book.name!=='string'||book.name.length>120||!book.name.toLowerCase().endsWith('.ipynb')||/[\\/:*?"<>|\x00-\x1f]/.test(book.name)||names.has(book.name.toLowerCase()))throw Error('Use a unique notebook filename ending in .ipynb.');
  ids.add(book.id);names.add(book.name.toLowerCase());return {id:book.id,name:book.name,cells:normalize(book.cells),metadata:record(book.metadata)};
 });json(result);return {notebooks:result,activeNotebook:ids.has(active)?active:result[0].id};
}

return {normalize,output,metadata:record,importNotebook,exportNotebook,files,maxBytes:LIMIT};
});
