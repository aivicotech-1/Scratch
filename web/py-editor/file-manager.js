(() => {
'use strict';
const api=StudioPython,A=OrbitProjectAssets;
function rename(from,to){
 if(api.isBusy())throw Error('Stop Python before moving project files.');
 if(!A.path(from)||!A.path(to)||to.startsWith(from+'/'))throw Error('Choose a valid new relative path.');
 const p=api.getMetadata(),all={...p.files,...p.assets},names=Object.keys(all).filter(n=>n===from||n.startsWith(from+'/'));
 if(!names.length)throw Error('That file or folder no longer exists.');
 const mapping=Object.fromEntries(names.map(n=>[n,to+n.slice(from.length)]));
 if(new Set(Object.values(mapping)).size!==names.length||Object.values(mapping).some(n=>Object.hasOwn(all,n)&&!names.includes(n)))throw Error('The destination contains an existing file. Choose another name.');
 const files={},assets={};
 for(const [n,v]of Object.entries(p.files))files[mapping[n]||n]=v;
 for(const [n,v]of Object.entries(p.assets))assets[mapping[n]||n]=v;
 api.loadMetadata({...p,files,assets,active:mapping[p.active]||p.active});
}
function remove(path){
 if(api.isBusy())throw Error('Stop Python before deleting project files.');
 const p=api.getMetadata(),matches=n=>n===path||n.startsWith(path+'/');
 const files=Object.fromEntries(Object.entries(p.files).filter(([n])=>!matches(n))),assets=Object.fromEntries(Object.entries(p.assets).filter(([n])=>!matches(n)));
 if(!Object.keys(files).length)throw Error('Keep at least one text or Python file in the project.');
 api.loadMetadata({...p,files,assets,active:Object.hasOwn(files,p.active)?p.active:Object.keys(files)[0]});
}
function open(){
 const el=document.createElement('dialog');el.className='studio-dialog orbit-files-dialog';el.innerHTML='<h2>Manage files and folders</h2><p>Rename or move files using relative paths, for example helpers/movement.py. Python imports must be updated when module paths change.</p><div id="manage-paths"></div><p id="manage-status" role="status"></p><button id="manage-new">New file in folder</button><button id="manage-close">Close</button>';document.body.append(el);
 const list=el.querySelector('#manage-paths'),status=el.querySelector('#manage-status');
 function draw(){
  list.replaceChildren();const p=api.getMetadata(),files=[...Object.keys(p.files),...Object.keys(p.assets)],folders=new Set();
  for(const name of files){const segments=name.split('/');for(let i=1;i<segments.length;i++)folders.add(segments.slice(0,i).join('/'));}
  for(const path of [...folders,...files].sort()){
   const row=document.createElement('div');row.className='orbit-asset-row';const label=document.createElement('span');label.textContent=(folders.has(path)?'Folder: ':'')+path;row.append(label);
   const edit=document.createElement('button');edit.textContent='Rename / Move';edit.onclick=async()=>{const to=await api.ask('Move '+path,'Enter the new relative path.',path,['Move']);if(to===null||to===path)return;try{rename(path,to);draw();status.textContent='Moved to '+to+'. Update affected Python imports.';}catch(e){status.textContent=e.message;}};row.append(edit);
   const del=document.createElement('button');del.textContent='Delete';del.onclick=async()=>{const count=files.filter(n=>n===path||n.startsWith(path+'/')).length;if(!await api.ask('Delete '+path,'Delete '+count+' project file(s)? Export a backup first if needed.',undefined,['Delete']))return;try{remove(path);draw();status.textContent='Deleted '+count+' file(s).';}catch(e){status.textContent=e.message;}};row.append(del);list.append(row);
  }
 }
 el.querySelector('#manage-new').onclick=async()=>{const name=await api.ask('New file','Enter a relative path ending in .py, .txt, .csv, .json or .md.','helpers/new.py',['Create']);if(!name)return;try{const p=api.getMetadata();if(Object.hasOwn(p.files,name)||Object.hasOwn(p.assets,name))throw Error('A file already exists at that path.');api.writeFile(name,'');draw();}catch(e){status.textContent=e.message;}};
 el.querySelector('#manage-close').onclick=()=>el.close();el.addEventListener('close',()=>el.remove(),{once:true});draw();el.showModal();
}
const b=document.createElement('button');b.id='orbit-manage-paths';b.textContent='Manage files and folders';b.onclick=open;document.querySelector('.orbit-tools-panel').append(b);
window.OrbitProjectPaths={rename,remove,open};
})();
