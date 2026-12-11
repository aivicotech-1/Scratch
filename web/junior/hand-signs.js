/* Original geometric gesture rules over MediaPipe landmarks. No learned weights.
 * Confidence is a rule-match score, not a calibrated model probability.
 */
export function classifyHandSign(points,{mirrored=false,aspectRatio=4/3}={}){
 const unknown={sign:'',confidence:0};
 if(!Array.isArray(points)||points.length!==21||!Number.isFinite(aspectRatio)||aspectRatio<=0||points.some(p=>!p||![p.x,p.y,p.z??0].every(Number.isFinite)))return unknown;
 const p=points.map(p=>[(mirrored?1-p.x:p.x)*aspectRatio,p.y,(p.z??0)*aspectRatio]);
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const cosine=(a,b)=>dot(a,b)/(Math.hypot(...a)*Math.hypot(...b)||1);
 const straight=(a,b,c)=>cosine(sub(p[a],p[b]),sub(p[c],p[b]))<-.72;
 const scale=dist(p[0],p[9]);if(scale<.025||dist(p[5],p[17])<scale*.2)return unknown;
 const state=([mcp,pip,dip,tip])=>{
  const extended=straight(mcp,pip,dip)&&straight(pip,dip,tip)&&dist(p[tip],p[0])>dist(p[pip],p[0])+scale*.15;
  const folded=dist(p[tip],p[0])<dist(p[pip],p[0])+scale*.1&&!straight(mcp,pip,tip);
  return extended?1:folded?0:-1;
 };
 const fingers=[[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]].map(state);
 // Thumb opposition is measured against the index knuckle, independent of handedness.
 const thumb=straight(1,2,3)&&straight(2,3,4)&&dist(p[4],p[5])>scale*.65;
 const closed=fingers.every(s=>s===0);
 const result=sign=>({sign,confidence:.8});
 if(dist(p[4],p[8])<scale*.30&&fingers.slice(1).every(s=>s===1))return result('Ok');
 if(fingers.some(s=>s<0))return unknown;
 if(closed){
  if(!thumb)return unknown; // A fist is not one of Junior's twelve sign choices.
  const [dx,dy]=sub(p[4],p[2]);
  return result(Math.abs(dx)>Math.abs(dy)?dx>0?'Right':'Left':dy>0?'Down':'Up');
 }
 if(thumb&&fingers[0]===1&&fingers.slice(1).every(s=>s===0))return result('L');
 if(!thumb&&fingers[0]===1&&fingers[1]===1&&fingers[2]===0&&fingers[3]===0){
  const angle=cosine(sub(p[8],p[5]),sub(p[12],p[9]));
  return result(angle>.975&&dist(p[8],p[12])<scale*.38?'U':'2');
 }
 const count=fingers.reduce((s,n)=>s+n,0)+(thumb?1:0);
 return count>=1&&count<=5?result(String(count)):unknown;
}
