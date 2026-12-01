/* Browser sprite rendering and sensing. Effect coordinates follow scratch-render's
 * EffectTransform / ShaderManager (AGPL-3.0; see bundled Scratch notices). */
(() => {
'use strict';
const previous=window.StudioExtensionEvent,bridge=window.StudioPythonBridge,clones=new Map();
let cloneId=0;
const all=()=>[...SP,...clones.values()],find=name=>clones.get(name)||SP.find(s=>s.n===name);
const emit=(kind,value,target)=>window.StudioPython?.sendSpriteEvent({kind,value,target});
function sync(s){if(s===SP[spi]){s.x=x;s.y=y;s.dir=dir;s.size=size;s.cosI=cosI;}return s;}
function rgb(r,g,b,shift,brightness){
 let max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,h=0,s=max?delta/max:0,v=max/255;
 if(delta)h=(max===r?(g-b)/delta+(g<b?6:0):max===g?(b-r)/delta+2:(r-g)/delta+4)/6;
 if(shift){if(v<.055){h=0;s=1;v=.055;}else if(s<.09){h=0;s=.09;}h=((h+shift)%1+1)%1;}
 const k=h*6,i=Math.floor(k),f=k-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);
 return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6].map(n=>Math.max(0,Math.min(255,n*255+brightness)));
}
function effects(source,e){
 const w=source.width,h=source.height,input=source.getContext('2d').getImageData(0,0,w,h),out=new ImageData(w,h),mask=new Uint8Array(w*h);
 const mosaic=Math.max(1,Math.min(512,Math.round((Math.abs(e.mosaic||0)+10)/10))),pixel=Math.abs(e.pixelate||0)/10,whirl=-(e.whirl||0)*Math.PI/180,fish=Math.max(0,((e.fisheye||0)+100)/100);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let u=(x+.5)/w,v=(y+.5)/h;
  if(e.mosaic){u=u*mosaic%1;v=v*mosaic%1;}
  if(pixel){u=(Math.floor(u*w/pixel)+.5)/(w/pixel);v=(Math.floor(v*h/pixel)+.5)/(h/pixel);}
  if(whirl){const a=u-.5,b=v-.5,f=Math.max(1-Math.hypot(a,b)/.5,0),theta=whirl*f*f;u=Math.cos(theta)*a+Math.sin(theta)*b+.5;v=-Math.sin(theta)*a+Math.cos(theta)*b+.5;}
  if(e.fisheye){const a=(u-.5)*2,b=(v-.5)*2,len=Math.hypot(a,b);if(len){const r=Math.pow(Math.min(len,1),fish)*Math.max(1,len);u=.5+r*a/len*.5;v=.5+r*b/len*.5;}}
  const sx=Math.max(0,Math.min(w-1,Math.floor(u*w))),sy=Math.max(0,Math.min(h-1,Math.floor(v*h))),from=(sy*w+sx)*4,to=(y*w+x)*4;
  let color=[input.data[from],input.data[from+1],input.data[from+2]];
  if(e.color||e.brightness)color=rgb(...color,(e.color||0)/200,Math.max(-100,Math.min(100,e.brightness||0))*2.55);
  out.data.set(color,to);mask[y*w+x]=input.data[from+3];out.data[to+3]=mask[y*w+x]*(1-Math.max(0,Math.min(100,e.ghost||0))/100);
 }
 return {image:out,mask};
}
function position(s){
 sync(s);const mode=s.rotationStyle||'all around',flip=mode==='left-right'&&s.dir<0?-1:1;
 s.el.style.left=(50+s.x/4.8)+'%';s.el.style.top=(50-s.y/3.6)+'%';s.el.style.transition='none';
 s.el.style.transform='translate(-50%,-50%) rotate('+(mode==='all around'?s.dir-90:0)+'deg) scale('+(s.size/100*flip)+','+(s.size/100)+')';
 const bubble=[...document.querySelectorAll('.bubble')].find(b=>b.dataset.sprite===s.n);if(bubble){bubble.style.left=s.el.style.left;bubble.style.top=s.el.style.top;}
}
async function draw(s){
 sync(s);position(s);const costume=s.COS[s.cosI],key=(costume?.img||costume?.e||'')+JSON.stringify(s.effects||{});
 if(s._renderKey===key&&s.el.firstChild===s._canvas)return s._renderTask;
 s._renderKey=key;const version=(s._renderVersion||0)+1;s._renderVersion=version;
 s._renderTask=(async()=>{
  const source=document.createElement('canvas');let width=64,height=64;
  if(costume?.img){const image=new Image();image.src=costume.img;await image.decode();if(s._renderVersion!==version)return;
   const scale=Math.min(1,512/Math.max(image.width,image.height));source.width=Math.max(1,Math.round(image.width*scale));source.height=Math.max(1,Math.round(image.height*scale));source.getContext('2d').drawImage(image,0,0,source.width,source.height);
   height=110;width=Math.min(128,height*image.width/image.height);
  }else{source.width=source.height=64;const ctx=source.getContext('2d');ctx.font='52px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(costume?.e||'',32,32);}
  const rendered=effects(source,s.effects||{}),canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;canvas.style.cssText='display:block;width:'+width+'px;height:'+height+'px';canvas.getContext('2d').putImageData(rendered.image,0,0);
  s._canvas=canvas;s._mask=rendered.mask;s._width=width;s._height=height;s.el.style.filter='';s.el.style.opacity='1';s.el.replaceChildren(canvas);
 })();
 try{await s._renderTask;}catch(error){s._renderKey=null;console.error('Sprite drawing failed:',error);}
}
function sample(s,px,py){
 if(!s._mask||s.el.style.visibility==='hidden'||s.size<=0)return 0;
 const stage=document.getElementById('stage').getBoundingClientRect(),scale=s.size/100;
 let dx=(px-s.x)*stage.width/480,dy=(s.y-py)*stage.height/360;
 const mode=s.rotationStyle||'all around',r=(mode==='all around'?s.dir-90:0)*Math.PI/180;
 const xx=(Math.cos(r)*dx+Math.sin(r)*dy)/scale*(mode==='left-right'&&s.dir<0?-1:1),yy=(-Math.sin(r)*dx+Math.cos(r)*dy)/scale;
 const u=Math.floor((xx/s._width+.5)*s._canvas.width),v=Math.floor((yy/s._height+.5)*s._canvas.height);
 return u>=0&&v>=0&&u<s._canvas.width&&v<s._canvas.height?s._mask[v*s._canvas.width+u]:0;
}
function bounds(s){
 const stage=document.getElementById('stage').getBoundingClientRect(),r=s.el.getBoundingClientRect();
 return {left:(r.left-stage.left)/stage.width*480-240,right:(r.right-stage.left)/stage.width*480-240,bottom:180-(r.bottom-stage.top)/stage.height*360,top:180-(r.top-stage.top)/stage.height*360};
}
async function touching(name,target){
 const s=find(name);if(!s)return false;await draw(s);if(s.el.style.visibility==='hidden')return false;
 if(['_mouse_','mouse-pointer'].includes(target)){const m=StudioInput.snapshot();return !!sample(s,m.mouseX,m.mouseY);}
 const r=bounds(s);
 if(target==='_edge_'){
  const stage=document.getElementById('stage').getBoundingClientRect(),mode=s.rotationStyle||'all around',angle=(mode==='all around'?s.dir-90:0)*Math.PI/180,scale=s.size/100,flip=mode==='left-right'&&s.dir<0?-1:1;
  for(let py=0;py<s._canvas.height;py++)for(let px=0;px<s._canvas.width;px++)if(s._mask[py*s._canvas.width+px]){
   const dx=((px+.5)/s._canvas.width-.5)*s._width*scale*flip,dy=((py+.5)/s._canvas.height-.5)*s._height*scale;
   const xx=s.x+(Math.cos(angle)*dx-Math.sin(angle)*dy)*480/stage.width,yy=s.y-(Math.sin(angle)*dx+Math.cos(angle)*dy)*360/stage.height;
   if(xx<=-240||xx>=240||yy<=-180||yy>=180)return true;
  }return false;
 }
 const others=all().filter(q=>q!==s&&(q.n===target||q.cloneOf===target));
 if(!others.length&&!find(target))throw Error('Unknown sprite: '+target);
 for(const q of others){await draw(q);if(q.el.style.visibility==='hidden')continue;const b=bounds(q);
  for(let py=Math.ceil(Math.max(r.bottom,b.bottom,-180));py<=Math.floor(Math.min(r.top,b.top,180));py++)for(let px=Math.ceil(Math.max(r.left,b.left,-240));px<=Math.floor(Math.min(r.right,b.right,240));px++)if(sample(s,px,py)&&sample(q,px,py))return true;
 }return false;
}
function removeClone(name){const s=clones.get(name);if(!s)return false;s._renderVersion++;s.el.remove();clones.delete(name);document.querySelectorAll('.bubble').forEach(b=>{if(b.dataset.sprite===name)b.remove();});return true;}
function reset(){for(const name of clones.keys())removeClone(name);document.querySelectorAll('.bubble[data-sprite]').forEach(b=>b.remove());stopSnd();}
const oldUpdate=window.upd;window.upd=()=>{oldUpdate();if(SP[spi])position(SP[spi]);};
const oldShow=window.showCos;window.showCos=()=>{oldShow();if(SP[spi])draw(SP[spi]);};
window.StudioExtensionEvent=d=>{
 const s=find(d.name),a=d.args||[];
 if(d.name==='Stage'&&d.action==='sound_start'){playS(a[0],window.OrbitStageSounds||[]);return true;}
 if(d.name==='Stage'&&d.action==='sound_stop'){stopSnd();return true;}
 if(['stage_next','stage_backdrop'].includes(d.action)){const result=previous?.(d);emit('backdrop',BK[bki].n);return result;}
 if(!s)return previous?.(d);sync(s);
 switch(d.action){
 case 'goto':s.x=a[0];s.y=a[1];if(s===SP[spi]){x=s.x;y=s.y;upd();}else position(s);return true;
 case 'turn':s.dir=a[0];if(s===SP[spi]){dir=s.dir;upd();}else position(s);return true;
 case 'size':s.size=a[0];if(s===SP[spi]){size=s.size;upd();}else position(s);return true;
 case 'show':case 'hide':s.el.style.visibility=d.action==='show'?'visible':'hidden';return true;
 case 'rotation_style':s.rotationStyle=a[0];position(s);return true;
 case 'speech':{
  [...document.querySelectorAll('.bubble')].find(b=>b.dataset.sprite===d.name)?.remove();
  if(a[0]){const b=document.createElement('div');b.className='bubble';b.dataset.sprite=d.name;b.textContent=a[0];b.style.left=s.el.style.left;b.style.top=s.el.style.top;if(a[1]){b.style.borderRadius='50%';b.style.fontStyle='italic';}document.getElementById('stage').append(b);}return true;
 }
 case 'costume':case 'costume_index':s.cosI=d.action==='costume'?(s.cosI+1)%s.COS.length:a[0];if(s===SP[spi]){cosI=s.cosI;window.listCos?.();}draw(s);return true;
 case 'effects':s.effects={...a[0]};draw(s);return true;
 case 'layer':{
  const ordered=all().sort((x,y)=>(Number(x.el.style.zIndex)||1)-(Number(y.el.style.zIndex)||1));const at=ordered.indexOf(s);ordered.splice(at,1);
  const next=a[2]?Math.max(0,Math.min(ordered.length,at+(a[0]==='backward'?-a[1]:a[1]))):a[0]==='back'?0:ordered.length;ordered.splice(next,0,s);ordered.forEach((q,i)=>q.el.style.zIndex=String(i+1));return true;
 }
 case 'sound_start':playS(a[0],s===SP[spi]?SND:s.sounds||[]);return true;
 case 'sound_stop':stopSnd();return true;
 default:return previous?.(d);
 }
};
window.StudioPythonBridge=async(action,a)=>{
 switch(action){
 case 'sprite_touching':return touching(a[0],a[1]);
 case 'sprite_dimensions':{const s=find(a[0]);if(!s)throw Error('Unknown sprite.');await draw(s);const r=bounds(s);return [r.right-r.left,r.top-r.bottom];}
 case 'sprite_clone':{const source=find(a[0]);if(!source)throw Error('Unknown sprite.');if(clones.size>=300)throw Error('The project already has 300 clones.');sync(source);
  let n;do{n='__orbit_clone_'+(++cloneId);}while(find(n));const el=document.createElement('div');el.className='sprite orbit-clone';el.style.visibility=source.el.style.visibility;el.style.zIndex=source.el.style.zIndex;document.getElementById('stage').append(el);
  const s={...source,n,el,cloneOf:source.cloneOf||source.n,COS:source.COS.map(c=>({...c})),effects:{...source.effects},_renderKey:null,_renderVersion:0,_canvas:null,_mask:null};clones.set(n,s);await draw(s);
  return {n,x:s.x,y:s.y,dir:s.dir,size:s.size,cosI:s.cosI,costumes:s.COS.map(c=>c.n),effects:s.effects,cloneOf:s.cloneOf};
 }
 case 'sprite_delete_clone':return removeClone(a[0]);
 case 'sprite_sound':{const s=find(a[0]);await playS(a[1],a[0]==='Stage'?window.OrbitStageSounds||[]:s===SP[spi]?SND:s?.sounds||[],true);return true;}
 case 'sprite_volume':if(a[0]!==null)vol=a[0]/100;return vol*100;
 case 'sprite_backdrop':{const index=a[0]===null?(bki+1)%BK.length:BK.findIndex(b=>b.n===a[0]);if(index<0)throw Error('Unknown backdrop: '+a[0]);bki=index;document.getElementById('stage').style.background=BK[bki].c;listBk();emit('backdrop',BK[bki].n);return true;}
 case 'sprite_backdrop_value':return a[0]==='name'?BK[bki].n:bki+1;
 default:return bridge(action,a);
 }
};
document.addEventListener('keydown',e=>{if(e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;emit('key',e.key===' '?'space':e.key.toLowerCase());});
let pressedSprite=null;
document.getElementById('stage').addEventListener('pointerdown',e=>{const el=e.target.closest('.sprite'),s=all().find(q=>q.el===el);pressedSprite={name:s?.n||'Stage',x:e.clientX,y:e.clientY,id:e.pointerId};},true);
document.addEventListener('pointerup',e=>{const start=pressedSprite;pressedSprite=null;if(start&&start.id===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5)emit('click','',start.name);});
document.addEventListener('pointercancel',()=>{pressedSprite=null;});
document.addEventListener('studio:python-reset',reset);
document.addEventListener('studio:scene-restored',()=>{reset();SP.forEach(draw);});
async function snapshot(){
  await Promise.all(all().map(draw));
  const canvas=document.createElement('canvas');canvas.width=480;canvas.height=360;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,480,360);
  const backdrop=new Image();backdrop.src=/^url\((data:image\/[^)]+)\)/.exec(BK[bki].c)?.[1]||window.OrbitBackdropPainter.source(BK[bki]);await backdrop.decode();ctx.drawImage(backdrop,0,0,480,360);
  const pen=document.getElementById('stage-pen');if(pen)ctx.drawImage(pen,0,0,480,360);
  const rect=document.getElementById('stage').getBoundingClientRect();
  for(const s of all().sort((a,b)=>(Number(a.el.style.zIndex)||1)-(Number(b.el.style.zIndex)||1))){
   if(s.el.style.visibility==='hidden'||!s._canvas)continue;const mode=s.rotationStyle||'all around';ctx.save();ctx.translate(240+s.x,180-s.y);ctx.scale(480/rect.width,360/rect.height);ctx.rotate((mode==='all around'?s.dir-90:0)*Math.PI/180);ctx.scale(s.size/100*(mode==='left-right'&&s.dir<0?-1:1),s.size/100);ctx.drawImage(s._canvas,-s._width/2,-s._height/2,s._width,s._height);ctx.restore();
  }return canvas.toDataURL();
 }
 document.getElementById('sShot').onclick=async()=>{try{snapU=await snapshot();dlg('Snapshot of the Stage','<img class="snap" id="snimg"><p><button class="pb" data-a="snc">Add as costume</button><button class="pb" data-a="snd">Download</button></p>');document.getElementById('snimg').src=snapU;}catch(error){window.StudioPython.notify('Snapshot failed: '+error.message,'error');}};
 window.OrbitSpriteRuntime={clones,draw,touching,reset,sample,effects,snapshot};
SP.forEach(draw);
})();
