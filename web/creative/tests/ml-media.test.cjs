const test=require('node:test'),assert=require('node:assert/strict');
const media=()=>{const tracks=[{stopped:false,stop(){this.stopped=true;}},{stopped:false,stop(){this.stopped=true;}}];return {getTracks:()=>tracks,tracks};};
test('switching cameras stops all old tracks and stop releases the new device',async()=>{const {createCameraSession}=await import('../ml-media.js'),first=media(),second=media(),received=[];let i=0;const session=createCameraSession(async c=>{received.push(c);return i++?second:first;});await session.start({video:true});await session.start({video:{deviceId:'second'}});assert.ok(first.tracks.every(t=>t.stopped));assert.ok(second.tracks.every(t=>!t.stopped));session.stop();assert.ok(second.tracks.every(t=>t.stopped));assert.equal(received[1].video.deviceId,'second');});
test('closing a pending permission request stops a late stream without attaching it',async()=>{const {createCameraSession}=await import('../ml-media.js');let resolve,attached=false;const next=media(),session=createCameraSession(()=>new Promise(r=>resolve=r)),pending=session.start({},()=>{attached=true;});session.stop();resolve(next);await assert.rejects(pending,/cancelled/);assert.ok(next.tracks.every(t=>t.stopped));assert.equal(attached,false);});
test('video playback failure releases tracks and permission errors can be retried',async()=>{const {createCameraSession,cameraError}=await import('../ml-media.js');const next=media(),session=createCameraSession(async()=>next);await assert.rejects(session.start({},async()=>{throw Error('play failed');}),/play failed/);assert.ok(next.tracks.every(t=>t.stopped));let calls=0;const retry=createCameraSession(async()=>{if(!calls++)throw Object.assign(Error('denied'),{name:'NotAllowedError'});return media();});await assert.rejects(retry.start({}),/denied/);await retry.start({});retry.stop();assert.match(cameraError({name:'NotAllowedError'}).message,/permission/);assert.match(cameraError({name:'NotFoundError'}).message,/No camera/);});

test('microphone samples dispose the embedding and stop listening after capture',async()=>{const {captureAudioSample}=await import('../ml-media.js');let callback,listening=false,disposed=0,stopped=0;const recognizer={isListening:()=>listening,listen:async fn=>{callback=fn;listening=true;},stopListening:async()=>{listening=false;stopped++;}};const capture=captureAudioSample(recognizer,100);await Promise.resolve();await callback({embedding:{data:async()=>new Float32Array([1,2]),dispose:()=>disposed++}});assert.deepEqual(await capture,[1,2]);assert.equal(disposed,1);assert.equal(stopped,1);});
test('a microphone permission grant arriving after timeout is stopped immediately',async()=>{const {captureAudioSample}=await import('../ml-media.js');let grant,callback,listening=false,stopped=0,disposed=0;const recognizer={isListening:()=>listening,listen:fn=>{callback=fn;return new Promise(resolve=>grant=()=>{listening=true;resolve();});},stopListening:async()=>{stopped++;listening=false;}};await assert.rejects(captureAudioSample(recognizer,10,{permissionTimeoutMs:10}),/Microphone access/);grant();await new Promise(resolve=>setTimeout(resolve,0));assert.equal(stopped,1);assert.equal(listening,false);await callback({embedding:{dispose:()=>disposed++}});assert.equal(disposed,1);});

test('model blocks start the stage camera and wait for playback before reading it',async()=>{const {stageCameraInput}=await import('../ml-media.js');let stream=null,started=0,played=0;const video={readyState:0,videoWidth:0,videoHeight:0,async play(){assert.ok(stream);played++;this.readyState=2;this.videoWidth=640;this.videoHeight=480;}};assert.equal(await stageCameraInput(()=>stream,async()=>{started++;await Promise.resolve();stream={};},video),video);await stageCameraInput(()=>stream,()=>{throw Error('must reuse camera');},video);assert.equal(started,1);assert.equal(played,2);});
test('model camera failures explain access or missing frames instead of running inference',async()=>{const {stageCameraInput}=await import('../ml-media.js');await assert.rejects(stageCameraInput(()=>null,async()=>{},{}),/Allow camera access/);await assert.rejects(stageCameraInput(()=>({}),async()=>{},{play:async()=>{},readyState:0}),/no image yet/);});

test('microphone capture time starts after permission completes and reports recording progress',async()=>{const {captureAudioSample}=await import('../ml-media.js');let receive;const messages=[],recognizer={listen:async callback=>{receive=callback;await new Promise(r=>setTimeout(r,25));},stopListening:async()=>{}};const result=captureAudioSample(recognizer,20,{permissionTimeoutMs:100,onState:m=>messages.push(m)});await new Promise(r=>setTimeout(r,30));await receive({embedding:{data:async()=>[1,2],dispose(){}}});assert.deepEqual(await result,[1,2]);assert.ok(messages.some(m=>m.includes('Microphone ready')));assert.ok(messages.some(m=>m.includes('Audio captured')));});

