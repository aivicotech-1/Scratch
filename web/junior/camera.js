import {detectFaces} from './face-model.js';
import {detectHands} from './body-model.js';
const video=document.createElement('video');video.muted=true;video.playsInline=true;
let sequence=0,starting,pendingFrame;
export const camera={
 video,faces:[],hands:[],mirrored:true,showBoxes:true,showHands:true,busy:false,analysisKind:'faces',onChange(){},
 async start(mode='on'){
  if(mode==='off'){this.stop();return;}
  this.mirrored=mode!=='onFlipped';
  if(starting)return starting;
  if(video.srcObject)return;
  const current=sequence;
  const request=(async()=>{
   let stream;
   try{
    stream=await navigator.mediaDevices.getUserMedia({video:{width:320,height:240},audio:false});
    if(current!==sequence){stream.getTracks().forEach(t=>t.stop());return;}
    video.srcObject=stream;await video.play();if(current===sequence)this.onChange();
   }catch(error){
    stream?.getTracks().forEach(t=>t.stop());
    if(current!==sequence)return;
    video.srcObject=null;
    throw Error('Camera unavailable. Allow camera access in your browser and check that a webcam is connected.');
   }
  })();
  starting=request;
  try{await request;}finally{if(starting===request)starting=null;}
 },
 stop(){sequence++;starting=null;video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;this.faces=[];this.hands=[];this.busy=false;this.onChange();},
 analyze(boxes){return this.analyzeWith('faces',detectFaces,boxes);},
 analyzeHands(overlay){return this.analyzeWith('hands',detectHands,overlay);},
 async analyzeWith(kind,detect,overlay){
  const current=sequence;
  if(overlay!==undefined)this[kind==='hands'?'showHands':'showBoxes']=overlay!=='hide';
  if(!video.srcObject)await this.start(this.mirrored?'on':'onFlipped');
  if(current!==sequence||!video.srcObject)return [];
  // A new run must not reuse an in-flight frame belonging to a stopped run.
  while(current===sequence&&pendingFrame)await pendingFrame.catch(()=>{});
  if(current!==sequence||!video.srcObject)return [];
  const frame=document.createElement('canvas');frame.width=video.videoWidth;frame.height=video.videoHeight;
  frame.getContext('2d').drawImage(video,0,0);
  this.busy=true;this.analysisKind=kind;this.onChange();const request=detect(frame,this.mirrored);pendingFrame=request;
  try{const results=await request;if(current===sequence&&video.srcObject)this[kind]=results;return current===sequence?results:[];}
  finally{if(pendingFrame===request)pendingFrame=null;if(current===sequence){this.busy=false;this.onChange();}}
 },
 point(face,landmark='nose'){
  const b=face?.boundingBox;
  const p=landmark==='face'?(b?{x:b.xCenter,y:b.yCenter}:null):face?.landmarks?.[landmark];
  return p?{x:this.mirrored?1-p.x:p.x,y:p.y}:null;
 },
 handPoint(hand,part='thumb'){
  const p=hand?.landmarks;if(!p||p.length!==21)return null;
  const at=part==='palm'?{x:(p[1].x+p[17].x)/2,y:2*p[9].y-p[10].y}:p[({thumb:4,index:8,middle:12,ring:16,little:20})[part]];
  return at?{x:this.mirrored?1-at.x:at.x,y:at.y}:null;
 },
 draw(ctx,width,height){
  if(!video.srcObject||video.readyState<2)return;
  ctx.save();if(this.mirrored){ctx.translate(width,0);ctx.scale(-1,1);}
  ctx.drawImage(video,0,0,width,height);
  if(this.showBoxes){ctx.strokeStyle='#c74242';ctx.lineWidth=3;for(const {boundingBox:b} of this.faces)ctx.strokeRect((b.xCenter-b.width/2)*width,(b.yCenter-b.height/2)*height,b.width*width,b.height*height);}
  if(this.showHands){
   ctx.strokeStyle='#c64342';ctx.fillStyle='#fff';ctx.lineWidth=3;
   const links=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
   for(const {landmarks:p} of this.hands){
    for(const chain of links){ctx.beginPath();chain.forEach((i,j)=>ctx[j?'lineTo':'moveTo'](p[i].x*width,p[i].y*height));ctx.stroke();}
    for(const point of p){ctx.beginPath();ctx.arc(point.x*width,point.y*height,3,0,Math.PI*2);ctx.fill();}
   }
  }
  ctx.restore();
 }
};
window.addEventListener('pagehide',()=>camera.stop());
