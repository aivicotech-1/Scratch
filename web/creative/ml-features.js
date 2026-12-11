const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
export function unitVector(values){const length=Math.hypot(...values);return values.map(v=>length?v/length:0);}
export function preprocessingFor(kind,dimension){
 if(kind==='hand'&&dimension===63)return {type:'hand-distances-v1',inputDimension:dimension};
 // Image embeddings use the compact regularized head rather than a large
 // hidden layer fitted to a few camera frames. Legacy models keep their metadata.
 if(['image','obj','audio'].includes(kind))return {type:kind==='audio'&&dimension===2032?'audio-acoustics-v1':'unit-vector-v1',inputDimension:dimension};
 return null;
}
export function transformFeatures(values,config){
 if(!config)return values;
 // Older audio projects contain the 2000-dimensional embedding only.
 if(config.inputDimension===2000&&values.length===2032)values=values.slice(0,2000);
 if(values.length!==config.inputDimension||values.some(v=>!Number.isFinite(v)))throw Error('This model needs '+config.inputDimension+' input features. Record a new consistent dataset before retraining.');
 if(config.type==='hand-distances-v1'){
  const points=Array.from({length:21},(_,i)=>values.slice(i*3,i*3+3));
  return unitVector(points.flatMap((a,i)=>points.slice(i+1).map(b=>distance(a,b))));
 }
 if(config.type==='audio-acoustics-v1')return [...unitVector(values.slice(0,2000)),...values.slice(2000)];
 return unitVector(values);
}
export function fitObjectSupport(entries,labels){
 return labels.map(label=>{
  const samples=entries.filter(e=>e.target===label).map(e=>e.features),center=unitVector(samples[0].map((_,i)=>samples.reduce((sum,x)=>sum+x[i]/samples.length,0)));
  const extent=Math.max(...samples.map(x=>distance(x,center)));
  return {label,center,radius:Math.min(1.2,Math.max(.2,extent*1.25+.08))};
 });
}
export function withinObjectSupport(features,label,support){const region=support?.find(s=>s.label===label);return !region||distance(features,region.center)<=region.radius;}

// Keep absolute level and coarse spectral/temporal shape alongside the speech
// embedding, whose own per-window normalization removes absolute sound level.
export function acousticSummary(spectrogram){
 const data=spectrogram?.data,bins=spectrogram?.frameSize;
 if(!data||!Number.isInteger(bins)||bins<1||data.length%bins)throw Error('Audio spectrogram is missing or invalid.');
 const frames=data.length/bins,level=indices=>{
  let power=0,count=0;for(const index of indices){const db=Math.max(-120,Math.min(0,Number.isFinite(data[index])?data[index]:-120));power+=10**(db/10);count++;}
  return Math.max(0,Math.min(1,(10*Math.log10(power/Math.max(1,count)+1e-12)+120)/120));
 };
 return [...Array.from({length:16},(_,band)=>level(Array.from({length:frames},(_,f)=>Array.from({length:Math.max(1,Math.floor((band+1)*bins/16)-Math.floor(band*bins/16))},(_,j)=>f*bins+Math.min(bins-1,Math.floor(band*bins/16)+j))).flat())),
  ...Array.from({length:16},(_,segment)=>level(Array.from({length:Math.max(1,Math.floor((segment+1)*frames/16)-Math.floor(segment*frames/16))},(_,j)=>Array.from({length:bins},(_,b)=>Math.min(frames-1,Math.floor(segment*frames/16)+j)*bins+b)).flat()))];
}
