import {acousticSummary} from './ml-features.js';
export function createCameraSession(acquire){let generation=0,current=null;const stopTracks=s=>s?.getTracks().forEach(track=>track.stop());function stop(){generation++;stopTracks(current);current=null;}async function start(constraints,prepare=async()=>{},timeoutMs=30000){stop();const ticket=generation;let timer;const pending=(async()=>{const next=await acquire(constraints);if(ticket!==generation){stopTracks(next);throw Error('Camera request cancelled.');}current=next;try{await prepare(next);if(ticket!==generation){stopTracks(next);throw Error('Camera request cancelled.');}return next;}catch(error){if(ticket===generation)stop();else stopTracks(next);throw error;}})();try{return await Promise.race([pending,new Promise((_,reject)=>{timer=setTimeout(()=>{if(ticket===generation)stop();reject(Error('Camera request timed out. Check the browser permission prompt and try again.'));},timeoutMs);})]);}finally{clearTimeout(timer);}}return {start,stop};}
export function cameraError(error){if(error?.name==='NotAllowedError'||/permission denied/i.test(error?.message||''))return Error('Camera permission was denied by the browser or system. Allow camera access for this local site, then try again.'+(error?.message?' Details: '+error.name+': '+error.message:''));if(error?.name==='NotReadableError')return Error('The camera could not start. Close other applications using it and try again.');if(error?.name==='NotFoundError')return Error('No camera was found. Connect a camera and try again.');return error;}
export function captureAudioSample(recognizer,timeoutMs=12000,{permissionTimeoutMs=60000,onState=()=>{},audioTrackConstraints,warmupSamples=0,sampleCount=1,includeAcoustics=false,preparationMs=0,visibilitySource=globalThis.document}={}){
 return new Promise((resolve,reject)=>{
  let finished=false,timer,countdownTimer,seen=0,reading=false,accepting=preparationMs===0;const samples=[];
  const notify=message=>{try{onState(message);}catch{}};
  const stop=async()=>{try{if(!recognizer.isListening||recognizer.isListening())await recognizer.stopListening();}catch{}};
  const cleanup=()=>{clearTimeout(timer);clearTimeout(countdownTimer);visibilitySource?.removeEventListener('visibilitychange',visibilityChanged);};
  const fail=async error=>{if(finished)return;finished=true;cleanup();await stop();reject(error);};
  const expire=message=>void fail(Error(message));
  const visibilityChanged=()=>{if(visibilitySource.visibilityState==='hidden')expire('Audio recording stopped because this tab is hidden. Keep the recording tab visible and try again.');};
  if(visibilitySource?.visibilityState==='hidden'){reject(Error('Keep this tab visible before recording audio, then try again.'));return;}
  visibilitySource?.addEventListener('visibilitychange',visibilityChanged);
  notify('Allow microphone access if prompted. Waiting for the microphone…');
  timer=setTimeout(()=>expire('Microphone access did not complete. Check the browser permission prompt, then try again.'),permissionTimeoutMs);
  const receive=async result=>{
   if(finished){result.embedding?.dispose();await stop();return;}
   // Do not label the preparation silence as part of the requested sound.
   if(!accepting){result.embedding?.dispose();return;}
   if(reading){result.embedding?.dispose();return;}
   // The first window after the countdown can straddle its boundary.
   if(seen++<warmupSamples){result.embedding?.dispose();notify('Recording now. Continue your sound (or stay quiet for a Quiet sample)…');return;}
   reading=true;
   try{
    const values=Array.from(await result.embedding.data());result.embedding.dispose();
    if(finished)return;
    samples.push(includeAcoustics?[...values,...acousticSummary(result.spectrogram)]:values);
    if(samples.length<sampleCount){notify('Recording sample '+samples.length+' of '+sampleCount+'…');return;}
    finished=true;cleanup();notify('Audio captured. Processing sample…');await stop();
    resolve(samples[0].map((_,i)=>samples.reduce((sum,x)=>sum+x[i]/samples.length,0)));
   }catch(error){result.embedding?.dispose();await fail(error);}finally{reading=false;}
  };
  Promise.resolve().then(()=>recognizer.listen(receive,{includeEmbedding:true,includeSpectrogram:includeAcoustics,probabilityThreshold:0,invokeCallbackOnNoiseAndUnknown:true,overlapFactor:0,suppressionTimeMillis:0,audioTrackConstraints})).then(()=>{
   if(finished)return stop();clearTimeout(timer);
   const deadline=Date.now()+preparationMs;
   const begin=()=>{
    if(finished)return;
    const remaining=deadline-Date.now();
    if(remaining>0){notify('Get ready. Recording starts in '+Math.ceil(remaining/1000)+'…');countdownTimer=setTimeout(begin,Math.min(1000,remaining));return;}
    accepting=true;notify('Microphone ready. Recording now. Continue your sound (or stay quiet) until capture finishes…');
    timer=setTimeout(()=>expire('No audio sample received after the microphone started. Check the selected input and microphone mute, then try again.'),timeoutMs);
   };
   begin();
  }).catch(error=>fail(error));
 });
}

export async function stageCameraInput(getStream,start,video){if(!getStream())await start();if(!getStream())throw Error("Stage camera could not start. Allow camera access, then run the model again.");await video.play();if(video.readyState<2||!video.videoWidth||!video.videoHeight)throw Error("Stage camera has no image yet. Check the camera, then run the model again.");return video;}
