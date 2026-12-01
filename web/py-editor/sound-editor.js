/* PCM waveform editor. Changes remain a draft until Save sound. */
(() => {
'use strict';
function wav(buffer){
 const channels=buffer.numberOfChannels,length=buffer.length,bytes=44+length*channels*2;
 if(bytes>8000000)throw Error('Edited sound exceeds 8 MB.');
 const data=new ArrayBuffer(bytes),v=new DataView(data),text=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
 text(0,'RIFF');v.setUint32(4,bytes-8,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,bytes-44,true);
 let at=44;for(let i=0;i<length;i++)for(let c=0;c<channels;c++){const value=Math.max(-1,Math.min(1,buffer.getChannelData(c)[i]));v.setInt16(at,value<0?value*32768:value*32767,true);at+=2;}
 return 'data:audio/wav;base64,'+OrbitProjectAssets.encode(new Uint8Array(data));
}
function effect(buffer,kind,start,end){
 const a=Math.max(0,Math.min(buffer.length-1,Math.floor(start*buffer.sampleRate))),b=Math.max(a+1,Math.min(buffer.length,Math.ceil(end*buffer.sampleRate)));
 let newLength=buffer.length;
 if(kind==='trim')newLength=b-a;
 if(kind==='delete')newLength=buffer.length-(b-a);
 if(kind==='faster'||kind==='slower')newLength=buffer.length-(b-a)+Math.max(1,Math.round((b-a)*(kind==='faster'?.8:1.25)));
 if(newLength<1)throw Error('Keep at least one sample. Use Trim to select a shorter clip.');
 if(newLength*buffer.numberOfChannels*2>7999956)throw Error('The resulting sound would exceed 8 MB.');
 const out=new AudioBuffer({length:newLength,numberOfChannels:buffer.numberOfChannels,sampleRate:buffer.sampleRate});
 for(let c=0;c<buffer.numberOfChannels;c++){
  const src=buffer.getChannelData(c),dst=out.getChannelData(c);
  if(kind==='trim'){dst.set(src.subarray(a,b));continue;}
  if(kind==='delete'){dst.set(src.subarray(0,a));dst.set(src.subarray(b),a);continue;}
  if(kind==='faster'||kind==='slower'){const count=newLength-buffer.length+(b-a);dst.set(src.subarray(0,a));for(let i=0;i<count;i++){const p=a+i*(b-a)/count,lo=Math.floor(p),hi=Math.min(b-1,lo+1);dst[a+i]=src[lo]+(src[hi]-src[lo])*(p-lo);}dst.set(src.subarray(b),a+count);continue;}
  dst.set(src);
  for(let i=a;i<b;i++){
   const progress=(i-a)/Math.max(1,b-a-1);
   dst[i]=kind==='reverse'?src[b-1-(i-a)]:Math.max(-1,Math.min(1,src[i]*(kind==='louder'?1.25:kind==='softer'?.8:kind==='fadein'?progress:kind==='fadeout'?1-progress:1)));
  }
 }
 return out;
}
async function open(sound){
 if(!sound.url){StudioPython.notify('Record or import an audio sample to use the waveform editor.','system');return;}
 let buffer;
 try{buffer=await OrbitSounds.buffer(sound);}catch(e){StudioPython.notify(e.message,'error');return;}
 const owner=SND,history=[],future=[];let source=null,ctx=null;
 const el=document.createElement('dialog');el.className='studio-dialog orbit-waveform';
 el.innerHTML='<header><h2>Edit sound</h2><button data-close aria-label="Close sound editor">×</button></header><label>Name <input id="wave-name" maxlength="120"></label><canvas id="wave-canvas" width="720" height="170" aria-label="Sound waveform"></canvas><div class="wave-range"><label>Start (seconds) <input id="wave-start" type="number" step="0.01" min="0" value="0"></label><label>End (seconds) <input id="wave-end" type="number" step="0.01" min="0"></label><button id="wave-preview">Preview selection</button><button id="wave-stop">Stop</button></div><div id="wave-effects"></div><p id="wave-status" role="status"></p><footer><button id="wave-undo">Undo</button><button id="wave-redo">Redo</button><button id="wave-save">Save sound</button><button data-cancel>Cancel</button></footer>';
 document.body.append(el);const $=id=>el.querySelector('#'+id);$('wave-name').value=sound.n;$('wave-end').value=buffer.duration.toFixed(4);
 const status=text=>$('wave-status').textContent=text;
 const stop=()=>{try{source?.stop();}catch(_){}source=null;};
 function range(){const start=Number($('wave-start').value),end=Number($('wave-end').value);if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>buffer.duration+.001)throw Error('Select a start before the end within this sound.');return [start,Math.min(end,buffer.duration)];}
 function draw(){
  const c=$('wave-canvas'),g=c.getContext('2d'),values=buffer.getChannelData(0);g.fillStyle='#f1f6f7';g.fillRect(0,0,c.width,c.height);
  let start=Number($('wave-start').value)||0,end=Number($('wave-end').value)||buffer.duration;
  g.fillStyle='#bfece6';g.fillRect(start/buffer.duration*c.width,0,(end-start)/buffer.duration*c.width,c.height);
  g.strokeStyle='#087f79';g.beginPath();
  for(let px=0;px<c.width;px++){const a=Math.floor(px/c.width*values.length),b=Math.max(a+1,Math.floor((px+1)/c.width*values.length));let lo=0,hi=0;for(let i=a;i<b;i++){lo=Math.min(lo,values[i]);hi=Math.max(hi,values[i]);}g.moveTo(px,85-lo*78);g.lineTo(px,85-hi*78);}g.stroke();
  $('wave-undo').disabled=!history.length;$('wave-redo').disabled=!future.length;
  status(buffer.duration.toFixed(2)+' seconds · '+buffer.sampleRate+' Hz · '+buffer.numberOfChannels+' channel(s)');
 }
 for(const [kind,label]of [['trim','Trim to selection'],['delete','Delete selection'],['reverse','Reverse'],['louder','Louder'],['softer','Softer'],['fadein','Fade in'],['fadeout','Fade out'],['faster','Faster'],['slower','Slower']]){
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>{try{const next=effect(buffer,kind,...range());stop();history.push(buffer);if(history.length>12)history.shift();future.length=0;buffer=next;$('wave-start').value=0;$('wave-end').value=buffer.duration.toFixed(4);draw();}catch(e){status(e.message);}};$('wave-effects').append(b);
 }
 $('wave-start').oninput=$('wave-end').oninput=draw;
 $('wave-preview').onclick=async()=>{try{const [a,b]=range();stop();ctx ||= new AudioContext();await ctx.resume();source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);source.start(0,a,b-a);}catch(e){status(e.message);}};
 $('wave-stop').onclick=stop;
 for(const [id,from,to] of [['wave-undo',history,future],['wave-redo',future,history]])$(id).onclick=()=>{if(from.length){stop();to.push(buffer);buffer=from.pop();$('wave-start').value=0;$('wave-end').value=buffer.duration.toFixed(4);draw();}};
 $('wave-save').onclick=()=>{try{const name=$('wave-name').value.trim();if(!name||owner.some(s=>s!==sound&&s.n===name))throw Error('Use a unique sound name.');if(!owner.includes(sound))throw Error('This sound was removed. Close and reopen the editor.');sound.url=wav(buffer);sound.n=name;showSounds();queueAutosave();el.close();}catch(e){status(e.message);}};
 el.querySelector('[data-close]').onclick=el.querySelector('[data-cancel]').onclick=()=>el.close();
 el.addEventListener('close',()=>{stop();ctx?.close();el.remove();},{once:true});
 draw();el.showModal();
}
window.OrbitWaveform={open,effect,wav};
const previous=window.showSounds;window.showSounds=()=>{previous();document.querySelectorAll('.orbit-sound-row').forEach((row,i)=>{const sound=SND[i],b=document.createElement('button');b.textContent='Edit';b.setAttribute('aria-label','Edit '+sound.n);b.onclick=()=>open(sound);row.append(b);});};
})();
