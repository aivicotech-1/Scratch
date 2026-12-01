/* Browser-native project assets and non-executing Python syntax checks. */
(() => {
  'use strict';
  const api=StudioPython, A=OrbitProjectAssets, $=id=>document.getElementById(id);
  const menu=document.querySelector('.orbit-tools-panel');
  function button(parent,text,action,id) {
    const el=document.createElement('button');el.type='button';el.textContent=text;el.onclick=action;
    if(id)el.id=id;parent.append(el);return el;
  }
  function dialog(title) {
    const el=document.createElement('dialog');el.className='studio-dialog orbit-files-dialog';
    const header=document.createElement('header'),h=document.createElement('h2');h.textContent=title;header.append(h);
    const close=button(header,'×',()=>el.close());close.setAttribute('aria-label','Close '+title);
    el.append(header);document.body.append(el);el.addEventListener('click',e=>{if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close();}});
    el.addEventListener('close',()=>el.remove(),{once:true});el.showModal();return el;
  }
  function mime(name) {
    return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm'})[name.split('.').at(-1).toLowerCase()]||'application/octet-stream';
  }
  const isText=name=>/\.(py|txt|csv|json|md)$/i.test(name);
  let assetDialog=null;
  async function filesDialog() {
    if(assetDialog?.isConnected){assetDialog.focus();return;}
    const el=assetDialog=dialog('Project files and media');
    const intro=document.createElement('p');intro.textContent='Import images, audio, video or a folder. Python reads these paths with open(). Folder imports preserve the selected folder name. 8 MB per asset, 16 MB total.';el.append(intro);
    const actions=document.createElement('div');actions.className='orbit-file-actions';el.append(actions);
    const status=document.createElement('p');status.setAttribute('role','status');el.append(status);
    const list=document.createElement('div');list.className='orbit-asset-list';el.append(list);
    const controls=[];
    function busy(value){controls.forEach(b=>b.disabled=value);}
    function draw() {
      list.replaceChildren();const assets=api.getAssets();
      if(!Object.keys(assets).length){const empty=document.createElement('p');empty.textContent='No media assets yet. Python and text files appear in Project Files.';list.append(empty);}
      for(const [name,item] of Object.entries(assets).sort(([a],[b])=>a.localeCompare(b))) {
        const row=document.createElement('div');row.className='orbit-asset-row';
        const label=document.createElement('span');label.textContent=name;row.append(label);
        button(row,'Preview',()=>preview(name,item));
        button(row,'Download',()=>api.download(name.split('/').at(-1),A.decode(item.data),mime(name)));
        button(row,'Delete',async()=>{try{if(await api.ask('Delete asset','Delete '+name+'?',undefined,['Delete'])){const next=api.getAssets();delete next[name];api.setAssets(next);draw();}}catch(e){status.textContent=e.message;}});
        list.append(row);
      }
    }
    async function commit(incoming,newAssets) {
      const current=api.getMetadata(),duplicates=[...Object.keys(incoming),...Object.keys(newAssets)].filter(n=>Object.hasOwn(current.files,n)||Object.hasOwn(current.assets||{},n));
      if(duplicates.length&&!await api.ask('Replace project files','Replace '+duplicates.length+' existing file(s)?',undefined,['Replace files']))return false;
      api.importFiles(incoming,newAssets);draw();return true;
    }
    function importer(folder) {
      const input=document.createElement('input');input.type='file';input.multiple=true;input.hidden=true;if(folder)input.setAttribute('webkitdirectory','');el.append(input);
      input.onchange=async()=>{
        busy(true);status.textContent='Importing…';
        try {
          const incoming=Object.create(null),assets=Object.create(null);let total=0;
          if(input.files.length>200)throw Error('Import at most 200 files at once.');
          for(const file of input.files) {
            const name=file.webkitRelativePath||file.name;
            if(!A.path(name))throw Error('Unsupported file path: '+name);
            if(file.size>A.maxFile||(total+=file.size)>A.maxTotal)throw Error('Import exceeds the 8 MB per-file or 16 MB total limit.');
            if(isText(name)){const text=await file.text();if(text.length>1000000)throw Error('Text files must be at most 1 MB: '+name);incoming[name]=text;}
            else assets[name]={type:mime(name),data:A.encode(new Uint8Array(await file.arrayBuffer()))};
          }
          if(await commit(incoming,assets))status.textContent='Imported '+input.files.length+' file(s). Export the project to keep a backup.';
          else status.textContent='Import cancelled.';
        }catch(e){status.textContent=e.message;}finally{input.value='';busy(false);}
      };
      return input;
    }
    const files=importer(false),folder=importer(true);
    controls.push(button(actions,'Import files',()=>files.click(),'orbit-import-media'));
    controls.push(button(actions,'Import folder',()=>folder.click(),'orbit-import-folder'));
    controls.push(button(actions,'Collect Python output files',async()=>{
      busy(true);status.textContent='Collecting files from the last run…';
      try {
        const result=await api.request('runtime-files'),current=api.getMetadata(),incoming=Object.create(null),assets=Object.create(null);
        for(const [name,item] of Object.entries(result)) {
          if(isText(name)) {
            const text=new TextDecoder('utf-8',{fatal:true}).decode(A.decode(item.data));
            if(text!==current.files[name])incoming[name]=text;
          }else if(item.data!==(current.assets||{})[name]?.data)assets[name]={...item,type:mime(name)};
        }
        const count=Object.keys(incoming).length+Object.keys(assets).length;
        if(!count)status.textContent='No new or changed files. Run code that writes files inside /studio first.';
        else if(await commit(incoming,assets))status.textContent='Saved '+count+' new or changed file(s) to the project. Export the project for a backup.';
        else status.textContent='Collection cancelled.';
      }catch(e){status.textContent=e.message;}finally{busy(false);}
    },'orbit-collect-files'));
    draw();
  }
  function preview(name,item) {
    const el=dialog(name),type=mime(name),url=URL.createObjectURL(new Blob([A.decode(item.data)],{type}));
    el.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
    if(/^(image|audio|video)\//.test(type)) {
      const media=document.createElement(type.startsWith('image/')?'img':type.split('/')[0]);
      media.src=url;if(media.tagName==='IMG')media.alt=name;else media.controls=true;media.className='orbit-asset-preview';el.append(media);
    }else{const p=document.createElement('p');p.textContent='Binary file · '+A.decode(item.data).length+' bytes. Download it or read it from Python.';el.append(p);}
  }
  let checkDialog=null;
  async function check() {
    if(api.isBusy()){api.notify('Stop Python before checking syntax.','system');return;}
    checkButton.disabled=true;
    try {
      const checked=api.getMetadata().files,errors=await api.request('check');
      checkDialog?.close();const el=checkDialog=dialog('Python syntax check');
      const p=document.createElement('p');p.textContent=errors.length?'Select an error to go to its location.':'No syntax errors in '+Object.keys(checked).filter(n=>n.endsWith('.py')).length+' Python file(s).';el.append(p);
      for(const err of errors)button(el,err.file+':'+err.line+':'+err.column+' — '+err.message,()=>{
        const current=api.getMetadata().files;
        if(current[err.file]!==checked[err.file]){p.textContent='This file changed. Close this dialog and check again.';return;}
        api.openFile(err.file);el.close();const input=$('pe-input'),lines=input.value.split('\n');
        const at=lines.slice(0,err.line-1).reduce((n,line)=>n+line.length+1,0)+err.column-1;
        input.focus();input.setSelectionRange(at,Math.min(at+1,input.value.length));input.scrollTop=Math.max(0,(err.line-3)*24);
        input.dispatchEvent(new Event('scroll'));$('pe-save').textContent='Line '+err.line+': '+err.message;
      });
      const note=document.createElement('p');note.textContent='Checks syntax without running code. Runtime errors and missing libraries are detected when you run.';el.append(note);
    }catch(e){api.notify(e.message,'error');}finally{checkButton.disabled=false;}
  }
  button(menu,'Project files and media',filesDialog,'orbit-project-assets');
  const checkButton=button(menu,'Check Python syntax',check,'orbit-check-syntax');
})();
