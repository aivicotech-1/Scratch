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
export function predict(id,text=''){const task=serial.then(()=>perform(id,text));serial=task.catch(()=>{});return task;}
async function perform(id,text){const project=(await listModels()).find(p=>p.id===id||p.name===id);if(!project)throw Error('Saved model not found. Train and save it in Machine Learning first.');let cached=models.get(project.id);if(!cached||cached.snapshot!==JSON.stringify(project.trained)){cached?.model.dispose();cached={snapshot:JSON.stringify(project.trained),model:await E.restore(project.trained)};models.set(project.id,cached);}let features;if(project.kind==='text'){if(!String(text).trim())throw Error('Enter text to classify.');features=await E.textFeatures(String(text));}else if(project.kind==='num'){const values=String(text).split(',').map(v=>v.trim());if(values.some(v=>!v||!Number.isFinite(Number(v))))throw Error('Enter comma-separated numbers.');features=values.map(Number);}else if(project.kind==='audio')features=input?.audio||await E.captureAudioFeatures();else{const frame=input?.image||await cameraFrame();if(project.kind==='obj'){const boxes=await E.detect(frame,cached.model,project.trained);return {boxes,label:boxes[0]?.label||'No objects',confidence:boxes[0]?.score||0};}features=await E.visualFeatures(project.kind,frame);}const result=await E.predict(cached.model,project.trained,features);return {...result,label:'value'in result?String(result.value):result.scores[0].label,confidence:result.scores?.[0]?.score??0};}
window.addEventListener('pagehide',()=>{stopCamera();for(const item of models.values())item.model.dispose();models.clear();});
