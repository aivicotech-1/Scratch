/* Camera/stage inference uses local models; image pixels never leave the browser. */
(() => {
'use strict';
const previous=window.StudioPythonBridge,models=new Map();
let generation=0,flipped=false;
const overlay=document.createElement('canvas');overlay.id='python-vision-overlay';overlay.width=480;overlay.height=360;overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:900';document.getElementById('stage').append(overlay);
const ctx=overlay.getContext('2d');
async function model(kind){
 if(!models.has(kind))models.set(kind,(async()=>{
  StudioPython.notify('Loading '+kind+' model…','system');
  const vision=await import('../junior/vendor/hands/vision_bundle.js');
  const wasm=await vision.FilesetResolver.forVisionTasks(new URL('../junior/vendor/hands/wasm',location.href).href);
  if(kind==='objects')return vision.ObjectDetector.createFromOptions(wasm,{baseOptions:{modelAssetPath:new URL('vendor/vision-models/efficientdet_lite0.tflite',location.href).href,delegate:'CPU'},runningMode:'IMAGE',scoreThreshold:.1,maxResults:20});
  if(kind==='pose')return vision.PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:new URL('vendor/vision-models/pose_landmarker_lite.task',location.href).href,delegate:'CPU'},runningMode:'IMAGE',numPoses:4});
  return vision.HandLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:new URL('../junior/vendor/hands/hand_landmarker.task',location.href).href,delegate:'CPU'},runningMode:'IMAGE',numHands:2});
 })().catch(e=>{models.delete(kind);throw e;}));
 return models.get(kind);
}
async function stageImage(){
 const c=document.createElement('canvas');c.width=480;c.height=360;const g=c.getContext('2d'),backdrop=BK[bki],match=/^url\((data:image\/[^)]+)\)/.exec(backdrop.c);
 g.fillStyle=CSS.supports('color',backdrop.c)?backdrop.c:'white';g.fillRect(0,0,480,360);
 if(match){const img=new Image();img.src=match[1];await img.decode();g.drawImage(img,0,0,480,360);}
 const video=document.getElementById('cam');if(camStream&&!video.hidden&&video.readyState>=2)g.drawImage(video,0,0,480,360);
 const pen=document.getElementById('stage-pen');if(pen)g.drawImage(pen,0,0,480,360);
 for(const [i,s]of SP.entries()){
  if(s.el.style.visibility==='hidden')continue;
  const costume=(i===spi?COS:s.COS)[i===spi?cosI:s.cosI];if(!costume.img)continue;
  const img=new Image();img.src=costume.img;await img.decode();const rect=s.el.getBoundingClientRect(),stage=document.getElementById('stage').getBoundingClientRect();
  g.drawImage(img,(rect.left-stage.left)/stage.width*480,(rect.top-stage.top)/stage.height*360,rect.width/stage.width*480,rect.height/stage.height*360);
 }
 return c;
}
async function source(kind){
 if(kind==='stage')return stageImage();
 const v=document.getElementById('cam');if(!camStream||v.readyState<2)throw Error('Start the camera with video("on") before analysing it.');
 const c=document.createElement('canvas');c.width=480;c.height=360;const g=c.getContext('2d');if(flipped){g.translate(480,0);g.scale(-1,1);}g.drawImage(v,0,0,480,360);return c;
}
function draw(results,on){
 ctx.clearRect(0,0,480,360);if(!on)return;ctx.strokeStyle=ctx.fillStyle='#00cbb1';ctx.lineWidth=2;ctx.font='13px sans-serif';
 for(const r of results){
  if(r.boundingBox){const b=r.boundingBox;ctx.strokeRect((b.xCenter-b.width/2)*480,(b.yCenter-b.height/2)*360,b.width*480,b.height*360);ctx.fillText(r.label||r.expression||'',(b.xCenter-b.width/2)*480,Math.max(14,(b.yCenter-b.height/2)*360-4));}
  const points=Array.isArray(r.landmarks)?r.landmarks:Object.values(r.landmarks||{});
  for(const p of points){ctx.beginPath();ctx.arc(p.x*480,p.y*360,3,0,Math.PI*2);ctx.fill();}
 }
}
async function detect(kind,input,threshold=.5,show=true){
 let result=[];
 if(kind==='faces')result=await(await import('../junior/face-model.js')).detectFaces(input);
 else{
  const detector=await model(kind);
  if(kind==='objects'){const detected=detector.detect(input);result=detected.detections.map(d=>({label:d.categories[0].categoryName,confidence:d.categories[0].score,boundingBox:{xCenter:(d.boundingBox.originX+d.boundingBox.width/2)/input.width,yCenter:(d.boundingBox.originY+d.boundingBox.height/2)/input.height,width:d.boundingBox.width/input.width,height:d.boundingBox.height/input.height}})).filter(d=>d.confidence>=threshold);}
  if(kind==='pose'){const detected=detector.detect(input),indices=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28];result=detected.landmarks.map(points=>({landmarks:indices.map(i=>points[i])}));}
  if(kind==='hands'){const detected=detector.detect(input);result=detected.landmarks.map((landmarks,i)=>({landmarks,handedness:detected.handedness[i]?.[0]?.categoryName}));}
 }
 draw(result,show);return result;
}
window.OrbitVision={detect,stageImage};
window.StudioPythonBridge=async(action,a)=>{
 if(action==='vision_video'){
  if(a[0]==='off'){ctx.clearRect(0,0,480,360);return previous('camera_stop',[]);}
  if(!['on','on-flipped'].includes(a[0]))throw Error('Use on, on-flipped or off.');
  await previous('camera_start',[]);flipped=a[0]==='on-flipped';document.getElementById('cam').style.transform=flipped?'scaleX(-1)':'none';document.getElementById('cam').style.opacity=String(Math.max(0,Math.min(1,1-a[1]/100)));return true;
 }
 if(action==='vision_clear'){ctx.clearRect(0,0,480,360);return true;}
 if(action==='vision_detect'){
  const token=generation,input=await source(a[1]),result=await detect(a[0],input,a[2],a[3]);
  if(token!==generation){ctx.clearRect(0,0,480,360);throw Error('Detection cancelled.');}
  return result;
 }
 return previous(action,a);
};
document.addEventListener('studio:python-reset',()=>{generation++;ctx.clearRect(0,0,480,360);camOff();});
})();