test('camera permission timeouts release the UI and stop a late grant',async()=>{const {createCameraSession,cameraError}=await import('../ml-media.js');let grant,attached=false;const next=media(),session=createCameraSession(()=>new Promise(resolve=>grant=resolve));await assert.rejects(session.start({},()=>{attached=true;},10),/timed out/);grant(next);await new Promise(r=>setTimeout(r,0));assert.equal(attached,false);assert.ok(next.tracks.every(t=>t.stopped));assert.match(cameraError({name:'NotAllowedError',message:'Permission denied by system'}).message,/denied by system/);});
test('microphone recording passes the selected input device to the recognizer',async()=>{const {captureAudioSample}=await import('../ml-media.js');let received,callback;const recognizer={listen:async(fn,options)=>{callback=fn;received=options;},stopListening:async()=>{}};const capture=captureAudioSample(recognizer,100,{audioTrackConstraints:{deviceId:{exact:'headset-test'}}});await Promise.resolve();assert.deepEqual(received.audioTrackConstraints,{deviceId:{exact:'headset-test'}});await callback({embedding:{data:async()=>[1,2],dispose(){}}});assert.deepEqual(await capture,[1,2]);});

test('preparation and boundary windows are excluded before averaging the intended sound',async t=>{
 const {captureAudioSample}=await import('../ml-media.js');
 t.mock.timers.enable({apis:['setTimeout','Date']});
 let callback,listening=false,disposed=0;const messages=[];
 const recognizer={isListening:()=>listening,listen:async fn=>{callback=fn;listening=true;},stopListening:async()=>{listening=false;}};
 const sample=values=>({embedding:{data:async()=>values,dispose(){disposed++;}}});
 const job=captureAudioSample(recognizer,100,{preparationMs:3000,warmupSamples:1,sampleCount:2,onState:m=>messages.push(m)});
 await new Promise(resolve=>setImmediate(resolve));
 await callback(sample([100,100]));
 t.mock.timers.tick(2000);await callback(sample([80,80]));
 assert.equal(listening,true,'capture timeout must not run during preparation');
 t.mock.timers.tick(1000);await callback(sample([60,60]));
 await callback(sample([2,4]));await callback(sample([4,6]));
 assert.deepEqual(await job,[3,5]);assert.equal(disposed,5);assert.equal(listening,false);
 assert(messages.some(m=>m.includes('starts in 3')));assert(messages.some(m=>m.includes('Recording now')));
});

test('hidden tabs cannot start capture and hiding during preparation stops the microphone',async t=>{
 const {captureAudioSample}=await import('../ml-media.js');
 t.mock.timers.enable({apis:['setTimeout','Date']});
 const visibility=new EventTarget();visibility.visibilityState='hidden';let starts=0,stops=0,listening=false;
 const recognizer={isListening:()=>listening,listen:async()=>{starts++;listening=true;},stopListening:async()=>{stops++;listening=false;}};
 await assert.rejects(captureAudioSample(recognizer,100,{visibilitySource:visibility}),/Keep this tab visible/);assert.equal(starts,0);
 visibility.visibilityState='visible';const messages=[];
 const job=captureAudioSample(recognizer,100,{preparationMs:3000,visibilitySource:visibility,onState:m=>messages.push(m)});
 await new Promise(resolve=>setImmediate(resolve));
 const rejected=assert.rejects(job,/tab is hidden/);visibility.visibilityState='hidden';visibility.dispatchEvent(new Event('visibilitychange'));await rejected;
 const count=messages.length;t.mock.timers.tick(10000);assert.equal(messages.length,count);assert.equal(listening,false);assert.equal(stops,1);
 visibility.dispatchEvent(new Event('visibilitychange'));assert.equal(stops,1);
});

test('hiding a tab while permission is pending releases a late microphone grant',async()=>{
 const {captureAudioSample}=await import('../ml-media.js');const visibility=new EventTarget();visibility.visibilityState='visible';
 let grant,listening=false,stopped=0;const recognizer={isListening:()=>listening,listen:()=>new Promise(resolve=>{grant=()=>{listening=true;resolve();};}),stopListening:async()=>{listening=false;stopped++;}};
 const job=captureAudioSample(recognizer,100,{preparationMs:3000,visibilitySource:visibility});await Promise.resolve();
 const rejected=assert.rejects(job,/tab is hidden/);visibility.visibilityState='hidden';visibility.dispatchEvent(new Event('visibilitychange'));await rejected;
 grant();await new Promise(resolve=>setImmediate(resolve));assert.equal(listening,false);assert.equal(stopped,1);
});
