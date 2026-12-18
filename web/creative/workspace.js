/* Shared host for the imported editors; the existing coding workspaces remain independent. */
(() => {'use strict';
const navigate=workspace=>{if(!['welcome','blocks','python','notebook','paint','xr','ml'].includes(workspace))return;if(parent!==window)parent.postMessage({type:'orbit-creative-navigate',workspace},location.origin);else location.href='../#'+workspace;};
function ask(title,message,value,choices=['Continue']){return new Promise(resolve=>{const dialog=document.createElement('dialog');dialog.className='studio-dialog';const h=document.createElement('h2');h.textContent=title;const p=document.createElement('p');p.textContent=message;dialog.append(h,p);let input;if(value!==undefined){input=document.createElement('input');input.value=value;input.setAttribute('aria-label',title);dialog.append(input);}const actions=document.createElement('div');actions.className='studio-dialog-actions';dialog.append(actions);let settled=false;function done(result){if(settled)return;settled=true;dialog.close();dialog.remove();resolve(result);}const add=(text,primary)=>{const b=document.createElement('button');b.textContent=text;b.className=primary?'primary':'';b.onclick=()=>done(primary?(input?input.value:text):null);actions.append(b);};if(!(choices.length===1&&choices[0]==='Close'))add('Cancel',false);choices.forEach(c=>add(c,true));dialog.oncancel=e=>{e.preventDefault();done(null);};if(input)input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();done(input.value);}};document.body.append(dialog);dialog.showModal();if(input){input.focus();input.select();}});}
function download(name,value,type='application/json'){const url=URL.createObjectURL(value instanceof Blob?value:new Blob([value],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
window.StudioPython={ask,download};
window.OrbitCreative={navigate,home:()=>navigate('welcome'),async transferArtwork(art){if(!['costume','backdrop'].includes(art.kind)||!/^data:image\/png;base64,/.test(art.data)||art.data.length>5000000)throw Error('Artwork is too large to transfer. Export PNG instead.');const choice=await ask('Use artwork in Blocks Orbit','Choose the workspace that should receive this '+art.kind+'.',undefined,['Blocks','Python Editor','Python Notebook']);if(!choice)return;const workspace={'Blocks':'blocks','Python Editor':'python','Python Notebook':'notebook'}[choice];localStorage.setItem('blocks-orbit.paint-transfer',JSON.stringify({...art,id:crypto.randomUUID(),workspace,created:Date.now()}));navigate(workspace);}};
function loadScript(src){return new Promise((resolve,reject)=>{const el=document.createElement('script');el.async=false;el.src=src;el.onload=resolve;el.onerror=()=>reject(Error('Could not load '+src));document.head.append(el);});}
function stylesheet(src) {
  return new Promise((resolve,reject)=>{
    const el=document.createElement('link');
    el.rel='stylesheet';
    el.href=src;
    el.onload=resolve;
    el.onerror=()=>reject(Error('Could not load '+src));
    document.head.append(el);
  });
}
async function loadStudio(mode) {
  // Fetch classic scripts together. async=false preserves dependency order.
  if (mode==='paint') {
    const dependencies=['paint-model','paint-geometry','vendor/paper/paper-full.min',
      'paint-vector','paint-fonts','paint-library','paint-tool-icons'];
    await Promise.all(dependencies.map(name=>loadScript(name+'.js')));
    await OrbitPaintFonts.ready;
    await loadScript('paint-studio.js');
    return;
  }
  if (mode==='xr') {
    const dependencies=['content-style','paragraph','widgets','quiz','input','logic','block-program','model'];
    await Promise.all(dependencies.map(name=>loadScript('xr-'+name+'.js')));
  } else {
    await loadScript('ml-data.js');
  }
  await import('./'+mode+'-studio.js');
}
const loading=document.getElementById('workspace-loading');
(async()=>{
  const mode=new URLSearchParams(location.search).get('editor')||'paint';
  if (!['paint','xr','ml'].includes(mode)) throw Error('Unknown workspace.');
  document.title='Blocks Orbit '+({paint:'Paint',xr:'3D and XR Studio',ml:'Machine Learning'}[mode]);
  // The XR stylesheet also imports its UI rules. Wait for both before the first visible frame.
  const [{installBoardButtons}]=await Promise.all([
    import('../boards/panel.js'), stylesheet(mode+'-studio.css'), loadStudio(mode)
  ]);
  installBoardButtons(document.querySelector('.paint-header,.xr-header,.ml-header'));
  const backLabel=document.getElementById('ml-back-label');
  if (backLabel && backLabel.textContent==='Back to blocks') backLabel.textContent='Back to Blocks Orbit';
  loading.remove();
})().catch(error=>{
  loading.inert=false;
  loading.removeAttribute('aria-label');
  const p=document.createElement('p');
  p.textContent='Could not open workspace: '+error.message;
  const b=document.createElement('button');
  b.textContent='Back to Blocks Orbit';
  b.onclick=()=>navigate('welcome');
  loading.replaceChildren(p,b);
});
})();
