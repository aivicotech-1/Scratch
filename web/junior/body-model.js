import {classifyHandSign} from './hand-signs.js';
const base=new URL('./vendor/hands/',import.meta.url);
let loading;
async function models(){
 if(!loading)loading=(async()=>{
  const {FilesetResolver,HandLandmarker}=await import('./vendor/hands/vision_bundle.js');
  const files=await FilesetResolver.forVisionTasks(new URL('wasm',base).href);
  let detector;
  try{
   detector=await HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('hand_landmarker.task',base).href,delegate:'CPU'},
    runningMode:'IMAGE',numHands:1,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5
   });
   return {detector};
  }catch(error){detector?.close();throw error;}
 })().catch(error=>{loading=null;throw Error('Hand models could not load. Check your connection and reload the page. '+error.message);});
 return loading;
}
export async function detectHands(input,mirrored=false){
 const {detector}=await models();
 const result=detector.detect(input);
 return result.landmarks.map((landmarks,i)=>{
  const width=input.videoWidth||input.naturalWidth||input.width;
  const height=input.videoHeight||input.naturalHeight||input.height;
  const gesture=classifyHandSign(landmarks,{mirrored,aspectRatio:width&&height?width/height:4/3});
  return {landmarks,...gesture,handedness:result.handedness[i]?.[0]?.categoryName};
 });
}
