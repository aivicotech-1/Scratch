/* Full local paint tools for backdrops. Edits remain a draft until Save. */
(() => {
'use strict';
const encode=text=>'data:image/svg+xml;base64,'+btoa(Array.from(new TextEncoder().encode(text),b=>String.fromCharCode(b)).join(''));
const escape=text=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function source(backdrop){
 if(backdrop?.vector)return backdrop.vector;
 const match=/^url\((data:image\/[^)]+)\)/.exec(backdrop?.c||'');if(match)return match[1];
 const value=backdrop?.c||'#ffffff';
 if(CSS.supports('color',value))return encode('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="'+escape(value)+'"/></svg>');
 // Preserve common imported CSS gradients as editable SVG artwork.
 const gradient=/^(linear|radial)-gradient\((.*)\)$/.exec(value);
 if(gradient){
  const parts=gradient[2].split(/,(?![^()]*\))/).map(s=>s.trim());let angle=180;
  if(!CSS.supports('color',parts[0].replace(/\s+[\d.]+%$/,''))){const direction=parts.shift();angle=parseFloat(direction);if(!Number.isFinite(angle))angle=({'to right':90,'to left':270,'to top':0,'to bottom':180})[direction]??180;}
  const stops=parts.map((part,i)=>{const m=/^(.*?)\s+([\d.]+)%$/.exec(part);const color=m?m[1]:part;if(!CSS.supports('color',color))throw Error('This gradient cannot be edited yet. Upload it as an image.');return '<stop offset="'+(m?Number(m[2]):i/(parts.length-1)*100)+'%" stop-color="'+escape(color)+'"/>';}).join('');
  const rad=angle*Math.PI/180,dx=Math.sin(rad)/2,dy=-Math.cos(rad)/2;
  const tag=gradient[1]==='radial'?'radialGradient':'linearGradient';
  const attrs=tag==='linearGradient'?' x1="'+(.5-dx)+'" y1="'+(.5-dy)+'" x2="'+(.5+dx)+'" y2="'+(.5+dy)+'"':'';
  return encode('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><defs><'+tag+' id="background"'+attrs+'>'+stops+'</'+tag+'></defs><rect width="480" height="360" fill="url(#background)"/></svg>');
 }
 throw Error('Unsupported backdrop background. Upload an image to edit it.');
}
function open(existing=null){
 const previous=document.querySelector('.orbit-painter');if(previous?.open)return;previous?.remove();
 const dialog=document.createElement('dialog');dialog.className='studio-dialog orbit-painter orbit-full-painter';
 dialog.innerHTML='<header><h2>Blocks Orbit · Backdrop editor</h2><button data-close aria-label="Close backdrop painter">×</button></header><label>Name <input id="paint-name" maxlength="120"></label><div class="orbit-backdrop-paint-host"><iframe title="Blocks Orbit Backdrop Paint Editor" src="../junior-paint.html"></iframe></div><p id="paint-status" role="status">Opening paint editor…</p><footer><button id="paint-save" disabled>Save backdrop</button><button id="paint-export" disabled>Export drawing</button><button data-cancel>Cancel</button></footer>';
 document.body.append(dialog);dialog.showModal();
 const $=id=>dialog.querySelector('#'+id),frame=dialog.querySelector('iframe'),session=crypto.randomUUID();
 $('paint-name').value=existing?.n||'My backdrop';let draft=null,changed=false,revision=0;
 const message=text=>$('paint-status').textContent=text;
 async function receive(event){
  if(event.origin!==location.origin||event.source!==frame.contentWindow||!dialog.open)return;
  const data=event.data;
  if(data?.type==='orbit-paint-ready'){
   try{draft={image:source(existing),rotationCenterX:existing?.rotationCenterX??240,rotationCenterY:existing?.rotationCenterY??180};
    if(!draft.image.startsWith('data:image/svg+xml')){
     const image=new Image();image.src=draft.image;await image.decode();if(!dialog.open)return;
     const canvas=document.createElement('canvas');canvas.width=960;canvas.height=720;canvas.getContext('2d').drawImage(image,0,0,960,720);
     draft={image:canvas.toDataURL(),rotationCenterX:480,rotationCenterY:360};
    }
    frame.contentWindow.postMessage({type:'orbit-paint-open',session,url:draft.image,name:$('paint-name').value,autosave:true,rotationCenterX:draft.rotationCenterX,rotationCenterY:draft.rotationCenterY},location.origin);
    $('paint-save').disabled=$('paint-export').disabled=false;message('Use the vector or bitmap tools. Save applies your changes; Cancel discards them.');
   }catch(error){message(error.message);}return;
  }
  if(data?.session!==session)return;
  if(data.type==='orbit-paint-name'&&typeof data.name==='string'){$('paint-name').value=data.name.slice(0,120);return;}
  if(!['orbit-paint-change','orbit-paint-apply'].includes(data.type)||typeof data.image!=='string'||data.image.length>8000000||!/^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(data.image))return;
  changed=true;draft=data;revision++;message('Unsaved changes. Click Save backdrop to apply.');
 }
 window.addEventListener('message',receive);
 $('paint-save').onclick=async()=>{
  const name=$('paint-name').value.trim();if(!name||BK.some(b=>b!==existing&&b.n===name)){message('Use a unique backdrop name.');return;}
  if(existing&&!BK.includes(existing)){message('This backdrop was removed. Close and reopen the editor.');return;}
  if(!existing&&BK.length>=200){message('This project already has 200 backdrops.');return;}
  $('paint-save').disabled=true;
  try{
   const version=revision,data=draft;let background=existing?.c;
   if(changed||!existing){
    const image=new Image();image.src=data.preview||data.image;await image.decode();
    if(!dialog.open)return;
    if(version!==revision){$('paint-save').disabled=false;message('The drawing changed while saving. Click Save again.');return;}
    const canvas=document.createElement('canvas');canvas.width=480;canvas.height=360;const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,480,360);
    const cx=Number.isFinite(data.rotationCenterX)?data.rotationCenterX:image.width/2,cy=Number.isFinite(data.rotationCenterY)?data.rotationCenterY:image.height/2;
    const factor=data.image.startsWith('data:image/png') ? 0.5 : 1;ctx.drawImage(image,240-cx*factor,180-cy*factor,image.width*factor,image.height*factor);background='url('+canvas.toDataURL()+') center/cover';
   }
   const result=existing||{n:name,c:background};result.n=name;result.c=background;
   if(changed||!existing){if(data.image.startsWith('data:image/svg+xml')){result.vector=data.image;result.rotationCenterX=data.rotationCenterX??240;result.rotationCenterY=data.rotationCenterY??180;}else{delete result.vector;delete result.rotationCenterX;delete result.rotationCenterY;}}
   if(!existing)BK.push(result);bki=BK.indexOf(result);stage.style.background=result.c;listBk();queueAutosave();dialog.close();
  }catch(error){message('Could not save: '+error.message);$('paint-save').disabled=false;}
 };
 $('paint-export').onclick=()=>{const link=document.createElement('a');link.href=draft.image;link.download=($('paint-name').value||'Backdrop').replace(/[<>:"/\\|?*]/g,'_')+(draft.image.startsWith('data:image/svg+xml')?'.svg':'.png');link.click();};
 dialog.querySelector('[data-close]').onclick=dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{window.removeEventListener('message',receive);dialog.remove();},{once:true});
}
window.OrbitBackdropPainter={open,source};
const paint=document.querySelector('#fwB-menu [aria-label="Paint"]');
if(paint)paint.onclick=()=>{document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));open();};
const edit=document.createElement('button');edit.id='orbit-edit-backdrop';edit.textContent='Edit current backdrop';edit.onclick=()=>open(BK[bki]);document.querySelector('.orbit-tools-panel').append(edit);
const quick=document.createElement('button');quick.className='chip orbit-backdrop-edit';quick.textContent='Edit';quick.setAttribute('aria-label','Edit current backdrop');quick.onclick=()=>open(BK[bki]);document.querySelector('.orbit-stage-panel').append(quick);
})();
