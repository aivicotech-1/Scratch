// Pinned, self-hosted models. No images or webcam frames leave this browser.
const base=new URL('./vendor/face-api/',import.meta.url);
let scriptPromise,modelPromise;
function loadScript(){
 if(!scriptPromise)scriptPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=new URL('face-api.js',base).href;
  script.onload=resolve;script.onerror=()=>{script.remove();scriptPromise=null;reject(Error('Face tools could not load. Reload the page and try again.'));};document.head.append(script);
 });
 return scriptPromise;
}
export async function loadFaceRuntime(){
 await loadScript();return window.faceapi;
}
export async function detectFaces(input){
 await loadScript();
 const api=window.faceapi;
 if(!modelPromise)modelPromise=Promise.all([
  api.nets.ssdMobilenetv1.loadFromUri(base.href),
  api.nets.faceLandmark68Net.loadFromUri(base.href),
  api.nets.faceExpressionNet.loadFromUri(base.href)
 ]).catch(()=>{modelPromise=null;throw Error('Face models could not load. Check the connection and try again.');});
 await modelPromise;
 const results=await api.detectAllFaces(input,new api.SsdMobilenetv1Options({minConfidence:.5})).withFaceLandmarks().withFaceExpressions();
 const width=input.videoWidth||input.naturalWidth||input.width,height=input.videoHeight||input.naturalHeight||input.height;
 return results.map(result=>{
  const b=result.detection.box,p=result.landmarks.positions;
  const point=i=>({x:p[i].x/width,y:p[i].y/height});
  const middle=(a,b)=>({x:(p[a].x+p[b].x)/2/width,y:(p[a].y+p[b].y)/2/height});
  const expressions=Object.entries(result.expressions).sort((a,b)=>b[1]-a[1]);
  return {boundingBox:{xCenter:(b.x+b.width/2)/width,yCenter:(b.y+b.height/2)/height,width:b.width/width,height:b.height/height},
   landmarks:{nose:point(30),chin:point(8),mouth:middle(48,54),leftEye:middle(36,39),rightEye:middle(42,45),leftEyebrow:point(19),rightEyebrow:point(24)},
   expression:expressions[0]?.[0]||'neutral',confidence:expressions[0]?.[1]||0};
 });
}
