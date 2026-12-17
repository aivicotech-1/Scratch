import './ml-data.js';
import {createCameraSession} from './ml-media.js';
import * as E from './ml-engine.js';
const models=new Map();let input=null,camera=null,video=null,serial=Promise.resolve();
const cameraSession=createCameraSession(constraints=>navigator.mediaDevices.getUserMedia(constraints));
export function listModels(){return new Promise((resolve,reject)=>{const request=indexedDB.open('blocks-orbit.ml.v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('projects',{keyPath:'id'});request.onerror=()=>reject(Error('ML project storage is unavailable.'));request.onsuccess=()=>{const db=request.result,tx=db.transaction('projects'),read=tx.objectStore('projects').getAll();read.onsuccess=()=>resolve(read.result.filter(p=>p.trained&&!p.archived).map(p=>window.StudioMLData.validate(p)));read.onerror=()=>reject(read.error);tx.oncomplete=()=>db.close();};});}
export async function setInputFile(file){if(file.size>10000000)throw Error('Choose a file smaller than 10 MB.');if(file.type.startsWith('image/')){const url=URL.createObjectURL(file),image=new Image();try{image.src=url;await image.decode();input={image,name:file.name};}finally{URL.revokeObjectURL(url);}}else if(file.type.startsWith('audio/'))input={audio:await E.audioFeatures(await file.arrayBuffer()),name:file.name};else throw Error('Choose an image or audio file.');stopCamera();return file.name;}
export function stopCamera(){cameraSession.stop();camera=null;if(video)video.srcObject=null;video=null;}
export function clearInput(){input=null;stopCamera();}
async function cameraFrame(){
    if(video&&camera?.active)return video;
    const nextVideo=document.createElement('video');nextVideo.muted=true;nextVideo.playsInline=true;
    try{
        const stream=await cameraSession.start({video:true},async next=>{
            nextVideo.srcObject=next;await nextVideo.play();
            await new Promise((resolve,reject)=>{
                if(nextVideo.videoWidth)return resolve();
                const timer=setTimeout(()=>reject(Error('Camera did not produce an image.')),10000);
                nextVideo.onloadeddata=()=>{clearTimeout(timer);resolve();};
            });
        });
        camera=stream;video=nextVideo;return video;
    }catch(error){nextVideo.srcObject=null;throw error;}
}
// Optional request input keeps Python inference independent of the Blocks input picker.
// Omitting options preserves the existing Blocks camera/microphone behaviour.
export function predict(id,text='',options){
    const task=serial.then(()=>perform(id,text,options));serial=task.catch(()=>{});return task;
}
async function perform(id,text,options){
    const check=()=>options?.check?.();check();
    const available=await listModels();
    const project=available.find(p=>p.id===id)||available.find(p=>p.name===id);
    if(!project)throw Error('Saved model not found. Train and save it in Machine Learning first.');
    check();let cached=models.get(project.id);
    const snapshot=JSON.stringify(project.trained);
    if(!cached||cached.snapshot!==snapshot||(project.kind==='image'&&cached.updated!==project.updated)){
        cached?.model.dispose();
        cached={snapshot,updated:project.updated,model:await E.restore(project.trained)};models.set(project.id,cached);
    }
    check();let features,frame=options?.image;
    if(project.kind==='text'){
        if(!String(text).trim())throw Error('Enter text to classify.');
        features=await E.textFeatures(String(text));
    }else if(project.kind==='num'){
        const values=String(text).split(',').map(v=>v.trim());
        if(values.some(v=>!v||!Number.isFinite(Number(v))))throw Error('Enter comma-separated numbers.');
        features=values.map(Number);
    }else{
        const file=options?.file;
        if(file){
            if(file.size>10000000)throw Error('Choose a file smaller than 10 MB.');
            if(project.kind==='audio'){
                if(!file.type.startsWith('audio/'))throw Error('This model requires an audio file.');
                features=await E.audioFeatures(await file.arrayBuffer());
            }else{
                if(!file.type.startsWith('image/'))throw Error('This model requires an image file.');
                const url=URL.createObjectURL(file),image=new Image();
                try{image.src=url;await image.decode();frame=image;}finally{URL.revokeObjectURL(url);}
            }
        }
        check();
        if(project.kind==='audio'){
            if(!features){
                if(options)throw Error('Choose an audio input file.');
                if(input&&!input.audio)throw Error('This model requires an audio file. Choose an audio file or switch to the microphone.');
                features=input?.audio||await E.captureAudioFeatures();
            }
        }else{
            if(!frame){
                if(options)throw Error('Choose an image input or use the stage.');
                if(input&&!input.image)throw Error('This model requires an image file. Choose an image file or switch to the camera.');
                frame=input?.image||await cameraFrame();
            }
            if(project.kind==='obj'){
                const boxes=await E.detect(frame,cached.model,project.trained,.65,{check});check();
                return {boxes,label:boxes[0]?.label||'No objects',confidence:boxes[0]?.score||0};
            }
            if(project.kind!=='image')features=await E.visualFeatures(project.kind,frame);
        }
    }
    check();
    const result=project.kind==='image'?await E.predictImage(cached.model,project,frame,check):await E.predict(cached.model,project.trained,features);
    check();
    if(result.recognized===false)return result;
    return {...result,label:'value'in result?String(result.value):result.scores[0].label,confidence:result.scores?.[0]?.score??0};
}
window.addEventListener('pagehide',()=>{stopCamera();for(const item of models.values())item.model.dispose();models.clear();});
