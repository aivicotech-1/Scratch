/* Data-only Plotly rendering and Python-backed Orbit widgets. */
window.OrbitNotebookRich=(()=>{
'use strict';
const live=new Set(),plots=new Set();let kernel=0;
const widgetMime='application/vnd.blocks-orbit.widget+json';
const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b;};
document.addEventListener('studio:python-event',({detail:d})=>{const value=d.output?.data?.[widgetMime];if(d.type==='notebook-output'&&value?.id)live.add(value.id);});
document.addEventListener('studio:python-reset',()=>{kernel++;live.clear();for(const control of document.querySelectorAll('.nb-widget input,.nb-widget select,.nb-widget button'))control.disabled=true;for(const text of document.querySelectorAll('.nb-widget-status'))text.textContent='Run this cell to reconnect its Python controls.';});
// Most notebooks have no interactive plots. Share one download across
// concurrent cells and let a later run retry after a failed request.
let plotLibrary;
function loadPlotLibrary(){
 if(window.Plotly)return Promise.resolve(window.Plotly);
 if(!plotLibrary)plotLibrary=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='vendor/plotly/plotly.min.js';
  const fail=()=>{script.remove();plotLibrary=null;reject(Error('Could not load charts. Check your connection and run the cell again.'));};
  script.onload=()=>window.Plotly?resolve(window.Plotly):fail();
  script.onerror=fail;
  document.head.append(script);
 });
 return plotLibrary;
}
function plot(target,spec){
 if(!spec||!Array.isArray(spec.data))return false;
 const allowed=new Set(['scatter','scattergl','bar','pie','histogram','box','violin','heatmap','contour','surface','scatter3d','histogram2d']);
 const clean=value=>{if(Array.isArray(value))return value.map(clean);if(value&&typeof value==='object'){const result={};for(const [key,v]of Object.entries(value)){if(['images','source','href','url','mapbox','map','geo','template','__proto__','constructor'].includes(key))continue;result[key]=clean(v);}return result;}return value;};
 const traces=clean(spec.data.filter(t=>allowed.has(t.type||'scatter')).slice(0,30));if(!traces.length)return false;
 const wrap=document.createElement('section');wrap.className='nb-chart nb-plotly-chart';const graph=document.createElement('div');graph.className='nb-plotly-canvas';graph.setAttribute('aria-label','Interactive Plotly chart');
 const controls=document.createElement('div');controls.className='nb-chart-controls';const selection=document.createElement('p');selection.className='nb-chart-values';selection.setAttribute('role','status');selection.textContent='Use the chart toolbar to zoom, pan, select points or download an image.';
 controls.append(button('Reset chart',()=>Plotly.relayout(graph,{'xaxis.autorange':true,'yaxis.autorange':true,'scene.camera':null})),button('Download PNG',()=>Plotly.downloadImage(graph,{format:'png',filename:'blocks-orbit-chart',width:1000,height:650})));
 const hint=selection.textContent;
 selection.textContent='Loading chart…';
 controls.hidden=true;
 for(const control of controls.children)control.disabled=true;
 wrap.append(controls,graph,selection);target.append(wrap);
 queueMicrotask(async()=>{if(!graph.isConnected)return;try{
 const Plotly=await loadPlotLibrary();
 if(!graph.isConnected)return;
 const layout={showlegend:true,...clean(spec.layout||{}),autosize:true,height:360,margin:{l:55,r:25,t:45,b:55},paper_bgcolor:'#fff',font:{family:'Arial',color:'#34534e'}};await Plotly.newPlot(graph,traces,layout,{responsive:true,displaylogo:false,modeBarButtonsToRemove:['sendChartToCloud','sendDataToCloud'],scrollZoom:true,toImageButtonOptions:{filename:'blocks-orbit-chart'},showLink:false});
 if(!graph.isConnected){Plotly.purge(graph);return;}graph.dataset.ready='true';
 selection.textContent=hint;
 for(const control of controls.children)control.disabled=false;
 controls.hidden=false;
 graph.on('plotly_selected',event=>{selection.textContent=(event?.points?.length||0)+' points selected.';});graph.on('plotly_click',event=>{const p=event.points?.[0];if(p)selection.textContent='Point: '+String(p.x??p.label)+', '+String(p.y??p.value)+(p.z===undefined?'':', '+p.z);});
 const observer=new ResizeObserver(()=>{if(graph.isConnected)Plotly.Plots.resize(graph).catch(()=>{});});observer.observe(graph);plots.add({graph,observer});
 }catch(error){selection.textContent='Chart could not render: '+error.message;}});return true;
}
new MutationObserver(()=>{for(const item of plots)if(!item.graph.isConnected){item.observer.disconnect();Plotly.purge(item.graph);plots.delete(item);}}).observe(document.documentElement,{childList:true,subtree:true});
function widget(target,spec){
 if(!spec||typeof spec.id!=='string'||!spec.controls||typeof spec.controls!=='object')return false;
 const controls=Object.entries(spec.controls);if(!controls.length||controls.length>20)return false;
 const wrap=document.createElement('section');wrap.className='nb-widget';wrap.dataset.widget=spec.id;const fields=document.createElement('div');fields.className='nb-widget-fields';const values={...spec.values};const status=document.createElement('p');status.className='nb-widget-status';status.setAttribute('role','status');status.textContent=live.has(spec.id)?'Change a value or click Run controls to update Python.':'Run this cell to reconnect its Python controls.';
 const result=document.createElement('div');result.className='nb-widget-output';
 // A nested widget view would recursively render arbitrary persisted data.
 OrbitNotebookOutput.render(result,(spec.outputs||[]).filter(o=>!o.data?.[widgetMime]));
 let busy=false;
 async function update(){if(busy||StudioPython.isBusy()||!live.has(spec.id))return;const owner=target.closest('[data-cell]')?.dataset.cell;if(!owner)return;const version=kernel,book=StudioPython.getActiveNotebook();busy=true;for(const el of fields.querySelectorAll('input,select,button'))el.disabled=true;status.textContent='Updating Python…';
  try{const pending=StudioPython.request('widget',{widgetId:spec.id,values,cellId:owner});document.dispatchEvent(new CustomEvent('studio:notebook-widget-busy',{detail:true}));const response=await pending;if(version!==kernel||book!==StudioPython.getActiveNotebook())return;const cells=StudioPython.getNotebook(),cell=cells.find(c=>c.id===owner);if(!cell)return;const output=cell.outputs.find(o=>o.data?.[widgetMime]?.id===spec.id);if(!output)return;output.data[widgetMime]={...spec,values:response.values,outputs:response.outputs.map(OrbitNotebookModel.output)};StudioPython.setNotebook(cells);
  }catch(error){status.textContent=error.message;spec.error=error.message;}
  finally{busy=false;document.dispatchEvent(new CustomEvent('studio:notebook-widget-busy',{detail:false}));}
 }
 for(const [name,c]of controls){const label=document.createElement('label');const caption=document.createElement('span');caption.textContent=c.label||name;let input;
  if(c.kind==='slider'){input=document.createElement('input');input.type='range';input.min=c.min;input.max=c.max;input.step=c.step;input.value=values[name]??c.value;const value=document.createElement('output');value.textContent=input.value;input.oninput=()=>{value.textContent=input.value;};input.onchange=()=>{values[name]=Number(input.value);update();};label.append(caption,input,value);}
  else if(c.kind==='dropdown'&&Array.isArray(c.options)){input=document.createElement('select');c.options.forEach((value,i)=>{const o=document.createElement('option');o.value=i;o.textContent=String(value);o.selected=value===values[name];input.append(o);});input.onchange=()=>{values[name]=c.options[Number(input.value)];update();};label.append(caption,input);}
  else if(c.kind==='checkbox'){input=document.createElement('input');input.type='checkbox';input.checked=!!values[name];input.onchange=()=>{values[name]=input.checked;update();};label.append(caption,input);}
  else if(c.kind==='button'){input=button(c.label||name,()=>{values[name]=true;update();});label.append(input);}
  else continue;
  input.setAttribute('aria-label',c.label||name);input.disabled=!live.has(spec.id);fields.append(label);
 }
 const run=button('Run controls',update);run.disabled=!live.has(spec.id);fields.append(run);wrap.append(fields,status,result);target.append(wrap);return true;
}
return {plot,widget};
})();
