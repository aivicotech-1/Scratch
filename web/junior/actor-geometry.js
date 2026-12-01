// Hit testing uses the same costume pixels, rotation and scale as stage drawing.
// Masks are cached per costume; only the overlap of two bounds is scanned.
export function createActorGeometry(paint,keyFor){
 const masks=new Map();
 function mask(actor){
  const key=keyFor(actor);if(masks.has(key))return masks.get(key);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.translate(128,128);
  paint(ctx,{...actor,x:0,y:15,angle:0,size:1,mirror:1});
  const data=ctx.getImageData(0,0,256,256).data;
  let left=256,right=-1,top=256,bottom=-1;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)if(data[(y*256+x)*4+3]){
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const result={data,left:left-128,right:right+1-128,top:top-128,bottom:bottom+1-128,empty:right<0};
  if(masks.size>=256)masks.delete(masks.keys().next().value);
  masks.set(key,result);return result;
 }
 function bounds(a){
  const m=mask(a);if(m.empty)return null;
  const angle=a.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),points=[];
  for(const x of [m.left,m.right])for(const y of [m.top,m.bottom]){
   const dx=x*a.size*a.mirror,dy=y*a.size;
   points.push([a.x*40+dx*c-dy*s,600-a.y*40+dx*s+dy*c]);
  }
  return {left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),top:Math.min(...points.map(p=>p[1])),bottom:Math.max(...points.map(p=>p[1]))};
 }
 function sampler(a){
  if(!a.visible||a.size<=0)return ()=>false;
  const m=mask(a),angle=a.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  return (x,y)=>{
   const dx=x-a.x*40,dy=y-(600-a.y*40);
   const mx=Math.floor((dx*c+dy*s)/(a.size*a.mirror)+128),my=Math.floor((-dx*s+dy*c)/a.size+128);
   return mx>=0&&mx<256&&my>=0&&my<256&&m.data[(my*256+mx)*4+3]>0;
  };
 }
 const atPoint=(a,x,y)=>sampler(a)(x,y);
 function touches(a,b){
  if(!a.visible||!b.visible)return false;
  const aa=bounds(a),bb=bounds(b);if(!aa||!bb)return false;
  const left=Math.max(0,Math.floor(aa.left),Math.floor(bb.left)),right=Math.min(800,Math.ceil(aa.right),Math.ceil(bb.right));
  const top=Math.max(0,Math.floor(aa.top),Math.floor(bb.top)),bottom=Math.min(600,Math.ceil(aa.bottom),Math.ceil(bb.bottom));
  const sampleA=sampler(a),sampleB=sampler(b);
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)if(sampleA(x+.5,y+.5)&&sampleB(x+.5,y+.5))return true;
  return false;
 }
 function edges(a){
  const b=bounds(a);if(!a.visible||!b)return [];
  // Tight rotated bounds, derived from the nontransparent costume pixels.
  const m=mask(a),angle=a.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),out=new Set();
  if(b.left>0&&b.right<800&&b.top>0&&b.bottom<600)return [];
  for(let y=m.top;y<m.bottom;y++)for(let x=m.left;x<m.right;x++)if(m.data[((y+128)*256+x+128)*4+3]){
   const dx=(x+.5)*a.size*a.mirror,dy=(y+.5)*a.size,px=a.x*40+dx*c-dy*s,py=600-a.y*40+dx*s+dy*c;
   if(px<=0)out.add('left edge');if(px>=800)out.add('right edge');if(py<=0)out.add('top edge');if(py>=600)out.add('bottom edge');
  }
  return [...out];
 }
 return {bounds,atPoint,touches,edges};
}
