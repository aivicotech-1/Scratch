/* Full Scratch paint tools, hosted locally with Blocks Orbit branding. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const blankVector='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"></svg>');
let active=null,uploadOwner=null,restored=[];
const revisions=new WeakMap();
function status(text){const el=$('orbit-costume-status');if(el)el.textContent=text;}
function unique(name,except=null){let result=name.trim().slice(0,110)||'Costume',n=2;while(COS.some(c=>c!==except&&c.n===result))result=name.slice(0,110)+' '+n++;return result;}
async function raster(url){
 const image=new Image();image.src=url;await image.decode();
 const ratio=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight,1));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
 if(image.naturalWidth&&image.naturalHeight)canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 return canvas.toDataURL('image/png');
}
function reorder(index,target){if(target<0||target>=COS.length||index===target)return;const selected=COS[cosI];COS.splice(target,0,COS.splice(index,1)[0]);cosI=COS.indexOf(selected);SP[spi].cosI=cosI;refresh();queueAutosave();}
function refresh(){
 if(!active)return;
 const list=$('cl');if(!list)return;
 if(active.owner===SP[spi]&&active.costume!==COS[cosI]){mount();return;}
 list.replaceChildren();
 COS.forEach((costume,index)=>{
  const button=document.createElement('button');button.className='orbit-costume-card'+(index===cosI?' on':'');
  button.setAttribute('aria-label',costume.n);button.setAttribute('aria-pressed',String(index===cosI));
  const img=new Image();img.src=costume.img;img.alt='';const label=document.createElement('span');label.textContent=(index+1)+'. '+costume.n;
  button.draggable=true;button.ondragstart=e=>e.dataTransfer.setData('text/plain',String(index));button.ondragover=e=>e.preventDefault();button.ondrop=e=>{e.preventDefault();const from=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(from)&&from>=0&&from<COS.length)reorder(from,index);};
  button.append(img,label);button.onclick=()=>{cosI=index;SP[spi].cosI=index;showCos();listSp();mount();queueAutosave();};list.append(button);
 });
 $('orbit-delete-costume').disabled=COS.length<=1;
 $('orbit-costume-up').disabled=cosI===0;
 $('orbit-costume-down').disabled=cosI===COS.length-1;
 $('orbit-restore-costume').disabled=!restored.some(item=>item.owner===SP[spi]);
}
function mount(){
 const host=$('orbit-costume-host');if(!host)return;
 const frame=document.createElement('iframe');frame.title='Blocks Orbit Costume Paint Editor';frame.src='../junior-paint.html';
 const session=crypto.randomUUID(),owner=SP[spi],costume=COS[cosI];
 active={frame,session,owner,costume};host.replaceChildren(frame);status('Opening costume editor…');refresh();
}
function save(data,record){
 const {owner,costume}=record;
 if(!SP.includes(owner)||!owner.COS.includes(costume))return;
 const source=data.image;
 if(typeof source!=='string'||source.length>8000000||!/^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(source)){status('The drawing could not be saved.');return;}
 const revision=(revisions.get(costume)||0)+1;revisions.set(costume,revision);
 if(source.startsWith('data:image/svg+xml'))costume.vector=source;else delete costume.vector;
 for(const key of ['rotationCenterX','rotationCenterY'])if(Number.isFinite(data[key])&&Math.abs(data[key])<=100000)costume[key]=data[key];
 queueAutosave();
 (typeof data.preview==='string'&&data.preview.length<=8000000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.preview)?Promise.resolve(data.preview):source.startsWith('data:image/png')?Promise.resolve(source):raster(source)).then(preview=>{
  if(revisions.get(costume)!==revision||!SP.includes(owner)||!owner.COS.includes(costume))return;
  costume.img=preview;costume.e='';
  if(SP[spi]===owner){if(COS[cosI]===costume)showCos();listSp();refresh();}
  queueAutosave();status('Costume saved locally.');
 }).catch(error=>status('Could not save drawing: '+error.message));
}
window.addEventListener('message',event=>{
 const record=active;if(!record||event.origin!==location.origin||event.source!==record.frame.contentWindow)return;
 const data=event.data;
 if(data?.type==='orbit-paint-ready'){
  record.frame.contentWindow.postMessage({type:'orbit-paint-open',session:record.session,url:record.costume.vector||record.costume.img,
   name:record.costume.n,autosave:true,rotationCenterX:record.costume.rotationCenterX,rotationCenterY:record.costume.rotationCenterY},location.origin);
  status('Changes save automatically.');return;
 }
 if(data?.session!==record.session)return;
 if(['orbit-paint-change','orbit-paint-apply'].includes(data.type))save(data,record);
 if(data.type==='orbit-paint-name'&&typeof data.name==='string'){
  const name=data.name.trim();
  if(!name||name.length>120||record.owner.COS.some(c=>c!==record.costume&&c.n===name)){status('Use a unique costume name (1–120 characters).');return;}
  record.costume.n=name;refresh();listSp();queueAutosave();status('Costume renamed.');
 }
});
async function add(name,url,owner=SP[spi]){
 if(!SP.includes(owner)||owner!==SP[spi])throw Error('The selected sprite changed. Reopen the costume chooser.');
 if(COS.length>=200)throw Error('This sprite already has 200 costumes.');
 const preview=await raster(url);
 if(owner!==SP[spi]||!SP.includes(owner))throw Error('The selected sprite changed.');
 const costume={n:unique(name),e:'',img:preview};
 if(url.startsWith('data:image/svg+xml;base64,'))costume.vector=url;
 COS.push(costume);cosI=COS.length-1;SP[spi].cosI=cosI;showCos();listSp();mount();queueAutosave();
}
const upload=document.createElement('input');upload.type='file';upload.multiple=true;upload.accept='image/png,image/jpeg,image/webp,image/gif,image/svg+xml';upload.hidden=true;document.body.append(upload);
upload.onchange=async()=>{
 try{for(const file of upload.files){if(file.size>3000000)throw Error('Use images smaller than 3 MB.');
  const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
  await add(file.name.replace(/\.[^.]+$/,''),url,uploadOwner);
 }}catch(error){status(error.message);}finally{upload.value='';}
};
async function library(){
 const owner=SP[spi],dialog=document.createElement('dialog');dialog.className='studio-dialog orbit-backdrop-library orbit-costume-library';
 dialog.innerHTML='<header><button data-close>← Back</button><h2>Choose a Costume</h2><button data-close aria-label="Close costume library">×</button></header><input type="search" aria-label="Search costumes" placeholder="Search costumes"><p role="status">Loading costumes…</p><div class="orbit-backdrop-grid"></div>';
 document.body.append(dialog);dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 const input=dialog.querySelector('input'),grid=dialog.querySelector('.orbit-backdrop-grid'),message=dialog.querySelector('[role=status]');input.focus();
 try{
  const {library}=await import('../junior/library-catalog.js');
  const items=[...OrbitPythonStarter.map(c=>({name:c.n,url:c.img})),...library.sprites.flatMap(s=>s.costumes.map(c=>({name:c.name,url:'../library-assets/'+c.asset,tags:[s.name,...s.tags].join(' ')})))];
  function draw(){grid.replaceChildren();const matches=items.filter(c=>(c.name+' '+(c.tags||'')).toLowerCase().includes(input.value.toLowerCase()));message.textContent=matches.length+' costumes';
   for(const item of matches){const button=document.createElement('button');button.className='orbit-backdrop-card';button.setAttribute('aria-label',item.name);
    const img=new Image();img.src=item.url;img.alt='';img.loading='lazy';const label=document.createElement('span');label.textContent=item.name;button.append(img,label);grid.append(button);
    button.onclick=async()=>{for(const b of grid.children)b.disabled=true;input.disabled=true;message.textContent='Adding costume…';
     try{let url=item.url;if(!url.startsWith('data:')){const response=await fetch(url);if(!response.ok)throw Error('Image unavailable');const blob=await response.blob();url=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});}
      if(!dialog.open)return;await add(item.name,url,owner);dialog.close();
     }catch(error){if(dialog.open){draw();message.textContent=error.message;input.disabled=false;}}
    };
   }
  }
  input.oninput=draw;if(dialog.open)draw();
 }catch(error){message.textContent=error.message;}
}
async function camera(){
 const owner=SP[spi],dialog=document.createElement('dialog');dialog.className='studio-dialog orbit-costume-camera';
 dialog.innerHTML='<header><h2>Camera costume</h2><button data-close aria-label="Close camera">×</button></header><video autoplay muted playsinline></video><p role="status">Requesting camera…</p><button data-capture disabled>Capture costume</button>';
 document.body.append(dialog);dialog.showModal();let stream;const video=dialog.querySelector('video'),message=dialog.querySelector('[role=status]');
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{stream?.getTracks().forEach(t=>t.stop());dialog.remove();},{once:true});
 try{
  stream=await navigator.mediaDevices.getUserMedia({video:true});
  if(!dialog.open){stream.getTracks().forEach(t=>t.stop());return;}
  video.srcObject=stream;await video.play();dialog.querySelector('[data-capture]').disabled=false;message.textContent='Ready to capture.';
  dialog.querySelector('[data-capture]').onclick=async()=>{try{if(!video.videoWidth)throw Error('Wait for the camera image.');const canvas=document.createElement('canvas');canvas.width=480;canvas.height=360;canvas.getContext('2d').drawImage(video,0,0,480,360);await add('Camera',canvas.toDataURL(),owner);dialog.close();}catch(error){message.textContent=error.message;}};
 }catch(error){message.textContent='Camera unavailable: '+error.message;}
}
function saveToBackpack(){
 const costume=COS[cosI];
 if(!costume)throw Error('Select a sprite costume first.');
 if(BP.length>=1000)throw Error('The Backpack is full.');
 const item={k:'c',n:costume.n,d:costume.img||eURL(costume.e)};
 for(const key of ['vector','rotationCenterX','rotationCenterY'])if(costume[key]!==undefined)item[key]=costume[key];
 BP.push(item);listBp();queueAutosave();
 status('Saved “'+costume.n+'” to Backpack. Open Choose from Backpack in the sprite menu to reuse it.');
 return item;
}
$('bpC').onclick=()=>{try{saveToBackpack();}catch(error){status(error.message);}};
window.bpDlg=function(){
 dlg('Choose from Backpack','<button class="pb" id="orbit-backpack-save">Save current costume to Backpack</button><p id="orbit-backpack-message" role="status"></p><div class="bg" id="bpg"></div>');
 const message=$('orbit-backpack-message'),grid=$('bpg');
 function render(){
  grid.replaceChildren();
  const items=BP.filter(item=>item.k==='c');
  message.textContent=items.length?'Select a saved costume to create a new sprite.':'No costumes saved yet. Use “Save current costume to Backpack” above, or “Save to Backpack” in the Costumes tab.';
  for(const item of items){
   const button=document.createElement('button');button.className='bc';button.setAttribute('aria-label',item.n);
   const img=new Image();img.src=item.d;img.alt='';img.style.cssText='width:64px;height:48px;object-fit:contain';
   button.append(img,document.createTextNode(item.n));
   button.onclick=()=>{
    if(SP.length>=100){message.textContent='This project already has 100 sprites.';return;}
    addSprite(item.n,'',item.d);
    for(const key of ['vector','rotationCenterX','rotationCenterY'])if(item[key]!==undefined)COS[cosI][key]=item[key];
    if($('tC').getAttribute('aria-selected')==='true')showCostumes();
    queueAutosave();closeDlg();
   };
   grid.append(button);
  }
 }
 $('orbit-backpack-save').onclick=()=>{try{const saved=saveToBackpack();render();message.textContent='Saved “'+saved.n+'”. Select it below to create a new sprite.';}catch(error){message.textContent=error.message;}};
 render();
};
window.showCostumes=function(){
 const area=$('cs');
 area.innerHTML='<section class="orbit-costume-editor"><div class="orbit-costume-actions"><button id="orbit-choose-costume">Choose a Costume</button><button id="orbit-paint-costume">Paint</button><button id="orbit-upload-costume">Upload</button><button id="orbit-camera-costume">Camera</button><button id="orbit-costume-up">Move costume up</button><button id="orbit-costume-down">Move costume down</button><button id="orbit-duplicate-costume">Duplicate costume</button><button id="orbit-delete-costume">Delete costume</button><button id="orbit-restore-costume">Restore deleted</button><button id="orbit-save-backpack">Save to Backpack</button><button id="orbit-export-costume">Export costume</button><button id="orbit-expand-costume">Expand editor</button></div><div class="orbit-costume-layout"><div id="cl" aria-label="Costumes"></div><div id="orbit-costume-host"></div></div><p id="orbit-costume-status" role="status"></p></section>';
 $('orbit-choose-costume').onclick=library;
 $('orbit-save-backpack').onclick=()=>{try{saveToBackpack();}catch(error){status(error.message);}};
 $('orbit-costume-up').onclick=()=>reorder(cosI,cosI-1);
 $('orbit-costume-down').onclick=()=>reorder(cosI,cosI+1);
 $('orbit-paint-costume').onclick=()=>add('Costume',blankVector).catch(e=>status(e.message));
 $('orbit-upload-costume').onclick=()=>{uploadOwner=SP[spi];upload.click();};
 $('orbit-camera-costume').onclick=camera;
 $('orbit-duplicate-costume').onclick=()=>{if(COS.length>=200){status('This sprite already has 200 costumes.');return;}const copy={...COS[cosI],n:unique(COS[cosI].n+' copy')};COS.splice(cosI+1,0,copy);cosI++;SP[spi].cosI=cosI;showCos();listSp();mount();queueAutosave();};
 $('orbit-delete-costume').onclick=()=>{if(COS.length<=1)return;restored.push({owner:SP[spi],costume:COS[cosI],index:cosI});if(restored.length>50)restored.shift();COS.splice(cosI,1);cosI=Math.min(cosI,COS.length-1);SP[spi].cosI=cosI;showCos();listSp();mount();queueAutosave();};
 $('orbit-restore-costume').onclick=()=>{const at=restored.findLastIndex(item=>item.owner===SP[spi]);if(at<0||COS.length>=200)return;const item=restored.splice(at,1)[0];item.costume.n=unique(item.costume.n);cosI=Math.min(item.index,COS.length);COS.splice(cosI,0,item.costume);SP[spi].cosI=cosI;showCos();listSp();mount();queueAutosave();};
 $('orbit-export-costume').onclick=()=>{const costume=COS[cosI],link=document.createElement('a');link.href=costume.vector||costume.img;link.download=costume.n.replace(/[<>:"/\\|?*]/g,'_')+(costume.vector?'.svg':'.png');link.click();};
 $('orbit-expand-costume').onclick=()=>{const root=area.firstElementChild;root.classList.toggle('expanded');$('orbit-expand-costume').textContent=root.classList.contains('expanded')?'Exit expanded editor':'Expand editor';};
 mount();
};
window.listCos=refresh;
window.openCos=mount;
const oldLoad=window.loadSprite;
window.loadSprite=function(index){oldLoad(index);if($('tC').getAttribute('aria-selected')==='true')showCostumes();};
document.addEventListener('studio:scene-restored',()=>{restored=[];if($('tC').getAttribute('aria-selected')==='true')showCostumes();});
window.OrbitCostumeEditor={open:()=>window.tab('tC'),openBackpack:window.bpDlg};
})();
