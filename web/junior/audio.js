import {instruments} from './music-catalog.js';
import ADPCMSoundDecoder from './vendor/scratch-audio/ADPCMSoundDecoder.js';
export {instruments};
let context;
let epoch=0;
const buffers=new Map(),playing=new Set();
const speaking=new Set();
export function stopSpeech(){for(const finish of speaking)finish();window.speechSynthesis?.cancel();}
export function speakText(text){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return Promise.reject(Error('Speech is not available in this browser.'));
 if(!String(text).trim())return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const utterance=new SpeechSynthesisUtterance(String(text));
  const finish=()=>{speaking.delete(finish);resolve();};speaking.add(finish);
  utterance.onend=finish;
  utterance.onerror=e=>{speaking.delete(finish);if(['canceled','interrupted'].includes(e.error))resolve();else reject(Error('Speech could not play ('+e.error+'). Check your browser and system speech voices.'));};
  try{window.speechSynthesis.resume();window.speechSynthesis.speak(utterance);}catch(error){speaking.delete(finish);reject(error);}
 });
}
async function audioContext(){context??=new AudioContext();await context.resume();return context;}
export function stopNotes(){epoch++;for(const source of playing){try{source.stop();}catch{}}playing.clear();}
// Native browser decoders do not support Scratch's legacy IMA ADPCM WAVs.
export async function decodeSound(ctx,data){
 const view=new DataView(data),tag=offset=>String.fromCharCode(...new Uint8Array(data,offset,4));
 if(data.byteLength>=12&&tag(0)==='RIFF'&&tag(8)==='WAVE'){
  for(let offset=12;offset+8<=data.byteLength;){
   const size=view.getUint32(offset+4,true);
   if(offset+8+size>data.byteLength)break;
   if(tag(offset)==='fmt '&&size>=20&&view.getUint16(offset+8,true)===17){
    if(view.getUint16(offset+10,true)!==1)throw Error('This compressed sound must be mono.');
    return new ADPCMSoundDecoder(ctx).decode(data);
   }
   offset+=8+size+(size%2);
  }
 }
 return ctx.decodeAudioData(data);
}
async function loadBuffer(ctx,url){
 if(!buffers.has(url))buffers.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Sound file unavailable ('+r.status+').');return r.arrayBuffer();}).then(data=>decodeSound(ctx,data)).catch(e=>{buffers.delete(url);throw e;}));
 return buffers.get(url);
}
export async function playClip(url){
 const token=epoch,ctx=await audioContext(),buffer=await loadBuffer(ctx,url);
 if(token!==epoch)return;
 const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);playing.add(source);
 source.onended=()=>{playing.delete(source);source.disconnect();};source.start();
}
export async function playNote(note,instrument=1,seconds=.5){
 const token=epoch,ctx=await audioContext();
 const spec=instruments[Math.max(0,Math.min(20,Number(instrument)-1))]||instruments[0];
 note=Math.max(0,Math.min(127,Number(note)||60));
 const nearest=spec.samples.reduce((best,n)=>Math.abs(n-note)<Math.abs(best-note)?n:best);
 const url='./instruments/'+spec.dirName+'/'+nearest+'.mp3';
 const buffer=await loadBuffer(ctx,url);if(token!==epoch)return;
 const source=ctx.createBufferSource(),gain=ctx.createGain();
 source.buffer=buffer;source.playbackRate.value=2**((note-nearest)/12);
 const release=spec.releaseTime??.15,end=ctx.currentTime+seconds;
 gain.gain.setValueAtTime(.55,ctx.currentTime);gain.gain.setValueAtTime(.55,end);gain.gain.linearRampToValueAtTime(0,end+release);
 source.connect(gain);gain.connect(ctx.destination);playing.add(source);
 source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect();};
 source.start();source.stop(end+release);
}
