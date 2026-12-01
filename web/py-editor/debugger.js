(() => {
'use strict';
const $=id=>document.getElementById(id),api=StudioPython;
$('pe-lines').removeAttribute('aria-hidden');
let breakpoints={},enabled=true,paused=null,running=false;
const panel=document.createElement('section');panel.id='orbit-debugger';panel.hidden=true;
panel.innerHTML='<div class="debug-actions"><strong>Debugger</strong><button id="debug-continue">Continue</button><button id="debug-over">Step over</button><button id="debug-into">Step into</button><button id="debug-out">Step out</button><button id="debug-stop">Stop</button><label><input id="debug-enabled" type="checkbox" checked> Breakpoints</label><button id="debug-clear">Clear breakpoints</button><button id="debug-close" aria-label="Hide debugger">×</button></div><p id="debug-location" role="status">Click a line number to set a breakpoint, then Debug.</p><div id="debug-inspector"></div>';
document.querySelector('.pe').append(panel);
function start(){if(api.isBusy())return;running=true;panel.hidden=false;$('pe-input').readOnly=true;render();api.debugRun();}
const button=document.createElement('button');button.id='orbit-debug-run';button.textContent='Debug';button.title='Debug the active Python file';button.onclick=start;$('pt-run').after(button);
function render(){
 button.disabled=api.isBusy();['continue','over','into','out'].forEach(n=>$('debug-'+n).disabled=!paused);
 $('debug-stop').disabled=!running;
 const names=api.getMetadata().files,active=api.getActive(),set=new Set(breakpoints[active]||[]);
 $('pe-lines').replaceChildren(...(names[active]||'').split('\n').map((_,i)=>{
  const item=document.createElement('span');item.textContent=String(i+1);item.className='debug-line'+(set.has(i+1)?' breakpoint':'')+(paused?.file===active&&paused.line===i+1?' current':'');item.setAttribute('role','button');item.tabIndex=0;item.title=(set.has(i+1)?'Remove':'Add')+' breakpoint on line '+(i+1);item.setAttribute('aria-label',item.title);
  item.onclick=()=>{if(running)return;set.has(i+1)?set.delete(i+1):set.add(i+1);breakpoints[active]=[...set];render();};
  item.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();item.click();}};return item;
 }));
}
function resume(command){if(!paused)return;api.debugResume(paused.token,command,enabled);paused=null;$('debug-location').textContent='Running…';render();}
for(const [id,command] of [['continue','continue'],['over','over'],['into','into'],['out','out']])$('debug-'+id).onclick=()=>resume(command);
$('debug-stop').onclick=()=>api.restart();
$('debug-close').onclick=()=>{if(!running)panel.hidden=true;};
$('debug-enabled').onchange=e=>enabled=e.target.checked;
$('debug-clear').onclick=()=>{if(!running){breakpoints={};render();}};
function finish(){paused=null;running=false;$('pe-input').readOnly=false;$('debug-location').textContent='Debug session ended.';render();}
document.addEventListener('studio:python-reset',finish);
document.addEventListener('studio:python-event',({detail:d})=>{
 if(d.type==='debug-paused'){
  paused=d;running=true;panel.hidden=false;api.openFile(d.file);$('pe-input').readOnly=true;
  const input=$('pe-input'),at=input.value.split('\n').slice(0,d.line-1).reduce((n,s)=>n+s.length+1,0);input.setSelectionRange(at,at);input.scrollTop=Math.max(0,(d.line-3)*parseFloat(getComputedStyle(input).lineHeight));input.dispatchEvent(new Event('scroll'));
  $('debug-location').textContent='Paused before '+d.file+':'+d.line;
  $('debug-inspector').replaceChildren(...d.stack.map((frame,i)=>{
   const details=document.createElement('details');details.open=i===0;const title=document.createElement('summary');title.textContent=frame.function+' — '+frame.file+':'+frame.line;details.append(title);
   const values=document.createElement('pre');values.textContent=Object.entries(frame.locals).map(([k,v])=>k+' = '+v).join('\n')||'No local variables yet.';details.append(values);return details;
  }));render();
 }else if(['done','error'].includes(d.type)&&running)setTimeout(finish,0);
 else setTimeout(()=>{button.disabled=api.isBusy();},0);
});
document.addEventListener('orbit:python-highlight',render);document.addEventListener('orbit:python-file',render);
window.OrbitDebugger={configuration:()=>({breakpoints,enabled,pauseOnEntry:true}),start,setBreakpoints:value=>{if(running)throw Error('Stop debugging before editing breakpoints.');breakpoints=value;render();}};
render();
})();
