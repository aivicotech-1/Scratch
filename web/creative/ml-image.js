import {unitVector} from './ml-features.js';

// Shared with the JS trainer so the image matcher never uses held-out samples.
export function splitGroups(groups){
 let seed=42;
 const training=[],validation=[];
 for(const group of groups){
  const shuffled=group.slice();
  for(let i=shuffled.length-1;i>0;i--){
   seed=(1664525*seed+1013904223)>>>0;
   const j=Math.floor(seed/4294967296*(i+1));
   [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  const count=group.length>=5?Math.max(1,Math.floor(group.length*.2)):0;
  validation.push(...shuffled.slice(0,count));
  training.push(...shuffled.slice(count));
 }
 return {training,validation};
}

function similarity(x,y){
 let sum=0;
 for(let i=0;i<x.length;i++)sum+=x[i]*y[i];
 return sum;
}

// Compare the closest views per class rather than counting votes from all
// examples. A class with many shots of one angle should not win by volume.
function nearby(x,views){
 const best=views.filter(y=>x!==y).map(y=>similarity(x,y)).sort((a,b)=>b-a).slice(0,3);
 return .6*best[0]+.4*best.reduce((a,b)=>a+b,0)/best.length;
}

export function imageReferences(project){
 const {trained,classes}=project;
 if(project.kind!=='image'||!trained||trained.regression)return null;
 const {labels,stats}=trained;
 const groups=labels.map(label=>classes.find(c=>c.name===label)?.samples||[]);
 if(groups.some(group=>group.length<2))return null;
 let examples;
 if(trained.runtime==='python'){
  // Older Python exports did not retain the training split.
  if(!trained.imageTrainingIndices)return null;
  const indices=new Set(trained.imageTrainingIndices);
  let index=0;
  examples=groups.map(group=>group.filter(()=>indices.has(index++)));
 }else{
  const rows=groups.map((group,k)=>group.map(sample=>({k,sample})));
  const {training}=splitGroups(rows);
  examples=labels.map((_,k)=>training.filter(r=>r.k===k).map(r=>r.sample));
 }
 if(examples.reduce((n,g)=>n+g.length,0)!==trained.trainCount||
    examples.some(g=>g.length<2||g.some(s=>s.features.length!==stats.mean.length)))return null;
 return examples.map((group,k)=>{
  // Bound work and memory for large classroom projects.
  const size=Math.min(32,group.length);
  const views=Array.from({length:size},(_,i)=>unitVector(group[Math.floor(i*group.length/size)].features));
  // Leave one example out to estimate how closely different views match.
  // Allow variation for lighting and resize artifacts, but keep an absolute
  // minimum for classes with noisy or inconsistent examples.
  const matches=views.map(x=>nearby(x,views)).sort((a,b)=>a-b);
  // A class trained from very similar views should require a closer
  // match than a class covering many angles. Keep some room for motion.
  const floor=Math.max(.72,Math.min(.82,matches[Math.floor(.1*size)]-.15));
  return {label:labels[k],views,floor};
 });
}

function assess(index,features,scores){
 if(!index){
  const clear=scores[0].score>=.65 && scores[0].score-scores[1].score>=.15;
  return {scores,clear,unfamiliar:false};
 }
 const input=unitVector(features);
 const distances=index.map(group=>({...group,match:nearby(input,group.views)})).sort((a,b)=>b.match-a.match);
 const best=distances[0],gap=best.match-distances[1].match;
 // A partial match can still be rescued by a stronger centered view.
 // Avoid retrying a frame that bears little resemblance to any class.
 if(best.match<.68)return {unfamiliar:true,clear:false};
 // Mix class probabilities with relative visual similarity. These are
 // ranking scores, not a calibrated probability that an object is known.
 const votes=distances.map(d=>Math.exp((d.match-best.match)/.04));
 const sum=votes.reduce((a,b)=>a+b);
 const combined=distances.map(({label},i)=>({
  label,score:.45*scores.find(s=>s.label===label).score+.55*votes[i]/sum
 })).sort((a,b)=>b.score-a.score);
 // When several classes share the same background, a small fixed gap
 // alone can give the nearest class an undeserved win. Require the next
 // class to be at least 30% farther away in cosine distance.
 const clear=best.match>=best.floor && combined[0].label===best.label &&
  gap>=Math.max(.02,.3*(1-best.match)) &&
  combined[0].score>=.51 && combined[0].score-combined[1].score>=.09;
 return {scores:combined,clear,unfamiliar:false,best:best.label,gap};
}

// A weak full-frame result can come from a small object against a busy
// background. Retry once on the same frozen image, never on a later frame.
export async function decideImage(index,first,center){
 const a=assess(index,first.features,first.scores);
 const unknown={recognized:false,label:'Unknown object',confidence:0,scores:[]};
 if(a.unfamiliar)return unknown;
 if(a.clear)return {recognized:true,scores:a.scores};
 if(!center)return unknown;
 const crop=await center();
 const b=assess(index,crop.features,crop.scores);
 if(!b.clear || (a.gap>=.04 && a.best!==b.best))return unknown;
 return {recognized:true,scores:b.scores};
}
