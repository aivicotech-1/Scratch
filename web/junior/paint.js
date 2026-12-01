// A self-contained image editor for Junior characters and backdrops.
import {vectorEditor} from './vector-editor.js';
export async function paintEditor(url,apply){
 const root=document.createElement('section');root.className='junior-paint';
 const tools=document.createElement('div');tools.className='paint-toolbar';
 const canvas=document.createElement('canvas');canvas.width=480;canvas.height=360;canvas.className='paint-surface';
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),undo=[],redo=[];
 let tool='Brush',down=false,start,snapshot;
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label);b.onclick=fn;return b;};
 tools.append(button('Vector editor',()=>{
  // Preserve vector paths when opening an existing SVG; otherwise pass the
  // current bitmap so unsaved brush changes also carry across.
  const source=undo.length?canvas.toDataURL():url;
  root.replaceWith(vectorEditor(source,apply));
 }));
 const color=document.createElement('input');color.type='color';color.value='#773da0';color.setAttribute('aria-label','Brush color');
 const width=document.createElement('input');width.type='range';width.min=1;width.max=40;width.value=8;width.setAttribute('aria-label','Brush size');
 const checkpoint=()=>{undo.push(ctx.getImageData(0,0,480,360));if(undo.length>20)undo.shift();redo.length=0;};
 const select=label=>{tool=label;for(const b of tools.querySelectorAll('[aria-pressed]'))b.setAttribute('aria-pressed',b.textContent===label);};
 for(const label of ['Brush','Eraser','Line','Rectangle','Ellipse','Fill','Text']){const b=button(label,()=>select(label));b.setAttribute('aria-pressed',label===tool);tools.append(b);}
 const restore=(from,to)=>{if(!from.length)return;to.push(ctx.getImageData(0,0,480,360));ctx.putImageData(from.pop(),0,0);};
 tools.append(color,width,button('Undo drawing',()=>restore(undo,redo)),button('Redo drawing',()=>restore(redo,undo)),button('Clear drawing',()=>{checkpoint();ctx.clearRect(0,0,480,360);}),button('Flip drawing',()=>{checkpoint();const image=ctx.getImageData(0,0,480,360),flipped=ctx.createImageData(480,360);for(let y=0;y<360;y++)for(let x=0;x<480;x++){const from=(y*480+x)*4,to=(y*480+479-x)*4;for(let c=0;c<4;c++)flipped.data[to+c]=image.data[from+c];}ctx.putImageData(flipped,0,0);}));
 const point=e=>{const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)*480/r.width),Math.floor((e.clientY-r.top)*360/r.height)];};
 function fill(x,y){
  if(x<0||y<0||x>=480||y>=360)return;
  const image=ctx.getImageData(0,0,480,360),data=image.data,index=(y*480+x)*4,target=data.slice(index,index+4),value=[...color.value.slice(1).match(/../g).map(n=>parseInt(n,16)),255];
  if(target.every((n,i)=>n===value[i]))return;
  const queue=[y*480+x];
  while(queue.length){const p=queue.pop(),i=p*4;if(!target.every((n,c)=>data[i+c]===n))continue;data.set(value,i);const px=p%480,py=Math.floor(p/480);if(px>0)queue.push(p-1);if(px<479)queue.push(p+1);if(py>0)queue.push(p-480);if(py<359)queue.push(p+480);}
  ctx.putImageData(image,0,0);
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0)return;checkpoint();start=point(e);ctx.strokeStyle=ctx.fillStyle=color.value;ctx.lineWidth=Number(width.value);ctx.lineCap=ctx.lineJoin='round';
  if(tool==='Fill'){fill(...start);return;}
  if(tool==='Text'){const text=prompt('Text to draw');if(text){ctx.font=Math.max(14,Number(width.value)*3)+'px sans-serif';ctx.fillText(text,...start);}return;}
  down=true;canvas.setPointerCapture(e.pointerId);snapshot=ctx.getImageData(0,0,480,360);ctx.beginPath();ctx.moveTo(...start);
  if(tool==='Brush'||tool==='Eraser'){ctx.save();ctx.globalCompositeOperation=tool==='Eraser'?'destination-out':'source-over';ctx.beginPath();ctx.arc(...start,Number(width.value)/2,0,Math.PI*2);ctx.fill();ctx.restore();ctx.beginPath();ctx.moveTo(...start);}
 };
 canvas.onpointermove=e=>{
  if(!down)return;const p=point(e);ctx.save();
  if(tool==='Brush'||tool==='Eraser'){ctx.globalCompositeOperation=tool==='Eraser'?'destination-out':'source-over';ctx.lineTo(...p);ctx.stroke();ctx.beginPath();ctx.moveTo(...p);}
  else {ctx.putImageData(snapshot,0,0);ctx.beginPath();if(tool==='Line'){ctx.moveTo(...start);ctx.lineTo(...p);}if(tool==='Rectangle')ctx.rect(...start,p[0]-start[0],p[1]-start[1]);if(tool==='Ellipse')ctx.ellipse((p[0]+start[0])/2,(p[1]+start[1])/2,Math.abs(p[0]-start[0])/2,Math.abs(p[1]-start[1])/2,0,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
 };
 canvas.onpointerup=canvas.onpointercancel=()=>down=false;
 root.append(tools,canvas,button('Apply drawing',()=>apply(canvas.toDataURL())));
 if(url){const image=new Image();image.src=url;try{await image.decode();const scale=Math.min(480/image.width,360/image.height);ctx.drawImage(image,(480-image.width*scale)/2,(360-image.height*scale)/2,image.width*scale,image.height*scale);}catch{}}
 return root;
}
