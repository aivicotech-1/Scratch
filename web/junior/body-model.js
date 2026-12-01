import {handSigns} from './body-ui.js';
const base=new URL('./vendor/hands/',import.meta.url);
let loading;
async function models(){
 if(!loading)loading=(async()=>{
  const [{FilesetResolver,HandLandmarker},api]=await Promise.all([
   import('./vendor/hands/vision_bundle.js'),import('./face-model.js').then(module=>module.loadFaceRuntime())
  ]);
  const files=await FilesetResolver.forVisionTasks(new URL('wasm',base).href);
  let detector;
  try{
   detector=await HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('hand_landmarker.task',base).href,delegate:'CPU'},
    runningMode:'IMAGE',numHands:1,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5
   });
   const signs=await api.tf.loadLayersModel(new URL('sign-model.json',base).href);
   return {detector,signs,tf:api.tf};
  }catch(error){detector?.close();throw error;}
 })().catch(error=>{loading=null;throw Error('Hand models could not load. Check your connection and reload the page. '+error.message);});
 return loading;
}
export async function detectHands(input,mirrored=false){
 const {detector,signs,tf}=await models();
 const result=detector.detect(input);
 return result.landmarks.map((landmarks,i)=>{
  // The reference sign model expects 21 pairs in the 480 × 360 camera frame.
  const values=landmarks.flatMap(p=>[Math.floor((mirrored?1-p.x:p.x)*480),Math.floor(p.y*360)]);
  const probabilities=tf.tidy(()=>Array.from(signs.predict(tf.tensor2d([values])).dataSync()));
  const best=probabilities.indexOf(Math.max(...probabilities));
  return {landmarks,sign:handSigns[best],confidence:probabilities[best],handedness:result.handedness[i]?.[0]?.categoryName};
 });
}
